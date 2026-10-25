"use client";

import { EDITOR_FIELD_GRID_CLASS } from "./editor-primitives";

import type { JSX } from "react";

import type { LayoutBox, SlideChildNode } from "@/lib/presentation/schema";
import {
  clampLayoutFrame,
  parseFiniteNumberInput,
} from "./numeric-sanitization";

export interface NodeGeometryPanelProps {
  node: SlideChildNode;
  onUpdateLayout: (patch: Partial<LayoutBox>) => void;
  onUpdateAttributes: (patch: { locked?: boolean; hidden?: boolean }) => void;
}

export function nextFrameForPatch(
  layout: LayoutBox,
  patch: Partial<LayoutBox["frame"]>,
): LayoutBox["frame"] {
  const frame = layout.frame;
  const nextPatch: Partial<LayoutBox["frame"]> = {};
  if (Number.isFinite(patch.x)) nextPatch.x = patch.x;
  if (Number.isFinite(patch.y)) nextPatch.y = patch.y;
  if (Number.isFinite(patch.w)) nextPatch.w = patch.w;
  if (Number.isFinite(patch.h)) nextPatch.h = patch.h;
  const nextFrame = { ...frame, ...nextPatch };
  if (layout.constraints?.preserveAspectRatio) {
    const aspect = frame.w / frame.h;
    if (Number.isFinite(aspect) && aspect > 0) {
      if (nextPatch.w !== undefined && nextPatch.h === undefined) {
        nextFrame.h = nextPatch.w / aspect;
      } else if (nextPatch.h !== undefined && nextPatch.w === undefined) {
        nextFrame.w = nextPatch.h * aspect;
      }
    }
  }
  return clampLayoutFrame(nextFrame);
}

function NumberField({
  id,
  label,
  value,
  min,
  max,
  step = 0.5,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
}): JSX.Element {
  return (
    <label
      htmlFor={id}
      className="flex min-h-7 min-w-0 items-center gap-1.5 rounded-ds-sm bg-ds-surface-sunken px-1.5 text-[11px] text-ds-text-muted transition-colors hover:bg-ds-state-hover has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-ds-focus-ring"
    >
      <span className="shrink-0">{label}</span>
      <input
        id={id}
        aria-label={label}
        type="number"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        max={max}
        step={step}
        onChange={(event) => {
          const next = parseFiniteNumberInput(event.currentTarget.value);
          if (next === undefined) return;
          onChange(next);
        }}
        className="presentation-number h-7 min-w-0 w-full bg-transparent text-[11px] tabular-nums text-ds-text-primary outline-none"
      />
      <span aria-hidden="true" className="text-[10px]">
        {label === "Rotation" ? "°" : "%"}
      </span>
    </label>
  );
}

export function NodeGeometryPanel({
  node,
  onUpdateLayout,
  onUpdateAttributes,
}: NodeGeometryPanelProps): JSX.Element | null {
  const layout = node.layout;
  if (!layout) return null;
  const currentLayout = layout;
  const frame = layout.frame;

  function updateFrame(patch: Partial<LayoutBox["frame"]>) {
    onUpdateLayout({ frame: nextFrameForPatch(currentLayout, patch) });
  }

  return (
    <section
      aria-label="Geometry"
      className="flex flex-col gap-2 px-2.5 pb-1.5"
    >
      <div className={EDITOR_FIELD_GRID_CLASS}>
        <NumberField
          id="presentation-node-x"
          label="X"
          value={frame.x}
          min={0}
          max={100}
          onChange={(x) => updateFrame({ x })}
        />
        <NumberField
          id="presentation-node-y"
          label="Y"
          value={frame.y}
          min={0}
          max={100}
          onChange={(y) => updateFrame({ y })}
        />
        <NumberField
          id="presentation-node-w"
          label="W"
          value={frame.w}
          min={0.5}
          max={100}
          onChange={(w) => updateFrame({ w })}
        />
        <NumberField
          id="presentation-node-h"
          label="H"
          value={frame.h}
          min={0.5}
          max={100}
          onChange={(h) => updateFrame({ h })}
        />
        <NumberField
          id="presentation-node-rotation"
          label="Rotation"
          value={layout.rotation ?? 0}
          step={1}
          onChange={(rotation) => onUpdateLayout({ rotation })}
        />
        <label className="flex min-h-7 items-center gap-1.5 text-[11px] text-ds-text-secondary">
          <input
            type="checkbox"
            checked={layout.constraints?.preserveAspectRatio === true}
            onChange={(event) =>
              onUpdateLayout({
                constraints: {
                  ...layout.constraints,
                  preserveAspectRatio: event.currentTarget.checked,
                },
              })
            }
          />
          Aspect lock
        </label>
      </div>
      <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-[11px] text-ds-text-secondary">
        <label className="col-span-2 flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={layout.autoHeight === true}
            onChange={(event) =>
              onUpdateLayout({ autoHeight: event.currentTarget.checked })
            }
          />
          Auto height
        </label>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={layout.flipX === true}
            onChange={(event) =>
              onUpdateLayout({ flipX: event.currentTarget.checked })
            }
          />
          Flip H
        </label>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={layout.flipY === true}
            onChange={(event) =>
              onUpdateLayout({ flipY: event.currentTarget.checked })
            }
          />
          Flip V
        </label>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={node.locked === true}
            onChange={(event) =>
              onUpdateAttributes({ locked: event.currentTarget.checked })
            }
          />
          Locked
        </label>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={node.hidden === true}
            onChange={(event) =>
              onUpdateAttributes({ hidden: event.currentTarget.checked })
            }
          />
          Hidden
        </label>
      </div>
    </section>
  );
}
