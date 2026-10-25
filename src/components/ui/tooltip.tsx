"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  cloneElement,
  isValidElement,
  type ReactNode,
} from "react";

import { DURATION, EASE } from "@/components/motion/tokens";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";

import { cx, ELEVATION, RADIUS } from "./tokens";
import { OverlayScope } from "./overlay-stack";
import { computeAnchoredPosition } from "@/lib/anchored-position";
import { floatingViewport, useFloatingPosition } from "./use-floating-position";

const TOOLTIP_GAP = 6;
const VIEWPORT_INSET = 8;

export type TooltipProps = {
  /** The tooltip text. */
  label: ReactNode;
  /** The trigger element. */
  children: ReactNode;
  /** Placement relative to the trigger. Defaults to `top`. */
  side?: "top" | "bottom";
  /** Delay in ms before showing. Defaults to 350. */
  delay?: number;
};

/**
 * A lightweight, accessible tooltip. The trigger wrapper is described by the
 * tooltip via `aria-describedby`; it appears on hover *and* keyboard focus
 * (focus/blur bubble from the inner control) and hides on blur/Escape. Motion
 * collapses to an instant show under reduced-motion.
 *
 * Note: tooltips supplement, they do not replace, an `aria-label` on icon-only
 * triggers — keep both.
 */
export function Tooltip({
  label,
  children,
  side = "top",
  delay = 350,
}: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hovered = useRef(false);
  const focused = useRef(false);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);
  const [coords, setCoords] = useState({
    top: -1000,
    left: -1000,
    maxWidth: 320,
  });
  const reduce = useReducedMotion();

  const reposition = useCallback(() => {
    const trigger = triggerRef.current;
    const tooltip = tooltipRef.current;
    if (!trigger || !tooltip) return;
    const triggerRect = trigger.getBoundingClientRect();
    const tooltipWidth = tooltip.offsetWidth;
    const tooltipHeight = tooltip.offsetHeight;
    const viewport = floatingViewport();
    const maxWidth = Math.max(
      0,
      Math.min(320, viewport.width - VIEWPORT_INSET * 2),
    );
    const position = computeAnchoredPosition({
      anchor: triggerRect,
      float: { width: Math.min(tooltipWidth, maxWidth), height: tooltipHeight },
      viewport,
      placement: side,
      gap: TOOLTIP_GAP,
      padding: VIEWPORT_INSET,
    });
    const top = Math.max(
      viewport.offsetTop + VIEWPORT_INSET,
      Math.min(
        position.top,
        viewport.offsetTop + viewport.height - tooltipHeight - VIEWPORT_INSET,
      ),
    );
    setCoords((previous) =>
      previous.top === top &&
      previous.left === position.left &&
      previous.maxWidth === maxWidth
        ? previous
        : { top, left: position.left, maxWidth },
    );
  }, [side]);

  const clearShowTimer = useCallback(() => {
    if (timer.current === null) return;
    clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const show = () => {
    clearShowTimer();
    timer.current = setTimeout(
      () => {
        timer.current = null;
        setOpen(true);
      },
      reduce ? 0 : delay,
    );
  };
  const dismiss = () => {
    clearShowTimer();
    setOpen(false);
  };
  const dismissIfUnowned = () => {
    if (hovered.current || focused.current) return;
    dismiss();
  };

  useEffect(() => () => clearShowTimer(), [clearShowTimer]);

  useFloatingPosition(open, reposition, triggerRef, tooltipRef);

  const tooltip = (
    <OverlayScope open={open} onEscape={dismiss} layer="tooltip">
      <AnimatePresence>
        {open ? (
          <motion.span
            ref={tooltipRef}
            role="tooltip"
            id={id}
            initial={
              reduce
                ? { opacity: 1 }
                : { opacity: 0, y: side === "top" ? 2 : -2 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 1 } : { opacity: 0 }}
            transition={{
              duration: reduce ? DURATION.instant : DURATION.tooltip,
              ease: EASE.out,
            }}
            style={{
              top: coords.top,
              left: coords.left,
              maxWidth: coords.maxWidth,
            }}
            className={cx(
              "pointer-events-none fixed max-w-[calc(100vw-1rem)] whitespace-normal break-words border px-2 py-1 text-xs font-medium",
              "border-ds-border-subtle bg-ds-surface-overlay text-ds-text-primary",
              RADIUS.sm,
              ELEVATION.popover,
            )}
          >
            {label}
          </motion.span>
        ) : null}
      </AnimatePresence>
    </OverlayScope>
  );

  return (
    <span
      ref={triggerRef}
      className="relative inline-flex"
      onMouseEnter={() => {
        hovered.current = true;
        show();
      }}
      onMouseLeave={() => {
        hovered.current = false;
        dismissIfUnowned();
      }}
      onFocus={() => {
        focused.current = true;
        show();
      }}
      onBlur={(event) => {
        if (
          event?.relatedTarget &&
          event.currentTarget.contains(event.relatedTarget)
        ) {
          return;
        }
        focused.current = false;
        dismissIfUnowned();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          event.stopPropagation();
          dismiss();
        }
      }}
      onClick={dismiss}
    >
      {isValidElement<{ "aria-describedby"?: string }>(children)
        ? cloneElement(children, {
            "aria-describedby":
              [children.props["aria-describedby"], open ? id : undefined]
                .filter(Boolean)
                .join(" ") || undefined,
          })
        : children}
      {tooltip}
    </span>
  );
}
