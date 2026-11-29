import type { ReactNode } from "react";

type HeaderProps = {
  today: string;
  accountControl?: ReactNode;
};

function formatToday(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

export default function Header({ today, accountControl }: HeaderProps) {
  return (
    <header className="app-header">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          🌱
        </span>
        <span>
          <span className="brand-name">Tiny Habit Garden</span>
          <span className="brand-note">Little steps, lovely growth</span>
        </span>
      </div>
      <div className="header-right">
        <div className="header-note">
          <time dateTime={today}>{formatToday(today)}</time>
          <p>A little care goes a long way. Grow at your own pace.</p>
        </div>
        {accountControl}
      </div>
    </header>
  );
}
