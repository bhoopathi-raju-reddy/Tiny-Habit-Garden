import type { GardenHabit } from "../logic/types.js";
import { isScheduledOn } from "./schedule.js";

export type ReminderSettings = {
  enabled: boolean;
  time: string;
  days: number[];
  quietFrom: string | null;
  quietUntil: string | null;
  snoozedUntil: string | null;
};

export function getNextReminderTime(
  habit: GardenHabit,
  now: Date,
  reminder: ReminderSettings,
): Date | null {
  if (!reminder.enabled) return null;
  if (reminder.snoozedUntil) {
    const snooze = new Date(reminder.snoozedUntil);
    if (!Number.isNaN(snooze.getTime()) && snooze > now) return snooze;
  }
  const match = /^(\d{2}:\d{2})$/.exec(reminder.time);
  if (!match) return null;
  const [hour, minute] = reminder.time.split(":").map(Number);
  for (let offset = 0; offset < 8; offset += 1) {
    const date = new Date(now);
    date.setHours(hour, minute, 0, 0);
    date.setDate(date.getDate() + offset);
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const dd = String(date.getDate()).padStart(2, "0");
    const dateString = `${yyyy}-${mm}-${dd}`;
    if (date < now) continue;
    if (!isScheduledOn(habit, dateString)) continue;
    if (habit.completions.includes(dateString)) continue;
    if (reminder.days.length > 0 && !reminder.days.includes(date.getDay())) continue;
    if (isInQuietHours(date, reminder)) continue;
    return date;
  }
  return null;
}

export function isInQuietHours(now: Date, reminder: ReminderSettings): boolean {
  if (!reminder.quietFrom || !reminder.quietUntil) return false;
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  if (reminder.quietFrom <= reminder.quietUntil) {
    return time >= reminder.quietFrom && time < reminder.quietUntil;
  }
  return time >= reminder.quietFrom || time < reminder.quietUntil;
}

export function snoozeReminder(reminder: ReminderSettings, now: Date, hours = 1): ReminderSettings {
  const snoozed = new Date(now);
  snoozed.setHours(snoozed.getHours() + hours);
  return { ...reminder, snoozedUntil: snoozed.toISOString() };
}
