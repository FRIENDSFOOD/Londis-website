-- Roles: three statuses (hiring = apply now, interest = register interest only, closed = hidden)
CREATE TABLE IF NOT EXISTS vacancies_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  employment TEXT NOT NULL,
  location TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  duties TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'hiring' CHECK (status IN ('hiring','interest','closed')),
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
INSERT INTO vacancies_new (id,title,employment,location,summary,duties,status,sort,created_at,updated_at)
  SELECT id,title,employment,location,summary,duties,CASE status WHEN 'open' THEN 'hiring' ELSE 'closed' END,sort,created_at,updated_at FROM vacancies;
DROP TABLE vacancies;
ALTER TABLE vacancies_new RENAME TO vacancies;
