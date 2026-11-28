type EmptyStateProps = {
  onPlantFirstHabit: () => void;
  onTryExamples: () => void;
};

export default function EmptyState({
  onPlantFirstHabit,
  onTryExamples,
}: EmptyStateProps) {
  return (
    <section className="empty-state" aria-labelledby="empty-title">
      <div className="empty-art" aria-hidden="true">
        <span>☀</span>
        <span className="empty-seed">●</span>
      </div>
      <p className="eyebrow">A fresh little patch of earth</p>
      <h1 id="empty-title">Your garden is ready to grow</h1>
      <p className="empty-copy">
        Choose one small thing you&apos;d like to do more often. Every plant
        starts as a seed, and there&apos;s no rush.
      </p>
      <div className="empty-actions">
        <button
          className="button button-primary"
          type="button"
          onClick={onPlantFirstHabit}
        >
          Plant your first habit
        </button>
        <button
          className="button button-soft"
          type="button"
          onClick={onTryExamples}
        >
          Try example habits
        </button>
      </div>
    </section>
  );
}
