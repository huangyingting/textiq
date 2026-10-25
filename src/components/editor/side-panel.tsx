"use client";

import {
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { OverlayScope, useOverlayFocus } from "@/components/ui/overlay-stack";

import { cx, FOCUS_RING } from "@/components/ui/tokens";

export function EditorSidePanel({
  label,
  title,
  actions,
  children,
  busy = false,
  onClose,
}: {
  label: string;
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  busy?: boolean;
  onClose: () => void;
}) {
  const [narrow, setNarrow] = useState(false);
  const { panelRef, onKeyDown } = useOverlayFocus(true);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  if (typeof document === "undefined") return null;

  return (
    <OverlayScope open onEscape={onClose} lockBody={narrow} layer="panel">
      {narrow ? (
        <div
          aria-hidden="true"
          className="pointer-events-auto absolute inset-0 bg-ds-backdrop"
          onPointerDown={(event) => {
            event.preventDefault();
            onClose();
          }}
        />
      ) : null}
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal={narrow || undefined}
        aria-label={label}
        aria-busy={busy}
        tabIndex={-1}
        onKeyDown={narrow ? onKeyDown : undefined}
        className="pointer-events-auto absolute inset-y-0 right-0 flex w-full min-w-0 max-w-sm flex-col border-l border-ds-border-subtle bg-ds-surface-overlay shadow-ds-popover"
      >
        <div className="flex min-h-12 shrink-0 items-center justify-between gap-2 border-b border-ds-border-subtle px-3 py-2">
          <h2 className="min-w-0 text-xs font-semibold text-ds-text-primary">
            {title}
          </h2>
          {actions ? (
            <div className="flex shrink-0 items-center gap-1">{actions}</div>
          ) : null}
        </div>
        {children}
      </aside>
    </OverlayScope>
  );
}

export function EditorSidePanelHeaderButton({
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cx(
        "ds-control inline-flex min-h-7 min-w-7 items-center justify-center rounded-ds-sm px-2 text-xs font-medium text-ds-text-secondary transition-colors hover:bg-ds-state-hover hover:text-ds-text-primary disabled:opacity-50",
        FOCUS_RING,
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
