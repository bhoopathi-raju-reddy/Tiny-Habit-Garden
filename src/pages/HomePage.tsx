import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import BackToTop from "../components/BackToTop";
import PlantPreviewDialog from "../components/PlantPreviewDialog";
import Plant from "../components/Plant";
import RevealOnScroll from "../components/RevealOnScroll";
import SiteFooter from "../components/SiteFooter";
import SavingsRose from "../components/SavingsRose";
import { SITE_CONTENT } from "../content/siteContent";
import {
  buildGrowthTimelineCopy,
  buildPageRuleCopy,
  getDailyTip,
  getPageRuleNumbers,
} from "../content/ruleCopy";
import { GARDEN_RULES, PLANT_SPECIES } from "../logic/constants";
import { getWeeklySummary } from "../logic/habits";
import type { GardenHabit } from "../logic/types";
import { IS_STATIC_MODE } from "../utils/buildMode";
import { getPlantGalleryStage } from "../utils/plantPreview";

type HomePageProps = {
  habits: GardenHabit[];
  today: string;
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

function makeSavingsPreview(today: string): GardenHabit {
  return {
    id: "home-savings-rose-preview",
    name: "A small daily saving",
    createdAt: `${today}T12:00:00.000Z`,
    completions: [],
    kind: "savings",
    dailyAmount: GARDEN_RULES.savings.defaultDailyAmount,
    slotIndex: 0,
    archivedAt: null,
    growthTotal: 0,
    difficulty: "easy",
    durationType: "ongoing",
    startDate: today,
    endDate: null,
    plantSpecies: GARDEN_RULES.species.defaultByDifficulty.easy,
    status: "active",
    goalText: null,
    goalNote: null,
    goalOutcome: null,
    goalOutcomeNote: null,
  };
}

function MoreInfo({ to }: { to: string }) {
  return (
    <Link className="more-info-link" to={to}>
      More info <span aria-hidden="true">→</span>
    </Link>
  );
}

function GardenWelcome() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (
      !SITE_CONTENT.flags.loadingScreenEnabled ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    try {
      if (window.sessionStorage.getItem("tiny-habit-garden:welcome-seen")) {
        return;
      }
      window.sessionStorage.setItem("tiny-habit-garden:welcome-seen", "true");
    } catch {
      return;
    }

    setVisible(true);
    const timer = window.setTimeout(
      () => setVisible(false),
      SITE_CONTENT.flags.loadingDurationMilliseconds,
    );
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " ") {
        setVisible(false);
      }
    }
    window.addEventListener("keydown", dismiss);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", dismiss);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className="garden-welcome" onClick={() => setVisible(false)}>
      <div className="garden-welcome-card" role="status" aria-live="polite">
        <span aria-hidden="true">🌱</span>
        <p>{SITE_CONTENT.home.loading.label}</p>
        <button
          className="text-button"
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            setVisible(false);
          }}
        >
          {SITE_CONTENT.home.loading.skipLabel}
        </button>
      </div>
    </div>
  );
}

