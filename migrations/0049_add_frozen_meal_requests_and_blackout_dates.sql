-- 0049_add_frozen_meal_requests_and_blackout_dates.sql
-- Frozen meal requests, admin-managed frozen service weeks, hot-meal blackout
-- dates, and a meal_kind discriminator on scheduled meal signups.

ALTER TABLE meal_signups
  ADD COLUMN meal_kind TEXT NOT NULL DEFAULT 'hot' CHECK (meal_kind IN ('hot', 'frozen'));

CREATE TABLE IF NOT EXISTS frozen_service_weeks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL,
  week_start TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 100 CHECK (capacity > 0),
  is_open INTEGER NOT NULL DEFAULT 1 CHECK (is_open IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS frozen_meal_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  participant_id INTEGER NOT NULL REFERENCES participants(id),
  week_id INTEGER NOT NULL REFERENCES frozen_service_weeks(id),
  plate_quantity INTEGER NOT NULL CHECK (plate_quantity >= 1),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'scheduled', 'cancelled')),
  meal_signup_id INTEGER REFERENCES meal_signups(id),
  comments TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  assigned_at TEXT
);

-- One active (pending or scheduled) request per participant per week.
-- Cancelled requests do not block a new request.
CREATE UNIQUE INDEX IF NOT EXISTS idx_frozen_meal_requests_active_unique
  ON frozen_meal_requests(participant_id, week_id)
  WHERE status != 'cancelled';

CREATE INDEX IF NOT EXISTS idx_frozen_meal_requests_week ON frozen_meal_requests(week_id);
CREATE INDEX IF NOT EXISTS idx_frozen_meal_requests_participant ON frozen_meal_requests(participant_id);
CREATE INDEX IF NOT EXISTS idx_frozen_meal_requests_status ON frozen_meal_requests(status);
CREATE INDEX IF NOT EXISTS idx_frozen_meal_requests_signup ON frozen_meal_requests(meal_signup_id);

CREATE TABLE IF NOT EXISTS blackout_delivery_dates (
  delivery_date TEXT PRIMARY KEY,
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO blackout_delivery_dates (delivery_date, reason) VALUES
  ('2026-12-23', 'Holiday week'),
  ('2026-12-24', 'Holiday week'),
  ('2026-12-30', 'Holiday week'),
  ('2026-12-31', 'Holiday week');

-- Deleting a linked meal_signups row marks its frozen request cancelled and
-- clears the link. The app layer also performs this explicitly; the trigger
-- covers direct SQL deletions as well.
CREATE TRIGGER IF NOT EXISTS trg_meal_signup_delete_cancels_frozen_request
AFTER DELETE ON meal_signups
BEGIN
  UPDATE frozen_meal_requests
  SET status = 'cancelled', meal_signup_id = NULL
  WHERE meal_signup_id = OLD.id;
END;
