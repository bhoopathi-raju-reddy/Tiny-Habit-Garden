import { useEffect, useRef } from "react";
import { GARDEN_RULES, PLANT_SPECIES } from "../logic/constants";
import type { GrowthStage, PlantSpeciesId } from "../logic/types";
import type { RefObject } from "react";
import Plant from "./Plant";

type PlantPreviewDialogProps = {
  speciesId: PlantSpeciesId;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
};

function getPreviewStages(
  difficulty: (typeof PLANT_SPECIES)[number]["difficulty"],
): { stage: GrowthStage; milestone: string }[] {
  if (difficulty === "hard") {
    return [
      {
        stage: "Seed",
        milestone: "A new beginning",
      },
      ...GARDEN_RULES.growth.timedProgressStages.hard.map((entry) => ({
        stage: entry.stage,
        milestone: `${entry.thresholdPercent}% of the goal`,
      })),
      {
        stage: "Big tree",
        milestone: "Goal reached",
      },
    ];
  }

  return GARDEN_RULES.growth.ongoingCompletionStages[difficulty].map(
    (entry) => ({
      stage: entry.stage,
      milestone:
        entry.completions === 0
          ? "A new beginning"
          : `${entry.completions} check-ins`,
    }),
  );
}

export default function PlantPreviewDialog({
  speciesId,
  triggerRef,
  onClose,
}: PlantPreviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const species = PLANT_SPECIES.find((plant) => plant.id === speciesId);
  const stages = species ? getPreviewStages(species.difficulty) : [];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  if (!species) return null;

  function closePreview() {
    if (dialogRef.current?.open) dialogRef.current.close();
    onClose();
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closePreview();
    }
  }

  return (
    <dialog
      className="plant-preview-dialog"
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby="plant-preview-title"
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
          <div>
            <p className="eyebrow">{species.difficulty} plant</p>
            <h2 id="plant-preview-title">{species.name}</h2>
          </div>
          <button
            className="button button-soft"
            type="button"
            onClick={closePreview}
          >
            Close preview
          </button>
        </header>
        <p>{species.name} grows through its stages as the habit takes root.</p>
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
      </div>
    </dialog>
  );
}
