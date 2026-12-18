// Cloudflare Worker + D1 Analytics Collector & Dashboard API
// Free tier: 100,000 requests/day & 100,000 D1 row writes/day — built to survive viral spikes.

const ALLOWED_EVENTS = new Set([
  'pageview',
  'game_start',
  'duel_enter',
  'stage_win',
  'stage_lose',
  'share_card',
]);

const BOT_RE = /bot|crawl|spider|slurp|lighthouse|headless|curl|wget|python-requests/i;

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Stats-Key',
    'Cache-Control': 'no-store',
  };
}

function json(data, status = 200, origin = '*') {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(origin) },
  });
}

function cleanStr(val, fallback, maxLen = 32) {
  if (typeof val !== 'string') return fallback;
  return val.replace(/[^\w\-./]/g, '').slice(0, maxLen) || fallback;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '*';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    // 1) Collect beacon event
    if (url.pathname === '/collect' && request.method === 'POST') {
      const ua = request.headers.get('User-Agent') || '';
      if (BOT_RE.test(ua)) return new Response(null, { status: 204, headers: corsHeaders(origin) });

      let body;
      try {
        body = JSON.parse(await request.text());
      } catch {
        return json({ error: 'invalid_json' }, 400, origin);
      }

      const event = cleanStr(body.event, '', 24);
      if (!ALLOWED_EVENTS.has(event)) return json({ error: 'invalid_event' }, 400, origin);

      const now = Date.now();
      const day = new Date(now).toISOString().slice(0, 10);
      const vid = cleanStr(body.vid, 'anon', 40);
      const src = cleanStr(body.src, 'direct', 24);
      const dev = body.dev === 'desktop' ? 'desktop' : 'mobile';
      const stage = Math.max(1, Math.min(3, Number(body.stage) || 1));
      const timeSec = Math.max(0, Math.min(3600, Math.round(Number(body.timeSec) || 0)));
      const meta = JSON.stringify({
        mode: body.mode || undefined,
        method: body.method || undefined,
        reflected: body.reflected ?? undefined,
        perfectParries: body.perfectParries ?? undefined,
      }).slice(0, 180);

      await env.DB.prepare(
        'INSERT INTO events (day, ts, event, vid, src, dev, stage, time_sec, meta) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(day, now, event, vid, src, dev, stage, timeSec, meta).run();

      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    // 2) Protected stats report for stats.html
    if (url.pathname === '/stats' && request.method === 'GET') {
      const providedKey = request.headers.get('X-Stats-Key') || url.searchParams.get('key') || '';
      if (env.STATS_KEY && providedKey !== env.STATS_KEY) {
        return json({ error: 'unauthorized' }, 401, origin);
      }

      const days = Math.max(1, Math.min(90, Number(url.searchParams.get('days')) || 14));
      const sinceDay = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);

      const [totals, uniqueAll, daily, sources, devices, stages, fastestVold] = await Promise.all([
        env.DB.prepare('SELECT event, COUNT(*) as cnt FROM events WHERE day >= ? GROUP BY event').bind(sinceDay).all(),
        env.DB.prepare('SELECT COUNT(DISTINCT vid) as uniq FROM events WHERE day >= ?').bind(sinceDay).first(),
        env.DB.prepare(`
          SELECT day,
            SUM(CASE WHEN event = 'pageview' THEN 1 ELSE 0 END) as pageviews,
            COUNT(DISTINCT vid) as uniques,
            SUM(CASE WHEN event = 'game_start' THEN 1 ELSE 0 END) as starts,
            SUM(CASE WHEN event = 'stage_win' THEN 1 ELSE 0 END) as wins,
            SUM(CASE WHEN event = 'share_card' THEN 1 ELSE 0 END) as shares
          FROM events
          WHERE day >= ?
          GROUP BY day
          ORDER BY day ASC
        `).bind(sinceDay).all(),
        env.DB.prepare(`
          SELECT src, COUNT(*) as cnt
          FROM events
          WHERE day >= ? AND event = 'pageview'
          GROUP BY src
          ORDER BY cnt DESC
          LIMIT 10
        `).bind(sinceDay).all(),
        env.DB.prepare(`
          SELECT dev, COUNT(*) as cnt
          FROM events
          WHERE day >= ? AND event = 'pageview'
          GROUP BY dev
        `).bind(sinceDay).all(),
        env.DB.prepare(`
          SELECT stage,
            SUM(CASE WHEN event = 'game_start' THEN 1 ELSE 0 END) as starts,
            SUM(CASE WHEN event = 'stage_win' THEN 1 ELSE 0 END) as wins,
            SUM(CASE WHEN event = 'stage_lose' THEN 1 ELSE 0 END) as losses
          FROM events
          WHERE day >= ?
          GROUP BY stage
          ORDER BY stage ASC
        `).bind(sinceDay).all(),
        env.DB.prepare(`
          SELECT MIN(time_sec) as best_sec
          FROM events
          WHERE event = 'stage_win' AND stage = 3 AND time_sec > 0
        `).first(),
      ]);

      const counts = {};
      for (const r of totals.results || []) counts[r.event] = Number(r.cnt);

      return json({
        ok: true,
        days,
        generatedAt: new Date().toISOString(),
        summary: {
          pageviews: counts.pageview || 0,
          uniques: Number(uniqueAll?.uniq || 0),
          starts: counts.game_start || 0,
          duels: counts.duel_enter || 0,
          wins: counts.stage_win || 0,
          losses: counts.stage_lose || 0,
          shares: counts.share_card || 0,
          fastestVoldemortSec: fastestVold?.best_sec ? Number(fastestVold.best_sec) : null,
        },
        daily: daily.results || [],
        sources: sources.results || [],
        devices: devices.results || [],
        stages: stages.results || [],
      }, 200, origin);
    }

    return json({ ok: true, service: 'triwizard-maze-analytics' }, 200, origin);
  },
};
