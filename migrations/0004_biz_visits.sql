-- Cookieless visitor statistics for the other businesses (Western Local, NRP Agro).
CREATE TABLE IF NOT EXISTS biz_visit_days (
  biz TEXT NOT NULL,
  day TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  visitors INTEGER NOT NULL DEFAULT 0,
  mobile INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (biz, day)
);
CREATE TABLE IF NOT EXISTS biz_visit_sources (
  biz TEXT NOT NULL,
  day TEXT NOT NULL,
  source TEXT NOT NULL,
  visitors INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (biz, day, source)
);
CREATE TABLE IF NOT EXISTS biz_visit_seen (
  biz TEXT NOT NULL,
  day TEXT NOT NULL,
  hash TEXT NOT NULL,
  PRIMARY KEY (biz, day, hash)
);
