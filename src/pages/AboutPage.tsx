import { Link } from "react-router-dom";
import { SITE_CONTENT } from "../content/siteContent";
import SiteFooter from "../components/SiteFooter";
import { IS_STATIC_MODE } from "../utils/buildMode";

export default function AboutPage() {
  return (
    <>
      <main className="full-page about-page" id="page-content" tabIndex={-1}>
        <header className="full-page-heading about-page-heading">
          <p className="eyebrow">{SITE_CONTENT.about.eyebrow}</p>
          <h1 id="page-title" tabIndex={-1}>
            {SITE_CONTENT.about.title}
          </h1>
        </header>

        <div className="about-layout">
          <section className="about-story panel" aria-label="About the project">
            <span className="about-story-icon" aria-hidden="true">
              🌱
            </span>
            {SITE_CONTENT.about.paragraphs.map((paragraph, index) => {
              const text =
                IS_STATIC_MODE && index === 1
                  ? "Your guest garden stays on this device. Accounts are coming soon."
                  : IS_STATIC_MODE && index === 2
                    ? "This static build keeps your garden on this device."
                    : paragraph;
              return <p key={text}>{text}</p>;
            })}
            <Link className="button button-primary" to="/app">
              Try the guest garden
            </Link>
          </section>

          <aside className="about-credit-card">
            <p className="eyebrow">{SITE_CONTENT.about.creditsHeading}</p>
            <h2>Art made for this garden</h2>
            <p>
              The plant illustrations are original inline SVG artwork created
              for Tiny Habit Garden. No third-party sprite packs are bundled.
            </p>
            <p>
              The garden background slots are ready for future artwork. Until
              then, the app uses its soft CSS scenery.
            </p>
            <Link className="more-info-link" to="/plants">
              Visit the plant gallery <span aria-hidden="true">→</span>
            </Link>
          </aside>
        </div>

        <section className="about-values" aria-label="Project principles">
          <article>
            <span aria-hidden="true">☁</span>
            <h2>Gentle by design</h2>
            <p>Missed days are a chance to rest and return, never a failure.</p>
          </article>
          <article>
            <span aria-hidden="true">🔒</span>
            <h2>Your garden, your choice</h2>
            <p>
              {IS_STATIC_MODE
                ? "Guest gardens stay on this device. Accounts are coming soon, and the savings rose never connects to a bank."
                : "Guest gardens stay on this device. Accounts are optional, and the savings rose never connects to a bank."}
            </p>
          </article>
          <article>
            <span aria-hidden="true">🌿</span>
            <h2>Small steps count</h2>
            <p>
              The garden celebrates the everyday check-ins that fit your own
              pace.
            </p>
          </article>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
