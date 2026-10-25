import { createPortal } from "react-dom";
import { useModalOpen } from "@/components/ui/overlay-stack";

export function UndoToast({
  title,
  onUndo,
}: {
  title: string;
  onUndo: () => void;
}) {
  const modalOpen = useModalOpen();
  if (modalOpen) return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-toast flex justify-center px-4">
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto flex min-h-11 max-w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-ds-md border border-ds-inverse-border-subtle bg-ds-inverse-surface px-4 py-2 text-xs text-ds-inverse-text shadow-ds-overlay"
      >
        <span className="truncate">
          Document deleted
          <span className="hidden text-ds-inverse-muted sm:inline">
            {" "}
            — “{title}”
          </span>
        </span>
        <button
          type="button"
          onClick={onUndo}
          className="ds-control min-h-8 shrink-0 rounded-ds-sm px-1 font-semibold text-ds-inverse-text underline underline-offset-2 transition hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ds-inverse-focus"
        >
          Undo
        </button>
      </div>
    </div>,
    document.body,
  );
}
