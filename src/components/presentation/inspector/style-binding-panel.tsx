"use client";

/**
 * Inspector panel showing the semantic role and style binding for a selected
 * presentation node.
 *
 * Allows the user to change the `StyleRef` and variant from within the editor.
 * Purely prop-driven; no deck mutation is performed here — changes are reported
 * via `onChangeStyleBinding`.
 */

import type { JSX } from "react";

import type { SemanticRole } from "@/lib/presentation/schema";
import type { StyleRef, StyleBinding } from "@/lib/presentation/style-schema";

type StyleVariantId = string;
import { STYLE_REFS } from "@/lib/presentation/style-registry";

import { SelectMenu, type SelectMenuOption } from "@/components/ui/select-menu";
import { EDITOR_PROPERTY_ROW_CLASS } from "./editor-primitives";

// ---------------------------------------------------------------------------
// Style ref options
// ---------------------------------------------------------------------------

const STYLE_REF_OPTIONS: StyleRef[] = [...STYLE_REFS];

const STYLE_REF_SELECT_OPTIONS: readonly SelectMenuOption[] = [
  { value: "", label: "— unbound —", disabled: true },
  ...STYLE_REF_OPTIONS.map((ref) => ({ value: ref, label: ref })),
];

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface StyleBindingPanelProps {
  /** Current semantic role of the node (display-only). */
  role?: SemanticRole;
  /** Current style binding. */
  binding: StyleBinding | undefined;
  /** Called when the user selects a different style ref or variant. */
  onChangeStyleBinding: (binding: StyleBinding) => void;
  /** Optional list of available variants for the current ref. */
  availableVariants?: StyleVariantId[];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function StyleBindingPanel({
  role,
  binding,
  onChangeStyleBinding,
  availableVariants = [],
}: StyleBindingPanelProps): JSX.Element {
  const currentRef = binding?.ref ?? "";
  const currentVariant = binding?.variant ?? "default";

  function handleRefChange(next: string) {
    const ref = next as StyleRef;
    onChangeStyleBinding({ ref, variant: "default" });
  }

  function handleVariantChange(next: string) {
    if (!binding) return;
    const variant = next as StyleVariantId;
    onChangeStyleBinding({ ...binding, variant });
  }

  const variantOptions = [
    "default",
    ...availableVariants.filter((v) => v !== "default"),
  ];

  const variantSelectOptions: SelectMenuOption[] = variantOptions.map((v) => ({
    value: v,
    label: v,
  }));

  return (
    <section className="flex flex-col gap-2 px-2.5 py-1.5">
      <h4 className="text-[10px] font-bold uppercase tracking-[0.06em] text-ds-text-muted">
        Style Binding
      </h4>

      {role && (
        <div className={EDITOR_PROPERTY_ROW_CLASS}>
          <span>Role</span>
          <span className="min-w-0 break-words rounded-ds-sm bg-ds-surface-sunken px-1.5 py-1 text-ds-text-primary">
            {role}
          </span>
        </div>
      )}

      <div className={EDITOR_PROPERTY_ROW_CLASS}>
        <span>Style ref</span>
        <SelectMenu
          aria-label="Style ref"
          variant="flat"
          value={currentRef}
          options={STYLE_REF_SELECT_OPTIONS}
          onChange={handleRefChange}
        />
      </div>

      {currentRef && (
        <div className={EDITOR_PROPERTY_ROW_CLASS}>
          <span>Variant</span>
          <SelectMenu
            aria-label="Variant"
            variant="flat"
            value={currentVariant}
            options={variantSelectOptions}
            onChange={handleVariantChange}
          />
        </div>
      )}
    </section>
  );
}
