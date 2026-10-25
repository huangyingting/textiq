"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

import { resolveOverlayMotion } from "@/components/motion/presets";
import { useReducedMotion } from "@/components/motion/use-reduced-motion";

import { getTabbableElements, nextFocusIndex } from "@/lib/a11y/tabbable";
import { floatingViewport } from "./use-floating-position";
import {
  cx,
  ELEVATION,
  RADIUS,
  SURFACE_BASE,
  UI_LAYER,
  type UILayer,
} from "./tokens";

type OverlayEntry = {
  id: string;
  parentId: string | null;
  lockBody: boolean;
  host: HTMLElement;
  ancestors: readonly string[];
};

type OverlayStackContextValue = {
  register(entry: OverlayEntry): () => void;
  isTop(id: string): boolean;
  modalHost(): HTMLElement | null;
  hasModal: boolean;
};

const OverlayStackContext = createContext<OverlayStackContextValue | null>(
  null,
);
const OverlayParentContext = createContext<{
  id: string;
  host: HTMLElement | null;
  ancestors: readonly string[];
} | null>(null);

function activeModal(stack: readonly OverlayEntry[]) {
  return stack.findLast((entry) => entry.lockBody);
}

function initialOverlayFocus(host: HTMLElement) {
  const candidates = getTabbableElements(host);
  return (
    candidates.find((element) => element.hasAttribute("autofocus")) ??
    candidates.find(
      (element) =>
        element.tagName === "TEXTAREA" ||
        element.getAttribute("role") === "combobox" ||
        (element.tagName === "INPUT" &&
          !["checkbox", "radio", "range"].includes(
            element.getAttribute("type") ?? "text",
          )),
    ) ??
    candidates[0] ??
    host.querySelector<HTMLElement>('[role="dialog"]')
  );
}

export function restoreOverlayFocus(
  target: HTMLElement | null,
  fallback?: () => HTMLElement | null,
  fallbackTarget?: HTMLElement | null,
) {
  const restore = () => {
    const available = (node: HTMLElement | null | undefined) =>
      node &&
      node.isConnected !== false &&
      !node.matches?.(':disabled, [aria-disabled="true"]') &&
      !node.closest?.("[inert]");
    const host = fallback?.();
    const destination = available(target)
      ? target
      : available(fallbackTarget)
        ? fallbackTarget
        : host
          ? (getTabbableElements(host)[0] ??
            host.querySelector<HTMLElement>('[role="dialog"]'))
          : null;
    destination?.focus({ preventScroll: true });
  };
  // The closing branch releases inertness in the same commit.
  if (target?.closest?.("[inert]") || fallbackTarget?.closest?.("[inert]"))
    queueMicrotask(restore);
  else restore();
}

