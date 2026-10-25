"use client";

/**
 * Selection-aware design inspector with separate supporting tool views.
 */

import { useId, useState, type JSX, type ReactNode } from "react";
import {
  AlignCenterVertical,
  AlignStartVertical,
  AlignEndVertical,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ChevronDown,
  X,
} from "lucide-react";

import type {
  SlideChildNode,
  SlideNode,
  SemanticTemplateKind,
  NodeSourceMetadata,
  SlideControls,
  SlideProps,
  DeckChromeConfig,
} from "@/lib/presentation/schema";
import type { ResolvedRenderNode } from "@/lib/presentation/render-tree";
import type {
  BlendMode,
  EffectStyle,
  ShadowStyle,
  StyleBinding,
  StyleObject,
  StylePatch,
} from "@/lib/presentation/style-schema";
import type {
  PresentationDiagnostic,
  DiagnosticAction,
} from "@/lib/presentation/diagnostics";
import type { SourceBlockIndexEntry } from "@/lib/presentation/block-index";
import type { SourceLinkClassification } from "@/lib/presentation/source-links";

import {
  availablePanels,
  defaultPanelForNode,
  inspectorViewPanels,
  isDesignInspectorPanel,
  resolveInspectorPanelContinuity,
  type InspectorPanelId,
} from "@/lib/presentation/inspector-panel-ui";
import {
  currentObjectAlignCommandDescriptor,
  currentObjectReorderCommandDescriptor,
  type CurrentObjectReorderMode,
} from "@/lib/presentation/current-object-command-descriptors";

import { cx, EDITOR_FOCUS_RING as FOCUS_RING } from "@/components/ui/tokens";
import { SelectMenu, type SelectMenuOption } from "@/components/ui/select-menu";
import type {
  SelectionAlignMode,
  SelectionDistributeMode,
  SelectionMatchSizeMode,
} from "../toolbar/context-toolbar";
import { renderContextToolbarLayerIcon } from "../toolbar/context-toolbar-primitives";

import { DiagnosticsPanel } from "./diagnostics-panel";
import { DeckChromePanel } from "./deck-chrome-panel";
import { InspectorPanelSelect } from "./inspector-panel-select";
import { LayersPanel } from "./layers-panel";
import { LocalOverrideBadge } from "./local-override-badge";
import { LocalStylePanel } from "./local-style-panel";
import { NodeContentPanel } from "./node-content-panel";
import { NodeGeometryPanel } from "./node-geometry-panel";
import { NodeSourcePanel } from "./node-source-panel";
import { SlideControlsPanel } from "./slide-controls-panel";
import { SlideSettingsPanel } from "./slide-settings-panel";
import { StyleBindingPanel } from "./style-binding-panel";
import {
  EDITOR_FIELD_GRID_CLASS,
  EDITOR_FIELD_STACK_CLASS,
  EDITOR_PROPERTY_ROW_CLASS,
  EditorRangeField,
  editorControlClass,
  editorActionClass,
  EditorColorField,
} from "./editor-primitives";

const DEFAULT_GLOW_COLOR = "#4f46e5";
const DEFAULT_SHADOW_COLOR = "#000000";
const DEFAULT_SHADOW_OPACITY = 0.18;
const DEFAULT_SHADOW: ShadowStyle = {
  xPt: 0,
  yPt: 8,
  blurPt: 18,
  color: DEFAULT_SHADOW_COLOR,
  opacity: DEFAULT_SHADOW_OPACITY,
};

const EFFECT_OPTIONS: readonly SelectMenuOption[] = [
  { value: "none", label: "None" },
  { value: "blur", label: "Blur" },
  { value: "glow", label: "Glow" },
  { value: "glass", label: "Glass" },
];

const BLEND_MODE_OPTIONS: readonly SelectMenuOption[] = [
  { value: "normal", label: "Normal" },
  { value: "multiply", label: "Multiply" },
  { value: "screen", label: "Screen" },
  { value: "overlay", label: "Overlay" },
  { value: "darken", label: "Darken" },
  { value: "lighten", label: "Lighten" },
];

// ---------------------------------------------------------------------------
// Sub-panel wrappers
// ---------------------------------------------------------------------------

function PanelSection({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cx("min-w-0", className)}>{children}</div>;
}

function InspectorSection({
  title,
  panel,
  expanded,
  children,
}: {
  title: string;
  panel: string;
  expanded: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(expanded);
  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      data-inspector-section={panel}
      className="group/section min-w-0 border-t border-ds-border-subtle first:border-t-0"
    >
      <summary
        className={cx(
          "flex h-8 cursor-pointer list-none items-center justify-between gap-1.5 px-2.5 text-[11px] font-semibold text-ds-text-primary transition-colors hover:bg-ds-state-hover [&::-webkit-details-marker]:hidden",
          FOCUS_RING,
        )}
      >
        {title}
        <ChevronDown
          size={13}
          aria-hidden="true"
          className="shrink-0 -rotate-90 text-ds-text-muted transition-transform group-open/section:rotate-0 motion-reduce:transition-none"
        />
      </summary>
      <div>{children}</div>
    </details>
  );
}

