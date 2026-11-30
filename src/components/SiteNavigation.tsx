import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { SITE_CONTENT } from "../content/siteContent";
import {
  TransitionLink as Link,
  TransitionNavLink as NavLink,
} from "./TransitionLink";

type NavigationProps = {
  accountControl: ReactNode;
};

function PageLinks({ compact = false }: { compact?: boolean }) {
  return (
    <nav
      className={compact ? "dashboard-page-links" : "site-page-links"}
      aria-label="Main navigation"
    >
      {SITE_CONTENT.navigation.map((link) => {
        const end = "end" in link ? link.end : false;
        return (
          <NavLink
            key={link.to}
            to={link.to}
            end={end}
            className={({ isActive }) =>
              isActive ? "site-nav-link is-active" : "site-nav-link"
            }
          >
            {link.label}
          </NavLink>
        );
      })}
    </nav>
  );
}

export default function SiteNavigation({ accountControl }: NavigationProps) {
  const { pathname } = useLocation();

  return (
    <header className="site-header">
      <Link className="brand site-brand" to="/" aria-label="Tiny Habit Garden home">
        <span className="brand-mark" aria-hidden="true">
          🌱
        </span>
        <span>
          <span className="brand-name">{SITE_CONTENT.brand.name}</span>
          <span className="brand-note">{SITE_CONTENT.brand.note}</span>
        </span>
      </Link>
      <PageLinks />
      <details
        className={`site-pages-menu${pathname === "/" ? " site-home-sections-menu" : ""}`}
      >
        <summary>{pathname === "/" ? "Sections" : "Menu"}</summary>
        <div className="site-menu-content">
          <PageLinks compact />
          {pathname === "/" && (
            <nav className="site-home-menu-links" aria-label="Home sections">
              {SITE_CONTENT.home.anchors.map(({ href, label }) => (
                <a
                  key={href}
                  href={href}
                  onClick={(event) => {
                    event.preventDefault();
                    document.getElementById(href.slice(1))?.scrollIntoView();
                  }}
                >
                  {label}
                </a>
              ))}
            </nav>
          )}
        </div>
      </details>
      <div className="site-account-control">{accountControl}</div>
    </header>
  );
}

export function DashboardPagesMenu() {
  return (
    <details className="dashboard-pages-menu">
      <summary>Pages</summary>
      <PageLinks compact />
    </details>
  );
}
