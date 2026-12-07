-- Marketing: posts sent to Google / Facebook / Instagram / TikTok, and website visitors they brought.
CREATE TABLE IF NOT EXISTS mkt_posts (
  id TEXT PRIMARY KEY,
  biz TEXT NOT NULL,
  status TEXT NOT NULL,
  scheduled_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS mkt_posts_biz ON mkt_posts (biz, created_at);
CREATE INDEX IF NOT EXISTS mkt_posts_due ON mkt_posts (status, scheduled_at);
CREATE TABLE IF NOT EXISTS mkt_clicks (
  biz TEXT NOT NULL,
  post_id TEXT NOT NULL,
  source TEXT NOT NULL,
  day TEXT NOT NULL,
  visitors INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (biz, post_id, source, day)
);
CREATE TABLE IF NOT EXISTS mkt_seen (
  day TEXT NOT NULL,
  post_id TEXT NOT NULL,
  hash TEXT NOT NULL,
  PRIMARY KEY (day, post_id, hash)
);
