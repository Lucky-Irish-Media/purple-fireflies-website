-- Christmas Dinner donations for people not attending: pickup request or meet up.
-- Replaces the event/before timing column with method + optional pickup address.

CREATE TABLE IF NOT EXISTS christmas_dinner_donations_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('pickup', 'meetup')),
  address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO christmas_dinner_donations_new (id, email, method, address, created_at)
SELECT
  id,
  email,
  CASE WHEN timing = 'before' THEN 'pickup' ELSE 'meetup' END,
  NULL,
  created_at
FROM christmas_dinner_donations;

DROP TABLE christmas_dinner_donations;

ALTER TABLE christmas_dinner_donations_new RENAME TO christmas_dinner_donations;

CREATE INDEX IF NOT EXISTS idx_christmas_dinner_donations_email ON christmas_dinner_donations(email);
CREATE INDEX IF NOT EXISTS idx_christmas_dinner_donations_created ON christmas_dinner_donations(created_at DESC);
