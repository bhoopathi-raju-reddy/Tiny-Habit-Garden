ALTER TABLE habits
  ADD COLUMN difficulty TEXT NOT NULL DEFAULT 'easy'
  CHECK (difficulty IN ('easy', 'medium', 'hard'));

ALTER TABLE habits
  ADD COLUMN duration_type TEXT NOT NULL DEFAULT 'ongoing'
  CHECK (duration_type IN ('ongoing', 'time_limited'));

ALTER TABLE habits
  ADD COLUMN start_date TEXT NOT NULL DEFAULT '1970-01-01'
  CHECK (start_date GLOB '????-??-??');

ALTER TABLE habits
  ADD COLUMN end_date TEXT
  CHECK (end_date IS NULL OR end_date GLOB '????-??-??');

ALTER TABLE habits
  ADD COLUMN plant_species TEXT NOT NULL DEFAULT 'tulsi';

ALTER TABLE habits
  ADD COLUMN status TEXT NOT NULL DEFAULT 'active'
  CHECK (status IN ('active', 'completed', 'withered'));

ALTER TABLE habits
  ADD COLUMN goal_text TEXT;

ALTER TABLE habits
  ADD COLUMN goal_outcome TEXT
  CHECK (goal_outcome IS NULL OR goal_outcome IN ('pending', 'reached', 'not_reached'));

ALTER TABLE habits
  ADD COLUMN goal_outcome_note TEXT;

ALTER TABLE completions ADD COLUMN note TEXT;

UPDATE habits
SET start_date = substr(created_at, 1, 10);
