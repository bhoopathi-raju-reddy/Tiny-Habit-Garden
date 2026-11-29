import { useEffect, useRef } from "react";

type GardenExtrasDialogProps = {
  open: boolean;
  onClose: () => void;
};

export default function GardenExtrasDialog({
  open,
  onClose,
}: GardenExtrasDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    function handleCancel(event: Event) {
      event.preventDefault();
      onClose();
    }

    dialog.addEventListener("cancel", handleCancel);
    return () => dialog.removeEventListener("cancel", handleCancel);
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      id="garden-extras-dialog"
      className="garden-extras-dialog"
      aria-labelledby="garden-extras-title"
      aria-describedby="garden-extras-description"
      onClose={onClose}
    >
      <div className="garden-extras-heading">
        <div>
          <p className="eyebrow">A little more to look forward to</p>
          <h2 id="garden-extras-title">Garden extras</h2>
        </div>
        <button
          className="icon-button"
          type="button"
          onClick={onClose}
          aria-label="Close garden extras"
        >
          Close
        </button>
      </div>
      <p id="garden-extras-description">
        We’re tending a few new ways to make your garden feel like yours.
      </p>
      <div className="garden-extras-grid">
        <article className="garden-extra-card">
          <span className="garden-extra-icon" aria-hidden="true">
            🌤️
          </span>
          <div>
            <h3>Seasonal garden scenes</h3>
            <p>A fresh little setting for every season.</p>
          </div>
          <span className="coming-soon-tag">Coming soon</span>
        </article>
        <article className="garden-extra-card">
          <span className="garden-extra-icon" aria-hidden="true">
            📖
          </span>
          <div>
            <h3>Garden journal</h3>
            <p>Keep small notes about how your habits feel.</p>
          </div>
          <span className="coming-soon-tag">Coming soon</span>
        </article>
      </div>
    </dialog>
  );
}