export function OverlayProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<OverlayEntry[]>([]);
  const stackRef = useRef<OverlayEntry[]>(stack);

  const register = useCallback((entry: OverlayEntry) => {
    const next = stackRef.current.filter((item) => item.id !== entry.id);
    // Child effects register first on mount; keep their parent below them.
    const childIndex = next.findIndex((item) => item.parentId === entry.id);
    next.splice(childIndex < 0 ? next.length : childIndex, 0, entry);
    stackRef.current = next;
    setStack(next);
    return () => {
      const remaining = stackRef.current.filter(
        (item) => item.id !== entry.id && !item.ancestors.includes(entry.id),
      );
      stackRef.current = remaining;
      setStack(remaining);
    };
  }, []);
  const isTop = useCallback((id: string) => {
    const modal = activeModal(stackRef.current);
    return (
      stackRef.current
        .filter(
          (entry) =>
            !modal ||
            entry.id === modal.id ||
            entry.ancestors.includes(modal.id),
        )
        .at(-1)?.id === id
    );
  }, []);
  const modalHost = useCallback(
    () => activeModal(stackRef.current)?.host ?? null,
    [],
  );

  const bodyLocked = stack.some((entry) => entry.lockBody);
  useEffect(() => {
    if (!bodyLocked) {
      return;
    }
    const previousOverflow = document.body.style.overflow;
    const previousPadding = document.body.style.paddingRight;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbar > 0) {
      document.body.style.paddingRight = `${(parseFloat(window.getComputedStyle(document.body).paddingRight) || 0) + scrollbar}px`;
    }
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPadding;
    };
  }, [bodyLocked]);

  useLayoutEffect(() => {
    // Do not reinsert an already ordered branch: moving it cancels focus/clicks.
    const mountFor = (entry: OverlayEntry) =>
      entry.host.parentElement?.dataset.dsOverlayMount
        ? entry.host.parentElement
        : entry.host;
    for (const parent of new Set(
      stack.map((entry) => mountFor(entry).parentElement),
    )) {
      if (!parent) continue;
      const desired = stack
        .map(mountFor)
        .filter((mount) => mount.parentElement === parent);
      const actual = Array.from(parent.children).filter((child) =>
        desired.some((host) => host === child),
      );
      if (desired.some((host, index) => actual[index] !== host)) {
        for (const host of desired) parent.appendChild(host);
      }
    }
    const modal = activeModal(stack);
    if (!modal) return;
    const restores: (() => void)[] = [];
    for (
      let branch: HTMLElement | null = modal.host;
      branch?.parentElement;
      branch = branch.parentElement
    ) {
      for (const sibling of Array.from(branch.parentElement.children)) {
        if (sibling === branch || !(sibling instanceof HTMLElement)) continue;
        const inert = sibling.inert;
        const visibility = sibling.style.visibility;
        sibling.inert = true;
        if (
          sibling.dataset.dsOverlayRoot &&
          sibling.dataset.dsOverlayModal !== "true"
        ) {
          sibling.style.visibility = "hidden";
        }
        restores.push(() => {
          sibling.inert = inert;
          sibling.style.visibility = visibility;
        });
      }
    }
    const containFocus = (event: FocusEvent) => {
      if (event.target instanceof Node && modal.host.contains(event.target))
        return;
      initialOverlayFocus(modal.host)?.focus({ preventScroll: true });
    };
    if (!modal.host.contains(document.activeElement)) {
      initialOverlayFocus(modal.host)?.focus({ preventScroll: true });
    }
    document.addEventListener("focusin", containFocus);
    return () => {
      document.removeEventListener("focusin", containFocus);
      for (const restore of restores.toReversed()) restore();
    };
  }, [stack]);

  const value = useMemo<OverlayStackContextValue>(
    () => ({ register, isTop, modalHost, hasModal: bodyLocked }),
    [bodyLocked, isTop, modalHost, register],
  );

  return (
    <OverlayStackContext.Provider value={value}>
      {children}
    </OverlayStackContext.Provider>
  );
}

function useOverlayStack(
  open: boolean,
  onEscape?: () => void,
  lockBody = true,
  host: HTMLElement | null = null,
  attachment: Element | null = null,
) {
  const explicitId = useId();
  const id = `overlay-${explicitId}`;
  const context = useContext(OverlayStackContext);
  const parent = useContext(OverlayParentContext);
  const parentId = parent?.id ?? null;
  const ancestorKey = [
    ...(parent?.ancestors ?? []),
    ...(parentId ? [parentId] : []),
  ].join(" ");
  const register = context?.register;
  const isTop = context?.isTop;
  const onEscapeRef = useRef(onEscape);

  useEffect(() => {
    onEscapeRef.current = onEscape;
  }, [onEscape]);

  useLayoutEffect(() => {
    if (!open || !register || !host) {
      return;
    }
    return register({
      id,
      parentId,
      lockBody,
      host,
      ancestors: ancestorKey ? ancestorKey.split(" ") : [],
    });
  }, [open, register, id, parentId, lockBody, host, ancestorKey, attachment]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) {
        return;
      }
      if (isTop && !isTop(id)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onEscapeRef.current?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [id, isTop, open]);

  return id;
}

