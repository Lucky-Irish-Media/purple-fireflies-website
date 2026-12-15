-- Add per-day arrival time and location for Winter Food Drive volunteer days.
ALTER TABLE volunteer_days ADD COLUMN arrival_time TEXT;
ALTER TABLE volunteer_days ADD COLUMN location TEXT;