// ---------------------------------------------------------------------------
// Notes mini-panel (simple textarea)
// ---------------------------------------------------------------------------

function NotesPanel({
  notes,
  onUpdateNotes,
}: {
  notes: string | undefined;
  onUpdateNotes: (notes: string) => void;
}) {
  return (
    <PanelSection>
      <div className="p-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-ds-text-muted">
            Speaker Notes
          </span>
          <textarea
            rows={6}
            value={notes ?? ""}
            onChange={(e) => onUpdateNotes(e.currentTarget.value)}
            placeholder="Add speaker notes…"
            className={editorControlClass(
              "w-full resize-none p-2 placeholder:text-ds-text-muted",
            )}
          />
        </label>
      </div>
    </PanelSection>
  );
}

// ---------------------------------------------------------------------------
// Decoration panel
// ---------------------------------------------------------------------------

function DecorationPanel({
  source,
  onDetach,
}: {
  source: "themeDecoration" | "deckChrome";
  onDetach: () => void;
}) {
  const title = source === "deckChrome" ? "Deck Chrome" : "Theme Decoration";
  return (
    <PanelSection>
      <div className="flex flex-col gap-2 p-3">
        <h4 className="text-[10px] font-bold uppercase tracking-[0.06em] text-ds-text-muted">
          {title}
        </h4>
        <p className="text-xs text-ds-text-secondary">
          This element is generated by the{" "}
          {source === "deckChrome" ? "deck" : "theme package"}. Detach it to
          make independent edits.
        </p>
        <button
          type="button"
          onClick={onDetach}
          className={editorActionClass(
            "self-start px-3 font-medium text-ds-text-primary hover:bg-ds-surface-raised",
          )}
        >
          {source === "deckChrome"
            ? "Detach from deck chrome"
            : "Detach from theme"}
        </button>
      </div>
    </PanelSection>
  );
}

function ActionButton({
  children,
  onClick,
  disabled,
  label,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cx(
        "flex h-7 min-w-0 items-center justify-center gap-1 rounded-ds-sm border-0 px-1.5 text-[11px] text-ds-text-secondary hover:bg-ds-state-hover disabled:opacity-40",
        FOCUS_RING,
      )}
    >
      {children}
    </button>
  );
}

function MultiArrangePanel({
  selectedCount,
  onAlignSelection,
  onDistributeSelection,
  onMatchSize,
  onReorderSelection,
  onGroupSelection,
  onUngroupSelection,
}: {
  selectedCount: number;
  onAlignSelection: (mode: SelectionAlignMode) => void;
  onDistributeSelection: (mode: SelectionDistributeMode) => void;
  onMatchSize: (mode: SelectionMatchSizeMode) => void;
  onReorderSelection: (mode: CurrentObjectReorderMode) => void;
  onGroupSelection: () => void;
  onUngroupSelection: () => void;
}) {
  return (
    <PanelSection>
      <section className="flex flex-col gap-3 px-2.5 py-1.5">
        <h4 className="text-[10px] font-bold uppercase tracking-[0.06em] text-ds-text-muted">
          Arrange {selectedCount} nodes
        </h4>
        <AlignmentControls onAlignSelection={onAlignSelection} />
        <div className="grid grid-cols-4 gap-1">
          {(["forward", "backward", "front", "back"] as const).map((mode) => (
            <ActionButton
              key={mode}
              label={currentObjectReorderCommandDescriptor(mode).shortLabel}
              onClick={() => onReorderSelection(mode)}
            >
              {renderContextToolbarLayerIcon(mode)}
              <span className="sr-only">
                {currentObjectReorderCommandDescriptor(mode).shortLabel}
              </span>
            </ActionButton>
          ))}
        </div>
        <div className={EDITOR_FIELD_GRID_CLASS}>
          <ActionButton
            disabled={selectedCount < 3}
            onClick={() => onDistributeSelection("horizontal")}
          >
            Distribute H
          </ActionButton>
          <ActionButton
            disabled={selectedCount < 3}
            onClick={() => onDistributeSelection("vertical")}
          >
            Distribute V
          </ActionButton>
          <ActionButton onClick={() => onMatchSize("width")}>
            Match width
          </ActionButton>
          <ActionButton onClick={() => onMatchSize("height")}>
            Match height
          </ActionButton>
          <ActionButton onClick={() => onMatchSize("both")}>
            Match both
          </ActionButton>
        </div>
        <div className={EDITOR_FIELD_GRID_CLASS}>
          <ActionButton onClick={onGroupSelection}>Group</ActionButton>
          <ActionButton onClick={onUngroupSelection}>Ungroup</ActionButton>
        </div>
      </section>
    </PanelSection>
  );
}

function AlignmentControls({
  onAlignSelection,
}: {
  onAlignSelection: (mode: SelectionAlignMode) => void;
}) {
  return (
    <div className="grid grid-cols-6 gap-1">
      {(
        [
          ["left", AlignStartVertical],
          ["center", AlignCenterVertical],
          ["right", AlignEndVertical],
          ["top", AlignVerticalJustifyStart],
          ["middle", AlignVerticalJustifyCenter],
          ["bottom", AlignVerticalJustifyEnd],
        ] as const
      ).map(([mode, Icon]) => (
        <ActionButton
          key={mode}
          label={currentObjectAlignCommandDescriptor(mode).shortLabel}
          onClick={() => onAlignSelection(mode)}
        >
          <Icon size={14} aria-hidden="true" />
          <span className="sr-only">
            {currentObjectAlignCommandDescriptor(mode).shortLabel}
          </span>
        </ActionButton>
      ))}
    </div>
  );
}

