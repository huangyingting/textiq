"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

import { getTabbableElements } from "@/lib/a11y/tabbable";
import { computeAnchoredPosition } from "@/lib/anchored-position";
import { Check, X } from "lucide-react";

import { Button } from "./button";
import { FloatingSurface } from "./floating-surface";
import { BottomSheetSurface, restoreOverlayFocus } from "./overlay-stack";
import { floatingViewport, useFloatingPosition } from "./use-floating-position";
import { Swatch, type SwatchSize } from "./swatch";
import { Tooltip } from "./tooltip";
import { cx, FOCUS_RING, TOOLBAR_BUTTON_CHROME, type UILayer } from "./tokens";

/**
 * A neutral, broadly-useful default palette spanning the hue wheel plus a
 * grayscale ramp. Callers can override via {@link ColorPickerProps.presets}
 * (e.g. to surface the active visual's theme palette first).
 */
export const DEFAULT_SWATCH_PRESETS: readonly string[] = [
  "#ffffff",
  "#f1f5f9",
  "#cbd5e1",
  "#64748b",
  "#1e293b",
  "#000000",
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#eab308",
  "#84cc16",
  "#22c55e",
  "#10b981",
  "#14b8a6",
  "#06b6d4",
  "#0ea5e9",
  "#3b82f6",
  "#6366f1",
  "#8b5cf6",
  "#a855f7",
  "#d946ef",
  "#ec4899",
  "#f43f5e",
  "#78716c",
];

// Gap (px) between the trigger/toolbar edge and the picker popover.
const PICKER_GAP = 8;
const EDGE_INSET = 8;
const PICKER_WIDTH = 264;
// Height (px) of the saturation/value square in the custom tab.
const SQUARE_HEIGHT = 136;
const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

type HsvColor = { h: number; s: number; v: number };

/** Internal HSV seed only; unsupported authored values are never committed. */
function toHex(value: string | undefined, fallback: string): string {
  if (value && HEX_PATTERN.test(value)) {
    return value.toLowerCase();
  }
  return fallback;
}

function hexToHsv(hex: string): HsvColor {
  const normalized = toHex(hex, "#000000").slice(1);
  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) {
      h = ((g - b) / d) % 6;
    } else if (max === g) {
      h = (b - r) / d + 2;
    } else {
      h = (r - g) / d + 4;
    }
    h *= 60;
    if (h < 0) {
      h += 360;
    }
  }
  const s = max === 0 ? 0 : d / max;
  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    v: Math.round(max * 100),
  };
}

