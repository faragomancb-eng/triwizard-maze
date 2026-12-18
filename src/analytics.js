// Privacy-first, zero-cookie analytics beacon for Cloudflare Worker + local fallback.
// After deploying worker/analytics-worker.js, paste your Worker URL below.

export const ANALYTICS_ENDPOINT = ''; // e.g. 'https://maze-stats.YOUR-SUBDOMAIN.workers.dev'

const VID_KEY = 'tm_vid_v1';
const LOCAL_LOG_KEY = 'tm_local_stats_v1';

function getDailyVisitorId() {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const saved = JSON.parse(localStorage.getItem(VID_KEY) || 'null');
    if (saved && saved.d === today && saved.id) return saved.id;
    const id = `${today}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(VID_KEY, JSON.stringify({ d: today, id }));
    return id;
  } catch {
    return `${today}-anon`;
  }
}

function detectSource() {
  const params = new URLSearchParams(location.search);
  const utm = params.get('utm_source') || params.get('ref');
  if (utm) return utm.toLowerCase().slice(0, 24);
  if (params.has('t') && params.has('s')) return 'challenge_link';
  const r = (document.referrer || '').toLowerCase();
  if (!r) return 'direct';
  if (r.includes('t.me') || r.includes('telegram')) return 'telegram';
  if (r.includes('instagram')) return 'instagram';
  if (r.includes('twitter') || r.includes('x.com')) return 'twitter';
  if (r.includes('chi.faragomancb.ir')) return 'chibekhoonam';
  if (r.includes('faragomancb.ir')) return 'faragoman';
  if (r.includes('google')) return 'google';
  return 'other';
}

function detectDevice() {
  return matchMedia('(pointer: coarse)').matches || window.innerWidth < 760 ? 'mobile' : 'desktop';
}

function recordLocal(ev) {
  try {
    const store = JSON.parse(localStorage.getItem(LOCAL_LOG_KEY) || '{"events":[]}');
    store.events.push({ ...ev, ts: Date.now() });
    if (store.events.length > 200) store.events = store.events.slice(-200);
    localStorage.setItem(LOCAL_LOG_KEY, JSON.stringify(store));
  } catch {}
}

export function trackEvent(event, extra = {}) {
  const payload = {
    event,
    vid: getDailyVisitorId(),
    src: detectSource(),
    dev: detectDevice(),
    path: location.pathname,
    ...extra,
  };
  recordLocal(payload);

  const endpoint = window.__MAZE_STATS_ENDPOINT || ANALYTICS_ENDPOINT;
  if (!endpoint) return;

  const url = `${endpoint.replace(/\/+$/, '')}/collect`;
  const body = JSON.stringify(payload);
  try {
    if (navigator.sendBeacon) {
      const sent = navigator.sendBeacon(url, new Blob([body], { type: 'text/plain;charset=UTF-8' }));
      if (sent) return;
    }
    fetch(url, { method: 'POST', body, headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, keepalive: true }).catch(() => {});
  } catch {}
}
