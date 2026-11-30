import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, RefObject } from "react";
import { PLANT_FACTS } from "../content/plantFacts";
import { PLANT_PHOTOS } from "../content/plantPhotos";
import { PLANT_SPECIES } from "../logic/constants";
import type { PlantSpeciesId } from "../logic/types";
import {
  getAdjacentPlantSpeciesId,
  getPlantGalleryStage,
  getPlantPreviewStages,
} from "../utils/plantPreview";
import Plant from "./Plant";

type PlantPreviewDialogProps = {
  speciesId: PlantSpeciesId;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onSpeciesChange: (speciesId: PlantSpeciesId) => void;
  onClose: () => void;
};

export default function PlantPreviewDialog({
  speciesId,
  triggerRef,
  onSpeciesChange,
  onClose,
}: PlantPreviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const species = PLANT_SPECIES.find((plant) => plant.id === speciesId);
  const facts = PLANT_FACTS[speciesId];
  const photo = PLANT_PHOTOS[speciesId];
  const stages = species ? getPlantPreviewStages(species.difficulty) : [];
  const previousSpecies = PLANT_SPECIES.find(
    (plant) => plant.id === getAdjacentPlantSpeciesId(speciesId, -1),
  );
  const nextSpecies = PLANT_SPECIES.find(
    (plant) => plant.id === getAdjacentPlantSpeciesId(speciesId, 1),
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    setPhotoFailed(false);
  }, [speciesId]);

  if (!species) return null;

  function closePreview() {
    if (dialogRef.current?.open) dialogRef.current.close();
    onClose();
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closePreview();
      return;
    }

    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }

      event.preventDefault();
      onSpeciesChange(
        getAdjacentPlantSpeciesId(speciesId, event.key === "ArrowLeft" ? -1 : 1),
      );
    }
  }

  return (
    <dialog
      className="plant-preview-dialog"
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby="plant-preview-title"
      aria-describedby="plant-preview-description"
      onKeyDown={handleKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        closePreview();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closePreview();
      }}
    >
      <div className="plant-preview-content">
        <header className="plant-preview-heading">
          <div className="plant-preview-title-block">
            <p className="eyebrow">{species.difficulty} plant</p>
            <h2 id="plant-preview-title">{facts.commonName}</h2>
          </div>
          <div className="plant-preview-controls">
            <nav className="plant-preview-navigation" aria-label="Plant previews">
              <button
                className="button button-soft"
                type="button"
                aria-label={`Previous plant: ${previousSpecies?.name}`}
                onClick={() =>
                  onSpeciesChange(getAdjacentPlantSpeciesId(speciesId, -1))
                }
              >
                Previous
              </button>
              <button
                className="button button-soft"
                type="button"
                aria-label={`Next plant: ${nextSpecies?.name}`}
                onClick={() =>
                  onSpeciesChange(getAdjacentPlantSpeciesId(speciesId, 1))
                }
              >
                Next
              </button>
            </nav>
            <button
              className="button button-soft"
              type="button"
              onClick={closePreview}
            >
              Close preview
            </button>
          </div>
        </header>

        <div className="plant-preview-layout">
          <aside className="plant-preview-quick-facts" aria-label="Quick facts">
            <figure className="plant-preview-photo">
              {photo && !photoFailed ? (
                <>
                  <img
                    src={`${import.meta.env.BASE_URL}${photo.path}`}
                    alt={photo.alt}
                    width={photo.width}
                    height={photo.height}
                    loading="lazy"
                    decoding="async"
                    onError={() => setPhotoFailed(true)}
                  />
                  <figcaption className="plant-preview-photo-credit">
                    Photo: {photo.author},{" "}
                    <a href={photo.licenseUrl} target="_blank" rel="noreferrer">
                      {photo.license}
                    </a>
                  </figcaption>
                </>
              ) : (
                <div className="plant-preview-photo-fallback">
                  <Plant
                    stage={getPlantGalleryStage(species.difficulty)}
                    species={species.id}
                    health="healthy"
                  />
                  <span>{facts.commonName}</span>
                </div>
              )}
            </figure>

            <dl className="plant-preview-quick-list">
              <div>
                <dt>Scientific name</dt>
                <dd>
                  <i>{facts.scientificName}</i>
                </dd>
              </div>
              <div>
                <dt>Family or type</dt>
                <dd>{facts.familyOrType}</dd>
              </div>
              <div>
                <dt>Originally grows</dt>
                <dd>{facts.origin}</dd>
              </div>
            </dl>
          </aside>

          <section className="plant-preview-details">
            <p id="plant-preview-description">{facts.description}</p>
            <p className="plant-preview-difficulty">
              <span>{species.difficulty}</span> habit level
            </p>

            <section aria-labelledby="plant-preview-facts-title">
              <h3 id="plant-preview-facts-title">Did you know?</h3>
              <ul className="plant-preview-facts">
                {facts.didYouKnow.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="plant-preview-care-title">
              <h3 id="plant-preview-care-title">Care and growing</h3>
              <dl className="plant-preview-care">
                <div>
                  <dt>Sun</dt>
                  <dd>{facts.care.sun}</dd>
                </div>
                <div>
                  <dt>Water</dt>
                  <dd>{facts.care.water}</dd>
                </div>
                <div>
                  <dt>Time to mature</dt>
                  <dd>{facts.care.maturity}</dd>
                </div>
              </dl>
            </section>

            <p className="plant-preview-fit">
              <strong>Why it fits this habit level</strong>
              <span>{facts.habitFit}</span>
            </p>

            <section aria-labelledby="plant-preview-stages-title">
              <h3 id="plant-preview-stages-title">Growth stages</h3>
              <div className="plant-preview-stages">
                {stages.map(({ stage, milestone }) => (
                  <article key={stage}>
                    <Plant
                      stage={stage}
                      species={species.id}
                      health="healthy"
                    />
                    <strong>{stage}</strong>
                    <span>{milestone}</span>
                  </article>
                ))}
              </div>
            </section>
          </section>
        </div>
      </div>
    </dialog>
  );
}
