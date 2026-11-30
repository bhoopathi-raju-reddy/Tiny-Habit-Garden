import { Link } from "react-router-dom";
import { SITE_CONTENT } from "../content/siteContent";
import {
  buildGrowthTimelineCopy,
  buildPageRuleCopy,
  getPageRuleNumbers,
} from "../content/ruleCopy";
import { GARDEN_RULES } from "../logic/constants";
import SiteFooter from "../components/SiteFooter";
import { IS_STATIC_MODE } from "../utils/buildMode";

function getSectionDetails(id: string): string[] {
  const rules = getPageRuleNumbers();
  const copy = buildPageRuleCopy(rules);

  switch (id) {
    case "difficulties":
      return [copy.gardenCapacity, copy.overallCapacity];
    case "growth":
      return buildGrowthTimelineCopy().map(
        ({ stage, completionCount }) =>
          `${stage}: ${completionCount} ${
            completionCount === 1 ? "check-in" : "check-ins"
          } on the Easy ongoing path.`,
      );
    case "health":
      return [
        copy.healthRecovery,
        ...copy.healthThresholds.map(({ difficulty, text }) =>
          `${difficulty}: ${text}`,
        ),
      ];
    case "time-limited":
      return [copy.mediumMinimum, copy.hardMinimum];
    case "garden-rows":
      return [
        `${GARDEN_RULES.rows.reduce(
          (total, row) => total + row.rowNumbers.length,
          0,
        )} layered rows keep places organized by plan.`,
        copy.overallCapacity,
      ];
    case "savings":
      return [copy.savingsPetals, copy.savingsRecovery];
    case "guest-account":
      return [
        IS_STATIC_MODE
          ? "Accounts are coming soon. Guest gardens stay on this device."
          : "Guest gardens are stored on this device. Optional accounts can sync after email verification.",
      ];
    default:
      return [];
  }
}

export default function HowItWorksPage() {
  return (
    <>
      <main className="full-page guide-page" id="page-content" tabIndex={-1}>
        <header className="full-page-heading guide-page-heading">
          <p className="eyebrow">{SITE_CONTENT.howItWorks.eyebrow}</p>
          <h1 id="page-title" tabIndex={-1}>
            {SITE_CONTENT.howItWorks.title}
          </h1>
          <p>{SITE_CONTENT.howItWorks.intro}</p>
          <div className="guide-actions">
            <Link className="button button-primary" to="/app">
              Start with a small habit
            </Link>
            <Link className="button button-soft" to="/garden">
              Explore the garden
            </Link>
            <Link className="button button-quiet" to="/plants">
              Meet the plants
            </Link>
          </div>
        </header>

        <nav className="guide-index" aria-label="Guide sections">
          {SITE_CONTENT.howItWorks.sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              onClick={(event) => {
                event.preventDefault();
                document.getElementById(section.id)?.scrollIntoView();
              }}
            >
              {section.title}
            </a>
          ))}
        </nav>

        <div className="guide-section-list">
          {SITE_CONTENT.howItWorks.sections.map((section, index) => {
            const details = getSectionDetails(section.id);
            return (
              <section
                className="guide-section"
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-title`}
              >
                <span className="guide-section-number" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h2 id={`${section.id}-title`}>{section.title}</h2>
                  <p>
                    {IS_STATIC_MODE && section.id === "guest-account"
                      ? "Guest data stays on this device. Accounts are coming soon."
                      : section.body}
                  </p>
                  {details.length > 0 && (
                    <ul>
                      {details.map((detail) => (
                        <li key={detail}>{detail}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
