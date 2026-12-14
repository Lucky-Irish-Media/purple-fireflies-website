-- 0048_create_volunteer_interest_signups.sql
-- General volunteer interest signups from the Get Involved page (/contact).

CREATE TABLE IF NOT EXISTS volunteer_interest_signups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  interests TEXT NOT NULL,
  time_commitment TEXT NOT NULL,
  comments TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'matched')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_volunteer_interest_signups_status ON volunteer_interest_signups(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_volunteer_interest_signups_email ON volunteer_interest_signups(email);
CREATE INDEX IF NOT EXISTS idx_volunteer_interest_signups_created ON volunteer_interest_signups(created_at DESC);
