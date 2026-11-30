import { useEffect, useRef, type ReactNode } from "react";
import { TransitionLink as Link } from "./TransitionLink";

type ExpandedPaneDialogProps = {
  title: string;
  openFullPageHref: string;
  onClose: () => void;
  children: ReactNode;
};

export default function ExpandedPaneDialog({
  title,
  openFullPageHref,
  onClose,
  children,
}: ExpandedPaneDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      className="expanded-pane-dialog"
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby="expanded-pane-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="expanded-pane-content">
        <div className="expanded-pane-header">
          <h2 id="expanded-pane-title">{title}</h2>
          <div className="expanded-pane-header-actions">
            <Link className="button button-soft" to={openFullPageHref}>
              Open full page
            </Link>
            <button
              className="button button-soft"
              type="button"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
        {children}
      </div>
    </dialog>
  );
}
