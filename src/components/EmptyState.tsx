type EmptyStateProps = {
  onPlantFirstHabit: () => void;
  onTryExamples: () => void;
};

export default function EmptyState({
  onPlantFirstHabit,
  onTryExamples,
}: EmptyStateProps) {
  return (
    <section
      className="empty-state"
      role="status"
      aria-labelledby="empty-title"
    >
      <div className="empty-art" aria-hidden="true">
        <span className="empty-sprout">🌱</span>
      </div>
      <h2 id="empty-title">No habits yet</h2>
      <p className="empty-copy">
        Plant your first tiny habit and watch it grow.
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