function SingleArrangePanel({
  onReorderSelection,
}: {
  onReorderSelection: (mode: CurrentObjectReorderMode) => void;
}) {
  return (
    <section aria-label="Layer order" className="px-2.5 pb-1.5">
      <h4 className="sr-only">Arrange</h4>
      <div className="grid grid-cols-4 gap-1">
        {(["forward", "backward", "front", "back"] as const).map((mode) => (
          <ActionButton
            key={mode}
            label={
              currentObjectReorderCommandDescriptor(mode).inspectorSingleLabel
            }
            onClick={() => onReorderSelection(mode)}
          >
            {renderContextToolbarLayerIcon(mode)}
            <span className="sr-only">
              {currentObjectReorderCommandDescriptor(mode).inspectorSingleLabel}
            </span>
          </ActionButton>
        ))}
      </div>
    </section>
  );
}

function RangeField({
  label,
  value,
  min,
  max,
  step,
  onChange,
  display,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  display?: (value: number) => string;
}) {
  return (
    <EditorRangeField
      label={label}
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={onChange}
      display={display}
    />
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className={EDITOR_FIELD_STACK_CLASS}>
      {label}
      <input
        type="number"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
        className={editorControlClass()}
      />
    </label>
  );
}

function AdjustPanel({
  node,
  onUpdateLocalStyle,
}: {
  node: SlideChildNode;
  onUpdateLocalStyle: (patch: StylePatch) => void;
}) {
  if (node.type !== "image") {
    return (
      <PanelSection>
        <div className="p-3 text-xs text-ds-text-muted">
          Image adjustment controls are available for image nodes.
        </div>
      </PanelSection>
    );
  }

  const brightness = node.localStyle?.image?.brightness ?? 1;
  const contrast = node.localStyle?.image?.contrast ?? 1;
  const saturation = node.localStyle?.image?.saturation ?? 1;
  return (
    <PanelSection>
      <section className="flex flex-col gap-3 px-2.5 py-1.5">
        <RangeField
          label="Brightness"
          value={brightness}
          min={0}
          max={2}
          step={0.05}
          display={(value) => `${Math.round(value * 100)}%`}
          onChange={(value) =>
            onUpdateLocalStyle({ image: { brightness: value } })
          }
        />
        <RangeField
          label="Contrast"
          value={contrast}
          min={0}
          max={2}
          step={0.05}
          display={(value) => `${Math.round(value * 100)}%`}
          onChange={(value) =>
            onUpdateLocalStyle({ image: { contrast: value } })
          }
        />
        <RangeField
          label="Saturation"
          value={saturation}
          min={0}
          max={2}
          step={0.05}
          display={(value) => `${Math.round(value * 100)}%`}
          onChange={(value) =>
            onUpdateLocalStyle({ image: { saturation: value } })
          }
        />
        <button
          type="button"
          onClick={() =>
            onUpdateLocalStyle({
              opacity: 1,
              image: { brightness: 1, contrast: 1, saturation: 1 },
              effect: { kind: "none" },
            })
          }
          className={editorActionClass("self-start font-medium")}
        >
          Reset adjustments
        </button>
      </section>
    </PanelSection>
  );
}

type LocalStyleUpdater = (patch: StylePatch) => void;
type LocalEffectStyle = NonNullable<StylePatch["effect"]>;
type LocalShadowStyle = StylePatch["shadow"];

function resolveEffectForKind(kind: string): EffectStyle {
  if (kind === "blur") {
    return { kind: "blur", radiusPt: 12 };
  }

  if (kind === "glow") {
    return {
      kind: "glow",
      color: DEFAULT_GLOW_COLOR,
      blurPt: 14,
      opacity: 0.35,
    };
  }

  if (kind === "glass") {
    return { kind: "glass", intensity: "medium" };
  }

  return { kind: "none" };
}

function shadowPatch(
  shadow: LocalShadowStyle,
  patch: Partial<ShadowStyle>,
): NonNullable<LocalShadowStyle> {
  return {
    xPt: patch.xPt ?? shadow?.xPt ?? DEFAULT_SHADOW.xPt,
    yPt: patch.yPt ?? shadow?.yPt ?? DEFAULT_SHADOW.yPt,
    blurPt: patch.blurPt ?? shadow?.blurPt ?? DEFAULT_SHADOW.blurPt,
    color: patch.color ?? shadow?.color ?? DEFAULT_SHADOW.color,
    opacity: patch.opacity ?? shadow?.opacity ?? DEFAULT_SHADOW_OPACITY,
  };
}

