"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { usePopMotion } from "@/components/motion/reveal";
import { computeAnchoredPosition } from "@/lib/anchored-position";
import { floatingViewport, useFloatingPosition } from "./use-floating-position";

import { containsFloatingTarget } from "./floating-target";
import { OverlayScope, restoreOverlayFocus } from "./overlay-stack";
import { cx, MENU_CHROME, type UILayer } from "./tokens";

// Gap (px) between the trigger's edge and the panel.
const PANEL_GAP = 8;
const VIEWPORT_INSET = 8;

type FocusRef = { readonly current: HTMLElement | null };

export type PopoverProps = {
  /** Controls panel visibility. The caller owns the open/close state. */
  open: boolean;
  /** Called when the popover requests close (Escape or outside-click). */
  onClose: () => void;
  /**
   * The trigger element rendered adjacent to the panel.  Both the trigger and
   * the panel are wrapped in a `relative` container so click-outside detection
   * can treat them as a single unit without relying on `stopPropagation`.
   */
  trigger: ReactNode;
  /** Panel content. */
  children: ReactNode;
  /** Extra classes applied to the panel (e.g. sizing, custom placement). */
  className?: string;
  /**
   * Vertical placement relative to the trigger. `"bottom"` (default) opens
   * below the trigger; `"top"` opens above it (useful for triggers pinned to
   * the bottom of the viewport, e.g. the slide bottom dock).
   */
  placement?: "bottom" | "top";
  /** Horizontal alignment relative to the anchor. Defaults to end-aligned. */
  align?: "start" | "center" | "end";
  /** Element used for panel placement. Defaults to the trigger wrapper. */
  anchor?: "trigger" | "toolbar";
  /** Semantic z-index layer for the floating panel. */
  layer?: UILayer;
  /** ARIA role for the panel. Defaults to `"dialog"`. */
  role?: string;
  /** Element to focus when the panel opens. */
  initialFocusRef?: FocusRef;
  /** Element to focus after the panel closes. Defaults to the previously focused element. */
  restoreFocusRef?: FocusRef;
  /** Restores focus to the opener (or restoreFocusRef) after an interactive popover closes. */
  restoreFocusOnClose?: boolean;
  "aria-label"?: string;
};

/**
 * An accessible anchored-popover primitive.
 *
 * - Portals into its owner's untransformed branch, escaping clipping ancestors.
 * - Explicit ownership keeps child menus interactive during outside detection.
 * - Flips, constrains and repositions on content, scroll and viewport changes.
 * - Closes on Escape key and pointer-down outside the container.
 * - Reduced-motion-aware enter / exit animation via {@link usePopMotion}.
 * - Default placement: bottom-end (right edge aligned to the trigger's right
 *   edge, just below it). `align="start"` left-aligns wide menus opened from
 *   the left side of dense toolbars. The computed x-coordinate is clamped to
 *   the viewport so fixed-width menus do not get cut off-screen.
 */