export default function HomePage({ habits, today }: HomePageProps) {
  const [selectedSpecies, setSelectedSpecies] =
    useState<(typeof PLANT_SPECIES)[number]["id"] | null>(null);
  const previewTrigger = useRef<HTMLButtonElement | null>(null);
  const weeklySummary = getWeeklySummary(habits, today);
  const ruleNumbers = getPageRuleNumbers();
  const ruleCopy = buildPageRuleCopy(ruleNumbers);
  const timeline = buildGrowthTimelineCopy();
  const tips = SITE_CONTENT.home.tips;
  const dailyTip = getDailyTip(today, tips);
  const rowCount = GARDEN_RULES.rows.reduce(
    (total, row) => total + row.rowNumbers.length,
    0,
  );
  const savingsPreview = makeSavingsPreview(today);

  function closePlantPreview() {
    setSelectedSpecies(null);
  }

  const difficultyDetails = SITE_CONTENT.home.difficulties.cards.map((card) => {
    if (card.id === "easy") {
      return {
        ...card,
        description: `${card.description} Active spaces: ${ruleNumbers.activeHabitCaps.easy}.`,
        tags: [card.tags[0], `${ruleNumbers.activeHabitCaps.easy} active spaces`],
      };
    }
    if (card.id === "medium") {
      return {
        ...card,
        description: `${card.description} ${ruleCopy.mediumMinimum}`,
        tags: [
          card.tags[0],
          `${ruleNumbers.activeHabitCaps.medium} active spaces`,
        ],
      };
    }
    if (card.id === "hard") {
      return {
        ...card,
        description: `${card.description} ${ruleCopy.hardMinimum}`,
        tags: [
          card.tags[0],
          `${ruleNumbers.activeHabitCaps.hard} active spaces`,
        ],
      };
    }
    return {
      ...card,
      description: `${card.description} ${ruleCopy.savingsPetals}`,
      tags: [
        card.tags[0],
        `${ruleNumbers.activeHabitCaps.savings} active rose`,
      ],
    };
  });

  return (
    <>
      <GardenWelcome />
      <main className="home-page" id="page-content" tabIndex={-1}>
        <section className="home-hero" aria-labelledby="page-title">
          <div className="home-hero-copy">
            <p className="hero-eyebrow">{SITE_CONTENT.home.hero.eyebrow}</p>
            <h1 id="page-title" tabIndex={-1}>
              {SITE_CONTENT.home.hero.title}
            </h1>
            <p className="hero-description">
              {SITE_CONTENT.home.hero.description}
            </p>
            <div className="hero-actions">
              <Link className="button button-primary" to="/app">
                Start as a guest
              </Link>
              {IS_STATIC_MODE ? (
                <p className="accounts-coming-soon" role="note">
                  Accounts are coming soon.
                </p>
              ) : (
                <Link className="button button-soft" to="/signup">
                  Sign in / Create account
                </Link>
              )}
              <Link className="button button-quiet" to="/how-it-works">
                How it works
              </Link>
            </div>
            <p className="hero-note">{SITE_CONTENT.home.hero.guestNote}</p>
          </div>
          <div className="home-hero-art" aria-hidden="true">
            <span className="hero-sun" />
            <div className="hero-hills">
              <span className="hero-hill hero-hill-back" />
              <span className="hero-hill hero-hill-front" />
            </div>
            <Plant
              stage="Bloom"
              species={GARDEN_RULES.species.defaultByDifficulty.easy}
              health="healthy"
            />
          </div>
        </section>

        <RevealOnScroll>
          <section className="home-stat-grid" aria-label="Garden at a glance">
            <article className="home-stat-card">
              <span aria-hidden="true">☀</span>
              <div>
                <p>Today</p>
                <strong>{formatToday(today)}</strong>
              </div>
            </article>
            <article className="home-stat-card">
              <span aria-hidden="true">🌱</span>
              <div>
                <p>Your garden this week</p>
                <strong>
                  {weeklySummary.totalCompletions === 0
                    ? "A new garden is ready for its first check-in."
                    : `${weeklySummary.totalCompletions} ${
                        weeklySummary.totalCompletions === 1 ? "win" : "wins"
                      } gathered`}
                </strong>
              </div>
            </article>
            <article className="home-stat-card home-tip-card">
              <span aria-hidden="true">✦</span>
              <div>
                <p>Tip of the day</p>
                <strong>{dailyTip}</strong>
              </div>
            </article>
          </section>
        </RevealOnScroll>

        <RevealOnScroll>
          <section className="featured-habit-card">
            <div>
              <p className="eyebrow">A soft place to begin</p>
              <h2>{SITE_CONTENT.home.featured.title}</h2>
              <p>{SITE_CONTENT.home.featured.description}</p>
              <div className="home-tag-list">
                {SITE_CONTENT.home.featured.tags.map((tag) => (
                  <span className="home-tag" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            <Link className="button button-primary" to="/app">
              Plant a habit
            </Link>
          </section>
        </RevealOnScroll>
        <div className="home-section-more">
          <MoreInfo to="/how-it-works#getting-started" />
        </div>

        <section
          className="home-section"
          id="features"
          aria-labelledby="features-title"
        >
          <header className="home-section-heading">
            <p className="eyebrow">{SITE_CONTENT.home.features.eyebrow}</p>
            <h2 id="features-title">{SITE_CONTENT.home.features.title}</h2>
          </header>
          <RevealOnScroll>
            <div className="home-feature-grid">
              {SITE_CONTENT.home.features.cards.map((card) => (
                <article className="home-feature-card" key={card.title}>
                  <span aria-hidden="true">{card.icon}</span>
                  <h3>{card.title}</h3>
                  <ul>
                    {card.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </RevealOnScroll>
          <MoreInfo to="/how-it-works#growth" />
        </section>

        <section
          className="home-section"
          id="difficulties"
          aria-labelledby="difficulties-title"
        >
          <header className="home-section-heading">
            <p className="eyebrow">
              {SITE_CONTENT.home.difficulties.eyebrow}
            </p>
            <h2 id="difficulties-title">
              {SITE_CONTENT.home.difficulties.title}
            </h2>
          </header>
          <RevealOnScroll>
            <div className="difficulty-card-grid">
              {difficultyDetails.map((card) => (
                <article className="difficulty-card" key={card.id} tabIndex={0}>
                  <span className={`difficulty-card-icon difficulty-${card.id}`}>
                    {card.id === "easy"
                      ? "🌱"
                      : card.id === "medium"
                        ? "🌿"
                        : card.id === "hard"
                          ? "🌳"
                          : "🌹"}
                  </span>
                  <h3>{card.title}</h3>
                  <p>{card.description}</p>
                  <div className="home-tag-list">
                    {card.tags.map((tag) => (
                      <span className="home-tag" key={tag}>
                        {tag}
                      </span>
                    ))}
                  </div>
                  {card.id === "savings" && (
                    <span className="built-status">Available now</span>
                  )}
                </article>
              ))}
            </div>
          </RevealOnScroll>
          <MoreInfo to="/how-it-works#difficulties" />
        </section>

        <section
          className="home-section"
          id="growth"
          aria-labelledby="growth-title"
        >
          <header className="home-section-heading">
            <p className="eyebrow">{SITE_CONTENT.home.growth.eyebrow}</p>
            <h2 id="growth-title">{SITE_CONTENT.home.growth.title}</h2>
          </header>
          <RevealOnScroll>
            <ol className="growth-timeline">
              {timeline.map((item, index) => (
                <li key={item.stage}>
                  <span className="timeline-seed" aria-hidden="true">
                    {index === 0 ? "●" : index === 1 ? "✦" : "✿"}
                  </span>
                  <div>
                    <h3>{item.stage}</h3>
                    <p>{item.description}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="home-soft-note">{SITE_CONTENT.home.growth.treeNote}</p>
          </RevealOnScroll>
          <MoreInfo to="/how-it-works#growth" />
        </section>

        <section
          className="home-section"
          id="plants"
          aria-labelledby="plants-title"
        >
          <header className="home-section-heading home-section-heading-row">
            <div>
              <p className="eyebrow">
                {SITE_CONTENT.home.plantGallery.eyebrow}
              </p>
              <h2 id="plants-title">
                {SITE_CONTENT.home.plantGallery.title}
              </h2>
              <p>{SITE_CONTENT.home.plantGallery.description}</p>
            </div>
            <Link className="text-button" to="/plants">
              See all plants <span aria-hidden="true">→</span>
            </Link>
          </header>
          <RevealOnScroll>
            <div className="plant-gallery-preview">
              {PLANT_SPECIES.map((species) => (
                <button
                  className="plant-gallery-card"
                  key={species.id}
                  type="button"
                  aria-label={`Preview ${species.name}`}
                  onClick={(event) => {
                    previewTrigger.current = event.currentTarget;
                    setSelectedSpecies(species.id);
                  }}
                >
                  <Plant
                    stage={getPlantGalleryStage(species.difficulty)}
                    species={species.id}
                    health="healthy"
                  />
                  <span>{species.name}</span>
                  <small>{species.difficulty}</small>
                </button>
              ))}
            </div>
          </RevealOnScroll>
          <MoreInfo to="/plants" />
        </section>

        <section className="home-section" id="health" aria-labelledby="health-title">
          <header className="home-section-heading">
            <p className="eyebrow">{SITE_CONTENT.home.health.eyebrow}</p>
            <h2 id="health-title">{SITE_CONTENT.home.health.title}</h2>
          </header>
          <RevealOnScroll>
            <div className="health-state-grid">
              {SITE_CONTENT.home.health.states.map((state) => (
                <article
                  className={`health-state-card health-${state.name.toLowerCase()}`}
                  key={state.name}
                >
                  <span className="health-dot" aria-hidden="true" />
                  <div>
                    <h3>{state.name}</h3>
                    <p>{state.description}</p>
                  </div>
                </article>
              ))}
            </div>
            <p className="home-soft-note">{SITE_CONTENT.home.health.note}</p>
            <p className="home-soft-note">{ruleCopy.healthRecovery}</p>
          </RevealOnScroll>
          <MoreInfo to="/how-it-works#health" />
        </section>

        <section className="home-section" id="garden" aria-labelledby="garden-title">
          <header className="home-section-heading">
            <p className="eyebrow">{SITE_CONTENT.home.garden.eyebrow}</p>
            <h2 id="garden-title">{SITE_CONTENT.home.garden.title}</h2>
            <p>{SITE_CONTENT.home.garden.description}</p>
          </header>
          <RevealOnScroll>
            <div className="garden-rows-summary">
              <div className="garden-rows-illustration" aria-hidden="true">
                {GARDEN_RULES.rows.map((row) => (
                  <span
                    className={`garden-row-swatch garden-row-${row.kind}`}
                    key={row.kind}
                  />
                ))}
              </div>
              <div>
                <strong>{rowCount} garden rows</strong>
                <p>{ruleCopy.gardenCapacity}</p>
                <p>{ruleCopy.overallCapacity}</p>
                <p>{SITE_CONTENT.home.garden.memoryNote}</p>
              </div>
            </div>
          </RevealOnScroll>
          <MoreInfo to="/garden" />
        </section>

        <section className="home-section savings-home-section" id="savings" aria-labelledby="savings-title">
          <header className="home-section-heading">
            <p className="eyebrow">{SITE_CONTENT.home.savings.eyebrow}</p>
            <h2 id="savings-title">{SITE_CONTENT.home.savings.title}</h2>
          </header>
          <RevealOnScroll>
            <div className="savings-home-card">
              <SavingsRose habit={savingsPreview} today={today} />
              <div>
                <p>{SITE_CONTENT.home.savings.description}</p>
                <p>{ruleCopy.savingsPetals}</p>
                <p>{ruleCopy.savingsRecovery}</p>
                <p className="home-soft-note">
                  {SITE_CONTENT.home.savings.privacy}
                </p>
              </div>
            </div>
          </RevealOnScroll>
          <MoreInfo to="/how-it-works#savings" />
        </section>

        <section
          className="home-section"
          id="insights"
          aria-labelledby="insights-title"
        >
          <header className="home-section-heading">
            <p className="eyebrow">{SITE_CONTENT.home.insights.eyebrow}</p>
            <h2 id="insights-title">{SITE_CONTENT.home.insights.title}</h2>
          </header>
          <RevealOnScroll>
            <div className="insights-card-grid">
              {SITE_CONTENT.home.insights.cards.map((card) => {
                const isAccountCard = card.title === "Guest or account?";
                const title =
                  IS_STATIC_MODE && isAccountCard
                    ? "Accounts are coming soon"
                    : card.title;
                const description =
                  IS_STATIC_MODE && isAccountCard
                    ? "Your guest garden stays on this device."
                    : card.description;

                return (
                  <article className="insights-card" key={title}>
                    {"status" in card && (
                      <span className="coming-soon">{card.status}</span>
                    )}
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </article>
                );
              })}
            </div>
          </RevealOnScroll>
          <MoreInfo to="/about" />
        </section>

        <section className="home-section" id="faq" aria-labelledby="faq-title">
          <header className="home-section-heading">
            <p className="eyebrow">{SITE_CONTENT.home.faq.eyebrow}</p>
            <h2 id="faq-title">{SITE_CONTENT.home.faq.title}</h2>
          </header>
          <RevealOnScroll>
            <div className="faq-list">
              {SITE_CONTENT.home.faq.items.map((item, index) => (
                <details className="faq-item" key={item.question}>
                  <summary>{item.question}</summary>
                  <p>
                    {IS_STATIC_MODE &&
                    item.question === "Is my data private?"
                      ? "Your guest garden stays in this browser on this device."
                      : index === 0
                        ? `${item.answer} ${ruleCopy.streakGrace}`
                        : item.answer}
                  </p>
                </details>
              ))}
            </div>
          </RevealOnScroll>
          <MoreInfo to="/how-it-works" />
        </section>
      </main>
      <SiteFooter />
      <BackToTop />
      {selectedSpecies && (
        <PlantPreviewDialog
          speciesId={selectedSpecies}
          triggerRef={previewTrigger}
          onSpeciesChange={setSelectedSpecies}
          onClose={closePlantPreview}
        />
      )}
    </>
  );
}