function renderEffectControls({
  effect,
  targetKey,
  onUpdateLocalStyle,
}: {
  effect: LocalEffectStyle;
  targetKey: string;
  onUpdateLocalStyle: LocalStyleUpdater;
}) {
  return (
    <>
      <div className={EDITOR_PROPERTY_ROW_CLASS}>
        Effect
        <SelectMenu
          aria-label="Effect"
          variant="flat"
          value={effect.kind ?? "none"}
          options={EFFECT_OPTIONS}
          onChange={(next) =>
            onUpdateLocalStyle({
              effect: resolveEffectForKind(next),
            })
          }
        />
      </div>
      {effect.kind === "blur" ? (
        <RangeField
          label="Blur radius"
          value={effect.radiusPt ?? 12}
          min={0}
          max={48}
          step={1}
          display={(value) => `${value} pt`}
          onChange={(value) =>
            onUpdateLocalStyle({ effect: { kind: "blur", radiusPt: value } })
          }
        />
      ) : null}
      {effect.kind === "glow" ? (
        <div className={EDITOR_FIELD_GRID_CLASS}>
          <EditorColorField
            className="col-span-2"
            targetKey={targetKey}
            label="Glow color"
            value={effect.color ?? DEFAULT_GLOW_COLOR}
            onChange={(value) =>
              onUpdateLocalStyle({
                effect: { ...effect, color: value },
              })
            }
          />
          <div className="col-span-2">
            <NumberField
              label="Glow blur"
              value={effect.blurPt ?? 14}
              min={0}
              max={64}
              onChange={(value) =>
                onUpdateLocalStyle({ effect: { ...effect, blurPt: value } })
              }
            />
          </div>
          <div className="col-span-2">
            <RangeField
              label="Glow opacity"
              value={effect.opacity ?? 0.35}
              min={0}
              max={1}
              step={0.05}
              display={(value) => `${Math.round(value * 100)}%`}
              onChange={(value) =>
                onUpdateLocalStyle({ effect: { ...effect, opacity: value } })
              }
            />
          </div>
        </div>
      ) : null}
    </>
  );
}

function renderBlendModeSelect({
  blendMode,
  onUpdateLocalStyle,
}: {
  blendMode: BlendMode;
  onUpdateLocalStyle: LocalStyleUpdater;
}) {
  return (
    <div className={EDITOR_PROPERTY_ROW_CLASS}>
      Blend mode
      <SelectMenu
        aria-label="Blend mode"
        variant="flat"
        value={blendMode}
        options={BLEND_MODE_OPTIONS}
        onChange={(next) =>
          onUpdateLocalStyle({
            blendMode: next as BlendMode,
          })
        }
      />
    </div>
  );
}