export function Popover({
  open,
  onClose,
  trigger,
  children,
  className,
  placement = "bottom",
  align = "end",
  anchor = "trigger",
  layer = "dropdown",
  role = "dialog",
  initialFocusRef,
  restoreFocusRef,
  restoreFocusOnClose = false,
  "aria-label": ariaLabel,
}: PopoverProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedElementRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const focusRestoreOptionsRef = useRef({
    restoreFocusOnClose,
    restoreFocusRef,
  });
  const popMotion = usePopMotion();
  // Fixed-viewport coordinates: anchor the panel near the trigger, then clamp
  // the measured panel box inside the viewport.
  const [coords, setCoords] = useState<{
    top?: number;
    left: number;
    maxHeight?: number;
    maxWidth?: number;
  }>({
    top: -1000,
    left: -1000,
  });

  useEffect(() => {
    focusRestoreOptionsRef.current = {
      restoreFocusOnClose,
      restoreFocusRef,
    };
  }, [restoreFocusOnClose, restoreFocusRef]);

  const reposition = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const anchorEl =
      anchor === "toolbar"
        ? ((el.closest(
            '[data-stage-floating-toolbar="true"]',
          ) as HTMLElement | null) ?? el)
        : el;
    const rect = anchorEl.getBoundingClientRect();
    const viewport = floatingViewport();
    const maxWidth = Math.max(0, viewport.width - VIEWPORT_INSET * 2);
    const size = {
      width: Math.min(panelRef.current?.offsetWidth || rect.width, maxWidth),
      height: panelRef.current?.offsetHeight ?? 0,
    };
    const position = computeAnchoredPosition({
      anchor: rect,
      float: size,
      viewport,
      align,
      placement,
      gap: PANEL_GAP,
      padding: VIEWPORT_INSET,
    });
    const maxHeight = Math.max(
      0,
      position.placement === "top"
        ? rect.top - viewport.offsetTop - PANEL_GAP - VIEWPORT_INSET
        : viewport.offsetTop +
            viewport.height -
            rect.bottom -
            PANEL_GAP -
            VIEWPORT_INSET,
    );
    const nextCoords = {
      top: Math.max(
        viewport.offsetTop + VIEWPORT_INSET,
        position.placement === "top"
          ? rect.top - PANEL_GAP - Math.min(size.height, maxHeight)
          : position.top,
      ),
      left: position.left,
      maxHeight,
      maxWidth,
    };
    setCoords((prev) =>
      prev.top === nextCoords.top &&
      prev.left === nextCoords.left &&
      prev.maxHeight === nextCoords.maxHeight &&
      prev.maxWidth === nextCoords.maxWidth
        ? prev
        : nextCoords,
    );
  }, [align, anchor, placement]);

  // Measure the trigger on open and keep the panel pinned while the user
  // scrolls or resizes.
  useFloatingPosition(open, reposition, containerRef, panelRef);

  const restorePreviouslyFocusedElement = useCallback(() => {
    const restoreOptions = focusRestoreOptionsRef.current;
    if (restoreOptions.restoreFocusOnClose) {
      const restoreTarget =
        restoreOptions.restoreFocusRef?.current ??
        previouslyFocusedElementRef.current;
      restoreOverlayFocus(restoreTarget);
    }
    previouslyFocusedElementRef.current = null;
  }, []);

  useEffect(() => {
    if (open) {
      if (wasOpenRef.current) return;
      previouslyFocusedElementRef.current =
        typeof document !== "undefined"
          ? (document.activeElement as HTMLElement | null)
          : null;
      initialFocusRef?.current?.focus({ preventScroll: true });
      wasOpenRef.current = true;
      return;
    }
    if (!wasOpenRef.current) return;
    wasOpenRef.current = false;
    restorePreviouslyFocusedElement();
  }, [initialFocusRef, open, restorePreviouslyFocusedElement]);

  useEffect(
    () => () => {
      if (!wasOpenRef.current) return;
      wasOpenRef.current = false;
      restorePreviouslyFocusedElement();
    },
    [restorePreviouslyFocusedElement],
  );

  // Pointer-down outside the container closes the popover. Capture phase keeps
  // toolbar popovers aligned with SelectMenu: a canvas pointer handler may
  // prevent the later mouse event, but it cannot suppress this close-away path.
  useEffect(() => {
    if (!open) return;
    const onDocPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      const insideTrigger = containsFloatingTarget(
        containerRef.current,
        target,
      );
      const insidePanel = containsFloatingTarget(panelRef.current, target);
      if (!insideTrigger && !insidePanel) {
        onClose();
      }
    };
    document.addEventListener("pointerdown", onDocPointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", onDocPointerDown, true);
  }, [open, onClose]);

  const panel = (
    <OverlayScope open={open} onEscape={onClose} layer={layer}>
      <AnimatePresence>
        {open ? (
          <motion.div
            ref={panelRef}
            data-floating-panel="true"
            role={role}
            aria-label={ariaLabel}
            initial={popMotion.initial}
            animate={popMotion.animate}
            exit={popMotion.exit}
            transition={popMotion.transition}
            onPointerDown={(event) => event.stopPropagation()}
            onPointerMove={(event) => event.stopPropagation()}
            onMouseDown={(event) => event.stopPropagation()}
            onMouseMove={(event) => event.stopPropagation()}
            style={{
              top: coords.top,
              left: coords.left,
              maxHeight: coords.maxHeight,
              maxWidth: coords.maxWidth,
            }}
            className={cx(
              "pointer-events-auto fixed max-w-[calc(100vw-1rem)] overflow-y-auto",
              // Default sizing only when the caller doesn't supply its own.
              // `cx` concatenates without Tailwind-merge, so a hardcoded
              // default width/padding would otherwise override the caller's.
              className ? undefined : "w-80 p-4",
              MENU_CHROME,
              className,
            )}
          >
            {children}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </OverlayScope>
  );

  return (
    <div ref={containerRef} className="relative">
      {trigger}
      {panel}
    </div>
  );
}
