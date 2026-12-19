-- Christmas Dinner donation responses (coming to the event or dropping off before).

CREATE TABLE IF NOT EXISTS christmas_dinner_donations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  timing TEXT NOT NULL CHECK (timing IN ('event', 'before')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_christmas_dinner_donations_email ON christmas_dinner_donations(email);
CREATE INDEX IF NOT EXISTS idx_christmas_dinner_donations_created ON christmas_dinner_donations(created_at DESC);
