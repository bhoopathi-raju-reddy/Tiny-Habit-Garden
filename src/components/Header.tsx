import type { ReactNode } from "react";
import { SITE_CONTENT } from "../content/siteContent";
import { TransitionLink as Link } from "./TransitionLink";

type HeaderProps = {
  today: string;
  accountControl?: ReactNode;
  navigationControl?: ReactNode;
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

export default function Header({
  today,
  accountControl,
  navigationControl,
}: HeaderProps) {
  return (
    <header className="app-header">
      <Link className="brand" to="/" aria-label="Tiny Habit Garden home">
        <span className="brand-mark" aria-hidden="true">
          🌱
        </span>
        <span>
          <span className="brand-name">{SITE_CONTENT.brand.name}</span>
          <span className="brand-note">{SITE_CONTENT.brand.note}</span>
        </span>
      </Link>
      {navigationControl}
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
