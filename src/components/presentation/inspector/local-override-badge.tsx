"use client";

/**
 * Badge indicating that a node has local style overrides above the theme
 * style, plus an inline action to reset them to the theme default.
 *
 * The inspector calls `resetLocalStyleOverride` from the editor-commands
 * module; this component only surfaces the affordance and reports intent via
 * `onResetToTheme`.
 */

import type { JSX } from "react";

import type { StylePatch } from "@/lib/presentation/style-schema";
import { FOCUS_RING } from "@/components/ui/tokens";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface LocalOverrideBadgeProps {
  /** The node's current `localStyle` (from the Deck schema node). */
  localStyle: StylePatch | undefined;
  /** Called when the user confirms they want to reset overrides. */
  onResetToTheme: () => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function countOverrideKeys(localStyle: StylePatch | undefined): number {
  if (!localStyle) return 0;
  return Object.keys(localStyle).filter(
    (k) => (localStyle as Record<string, unknown>)[k] !== undefined,
  ).length;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Renders nothing when there are no local overrides.
 * Renders a quiet status row with a reset button when overrides are present.
 */
export function LocalOverrideBadge({
  localStyle,
  onResetToTheme,
}: LocalOverrideBadgeProps): JSX.Element | null {
  const count = countOverrideKeys(localStyle);
  if (count === 0) return null;

  return (
    <div className="flex min-h-6 items-center justify-between gap-1">
      <span className="text-[10px] text-ds-text-muted">
        {count === 1 ? "1 local override" : `${count} local overrides`}
      </span>
      <button
        type="button"
        onClick={onResetToTheme}
        className={`shrink-0 rounded-ds-sm px-1.5 py-0.5 text-[10px] text-ds-text-secondary transition-colors hover:bg-ds-state-hover ${FOCUS_RING}`}
      >
        Reset to theme
      </button>
    </div>
  );
}
