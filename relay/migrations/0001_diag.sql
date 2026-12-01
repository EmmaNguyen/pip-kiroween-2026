-- Anonymous page diagnostics. No IP addresses, tokens, photos or locations.
CREATE TABLE IF NOT EXISTS diag_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,       -- server time, ms since epoch
  session TEXT NOT NULL,     -- random id per page load
  page TEXT NOT NULL,        -- "phone" or "dashboard"
  event TEXT NOT NULL,
  detail TEXT,
  device TEXT,               -- coarse device JSON, first batch of a session only
  ms INTEGER                 -- time since page load, from the browser
);
CREATE INDEX IF NOT EXISTS idx_diag_ts ON diag_events (ts);
CREATE INDEX IF NOT EXISTS idx_diag_session ON diag_events (session);