export function useModalOpen() {
  return useContext(OverlayStackContext)?.hasModal ?? false;
}

export function OverlayScope({
  open,
  onEscape,
  lockBody = false,
  children,
  layer = "dropdown",
}: {
  open: boolean;
  onEscape?: () => void;
  lockBody?: boolean;
  children: ReactNode;
  layer?: UILayer;
}) {
  const parent = useContext(OverlayParentContext);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [mount] = useState(() => {
    if (typeof document === "undefined") return null;
    const node = document.createElement("div");
    node.style.display = "contents";
    node.dataset.dsOverlayMount = "true";
    return node;
  });
  const [fullscreen, setFullscreen] = useState<Element | null>(null);
  const fullscreenAttachment =
    fullscreen &&
    !mount?.contains(fullscreen) &&
    (!parent?.host || !fullscreen.contains(parent.host))
      ? fullscreen
      : null;
  const attachment =
    (fullscreen && mount?.contains(fullscreen)
      ? mount.parentElement
      : fullscreenAttachment) ??
    parent?.host ??
    (typeof document === "undefined" ? null : document.body);
  useLayoutEffect(() => {
    if (!open || !mount || !attachment || (parent && !parent.host)) return;
    attachment.appendChild(mount);
    return () => mount.remove();
  }, [open, mount, attachment, parent]);
  const id = useOverlayStack(open, onEscape, lockBody, host, attachment);
  const ownerCloseRef = useRef(onEscape);
  useEffect(() => {
    ownerCloseRef.current = onEscape;
  }, [onEscape]);
  useEffect(
    () => () => {
      if (open && parent?.host?.isConnected === false)
        ownerCloseRef.current?.();
    },
    [open, parent?.host],
  );
  const ancestors = useMemo(
    () => [...(parent?.ancestors ?? []), ...(parent ? [parent.id] : [])],
    [parent],
  );
  const value = useMemo(() => ({ id, host, ancestors }), [id, host, ancestors]);
  const attachHost = useCallback((node: HTMLDivElement | null) => {
    setHost(node);
  }, []);
  useLayoutEffect(() => {
    if (!host) return;
    const update = () => {
      const viewport = floatingViewport();
      Object.assign(host.style, {
        top: `${viewport.offsetTop}px`,
        left: `${viewport.offsetLeft}px`,
        width: `${viewport.width}px`,
        height: `${viewport.height}px`,
        right: "auto",
        bottom: "auto",
      });
    };
    update();
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, [host]);
  useEffect(() => {
    if (typeof document === "undefined") return;
    const update = () => setFullscreen(document.fullscreenElement);
    update();
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  if (!open || !mount || (parent && !parent.host)) return null;
  return createPortal(
    <OverlayParentContext.Provider value={value}>
      <div
        ref={attachHost}
        data-ds-overlay-root={id}
        data-ds-overlay-owners={[...ancestors, id].join(" ")}
        data-ds-overlay-modal={lockBody ? "true" : undefined}
        className={cx(
          "pointer-events-none fixed inset-0 isolate",
          parent ? undefined : UI_LAYER[layer],
        )}
        style={parent ? { zIndex: 1 } : undefined}
      >
        {children}
      </div>
    </OverlayParentContext.Provider>,
    mount,
  );
}

export function useOverlayFocus(
  open: boolean,
  explicitRestoreFocusRef?: RefObject<HTMLElement | null>,
  fallbackFocusRef?: RefObject<HTMLElement | null>,
) {
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(
    open && typeof document !== "undefined"
      ? (document.activeElement as HTMLElement | null)
      : null,
  );
  const wasOpenRef = useRef(false);
  const explicitRestoreFocusRefRef = useRef(explicitRestoreFocusRef);
  const stack = useContext(OverlayStackContext);

  useEffect(() => {
    explicitRestoreFocusRefRef.current = explicitRestoreFocusRef;
  }, [explicitRestoreFocusRef]);

  const restoreCapturedFocus = useCallback(() => {
    const target = restoreFocusRef.current;
    restoreOverlayFocus(target, stack?.modalHost, fallbackFocusRef?.current);
    restoreFocusRef.current = null;
  }, [stack?.modalHost, fallbackFocusRef]);

  useLayoutEffect(() => {
    if (open) {
      if (wasOpenRef.current) return;
      wasOpenRef.current = true;
      restoreFocusRef.current =
        explicitRestoreFocusRefRef.current?.current ??
        restoreFocusRef.current ??
        (document.activeElement as HTMLElement | null);
      const panel = panelRef.current;
      if (panel) {
        const activeHost = stack?.modalHost();
        if (activeHost && !activeHost.contains(panel)) return;
        (initialOverlayFocus(activeHost ?? panel) ?? panel).focus();
      }
      return;
    }
    if (!wasOpenRef.current) return;
    wasOpenRef.current = false;
    restoreCapturedFocus();
  }, [explicitRestoreFocusRef, open, restoreCapturedFocus, stack]);

  useEffect(
    () => () => {
      if (!wasOpenRef.current) return;
      wasOpenRef.current = false;
      restoreCapturedFocus();
    },
    [restoreCapturedFocus],
  );

  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key !== "Tab" || event.defaultPrevented) {
        return;
      }
      const panel = panelRef.current;
      if (!panel) {
        return;
      }
      const activeHost = stack?.modalHost();
      if (activeHost && !activeHost.contains(panel)) return;
      const focusable = getTabbableElements(activeHost ?? panel);
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const currentIdx = focusable.indexOf(
        document.activeElement as HTMLElement,
      );
      const nextIdx = nextFocusIndex(
        focusable.length,
        currentIdx,
        event.shiftKey,
      );
      event.preventDefault();
      focusable[nextIdx]?.focus();
    },
    [stack],
  );

  return { panelRef, onKeyDown };
}

