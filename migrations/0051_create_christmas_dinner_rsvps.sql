-- Christmas Dinner RSVPs for the Winter Food Drive.

CREATE TABLE IF NOT EXISTS christmas_dinner_rsvps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  adults INTEGER NOT NULL DEFAULT 1,
  children INTEGER NOT NULL DEFAULT 0,
  bringing_donations INTEGER NOT NULL DEFAULT 0 CHECK (bringing_donations IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_christmas_dinner_rsvps_email ON christmas_dinner_rsvps(email);
CREATE INDEX IF NOT EXISTS idx_christmas_dinner_rsvps_created ON christmas_dinner_rsvps(created_at DESC);
