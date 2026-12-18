-- Cloudflare D1 schema for Triwizard Maze Analytics (100k free writes/day, 5M reads/day)
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,            -- YYYY-MM-DD (UTC)
  ts INTEGER NOT NULL,          -- Unix epoch ms
  event TEXT NOT NULL,          -- pageview | game_start | duel_enter | stage_win | stage_lose | share_card
  vid TEXT NOT NULL,            -- Daily anonymous visitor id
  src TEXT NOT NULL DEFAULT 'direct',
  dev TEXT NOT NULL DEFAULT 'mobile',
  stage INTEGER DEFAULT 1,
  time_sec INTEGER DEFAULT 0,
  meta TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_events_day ON events(day);
CREATE INDEX IF NOT EXISTS idx_events_event ON events(event);
CREATE INDEX IF NOT EXISTS idx_events_vid ON events(vid);
