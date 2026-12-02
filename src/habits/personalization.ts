export const HABIT_CATEGORY_OPTIONS = [
  "Health",
  "Study",
  "Movement",
  "Rest",
  "Other",
] as const;

export const HABIT_COLORS = [
  "#6B8F71",
  "#8A7AAF",
  "#B56B62",
  "#B18A45",
  "#4F7FA6",
  "#7A7F51",
] as const;

export function sanitizePlainText(value: string, maximumLength: number): string {
  return value
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maximumLength);
}

export function validateCategory(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const sanitized = sanitizePlainText(value, 20);
  return sanitized || null;
}

export function validateHabitColor(value: unknown): string | null {
  return typeof value === "string" && HABIT_COLORS.includes(value as (typeof HABIT_COLORS)[number])
    ? value
    : null;
}
