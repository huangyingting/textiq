"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { Dialog, DialogHeader, IconButton } from "@/components/ui";
import { X } from "lucide-react";

/**
 * Click-to-zoom lightbox for the read-only share view (US-031).
 *
 * It wraps the rendered document content and, via event delegation, turns every
 * rendered visual (`<svg role="img">`, the output of {@link VisualRenderer})
 * into a zoomable, keyboard-focusable trigger. Clicking (or pressing
 * Enter/Space on) a visual opens a full-screen overlay showing an enlarged clone
 * of that exact SVG — no re-render, no HTML injection.
 *
 * The overlay closes on backdrop click, an explicit close button, and Escape. It
 * traps focus while open and restores focus to the trigger on close. Dismissal
 * uses the ref-containment pattern (never `stopPropagation`), and motion
 * collapses to a no-op when the user prefers reduced motion.
 *
 * This component is used only on `/share/[shareId]`, never on `/embed`.
 */
export function ShareLightbox({ children }: { children: ReactNode }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const cloneHostRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  const [active, setActive] = useState<{
    svg: SVGSVGElement;
    label: string;
  } | null>(null);

  // Enhance each rendered visual into a zoomable, keyboard-focusable trigger.
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) {
      return;
    }
    const svgs = wrapper.querySelectorAll<SVGSVGElement>(
      'svg[role="img"], svg[data-zoomable="true"]',
    );
    svgs.forEach((svg) => {
      const label =
        svg.dataset.zoomLabel ?? svg.getAttribute("aria-label") ?? "Visual";
      svg.dataset.zoomLabel = label;
      svg.dataset.zoomable = "true";
      svg.setAttribute("role", "button");
      svg.setAttribute("tabindex", "0");
      svg.setAttribute("aria-label", `${label} — enlarge visual`);
      svg.setAttribute("aria-haspopup", "dialog");
      svg.setAttribute("aria-expanded", "false");
      svg.style.cursor = "zoom-in";
    });
  }, [children]);

  const openFor = useCallback((svg: SVGSVGElement) => {
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    const label = svg.dataset.zoomLabel ?? "Visual";
    setActive({ svg, label });
  }, []);

  const close = useCallback(() => {
    setActive(null);
  }, []);

  const findZoomable = useCallback((target: EventTarget | null) => {
    if (!(target instanceof Element)) {
      return null;
    }
    return target.closest<SVGSVGElement>('svg[data-zoomable="true"]');
  }, []);

  const handleClick = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      const svg = findZoomable(event.target);
      if (svg) {
        openFor(svg);
      }
    },
    [findZoomable, openFor],
  );

  const handleTriggerKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key !== "Enter" && event.key !== " ") {
        return;
      }
      const svg = findZoomable(event.target);
      if (svg) {
        event.preventDefault();
        openFor(svg);
      }
    },
    [findZoomable, openFor],
  );

  // Clone the rendered SVG without reparsing authored HTML.
  useEffect(() => {
    if (!active) {
      return;
    }
    active.svg.setAttribute("aria-expanded", "true");
    const host = cloneHostRef.current;
    if (host) {
      const clone = active.svg.cloneNode(true) as SVGSVGElement;
      clone.removeAttribute("tabindex");
      clone.removeAttribute("data-zoomable");
      clone.removeAttribute("data-zoom-label");
      clone.removeAttribute("aria-haspopup");
      clone.removeAttribute("aria-expanded");
      clone.setAttribute("role", "img");
      clone.setAttribute("aria-label", active.label);
      clone.style.cursor = "";
      clone.style.width = "100%";
      clone.style.height = "100%";
      host.replaceChildren(clone);
    }

    return () => {
      active.svg.setAttribute("aria-expanded", "false");
      if (host) {
        host.replaceChildren();
      }
    };
  }, [active]);

  // Backdrop dismissal via ref-containment (never stopPropagation): a click that
  // does not land inside the dialog panel closes the overlay.

  // Escape closes; Tab cycles focus within the panel (focus trap).

  return (
    <div
      ref={wrapperRef}
      onClick={handleClick}
      onKeyDown={handleTriggerKeyDown}
    >
      {children}
      <Dialog
        open={active !== null}
        onClose={close}
        aria-label={active ? `${active.label} — enlarged` : "Enlarged visual"}
        size="studio"
        restoreFocusRef={restoreFocusRef}
        className="h-[85dvh]"
      >
        <DialogHeader>
          <h2 className="min-w-0 text-sm font-semibold text-ds-text-primary">
            {active?.label}
          </h2>
          <IconButton
            aria-label="Close enlarged visual"
            size="sm"
            variant="plain"
            onClick={close}
          >
            <X size={16} aria-hidden="true" />
          </IconButton>
        </DialogHeader>
        <div
          ref={cloneHostRef}
          aria-hidden="true"
          className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4"
        />
      </Dialog>
    </div>
  );
}
