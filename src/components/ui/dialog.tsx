"use client";

import type { HTMLAttributes, ReactNode, RefObject } from "react";

import { ModalSurface, type OverlaySurfaceProps } from "./overlay-stack";
import { cx } from "./tokens";

export type DialogProps = {
  /** Controls visibility. The caller owns the open/close state. */
  open: boolean;
  /** Called when the dialog requests close (Escape or backdrop click). */
  onClose: () => void;
  /**
   * `id` of the heading element that labels this dialog. Forwarded as
   * `aria-labelledby` on the dialog panel.
   */
  "aria-labelledby"?: string;
  "aria-label"?: string;
  /**
   * Reflects whether the dialog's content is busy (e.g. an in-flight async
   * action). Forwarded to the panel as `aria-busy`.
   */
  "aria-busy"?: boolean;
  children: ReactNode;
  /** Extra classes applied to the dialog panel (e.g. `max-w-sm`). */
  className?: string;
  /** Extra classes applied to the full-viewport positioning container. */
  containerClassName?: string;
  /** Explicit focus target used when an asynchronously opened dialog closes. */
  restoreFocusRef?: RefObject<HTMLElement | null>;
  fallbackFocusRef?: RefObject<HTMLElement | null>;
  size?: OverlaySurfaceProps["size"];
  tone?: OverlaySurfaceProps["tone"];
};

/**
 * Accessible modal dialog primitive backed by the shared overlay stack:
 * portal-to-body, focus trap/restore, body lock, Escape ordering, and DS z
 * layers.
 */
export function Dialog({
  open,
  onClose,
  "aria-labelledby": labelledBy,
  "aria-label": ariaLabel,
  "aria-busy": busy,
  children,
  className,
  containerClassName,
  restoreFocusRef,
  fallbackFocusRef,
  size,
  tone,
}: DialogProps) {
  return (
    <ModalSurface
      open={open}
      onClose={onClose}
      aria-labelledby={labelledBy}
      aria-label={ariaLabel}
      aria-busy={busy}
      className={className}
      containerClassName={containerClassName}
      restoreFocusRef={restoreFocusRef}
      fallbackFocusRef={fallbackFocusRef}
      size={size}
      tone={tone}
    >
      {children}
    </ModalSurface>
  );
}

export function DialogHeader({
  className,
  ...props
}: HTMLAttributes<HTMLElement>) {
  return (
    <header
      className={cx(
        "flex min-h-12 shrink-0 items-start justify-between gap-3 border-b border-ds-border-subtle px-4 py-3",
        className,
      )}
      {...props}
    />
  );
}

export function DialogBody({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx(
        "min-h-0 flex-1 space-y-3 overflow-y-auto p-4 text-[13px] leading-5 text-ds-text-secondary",
        className,
      )}
      {...props}
    />
  );
}

export function DialogFooter({
  className,
  ...props
}: HTMLAttributes<HTMLElement>) {
  return (
    <footer
      className={cx(
        "flex min-h-12 shrink-0 flex-wrap items-center justify-end gap-2 border-t border-ds-border-subtle px-4 py-3 [&_button]:min-h-8",
        className,
      )}
      {...props}
    />
  );
}
