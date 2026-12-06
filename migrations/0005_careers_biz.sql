-- Careers for more than one business (Londis Bath Lane, Western Local)
ALTER TABLE vacancies ADD COLUMN biz TEXT NOT NULL DEFAULT 'londis';
ALTER TABLE candidates ADD COLUMN biz TEXT NOT NULL DEFAULT 'londis';
CREATE INDEX IF NOT EXISTS candidates_biz ON candidates(biz, created_at);
