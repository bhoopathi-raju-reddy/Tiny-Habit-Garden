import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import PlantPreviewDialog from "../components/PlantPreviewDialog";
import Plant from "../components/Plant";
import { SITE_CONTENT } from "../content/siteContent";
import { PLANT_SPECIES } from "../logic/constants";
import type { GrowthStage, PlantSpeciesId } from "../logic/types";
import SiteFooter from "../components/SiteFooter";

type DifficultyFilter = "all" | "easy" | "medium" | "hard";

const FILTERS: { value: DifficultyFilter; label: string }[] = [
  { value: "all", label: "All plants" },
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

function getGalleryStage(
  difficulty: (typeof PLANT_SPECIES)[number]["difficulty"],
): GrowthStage {
  if (difficulty === "hard") return "Big tree";
  if (difficulty === "medium") return "Small tree";
  return "Bloom";
}

export default function PlantsPage() {
  const [filter, setFilter] = useState<DifficultyFilter>("all");
  const [selectedSpecies, setSelectedSpecies] =
    useState<PlantSpeciesId | null>(null);
  const previewTrigger = useRef<HTMLButtonElement | null>(null);
  const plants = PLANT_SPECIES.filter(
    (species) => filter === "all" || species.difficulty === filter,
  );

  return (
    <>
      <main className="full-page plants-page" id="page-content" tabIndex={-1}>
        <header className="full-page-heading plants-page-heading">
          <div>
            <p className="eyebrow">A place for every plant</p>
            <h1 id="page-title" tabIndex={-1}>
              Meet the plants in your garden
            </h1>
            <p>
              Every species has its own colors and character. Choose one to
              explore its growing stages.
            </p>
          </div>
          <Link className="button button-primary" to="/app">
            Plant a habit
          </Link>
        </header>

        <section className="plant-gallery-panel" aria-label="Plant species">
          <div className="plant-gallery-toolbar">
            <p aria-live="polite">
              Showing <strong>{plants.length}</strong>{" "}
              {plants.length === 1 ? "plant" : "plants"}
            </p>
            <label>
              <span>Filter by difficulty</span>
              <select
                value={filter}
                onChange={(event) =>
                  setFilter(event.target.value as DifficultyFilter)
                }
              >
                {FILTERS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="plant-gallery-full">
            {plants.map((species) => (
              <button
                className="plant-gallery-detail"
                key={species.id}
                type="button"
                aria-label={`Preview ${species.name} growth stages`}
                onClick={(event) => {
                  previewTrigger.current = event.currentTarget;
                  setSelectedSpecies(species.id);
                }}
              >
                <span className="plant-gallery-detail-art">
                  <Plant
                    stage={getGalleryStage(species.difficulty)}
                    species={species.id}
                    health="healthy"
                  />
                </span>
                <span className="plant-gallery-detail-copy">
                  <strong>{species.name}</strong>
                  <span>{SITE_CONTENT.plantDescriptions[species.id]}</span>
                  <small>{species.difficulty}</small>
                </span>
                <span className="plant-gallery-detail-arrow" aria-hidden="true">
                  →
                </span>
              </button>
            ))}
          </div>
          <p className="plant-gallery-note">
            Plant art is drawn in the app. It is decorative; your check-ins and
            growth rules stay the same for every species.
          </p>
        </section>
      </main>
      <SiteFooter />
      {selectedSpecies && (
        <PlantPreviewDialog
          speciesId={selectedSpecies}
          triggerRef={previewTrigger}
          onClose={() => setSelectedSpecies(null)}
        />
      )}
    </>
  );
}
