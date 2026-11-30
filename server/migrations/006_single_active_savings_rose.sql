CREATE UNIQUE INDEX habits_single_active_savings_unique
  ON habits (user_id)
  WHERE status = 'active' AND kind = 'savings';
