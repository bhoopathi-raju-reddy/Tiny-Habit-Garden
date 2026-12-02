import { SITE_CONTENT } from "../content/siteContent";
import { TransitionLink as Link } from "./TransitionLink";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div>
        <strong>{SITE_CONTENT.brand.name}</strong>
        {(SITE_CONTENT.creatorCredit.name ||
          SITE_CONTENT.creatorCredit.role) && (
          <p>
            {SITE_CONTENT.creatorCredit.name
              ? `Created by ${SITE_CONTENT.creatorCredit.name}`
              : SITE_CONTENT.creatorCredit.role}
            {SITE_CONTENT.creatorCredit.name &&
              SITE_CONTENT.creatorCredit.role &&
              ` — ${SITE_CONTENT.creatorCredit.role}`}
          </p>
        )}
        {SITE_CONTENT.creatorCredit.backgroundArtist && (
          <p>Art: {SITE_CONTENT.creatorCredit.backgroundArtist}</p>
        )}
      </div>
      <nav aria-label="Footer navigation">
        <Link to="/how-it-works">How it works</Link>
        <Link to="/plants">Plants</Link>
        <Link to="/habits">Habits & data</Link>
        <Link to="/about">About</Link>
      </nav>
    </footer>
  );
}
