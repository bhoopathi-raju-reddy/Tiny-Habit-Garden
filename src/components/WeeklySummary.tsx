import { getWeeklySummary } from "../logic/habits";
import type { Habit } from "../logic/types";

type WeeklySummaryProps = {
  habits: Habit[];
  today: string;
};

function formatWeekday(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(
    new Date(year, month - 1, day),
  );
}

export default function WeeklySummary({
  habits,
  today,
}: WeeklySummaryProps) {
  const summary = getWeeklySummary(habits, today);
  const highestCount = Math.max(
    1,
    ...summary.days.map((day) => day.completionCount),
  );
  const weeklyMessage =
    summary.totalCompletions === 0
      ? "Every seed starts small. Your next tiny win is welcome anytime."
      : `You gathered ${summary.totalCompletions} little ${
          summary.totalCompletions === 1 ? "win" : "wins"
        } over the last 7 days. Lovely progress!`;

  return (
    <section className="panel weekly-panel" aria-labelledby="weekly-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Small wins add up</p>
          <h2 id="weekly-title">Last 7 days</h2>
        </div>
        <span
          className="weekly-total"
          aria-label={`${summary.totalCompletions} completions over the last 7 days`}
        >
          <strong>{summary.totalCompletions}</strong>
          <span>wins</span>
        </span>
      </div>
      <div className="weekly-chart" aria-label="Completions for the last seven days">
        {summary.days.map((day) => {
          const height =
            day.completionCount === 0
              ? 8
              : Math.max(18, (day.completionCount / highestCount) * 100);

          return (
            <div className="weekly-day" key={day.date}>
              <span className="weekly-count">{day.completionCount || ""}</span>
              <div className="weekly-bar-track">
                <div
                  className={`weekly-bar${day.completionCount ? " has-wins" : ""}`}
                  style={{ height: `${height}%` }}
                  aria-hidden="true"
                />
              </div>
              <span className="weekly-label">{formatWeekday(day.date)}</span>
              <span className="sr-only">
                {day.date}: {day.completionCount}{" "}
                {day.completionCount === 1 ? "completion" : "completions"}
              </span>
            </div>
          );
        })}
      </div>
      <p className="weekly-message">{weeklyMessage}</p>
    </section>
  );
}