function renderShadowControls({
  shadow,
  targetKey,
  onUpdateLocalStyle,
}: {
  shadow: LocalShadowStyle;
  targetKey: string;
  onUpdateLocalStyle: LocalStyleUpdater;
}) {
  const shadowEnabled = shadow === undefined || shadow.opacity !== 0;
  const updateShadow = (patch: Partial<ShadowStyle>) =>
    onUpdateLocalStyle({ shadow: shadowPatch(shadow, patch) });

  return (
    <>
      <label className="flex items-center gap-2 text-xs text-ds-text-secondary">
        <input
          type="checkbox"
          checked={shadowEnabled}
          onChange={(event) =>
            onUpdateLocalStyle({
              shadow: event.currentTarget.checked
                ? shadowPatch(shadow, {})
                : {
                    xPt: 0,
                    yPt: 0,
                    blurPt: 0,
                    color: DEFAULT_SHADOW_COLOR,
                    opacity: 0,
                  },
            })
          }
        />
        Shadow
      </label>
      {shadowEnabled ? (
        <div className={EDITOR_FIELD_GRID_CLASS}>
          <NumberField
            label="X offset"
            value={shadow?.xPt ?? DEFAULT_SHADOW.xPt}
            onChange={(value) => updateShadow({ xPt: value })}
          />
          <NumberField
            label="Y offset"
            value={shadow?.yPt ?? DEFAULT_SHADOW.yPt}
            onChange={(value) => updateShadow({ yPt: value })}
          />
          <div className="col-span-2">
            <NumberField
              label="Blur"
              value={shadow?.blurPt ?? DEFAULT_SHADOW.blurPt}
              min={0}
              onChange={(value) => updateShadow({ blurPt: value })}
            />
          </div>
          <EditorColorField
            className="col-span-2"
            targetKey={targetKey}
            label="Shadow color"
            value={shadow?.color ?? DEFAULT_SHADOW_COLOR}
            onChange={(value) => updateShadow({ color: value })}
          />
          <div className="col-span-2">
            <RangeField
              label="Shadow opacity"
              value={shadow?.opacity ?? DEFAULT_SHADOW_OPACITY}
              min={0}
              max={1}
              step={0.05}
              display={(value) => `${Math.round(value * 100)}%`}
              onChange={(value) => updateShadow({ opacity: value })}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}

function EffectsPanel({
  node,
  showSharedControls,
  onUpdateLocalStyle,
  onResetToTheme,
}: {
  node: SlideChildNode | undefined;
  showSharedControls: boolean;
  onUpdateLocalStyle: LocalStyleUpdater;
  onResetToTheme: () => void;
}) {
  const opacity = node?.localStyle?.opacity ?? 1;
  const shadow = node?.localStyle?.shadow;
  const effect = node?.localStyle?.effect ?? { kind: "none" as const };
  const blendMode = node?.localStyle?.blendMode ?? "normal";

  return (
    <PanelSection>
      <section className="flex flex-col gap-3 px-2.5 py-1.5">
        {showSharedControls ? (
          <RangeField
            label="Opacity"
            value={opacity}
            min={0}
            max={1}
            step={0.05}
            display={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => onUpdateLocalStyle({ opacity: value })}
          />
        ) : null}
        {renderEffectControls({
          effect,
          targetKey: node?.id ?? "selection",
          onUpdateLocalStyle,
        })}
        {renderBlendModeSelect({ blendMode, onUpdateLocalStyle })}
        {renderShadowControls({
          shadow,
          targetKey: node?.id ?? "selection",
          onUpdateLocalStyle,
        })}
        {showSharedControls ? (
          <button
            type="button"
            onClick={onResetToTheme}
            className={editorActionClass("self-start font-medium")}
          >
            Reset to theme
          </button>
        ) : null}
      </section>
    </PanelSection>
  );
}

// ---------------------------------------------------------------------------
// Arrangement panel (stub — wraps NodeGeometryPanel)
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface InspectorShellProps {
  // Slide context
  activeSlide: SlideNode | undefined;
  deckChrome: DeckChromeConfig | undefined;
  selectedNode: SlideChildNode | undefined;
  selectedResolvedStyle?: StyleObject;
  selectedIds: string[];
  isDecorationSelected: boolean;
  selectedGeneratedSource?: "themeDecoration" | "deckChrome";
  diagnostics: PresentationDiagnostic[];
  layerDecorations?: readonly ResolvedRenderNode[];
  layerChrome?: readonly ResolvedRenderNode[];

  // Slide-level handlers
  onUpdateControls: (patch: Partial<SlideControls>) => void;
  onUpdateProps: (patch: Partial<SlideProps>) => void;
  onUpdateDeckChrome: (patch: Partial<DeckChromeConfig>) => void;
  onUpdateSlideAttributes: (patch: { name?: string; notes?: string }) => void;
  onUpdateSlideLocalStyle: (patch: StylePatch) => void;
  onResetSlideLocalStyle: () => void;
  onUpdateSlideSource: (source: NodeSourceMetadata | undefined) => void;
  onUploadSlideBackgroundImage?: () => void;

  // Node-level handlers
  onUpdateSelectedLayout: (patch: Record<string, unknown>) => void;
  onUpdateSelectedAttributes: (patch: {
    locked?: boolean;
    hidden?: boolean;
  }) => void;
  onUpdateSelectedContent: (patch: Record<string, unknown>) => void;
  onUpdateSelectedLocalStyle: (patch: StylePatch) => void;
  assetResolver?: (assetId: string) => string | undefined;
  onReplaceImage?: () => void;
  onReplaceVisual?: () => void;
  onResetToTheme: () => void;
  onUpdateSelectedSource: (source: NodeSourceMetadata | undefined) => void;
  onRefreshSelectedSource?: () => void;
  sourceRefreshPending?: boolean;
  onUnlinkSelectedSource?: () => void;
  onRelinkSelectedSource?: (block: SourceBlockIndexEntry) => void;
  selectedSourceClassification?: SourceLinkClassification;
  sourceBlocks?: readonly SourceBlockIndexEntry[];
  onChangeStyleBinding: (binding: StyleBinding) => void;
  onAlignSelection: (mode: SelectionAlignMode) => void;
  onDistributeSelection: (mode: SelectionDistributeMode) => void;
  onMatchSize: (mode: SelectionMatchSizeMode) => void;
  onReorderSelection?: (mode: CurrentObjectReorderMode) => void;
  onGroupSelection: () => void;
  onUngroupSelection: () => void;

  // Layers
  onSelectLayer: (nodeId: string) => void;
  onUpdateLayer: (
    nodeId: string,
    patch: { name?: string; locked?: boolean; hidden?: boolean },
  ) => void;
  onReorderLayer: (nodeId: string, targetIndex: number) => void;

  // Decoration
  onDetachDecoration: () => void;

  // Diagnostics
  onDiagnosticAction: (
    action: DiagnosticAction,
    diagnostic: PresentationDiagnostic,
  ) => void;

  // Template
  TEMPLATE_OPTIONS: { kind: SemanticTemplateKind; label: string }[];
  activeTemplate: { layouts: { id: string }[] } | undefined;
  activeLayoutId: string | undefined;
  onReapplyTemplate: (kind: SemanticTemplateKind, layoutId?: string) => void;

  // Mode
  selectionMode: "normal" | "layers";
  onToggleSelectionMode: () => void;
  initialPanel?: InspectorPanelId;
  panel?: InspectorPanelId;
  onPanelChange?: (panel: InspectorPanelId) => void;
  scrollPositionRef?: { current: number };
  onClose?: () => void;
}

export function InspectorShell({
  activeSlide,
  deckChrome,
  selectedNode,
  selectedResolvedStyle,
  selectedIds,
  isDecorationSelected,
  selectedGeneratedSource,
  diagnostics,
  layerDecorations,
  layerChrome,
  onUpdateControls,
  onUpdateProps,
  onUpdateDeckChrome,
  onUpdateSlideAttributes,
  onUpdateSlideLocalStyle,
  onResetSlideLocalStyle,
  onUpdateSlideSource,
  onUploadSlideBackgroundImage,
  onUpdateSelectedLayout,
  onUpdateSelectedAttributes,
  onUpdateSelectedContent,
  onUpdateSelectedLocalStyle,
  assetResolver,
  onReplaceImage,
  onReplaceVisual,
  onResetToTheme,
  onUpdateSelectedSource,
  onRefreshSelectedSource,
  sourceRefreshPending = false,
  onUnlinkSelectedSource,
  onRelinkSelectedSource,
  selectedSourceClassification,
  sourceBlocks,
  onChangeStyleBinding,
  onAlignSelection,
  onDistributeSelection,
  onMatchSize,
  onReorderSelection = () => undefined,
  onGroupSelection,
  onUngroupSelection,
  onSelectLayer,
  onUpdateLayer,
  onReorderLayer,
  onDetachDecoration,
  onDiagnosticAction,
  TEMPLATE_OPTIONS,
  activeTemplate,
  activeLayoutId,
  onReapplyTemplate,
  selectionMode,
  onToggleSelectionMode,
  initialPanel,
  panel: controlledPanel,
  onPanelChange,
  scrollPositionRef,
  onClose,
}: InspectorShellProps): JSX.Element {
  const nodeForRouting = isDecorationSelected ? null : (selectedNode ?? null);
  const multiSelect = selectedIds.length > 1;
  const panels = availablePanels(nodeForRouting, {
    multiSelect,
    isDecoration: isDecorationSelected,
    hasDiagnostics: diagnostics.length > 0,
  });
  const defaultPanel = defaultPanelForNode(
    nodeForRouting,
    isDecorationSelected,
  );

  const [activePanel, setActivePanel] = useState<InspectorPanelId>(() =>
    resolveInspectorPanelContinuity({
      activePanel: initialPanel,
      panels,
      defaultPanel,
    }),
  );

  const effectivePanel = resolveInspectorPanelContinuity({
    activePanel: controlledPanel ?? activePanel,
    panels,
    defaultPanel,
  });

  const inspectorPanelSelectId = useId();
  const inspectorPanelId = (panelId: string) =>
    `presentation-inspector-panel-${panelId}`;

  function handlePanelSelect(panel: InspectorPanelId) {
    setActivePanel(panel);
    onPanelChange?.(panel);
    const nextLayersMode = panel === "layers";
    if (nextLayersMode !== (selectionMode === "layers")) {
      onToggleSelectionMode();
    }
  }

  // Identity label next to the panel selector
  let identityLabel = "Inspector";
  if (isDecorationSelected) {
    identityLabel =
      selectedGeneratedSource === "deckChrome" ? "Deck chrome" : "Decoration";
  } else if (selectedNode) {
    identityLabel =
      selectedNode.type.charAt(0).toUpperCase() + selectedNode.type.slice(1);
    if (selectedNode.name) identityLabel = selectedNode.name;
  } else if (activeSlide) {
    identityLabel = activeSlide.name ?? "Slide";
  }
  if (multiSelect && !isDecorationSelected) {
    identityLabel = `${selectedIds.length} objects selected`;
  }

  const designPanels = panels.filter((panel) =>
    isDesignInspectorPanel(panel.id),
  );
  const designPanelId = designPanels[0]?.id ?? defaultPanel;
  const isDesignView = isDesignInspectorPanel(effectivePanel);
  const viewPanels = inspectorViewPanels(panels);
  const selectionDescription = isDecorationSelected
    ? "Generated element"
    : multiSelect
      ? "Multiple selection"
      : selectedNode
        ? `${selectedNode.type === "connector" ? "Line" : selectedNode.type.charAt(0).toUpperCase() + selectedNode.type.slice(1)} properties`
        : "Slide properties";

  function renderPanel(panel: InspectorPanelId) {
    return (
      <>
        {/* Slide panel */}
        {panel === "slide" && activeSlide && (
          <PanelSection>
            <InspectorSection title="Template" panel="template" expanded>
              <section className="flex flex-col gap-1.5 px-2.5 py-1.5">
                <div className={EDITOR_PROPERTY_ROW_CLASS}>
                  Kind
                  <SelectMenu
                    aria-label="Kind"
                    variant="flat"
                    value={activeSlide.template.kind}
                    options={TEMPLATE_OPTIONS.map((t) => ({
                      value: t.kind,
                      label: t.label,
                    }))}
                    onChange={(next) =>
                      onReapplyTemplate(next as SemanticTemplateKind)
                    }
                  />
                </div>
                {activeTemplate && (
                  <div className={EDITOR_PROPERTY_ROW_CLASS}>
                    Layout
                    <SelectMenu
                      aria-label="Layout"
                      variant="flat"
                      value={
                        activeLayoutId ?? activeTemplate.layouts[0]?.id ?? ""
                      }
                      options={activeTemplate.layouts.map((l) => ({
                        value: l.id,
                        label: l.id,
                      }))}
                      onChange={(next) =>
                        onReapplyTemplate(activeSlide.template.kind, next)
                      }
                    />
                  </div>
                )}
              </section>
            </InspectorSection>
            <InspectorSection
              title="Slide controls"
              panel="slide-controls"
              expanded
            >
              <SlideControlsPanel
                controls={activeSlide.controls}
                props={activeSlide.props}
                onUpdateControls={onUpdateControls}
                onUpdateProps={onUpdateProps}
              />
            </InspectorSection>
            <InspectorSection
              title="Deck chrome"
              panel="deck-chrome"
              expanded={false}
            >
              <DeckChromePanel
                key={activeSlide.id}
                chrome={deckChrome}
                slideProps={activeSlide.props}
                onUpdateChrome={onUpdateDeckChrome}
                onUpdateSlideProps={onUpdateProps}
              />
            </InspectorSection>
            <InspectorSection
              title="Background & source"
              panel="slide-settings"
              expanded
            >
              <SlideSettingsPanel
                slide={activeSlide}
                onUpdateSlide={onUpdateSlideAttributes}
                onUpdateSource={onUpdateSlideSource}
                onUpdateLocalStyle={onUpdateSlideLocalStyle}
                onResetLocalStyle={onResetSlideLocalStyle}
                assetResolver={assetResolver}
                onUploadBackgroundImage={onUploadSlideBackgroundImage}
              />
            </InspectorSection>
          </PanelSection>
        )}

        {/* Notes panel */}
        {panel === "notes" && (
          <NotesPanel
            notes={activeSlide?.notes}
            onUpdateNotes={(notes) => onUpdateSlideAttributes({ notes })}
          />
        )}

        {/* Text panel — content + style controls */}
        {(panel === "text" || panel === "shape") &&
          selectedNode &&
          !isDecorationSelected && (
            <PanelSection>
              <NodeContentPanel
                node={selectedNode}
                onUpdateContent={onUpdateSelectedContent}
              />
            </PanelSection>
          )}

        {/* Image / visual / line / table content panel */}
        {(panel === "image" ||
          panel === "visual" ||
          panel === "line" ||
          panel === "table") &&
          selectedNode &&
          !isDecorationSelected && (
            <PanelSection>
              <NodeContentPanel
                node={selectedNode}
                onUpdateContent={onUpdateSelectedContent}
                assetResolver={assetResolver}
                onReplaceImage={
                  selectedNode.type === "image" ? onReplaceImage : undefined
                }
                onReplaceVisual={
                  selectedNode.type === "visual" ? onReplaceVisual : undefined
                }
              />
            </PanelSection>
          )}

        {/* Adjust panel */}
        {panel === "adjust" && selectedNode && (
          <AdjustPanel
            node={selectedNode}
            onUpdateLocalStyle={onUpdateSelectedLocalStyle}
          />
        )}

        {/* Arrange panel */}
        {panel === "arrange" && multiSelect && (
          <MultiArrangePanel
            selectedCount={selectedIds.length}
            onAlignSelection={onAlignSelection}
            onDistributeSelection={onDistributeSelection}
            onMatchSize={onMatchSize}
            onReorderSelection={onReorderSelection}
            onGroupSelection={onGroupSelection}
            onUngroupSelection={onUngroupSelection}
          />
        )}

        {panel === "arrange" &&
          !multiSelect &&
          selectedNode &&
          !isDecorationSelected && (
            <PanelSection>
              <div className="px-2.5 pb-1">
                <AlignmentControls onAlignSelection={onAlignSelection} />
              </div>
              <NodeGeometryPanel
                node={selectedNode}
                onUpdateLayout={
                  onUpdateSelectedLayout as Parameters<
                    typeof NodeGeometryPanel
                  >[0]["onUpdateLayout"]
                }
                onUpdateAttributes={onUpdateSelectedAttributes}
              />
              <SingleArrangePanel onReorderSelection={onReorderSelection} />
            </PanelSection>
          )}

        {/* Effects panel */}
        {panel === "effects" && (
          <EffectsPanel
            key={`${activeSlide?.id}:${selectedIds.join(":")}`}
            node={selectedNode}
            showSharedControls={multiSelect}
            onUpdateLocalStyle={onUpdateSelectedLocalStyle}
            onResetToTheme={onResetToTheme}
          />
        )}

        {/* Source panel */}
        {panel === "source" && selectedNode && !isDecorationSelected && (
          <PanelSection>
            <NodeSourcePanel
              node={selectedNode}
              onUpdateSource={onUpdateSelectedSource}
              onRefreshSource={onRefreshSelectedSource}
              sourceRefreshPending={sourceRefreshPending}
              onUnlinkSource={onUnlinkSelectedSource}
              onRelinkSource={onRelinkSelectedSource}
              classification={selectedSourceClassification}
              availableBlocks={sourceBlocks}
            />
          </PanelSection>
        )}

        {/* Style panel */}
        {panel === "style" && selectedNode && !isDecorationSelected && (
          <PanelSection>
            <LocalStylePanel
              node={selectedNode}
              resolvedStyle={selectedResolvedStyle}
              onUpdateLocalStyle={onUpdateSelectedLocalStyle}
            />
            <div className="px-2.5">
              <LocalOverrideBadge
                localStyle={selectedNode.localStyle}
                onResetToTheme={onResetToTheme}
              />
            </div>
            {panels.some((option) => option.id === "style") ? (
              <details
                open={effectivePanel === "style"}
                className="mx-3 mb-2 rounded-ds-sm"
              >
                <summary
                  className={cx(
                    "cursor-pointer px-2 py-1.5 text-xs text-ds-text-secondary",
                    FOCUS_RING,
                  )}
                >
                  Theme binding
                </summary>
                <StyleBindingPanel
                  role={selectedNode.role}
                  binding={selectedNode.style}
                  onChangeStyleBinding={onChangeStyleBinding}
                />
              </details>
            ) : null}
          </PanelSection>
        )}

        {/* Layers panel */}
        {panel === "layers" && activeSlide && (
          <PanelSection>
            <LayersPanel
              nodes={activeSlide.children}
              decorations={layerDecorations}
              chrome={layerChrome}
              selectedIds={selectedIds}
              onSelectNode={onSelectLayer}
              onUpdateNode={onUpdateLayer}
              onReorderNode={onReorderLayer}
            />
          </PanelSection>
        )}

        {/* Decoration panel */}
        {panel === "decoration" && isDecorationSelected && (
          <DecorationPanel
            source={selectedGeneratedSource ?? "themeDecoration"}
            onDetach={onDetachDecoration}
          />
        )}

        {/* Diagnostics panel */}
        {panel === "diagnostics" && (
          <PanelSection>
            <DiagnosticsPanel
              diagnostics={diagnostics}
              onAction={onDiagnosticAction}
              hideInfo={false}
            />
          </PanelSection>
        )}
      </>
    );
  }

  const sections: Array<{
    panel: InspectorPanelId;
    title: string;
    expanded: boolean;
  }> = [];
  if (!isDecorationSelected && panels.some((panel) => panel.id === "arrange")) {
    sections.push({
      panel: "arrange",
      title: multiSelect ? "Arrange selection" : "Position & size",
      expanded: true,
    });
  }
  const contentPanel = designPanels.find(
    (panel) => !["arrange", "style", "effects", "adjust"].includes(panel.id),
  );
  if (contentPanel) {
    sections.push({
      panel: contentPanel.id,
      title:
        contentPanel.id === "slide"
          ? "Slide design"
          : contentPanel.id === "decoration"
            ? "Generated element"
            : "Content",
      expanded: true,
    });
  }
  if (
    selectedNode &&
    selectedNode.type !== "group" &&
    !multiSelect &&
    !isDecorationSelected
  ) {
    sections.push({ panel: "style", title: "Appearance", expanded: true });
  }
  for (const panel of designPanels) {
    if (panel.id === "adjust" || panel.id === "effects") {
      sections.push({
        panel: panel.id,
        title: panel.id === "adjust" ? "Image adjustments" : "Effects",
        expanded: effectivePanel === panel.id,
      });
    }
  }

  return (
    <aside
      role="region"
      aria-label="Inspector"
      className="ds-inspector relative flex h-full w-full min-w-0 shrink-0 flex-col overflow-hidden bg-ds-surface font-sans"
    >
      <div className="flex min-h-12 shrink-0 items-center gap-1.5 border-b border-ds-border-subtle px-2.5 py-1.5">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[11px] font-semibold text-ds-text-primary">
            {identityLabel}
          </h3>
          <p className="text-[10px] text-ds-text-muted">
            {selectionDescription}
          </p>
        </div>
        <div className="w-24 shrink-0">
          <InspectorPanelSelect
            id={inspectorPanelSelectId}
            panels={viewPanels}
            value={isDesignView ? designPanelId : effectivePanel}
            diagnosticsCount={diagnostics.length}
            onChange={handlePanelSelect}
          />
        </div>
        {onClose ? (
          <button
            type="button"
            aria-label="Close inspector"
            onClick={onClose}
            className={cx(
              "flex h-6 w-6 shrink-0 items-center justify-center rounded-ds-sm text-ds-text-muted transition-colors hover:bg-ds-state-hover hover:text-ds-text-primary",
              FOCUS_RING,
            )}
          >
            <X size={14} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <div
        ref={(node) => {
          if (node && scrollPositionRef)
            node.scrollTop = scrollPositionRef.current;
        }}
        onScroll={(event) => {
          if (scrollPositionRef)
            scrollPositionRef.current = event.currentTarget.scrollTop;
        }}
        id={inspectorPanelId(isDesignView ? "design" : effectivePanel)}
        role="tabpanel"
        aria-labelledby={inspectorPanelSelectId}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {isDesignView
          ? sections.map(({ panel, title, expanded }) =>
              panel === "slide" ? (
                <PanelSection key={panel}>{renderPanel(panel)}</PanelSection>
              ) : (
                <InspectorSection
                  key={`${effectivePanel}-${panel}`}
                  panel={panel}
                  title={title}
                  expanded={expanded}
                >
                  {renderPanel(panel)}
                </InspectorSection>
              ),
            )
          : renderPanel(effectivePanel)}
      </div>
    </aside>
  );
}