function hsvToHex({ h, s, v }: HsvColor): string {
  const saturation = Math.max(0, Math.min(100, s)) / 100;
  const value = Math.max(0, Math.min(100, v)) / 100;
  const hue = (((h % 360) + 360) % 360) / 60;
  const c = value * saturation;
  const x = c * (1 - Math.abs((hue % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 1) {
    [r, g, b] = [c, x, 0];
  } else if (hue < 2) {
    [r, g, b] = [x, c, 0];
  } else if (hue < 3) {
    [r, g, b] = [0, c, x];
  } else if (hue < 4) {
    [r, g, b] = [0, x, c];
  } else if (hue < 5) {
    [r, g, b] = [x, 0, c];
  } else {
    [r, g, b] = [c, 0, x];
  }
  const m = value - c;
  const toChannel = (channel: number) =>
    Math.round((channel + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toChannel(r)}${toChannel(g)}${toChannel(b)}`;
}

export type ColorPickerProps = {
  /** Current value. Unsupported formats are preserved until explicitly replaced. */
  color: string;
  /** One explicit Apply/valid Enter, never an intermediate drag or hex draft. */
  onCommit: (hex: string) => void | boolean;
  /** Selection/property identity; changing it abandons an open draft. */
  targetKey?: string;
  /** Domain-owned binding/default label beside a resolved color. */
  valueLabel?: string;
  onOpenChange?: (open: boolean) => void;
  /** Accessible name for the trigger (e.g. "Background color"). */
  "aria-label": string;
  presets?: readonly string[];
  size?: SwatchSize;
  /** Fallback hex used when `color` isn't a `#rrggbb` value. */
  fallback?: string;
  /**
   * Optional icon rendered inside the trigger so adjacent color controls stay
   * distinguishable at a glance (e.g. a text-color "A" vs. a highlighter). When
   * set, the trigger shows the icon over a neutral tile with a thin underline
   * bar of the current color, instead of a fully color-filled swatch.
   */
  icon?: ReactNode;
  /** Whether the trigger reads as active/selected (a value is applied). */
  active?: boolean;
  /** Prevents opening or changing the picker while its owning form is busy. */
  disabled?: boolean;
  /** Use shared toolbar button chrome for icon-only toolbar triggers. */
  triggerChrome?: "swatch" | "toolbar";
  /** Portal z-layer for the picker popover. Defaults to `dropdown`. */
  layer?: UILayer;
  /** Whether to expose the custom HSV/hex controls. Defaults to true. */
  allowCustom?: boolean;
  /** Show only the custom HSV/hex controls, without the swatch tab. */
  customOnly?: boolean;
  /**
   * When provided, the popover shows a "reset" action that clears the style.
   * Used for the "Default / None" affordance on text color & highlight.
   */
  onReset?: () => void | boolean;
  /** Label for the reset action. Defaults to "Default". */
  resetLabel?: string;
  /**
   * Pointer activation retains editor focus. Keyboard activation always enters
   * the picker; the owner retains its logical selection until commit/cancel.
   */
  preserveSelection?: boolean;
};

/**
 * Owner-scoped opaque color editing. Drafts stay local; Apply commits once.
 * Other authored formats survive open/cancel unchanged and require an explicit
 * opaque replacement. Domain owners retain bindings, selection and opacity.
 */
export function ColorPicker({
  color,
  onCommit,
  "aria-label": ariaLabel,
  presets = DEFAULT_SWATCH_PRESETS,
  size = "md",
  fallback = "#000000",
  icon,
  active,
  disabled = false,
  triggerChrome = "swatch",
  layer,
  allowCustom = true,
  customOnly = false,
  onReset,
  resetLabel = "Default",
  preserveSelection = false,
  targetKey = "",
  valueLabel,
  onOpenChange,
}: ColorPickerProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(color);
  const [reset, setReset] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [snapshot, setSnapshot] = useState({ color, targetKey });
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"swatches" | "custom">(
    customOnly ? "custom" : "swatches",
  );
  const [lastHue, setLastHue] = useState(0);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const squareRef = useRef<HTMLDivElement | null>(null);
  const hueBarRef = useRef<HTMLDivElement | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const keyboardOpenRef = useRef(false);
  const wasOpenRef = useRef(false);
  const notifyRef = useRef(onOpenChange);
  const labelId = useId();
  const errorId = useId();
  const [coords, setCoords] = useState({
    top: -1000,
    left: -1000,
    maxHeight: 600,
    sheet: false,
  });
  const valid = HEX_PATTERN.test(draft);
  const hex = toHex(draft, toHex(color, fallback));
  const rawHsv = hexToHsv(hex);
  const hsv =
    rawHsv.s === 0 || rawHsv.v === 0 ? { ...rawHsv, h: lastHue } : rawHsv;
  const incompatible =
    open && (color !== snapshot.color || targetKey !== snapshot.targetKey);
  if (open && (disabled || incompatible)) {
    setOpen(false);
    setNotice(
      incompatible
        ? "The target or its color changed. Your uncommitted color was discarded."
        : "Color editing is no longer available. Your uncommitted color was discarded.",
    );
  }
  const pickerOpen = open && !disabled && !incompatible;
  useEffect(() => {
    notifyRef.current = onOpenChange;
  }, [onOpenChange]);
  useEffect(() => {
    if (pickerOpen) {
      if (!preserveSelection || keyboardOpenRef.current) {
        contentRef.current
          ?.querySelector<HTMLElement>("button, input")
          ?.focus({ preventScroll: true });
      }
    } else if (wasOpenRef.current) {
      notifyRef.current?.(false);
      restoreOverlayFocus(triggerRef.current);
    }
    wasOpenRef.current = pickerOpen;
    return () => dragCleanupRef.current?.();
  }, [pickerOpen, preserveSelection]);
  useEffect(
    () => () => {
      if (wasOpenRef.current) notifyRef.current?.(false);
      dragCleanupRef.current?.();
    },
    [],
  );
  const close = () => setOpen(false);
  const toggle = (event?: MouseEvent<HTMLButtonElement>) => {
    if (pickerOpen) {
      close();
      return;
    }
    keyboardOpenRef.current = !event || event.detail === 0;
    setSnapshot({ color, targetKey });
    setDraft(color);
    setReset(false);
    setDirty(false);
    setNotice("");
    notifyRef.current?.(true);
    setOpen(true);
  };
  const commit = () => {
    if (disabled || incompatible || (!reset && !valid)) return;
    const committed = reset
      ? onReset?.()
      : dirty
        ? onCommit(draft.toLowerCase())
        : undefined;
    if (committed === false) {
      setNotice(
        "The target changed or is no longer editable. Your color has not been applied.",
      );
      return;
    }
    close();
  };
  const pick = (value: string) => {
    setReset(false);
    setDirty(true);
    setDraft(value);
    const next = hexToHsv(toHex(value, hex));
    if (next.s > 0 && next.v > 0) setLastHue(next.h);
  };
  const updateHsv = (patch: Partial<HsvColor>) => {
    const next = { ...hsv, ...patch };
    next.s = Math.max(0, Math.min(100, next.s));
    next.v = Math.max(0, Math.min(100, next.v));
    next.h = Math.max(0, Math.min(359, next.h));
    setLastHue(next.h);
    pick(hsvToHex(next));
  };
  const reposition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const viewport = floatingViewport();
    const maxHeight = Math.max(0, viewport.height - EDGE_INSET * 2);
    const sheet = viewport.height < 480;
    const position = computeAnchoredPosition({
      anchor: trigger.getBoundingClientRect(),
      float: {
        width: Math.min(PICKER_WIDTH, viewport.width - EDGE_INSET * 2),
        height: Math.min(contentRef.current?.offsetHeight ?? 0, maxHeight),
      },
      viewport,
      placement: "bottom",
      align: "start",
      gap: PICKER_GAP,
      padding: EDGE_INSET,
    });
    setCoords((previous) =>
      previous.top === position.top &&
      previous.left === position.left &&
      previous.maxHeight === maxHeight &&
      previous.sheet === sheet
        ? previous
        : { top: position.top, left: position.left, maxHeight, sheet },
    );
  }, []);
  useFloatingPosition(pickerOpen, reposition, triggerRef, contentRef);
  const startDrag = (
    event: ReactPointerEvent<HTMLDivElement>,
    apply: (x: number, y: number) => void,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    dragCleanupRef.current?.();
    apply(event.clientX, event.clientY);
    const move = (next: PointerEvent) => {
      next.preventDefault();
      apply(next.clientX, next.clientY);
    };
    const cleanup = () => {
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", cleanup, true);
      window.removeEventListener("pointercancel", cleanup, true);
      dragCleanupRef.current = null;
    };
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", cleanup, true);
    window.addEventListener("pointercancel", cleanup, true);
    dragCleanupRef.current = cleanup;
  };
  const onContentKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (
      event.key === "Enter" &&
      "tagName" in event.target &&
      event.target.tagName === "INPUT"
    ) {
      event.preventDefault();
      event.stopPropagation();
      commit();
      return;
    }
    if (event.key === "Tab") {
      const controls = contentRef.current
        ? getTabbableElements(contentRef.current)
        : [];
      const first = controls[0];
      const last = controls.at(-1);
      if (
        (event.shiftKey && document.activeElement === first) ||
        (!event.shiftKey && document.activeElement === last)
      ) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    }
    event.stopPropagation();
  };
  const trigger =
    icon && triggerChrome === "toolbar" ? (
      <Tooltip label={ariaLabel} side="bottom">
        <button
          ref={triggerRef}
          type="button"
          aria-label={ariaLabel}
          data-inline-text-command-surface={
            preserveSelection ? "true" : undefined
          }
          aria-pressed={active}
          aria-haspopup="dialog"
          aria-expanded={pickerOpen}
          disabled={disabled}
          onMouseDown={
            preserveSelection ? (event) => event.preventDefault() : undefined
          }
          onClick={toggle}
          className={cx(
            "ds-control relative inline-flex h-7 w-7 items-center justify-center rounded-ds-sm disabled:opacity-50",
            active
              ? TOOLBAR_BUTTON_CHROME.active
              : TOOLBAR_BUTTON_CHROME.subtle,
            FOCUS_RING,
          )}
        >
          {icon}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0.5 left-1 right-1 h-0.5 border border-ds-border-subtle"
            style={{ backgroundColor: color || "transparent" }}
          />
        </button>
      </Tooltip>
    ) : (
      <Swatch
        ref={triggerRef}
        color={icon ? "transparent" : color || "transparent"}
        size={size}
        selected={active && !icon}
        aria-label={ariaLabel}
        data-inline-text-command-surface={
          preserveSelection ? "true" : undefined
        }
        aria-haspopup="dialog"
        aria-expanded={pickerOpen}
        disabled={disabled}
        onClick={toggle}
        onMouseDown={
          preserveSelection ? (event) => event.preventDefault() : undefined
        }
      >
        {icon ? (
          <span className="relative flex h-full w-full items-center justify-center text-ds-text-secondary">
            {icon}
            <span
              aria-hidden="true"
              className="absolute bottom-0.5 left-1 right-1 h-0.5"
              style={{ backgroundColor: color || "transparent" }}
            />
          </span>
        ) : !color ? (
          <span
            aria-hidden="true"
            className="block h-px w-7 -rotate-45 bg-ds-text-muted"
          />
        ) : null}
      </Swatch>
    );
  const pickerContent = (
    <div
      ref={contentRef}
      data-ds-floating="color-picker"
      data-inline-text-command-surface={preserveSelection ? "true" : undefined}
      className="flex min-h-0 flex-col"
      style={{ maxHeight: coords.maxHeight }}
      onKeyDown={onContentKeyDown}
      onMouseDown={(event) => event.stopPropagation()}
    >
      <header className="flex min-h-12 shrink-0 items-center gap-2 border-b border-ds-border-subtle px-3 py-2">
        <span
          aria-hidden="true"
          className="h-6 w-6 shrink-0 rounded-ds-sm border border-ds-border-strong"
          style={{
            backgroundColor: reset
              ? "transparent"
              : valid
                ? draft
                : color || "transparent",
          }}
        />
        <div className="min-w-0 flex-1">
          <p
            id={labelId}
            className="truncate text-xs font-semibold text-ds-text-primary"
          >
            {ariaLabel}
          </p>
          <p className="truncate text-[11px] text-ds-text-muted">
            {reset ? resetLabel : (valueLabel ?? (color || resetLabel))}
          </p>
        </div>
        <button
          type="button"
          aria-label={`Close ${ariaLabel} picker`}
          onClick={close}
          className={cx(
            "ds-control h-7 w-7 rounded-ds-sm text-ds-text-secondary hover:bg-ds-state-hover",
            FOCUS_RING,
          )}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {notice ? (
          <p role="alert" className="text-xs text-ds-warning-text">
            {notice}
          </p>
        ) : null}
        {allowCustom && !customOnly ? (
          <div className="flex gap-1 border-b border-ds-border-subtle">
            {(["swatches", "custom"] as const).map((id) => (
              <button
                type="button"
                key={id}
                aria-pressed={tab === id}
                onClick={() => setTab(id)}
                className={cx(
                  "ds-control flex-1 rounded-ds-sm px-2 py-1.5 text-xs capitalize",
                  tab === id
                    ? "bg-ds-state-selected text-ds-text-primary"
                    : "text-ds-text-secondary hover:bg-ds-state-hover",
                  FOCUS_RING,
                )}
              >
                {id}
              </button>
            ))}
          </div>
        ) : null}
        {!customOnly && (!allowCustom || tab === "swatches") ? (
          <div
            role="group"
            aria-labelledby={labelId}
            className="grid grid-cols-7 gap-1 [@media(pointer:coarse)]:grid-cols-5"
          >
            {presets.map((preset, index) => (
              <button
                type="button"
                key={`${preset}-${index}`}
                aria-label={preset}
                aria-pressed={
                  !reset &&
                  valid &&
                  preset.toLowerCase() === draft.toLowerCase()
                }
                disabled={!HEX_PATTERN.test(preset)}
                onClick={() => pick(preset)}
                onMouseDown={
                  preserveSelection
                    ? (event) => event.preventDefault()
                    : undefined
                }
                className={cx(
                  "ds-control flex aspect-square min-h-7 w-full items-center justify-center rounded-ds-sm border border-ds-border-strong disabled:opacity-50 [@media(pointer:coarse)]:min-h-11",
                  FOCUS_RING,
                )}
                style={{ backgroundColor: preset }}
              >
                {!reset &&
                valid &&
                preset.toLowerCase() === draft.toLowerCase() ? (
                  <Check
                    size={14}
                    aria-hidden="true"
                    className="rounded-ds-sm bg-ds-surface-overlay text-ds-text-primary"
                  />
                ) : null}
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <div
              ref={squareRef}
              role="slider"
              tabIndex={0}
              aria-label={`${ariaLabel} saturation and brightness`}
              aria-valuenow={hsv.v}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuetext={`Saturation ${hsv.s}%, brightness ${hsv.v}%`}
              onPointerDown={(event) =>
                startDrag(event, (x, y) => {
                  const rect = squareRef.current?.getBoundingClientRect();
                  if (rect && rect.width > 0 && rect.height > 0)
                    updateHsv({
                      s: ((x - rect.left) / rect.width) * 100,
                      v: (1 - (y - rect.top) / rect.height) * 100,
                    });
                })
              }
              onKeyDown={(event) => {
                const step = event.shiftKey ? 10 : 1;
                const patch =
                  event.key === "ArrowLeft"
                    ? { s: hsv.s - step }
                    : event.key === "ArrowRight"
                      ? { s: hsv.s + step }
                      : event.key === "ArrowUp"
                        ? { v: hsv.v + step }
                        : event.key === "ArrowDown"
                          ? { v: hsv.v - step }
                          : event.key === "Home"
                            ? { v: 0 }
                            : event.key === "End"
                              ? { v: 100 }
                              : null;
                if (patch) {
                  event.preventDefault();
                  event.stopPropagation();
                  updateHsv(patch);
                }
              }}
              className={cx(
                "relative w-full touch-none rounded-ds-sm border border-ds-border-subtle",
                FOCUS_RING,
              )}
              style={{
                height: SQUARE_HEIGHT,
                backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
                backgroundImage:
                  "linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, transparent)",
              }}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-ds-raised"
                style={{
                  left: `${hsv.s}%`,
                  top: `${100 - hsv.v}%`,
                  backgroundColor: hex,
                }}
              />
            </div>
            <div
              ref={hueBarRef}
              role="slider"
              tabIndex={0}
              aria-label={`${ariaLabel} hue`}
              aria-valuenow={hsv.h}
              aria-valuemin={0}
              aria-valuemax={359}
              onPointerDown={(event) =>
                startDrag(event, (x) => {
                  const rect = hueBarRef.current?.getBoundingClientRect();
                  if (rect && rect.width > 0)
                    updateHsv({ h: ((x - rect.left) / rect.width) * 359 });
                })
              }
              onKeyDown={(event) => {
                const step = event.shiftKey ? 10 : 1;
                const h =
                  event.key === "ArrowLeft"
                    ? hsv.h - step
                    : event.key === "ArrowRight"
                      ? hsv.h + step
                      : event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? 359
                          : null;
                if (h !== null) {
                  event.preventDefault();
                  event.stopPropagation();
                  updateHsv({ h });
                }
              }}
              className={cx(
                "ds-control relative h-7 w-full touch-none rounded-ds-sm",
                FOCUS_RING,
              )}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-ds-sm"
                style={{
                  background:
                    "linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)",
                }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
                style={{
                  left: `${(hsv.h / 359) * 100}%`,
                  backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(["s", "v"] as const).map((channel) => (
                <label
                  key={channel}
                  className="text-[11px] text-ds-text-secondary"
                >
                  {channel === "s" ? "Saturation" : "Brightness"}
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    aria-label={`${ariaLabel} ${channel === "s" ? "saturation" : "brightness"}`}
                    value={Math.round(hsv[channel])}
                    onChange={(event) => {
                      if (
                        event.currentTarget.value !== "" &&
                        Number.isFinite(event.currentTarget.valueAsNumber)
                      )
                        updateHsv({
                          [channel]: event.currentTarget.valueAsNumber,
                        });
                    }}
                    className={cx(
                      "ds-control mt-1 min-h-8 w-full rounded-ds-sm border-0 bg-ds-surface-sunken px-2 text-xs text-ds-text-primary",
                      FOCUS_RING,
                    )}
                  />
                </label>
              ))}
            </div>
            <label className="block text-[11px] text-ds-text-secondary">
              Hex value
              <input
                type="text"
                aria-label={`${ariaLabel} hex value`}
                spellCheck={false}
                value={draft}
                aria-invalid={valid || reset ? undefined : true}
                aria-describedby={!valid && !reset ? errorId : undefined}
                onChange={(event) => {
                  setReset(false);
                  setDirty(true);
                  setDraft(event.target.value);
                }}
                className={cx(
                  "ds-control mt-1 min-h-8 w-full rounded-ds-sm border-0 bg-ds-surface-sunken px-2 font-mono text-xs text-ds-text-primary",
                  FOCUS_RING,
                )}
              />
            </label>
          </div>
        )}
        {!valid && !reset ? (
          <p
            id={errorId}
            className="text-[11px] leading-4 text-ds-warning-text"
          >
            This value is preserved unchanged. Choose a swatch or enter a
            six-digit hex color such as #336699 to replace it.
          </p>
        ) : null}
        {onReset ? (
          <button
            type="button"
            onClick={() => setReset(true)}
            className={cx(
              "ds-control rounded-ds-sm px-2 py-1 text-xs text-ds-text-secondary hover:bg-ds-state-hover",
              FOCUS_RING,
            )}
          >
            {resetLabel}
          </button>
        ) : null}
      </div>
      <footer className="flex min-h-12 shrink-0 items-center justify-end gap-2 border-t border-ds-border-subtle px-3 py-2">
        <Button variant="plain" size="md" onClick={close}>
          Cancel
        </Button>
        <Button
          variant="solid"
          size="md"
          disabled={!reset && !valid}
          onClick={commit}
        >
          Apply
        </Button>
      </footer>
    </div>
  );
  return (
    <>
      {trigger}
      {notice && !pickerOpen ? (
        <span role="status" className="block text-[11px] text-ds-warning-text">
          {notice}
        </span>
      ) : null}
      {coords.sheet ? (
        <BottomSheetSurface
          open={pickerOpen}
          onClose={close}
          restoreFocusRef={triggerRef}
          aria-label={`${ariaLabel} picker`}
        >
          {pickerContent}
        </BottomSheetSurface>
      ) : (
        <FloatingSurface
          open={pickerOpen}
          onClose={close}
          position={coords}
          role="dialog"
          aria-label={`${ariaLabel} picker`}
          layer={layer ?? "dropdown"}
          elevation="popover"
          radius="md"
          clickAwayIgnoreRef={triggerRef}
          style={{ width: PICKER_WIDTH, overflow: "hidden" }}
        >
          {pickerContent}
        </FloatingSurface>
      )}
    </>
  );
}
