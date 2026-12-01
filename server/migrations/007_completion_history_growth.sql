UPDATE habits
SET growth_total = (
  SELECT count(*)
  FROM completions
  WHERE completions.habit_id = habits.id
    AND completions.user_id = habits.user_id
);
