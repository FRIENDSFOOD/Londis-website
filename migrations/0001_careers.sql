-- Careers: vacancies and candidate submissions (applications + registered interest)
CREATE TABLE IF NOT EXISTS vacancies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  employment TEXT NOT NULL,          -- e.g. "Full-time & part-time"
  location TEXT NOT NULL,            -- branch
  summary TEXT NOT NULL DEFAULT '',
  duties TEXT NOT NULL DEFAULT '[]', -- JSON array of bullet points
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS candidates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('application','interest')),
  ref TEXT UNIQUE,
  vacancy_id INTEGER,
  position TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  employment TEXT NOT NULL DEFAULT '',
  days TEXT NOT NULL DEFAULT '',
  times TEXT NOT NULL DEFAULT '',
  experience TEXT NOT NULL DEFAULT '',
  right_to_work TEXT NOT NULL DEFAULT '',
  additional TEXT NOT NULL DEFAULT '',
  cv_key TEXT,
  cv_name TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  notes TEXT NOT NULL DEFAULT '',
  interview_at TEXT,
  consent_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS candidates_kind_status ON candidates(kind, status);
CREATE INDEX IF NOT EXISTS candidates_created ON candidates(created_at);
