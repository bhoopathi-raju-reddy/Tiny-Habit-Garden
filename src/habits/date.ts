export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1000 || year > 9999) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function dateToDayNumber(value: string): number | null {
  if (!isIsoDate(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

export function dayNumberToDate(dayNumber: number): string {
  const date = new Date(dayNumber * 86_400_000);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftLocalDate(value: string, days: number): string {
  const dayNumber = dateToDayNumber(value);
  return dayNumber === null ? value : dayNumberToDate(dayNumber + days);
}

export function compareLocalDates(left: string, right: string): number {
  const leftDay = dateToDayNumber(left);
  const rightDay = dateToDayNumber(right);
  if (leftDay === null || rightDay === null) return 0;
  return leftDay - rightDay;
}

export function getDateRange(startDate: string, endDate: string): string[] {
  const start = dateToDayNumber(startDate);
  const end = dateToDayNumber(endDate);
  if (start === null || end === null || end < start) return [];
  const dates: string[] = [];
  for (let day = start; day <= end; day += 1) dates.push(dayNumberToDate(day));
  return dates;
}

export function getWeekday(value: string): number {
  const dayNumber = dateToDayNumber(value);
  return dayNumber === null
    ? -1
    : new Date(dayNumber * 86_400_000).getUTCDay();
}
