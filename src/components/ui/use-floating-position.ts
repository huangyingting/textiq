"use client";

import { useLayoutEffect, type RefObject } from "react";

export function floatingViewport() {
  const viewport = window.visualViewport;
  return {
    width: viewport?.width ?? window.innerWidth,
    height: viewport?.height ?? window.innerHeight,
    offsetLeft: viewport?.offsetLeft ?? 0,
    offsetTop: viewport?.offsetTop ?? 0,
  };
}

/** Measure on actual geometry changes, not a permanent animation-frame loop. */
export function useFloatingPosition(
  open: boolean,
  measure: () => void,
  anchorRef: RefObject<HTMLElement | null>,
  surfaceRef: RefObject<HTMLElement | null>,
) {
  useLayoutEffect(() => {
    if (!open) return;
    const observed = new Set<HTMLElement>();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    const movement =
      typeof MutationObserver === "undefined"
        ? null
        : new MutationObserver(update);
    const ancestors = new Set<HTMLElement>();
    function update() {
      measure();
      for (const ref of [anchorRef, surfaceRef]) {
        if (ref.current && !observed.has(ref.current)) {
          observer?.observe(ref.current);
          observed.add(ref.current);
        }
      }
      for (let node = anchorRef.current; node; node = node.parentElement) {
        if (!ancestors.has(node)) {
          observer?.observe(node);
          movement?.observe(node, {
            attributes: true,
            attributeFilter: ["style", "class"],
          });
          ancestors.add(node);
        }
      }
    }
    update();
    const frame = window.requestAnimationFrame(update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      movement?.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, [open, measure, anchorRef, surfaceRef]);
}