export type OverlaySurfaceProps = {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  /** Extra classes applied to the full-viewport modal positioning container. */
  containerClassName?: string;
  /** Explicit focus target used when an asynchronously opened modal closes. */
  restoreFocusRef?: RefObject<HTMLElement | null>;
  fallbackFocusRef?: RefObject<HTMLElement | null>;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-busy"?: boolean;
  size?: "confirm" | "form" | "chooser" | "review" | "studio";
  tone?: "default" | "inverse";
};

const DIALOG_WIDTH = {
  confirm: 384,
  form: 448,
  chooser: 640,
  review: 896,
  studio: 1152,
};

export function ModalSurface({
  open,
  onClose,
  children,
  className,
  containerClassName,
  restoreFocusRef,
  fallbackFocusRef,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
  "aria-busy": busy,
  size = "form",
  tone = "default",
}: OverlaySurfaceProps) {
  const motionPreset = resolveOverlayMotion(Boolean(useReducedMotion())).modal;
  const { panelRef, onKeyDown } = useOverlayFocus(
    open,
    restoreFocusRef,
    fallbackFocusRef,
  );

  if (typeof document === "undefined") return null;

  return (
    <OverlayScope open={open} onEscape={onClose} lockBody layer="modal">
      <AnimatePresence>
        {open ? (
          <div
            data-floating-panel="true"
            className={cx(
              "absolute inset-0 flex justify-center p-2 sm:p-4",
              containerClassName ?? "items-center",
            )}
          >
            <div
              aria-hidden="true"
              className="pointer-events-auto absolute inset-0 bg-ds-backdrop"
              onPointerDown={(event) => {
                if (event.target === event.currentTarget) {
                  event.preventDefault();
                  onClose();
                }
              }}
            />
            <motion.div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label={ariaLabel}
              aria-labelledby={labelledBy}
              aria-busy={busy}
              style={{ maxWidth: DIALOG_WIDTH[size] }}
              tabIndex={-1}
              initial={motionPreset.initial}
              animate={motionPreset.animate}
              exit={motionPreset.exit}
              transition={motionPreset.transition}
              onKeyDown={onKeyDown}
              className={cx(
                "pointer-events-auto relative flex w-full max-h-full min-h-0 flex-col overflow-hidden border outline-none",
                tone === "inverse"
                  ? "border-ds-inverse-border-subtle bg-ds-inverse-surface text-ds-inverse-text"
                  : SURFACE_BASE,
                RADIUS.lg,
                ELEVATION.popover,
                className,
              )}
            >
              {children}
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </OverlayScope>
  );
}

export function DrawerSurface({
  open,
  onClose,
  children,
  className,
  restoreFocusRef,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
}: OverlaySurfaceProps) {
  const motionPresets = resolveOverlayMotion(Boolean(useReducedMotion()));
  const { panelRef, onKeyDown } = useOverlayFocus(open, restoreFocusRef);

  if (typeof document === "undefined") return null;

  return (
    <OverlayScope open={open} onEscape={onClose} lockBody layer="panel">
      <AnimatePresence>
        {open ? (
          <>
            <motion.div
              key="drawer-backdrop"
              aria-hidden="true"
              initial={motionPresets.backdrop.initial}
              animate={motionPresets.backdrop.animate}
              exit={motionPresets.backdrop.exit}
              transition={motionPresets.backdrop.transition}
              onPointerDown={(event) => {
                event.preventDefault();
                onClose();
              }}
              className="pointer-events-auto fixed inset-0 bg-ds-backdrop md:hidden"
            />
            <motion.div
              key="drawer-panel"
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label={ariaLabel}
              aria-labelledby={labelledBy}
              tabIndex={-1}
              initial={motionPresets.drawer.initial}
              animate={motionPresets.drawer.animate}
              exit={motionPresets.drawer.exit}
              transition={motionPresets.drawer.transition}
              onKeyDown={onKeyDown}
              className={cx(
                "pointer-events-auto absolute right-0 top-0 flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto border-l border-ds-border-strong bg-ds-surface-base shadow-ds-popover outline-none md:hidden",
                className,
              )}
            >
              {children}
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </OverlayScope>
  );
}

export function BottomSheetSurface({
  open,
  onClose,
  children,
  className,
  restoreFocusRef,
  "aria-label": ariaLabel,
  "aria-labelledby": labelledBy,
}: OverlaySurfaceProps) {
  const motionPresets = resolveOverlayMotion(Boolean(useReducedMotion()));
  const { panelRef, onKeyDown } = useOverlayFocus(open, restoreFocusRef);

  if (typeof document === "undefined") return null;

  return (
    <OverlayScope open={open} onEscape={onClose} lockBody layer="panel">
      <AnimatePresence>
        {open ? (
          <>
            <motion.div
              key="bottom-sheet-backdrop"
              aria-hidden="true"
              initial={motionPresets.backdrop.initial}
              animate={motionPresets.backdrop.animate}
              exit={motionPresets.backdrop.exit}
              transition={motionPresets.backdrop.transition}
              onPointerDown={(event) => {
                event.preventDefault();
                onClose();
              }}
              className="pointer-events-auto fixed inset-0 bg-ds-backdrop"
            />
            <motion.div
              key="bottom-sheet-panel"
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label={ariaLabel}
              aria-labelledby={labelledBy}
              tabIndex={-1}
              initial={motionPresets.sheet.initial}
              animate={motionPresets.sheet.animate}
              exit={motionPresets.sheet.exit}
              transition={motionPresets.sheet.transition}
              onKeyDown={onKeyDown}
              className={cx(
                "pointer-events-auto tiq-mobile-sheet absolute bottom-0 left-0 right-0 max-h-full flex flex-col overflow-hidden rounded-t-ds-xl border-t border-ds-border-subtle bg-ds-surface-base shadow-ds-popover outline-none",
                className,
              )}
            >
              {children}
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </OverlayScope>
  );
}
