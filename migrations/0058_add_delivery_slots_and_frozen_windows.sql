-- Driver availability can cover specific delivery slots: the fixed hot-meal
-- run on Wed/Thu, or a frozen-meal morning/afternoon run on any day.
-- Existing driver rows keep covering the whole date via 'any'.
ALTER TABLE driver_volunteers
  ADD COLUMN delivery_slot TEXT NOT NULL DEFAULT 'any'
  CHECK (delivery_slot IN ('any', 'hot', 'frozen_morning', 'frozen_afternoon'));

-- Frozen meal signups are scheduled by an admin into a morning or afternoon
-- delivery window. Hot meal signups leave this NULL because their time is
-- fixed by the Wed/Thu schedule.
ALTER TABLE meal_signups
  ADD COLUMN delivery_window TEXT
  CHECK (delivery_window IS NULL OR delivery_window IN ('morning', 'afternoon'));
