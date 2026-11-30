ALTER TABLE habits
  ADD COLUMN kind TEXT NOT NULL DEFAULT 'habit'
  CHECK (kind IN ('habit', 'savings'));

ALTER TABLE habits
  ADD COLUMN daily_amount INTEGER NOT NULL DEFAULT 10
  CHECK (daily_amount > 0);

ALTER TABLE habits
  ADD COLUMN slot_index INTEGER
  CHECK (slot_index IS NULL OR slot_index >= 0);

ALTER TABLE habits
  ADD COLUMN archived_at TEXT;

WITH numbered_habits AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY user_id, difficulty
      ORDER BY created_at, id
    ) - 1 AS assigned_slot
  FROM habits
  WHERE status = 'active'
)
UPDATE habits
SET slot_index = (
  SELECT assigned_slot
  FROM numbered_habits
  WHERE numbered_habits.id = habits.id
)
WHERE id IN (SELECT id FROM numbered_habits);

CREATE UNIQUE INDEX habits_active_slot_unique
  ON habits (user_id, kind, difficulty, slot_index)
  WHERE status = 'active' AND slot_index IS NOT NULL;
