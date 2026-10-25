"use client";

import {
  EDITOR_PROPERTY_ROW_CLASS,
  EDITOR_FIELD_GRID_CLASS,
  EDITOR_FIELD_STACK_CLASS,
  EditorColorField,
  EditorNumberInput,
  EditorRangeField,
  editorActionClass,
  editorControlClass,
} from "./editor-primitives";

import type { JSX } from "react";
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  Italic,
  Underline,
} from "lucide-react";

import type { SlideChildNode } from "@/lib/presentation/schema";
import type { StyleObject, StylePatch } from "@/lib/presentation/style-schema";

import { SelectMenu, type SelectMenuOption } from "@/components/ui/select-menu";
import {
  matchSlideFont,
  SLIDE_FONT_OPTIONS,
  slideFontCssStack,
} from "@/lib/presentation/slide-fonts";

const TEXT_WEIGHT_OPTIONS: readonly SelectMenuOption[] = [
  { value: "300", label: "Light" },
  { value: "400", label: "Regular" },
  { value: "600", label: "Semibold" },
  { value: "700", label: "Bold" },
];

const TEXT_ALIGN_OPTIONS = [
  { value: "left", label: "Align left", icon: AlignLeft },
  { value: "center", label: "Align center", icon: AlignCenter },
  { value: "right", label: "Align right", icon: AlignRight },
] as const;

const CONNECTOR_DASH_OPTIONS: readonly SelectMenuOption[] = [
  { value: "solid", label: "Solid" },
  { value: "dashed", label: "Dashed" },
  { value: "dotted", label: "Dotted" },
];

const CONNECTOR_ARROW_OPTIONS: readonly SelectMenuOption[] = [
  { value: "none", label: "None" },
  { value: "arrow", label: "Arrow" },
  { value: "filled", label: "Filled" },
];

const VISUAL_THEME_OPTIONS: readonly SelectMenuOption[] = [
  { value: "default", label: "Default" },
  { value: "accent", label: "Accent" },
  { value: "muted", label: "Muted" },
  { value: "contrast", label: "Contrast" },
];

const FONT_FAMILY_OPTIONS: readonly SelectMenuOption[] = [
  { value: "", label: "Theme default", disabled: true },
  ...SLIDE_FONT_OPTIONS.map((font) => ({
    value: font.id,
    textValue: font.label,
    label: font.label,
  })),
];
import {
  clampToRange,
  parseFiniteNumberInput,
  sanitizeBoundedNumber,
} from "./numeric-sanitization";

export interface LocalStylePanelProps {
  node: SlideChildNode;
  resolvedStyle?: StyleObject;
  onUpdateLocalStyle: (patch: StylePatch) => void;
}

function solidColor(fill: unknown): string | undefined {
  if (
    typeof fill === "object" &&
    fill !== null &&
    "type" in fill &&
    fill.type === "solid" &&
    "color" in fill &&
    typeof fill.color === "string"
  ) {
    return fill.color;
  }
  return undefined;
}

export function solidFillColor(
  localStyle: StylePatch | undefined,
  resolvedStyle?: StyleObject,
): string {
  const fill = resolvedStyle?.fill ?? localStyle?.fill;
  const color = solidColor(fill);
  if (color) return color;
  const localColor = solidColor(localStyle?.fill);
  return localColor ?? "#ffffff";
}

export function resolvedStrokeWidth(
  localStyle: StylePatch | undefined,
  resolvedStyle?: StyleObject,
): number {
  return resolvedStyle?.stroke?.widthPt ?? localStyle?.stroke?.widthPt ?? 1;
}

export function resolvedConnectorStrokeWidth(
  localStyle: StylePatch | undefined,
  resolvedStyle?: StyleObject,
): number {
  return (
    resolvedStyle?.connector?.stroke?.widthPt ??
    localStyle?.connector?.stroke?.widthPt ??
    1.5
  );
}

export function textFontSize(
  localStyle: StylePatch | undefined,
  resolvedStyle?: StyleObject,
): number {
  return resolvedStyle?.text?.fontSizePt ?? localStyle?.text?.fontSizePt ?? 14;
}

export function textLineHeight(
  localStyle: StylePatch | undefined,
  resolvedStyle?: StyleObject,
): number {
  return (
    resolvedStyle?.text?.lineHeight ?? localStyle?.text?.lineHeight ?? 1.15
  );
}

export function textFontFamily(
  localStyle: StylePatch | undefined,
  resolvedStyle?: StyleObject,
): string | undefined {
  const fontFamily =
    resolvedStyle?.text?.fontFamily ?? localStyle?.text?.fontFamily;
  return typeof fontFamily === "string" ? fontFamily : undefined;
}

export function textColorValue(
  localStyle: StylePatch | undefined,
  resolvedStyle?: StyleObject,
): string {
  const resolved = resolvedStyle?.text?.color;
  if (typeof resolved === "string") return resolved;
  const local = localStyle?.text?.color;
  if (typeof local === "string") return local;
  return "#111111";
}

export function strokeColor(
  localStyle: StylePatch | undefined,
  resolvedStyle?: StyleObject,
): string {
  if (typeof resolvedStyle?.stroke?.color === "string") {
    return resolvedStyle.stroke.color;
  }
  return typeof localStyle?.stroke?.color === "string"
    ? localStyle.stroke.color
    : "#111111";
}

export function connectorStrokeColor(
  localStyle: StylePatch | undefined,
  resolvedStyle?: StyleObject,
): string {
  if (typeof resolvedStyle?.connector?.stroke?.color === "string") {
    return resolvedStyle.connector.stroke.color;
  }
  return typeof localStyle?.connector?.stroke?.color === "string"
    ? localStyle.connector.stroke.color
    : "#111111";
}

export function tableFillColor(
  fill: StylePatch["table"] extends { headerFill?: infer F } ? F : unknown,
  fallback: string,
): string {
  return typeof fill === "object" &&
    fill !== null &&
    "type" in fill &&
    fill.type === "solid" &&
    "color" in fill &&
    typeof fill.color === "string"
    ? fill.color
    : fallback;
}

export function editableFillColor(fill: StylePatch["fill"]) {
  switch (fill?.type) {
    case "solid":
    case "pattern":
      return fill.color;
    case "linearGradient":
      return fill.stops?.[0]?.color ?? fill.from;
    case "radialGradient":
      return fill.stops?.[0]?.color ?? fill.inner;
    case "conicGradient":
    case "repeatingLinearGradient":
      return fill.stops?.[0]?.color;
    default:
      return undefined;
  }
}

export function fillColorPatch(
  fill: StylePatch["fill"],
  color: string,
): StylePatch["fill"] {
  const stops =
    fill && "stops" in fill && fill.stops?.length
      ? {
          stops: fill.stops.map((stop, index) =>
            index === 0 ? { ...stop, color } : stop,
          ),
        }
      : {};
  switch (fill?.type) {
    case "image":
      return undefined;
    case "pattern":
      return { ...fill, color };
    case "linearGradient":
      return { ...fill, from: color, ...stops };
    case "radialGradient":
      return { ...fill, inner: color, ...stops };
    case "conicGradient":
    case "repeatingLinearGradient":
      return fill.stops?.length ? { ...fill, ...stops } : undefined;
    default:
      return { ...fill, type: "solid", color };
  }
}

function fillColorReadOnly(fill: StylePatch["fill"]) {
  return (
    fill?.type === "image" ||
    ((fill?.type === "conicGradient" ||
      fill?.type === "repeatingLinearGradient") &&
      !fill.stops?.length)
  );
}

function fillColorTarget(owner: string, fill: StylePatch["fill"]) {
  return `${owner}:${fill?.type ?? "solid"}:${fill && "stops" in fill ? (fill.stops?.[0]?.offsetPct ?? "") : ""}`;
}

export function LocalStylePanel({
  node,
  resolvedStyle,
  onUpdateLocalStyle,
}: LocalStylePanelProps): JSX.Element {
  const textColor = textColorValue(node.localStyle, resolvedStyle);
  const fontSize = textFontSize(node.localStyle, resolvedStyle);
  const lineHeight = textLineHeight(node.localStyle, resolvedStyle);
  const currentFontFamily = textFontFamily(node.localStyle, resolvedStyle);
  const selectedFont = currentFontFamily
    ? matchSlideFont(currentFontFamily)
    : undefined;
  const selectedFontId = selectedFont?.id ?? "";
  const opacity = resolvedStyle?.opacity ?? node.localStyle?.opacity ?? 1;
  const shapeStrokeWidth = resolvedStrokeWidth(node.localStyle, resolvedStyle);
  const currentStrokeColor = strokeColor(node.localStyle, resolvedStyle);
  const connectorWidth = resolvedConnectorStrokeWidth(
    node.localStyle,
    resolvedStyle,
  );
  const currentConnectorStrokeColor = connectorStrokeColor(
    node.localStyle,
    resolvedStyle,
  );
  const textWeight =
    resolvedStyle?.text?.weight ?? node.localStyle?.text?.weight;
  const textAlign = resolvedStyle?.text?.align ?? node.localStyle?.text?.align;
  const textItalic =
    resolvedStyle?.text?.italic ?? node.localStyle?.text?.italic;
  const textUnderline =
    resolvedStyle?.text?.underline ?? node.localStyle?.text?.underline;
  const canEditText = node.type === "text";
  const canEditFill = node.type === "shape" || node.type === "text";
  const canEditStroke = node.type === "shape";
  const canEditConnector = node.type === "connector";
  const canEditVisual = node.type === "visual";
  const canEditTable = node.type === "table";
  const fill = node.localStyle?.fill ?? resolvedStyle?.fill;
  const fillValue = editableFillColor(fill);
  const resolvedFillValue = editableFillColor(resolvedStyle?.fill);
  const fillReadOnly = fillColorReadOnly(fill);
  const connectorDash =
    resolvedStyle?.connector?.stroke?.dash ??
    node.localStyle?.connector?.stroke?.dash;
  const connectorStartArrow =
    resolvedStyle?.connector?.startArrow ??
    node.localStyle?.connector?.startArrow;
  const connectorEndArrow =
    resolvedStyle?.connector?.endArrow ?? node.localStyle?.connector?.endArrow;
  const tableHeaderFillColor = tableFillColor(
    resolvedStyle?.table?.headerFill,
    tableFillColor(node.localStyle?.table?.headerFill, "#f8fafc"),
  );
  const headerFill =
    node.localStyle?.table?.headerFill ?? resolvedStyle?.table?.headerFill;
  const rowFill =
    node.localStyle?.table?.rowFill ?? resolvedStyle?.table?.rowFill;
  const alternateFill =
    node.localStyle?.table?.alternateRowFill ??
    resolvedStyle?.table?.alternateRowFill;
  const tableRowFillColor = tableFillColor(
    resolvedStyle?.table?.rowFill,
    tableFillColor(node.localStyle?.table?.rowFill, "#ffffff"),
  );
  const tableAlternateFillColor = tableFillColor(
    resolvedStyle?.table?.alternateRowFill,
    tableFillColor(node.localStyle?.table?.alternateRowFill, "#f8fafc"),
  );

  return (
    <section
      aria-label="Local Style"
      className="flex flex-col gap-2 px-2.5 pb-1.5"
    >
      {canEditText ? (
        <div
          role="group"
          aria-label="Typography"
          className="flex flex-col gap-1.5 border-b border-ds-border-subtle pb-1.5"
        >
          <div className={EDITOR_PROPERTY_ROW_CLASS}>
            <span>Font family</span>
            <SelectMenu
              aria-label="Font family"
              variant="flat"
              value={selectedFontId}
              options={FONT_FAMILY_OPTIONS}
              buttonClassName={selectedFont ? undefined : "text-ds-text-muted"}
              onChange={(next) => {
                const cssStack = slideFontCssStack(next);
                if (!cssStack) return;
                onUpdateLocalStyle({ text: { fontFamily: cssStack } });
              }}
            />
          </div>
          <div className={EDITOR_FIELD_GRID_CLASS}>
            <label className={EDITOR_FIELD_STACK_CLASS}>
              Font size
              <EditorNumberInput
                key={node.id}
                value={fontSize}
                min={4}
                max={160}
                step={1}
                onValueChange={(fontSize) => {
                  onUpdateLocalStyle({
                    text: { fontSizePt: fontSize },
                  });
                }}
                className="h-7"
              />
            </label>
            <div className={EDITOR_FIELD_STACK_CLASS}>
              Weight
              <SelectMenu
                aria-label="Weight"
                variant="flat"
                value={String(textWeight ?? 400)}
                options={TEXT_WEIGHT_OPTIONS}
                onChange={(next) => {
                  const parsed = parseFiniteNumberInput(next);
                  if (parsed === undefined) return;
                  onUpdateLocalStyle({
                    text: {
                      weight: Math.round(clampToRange(parsed, 100, 900)),
                    },
                  });
                }}
              />
            </div>
          </div>
          <div className="flex min-h-7 items-center gap-1">
            <div
              role="group"
              aria-label="Text alignment"
              className="grid flex-1 grid-cols-3 gap-1"
            >
              {TEXT_ALIGN_OPTIONS.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-label={label}
                  title={label}
                  aria-pressed={(textAlign ?? "left") === value}
                  onClick={() => onUpdateLocalStyle({ text: { align: value } })}
                  className={editorActionClass(
                    `flex h-7 items-center justify-center ${(textAlign ?? "left") === value ? "bg-ds-state-active text-ds-text-primary" : ""}`,
                  )}
                >
                  <Icon size={14} aria-hidden="true" />
                </button>
              ))}
            </div>
            <span
              aria-hidden="true"
              className="mx-1 h-4 w-px bg-ds-border-subtle"
            />
            <button
              type="button"
              aria-label="Italic"
              title="Italic"
              aria-pressed={textItalic === true}
              onClick={() =>
                onUpdateLocalStyle({ text: { italic: !textItalic } })
              }
              className={editorActionClass(
                `flex h-7 w-8 items-center justify-center ${textItalic ? "bg-ds-state-active" : ""}`,
              )}
            >
              <Italic size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Underline"
              title="Underline"
              aria-pressed={textUnderline === true}
              onClick={() =>
                onUpdateLocalStyle({ text: { underline: !textUnderline } })
              }
              className={editorActionClass(
                `flex h-7 w-8 items-center justify-center ${textUnderline ? "bg-ds-state-active" : ""}`,
              )}
            >
              <Underline size={14} aria-hidden="true" />
            </button>
          </div>
          <EditorRangeField
            label="Line height"
            value={lineHeight}
            min={0.8}
            max={2}
            step={0.05}
            display={(value) => value.toFixed(2)}
            onChange={(value) => {
              const next = sanitizeBoundedNumber(value, 0.8, 2);
              if (next === undefined) return;
              onUpdateLocalStyle({ text: { lineHeight: next } });
            }}
          />
          <EditorColorField
            targetKey={node.id}
            label="Text color"
            value={node.localStyle?.text?.color ?? textColor}
            resolvedValue={
              typeof resolvedStyle?.text?.color === "string"
                ? resolvedStyle.text.color
                : undefined
            }
            onChange={(color) => onUpdateLocalStyle({ text: { color } })}
          />
        </div>
      ) : null}
      {canEditFill ? (
        <EditorColorField
          targetKey={fillColorTarget(node.id, fill)}
          label="Fill color"
          value={
            fillValue ??
            (fillReadOnly ? "" : solidFillColor(node.localStyle, resolvedStyle))
          }
          resolvedValue={
            typeof resolvedFillValue === "string"
              ? resolvedFillValue
              : undefined
          }
          valueLabel={
            fillReadOnly
              ? fill?.type === "image"
                ? "Image fill"
                : "No color stop"
              : undefined
          }
          disabled={fillReadOnly}
          onChange={(color) =>
            onUpdateLocalStyle({ fill: fillColorPatch(fill, color) })
          }
        />
      ) : null}
      {canEditStroke ? (
        <div className="flex flex-col gap-1.5">
          <EditorColorField
            targetKey={node.id}
            label="Stroke color"
            value={node.localStyle?.stroke?.color ?? currentStrokeColor}
            resolvedValue={
              typeof resolvedStyle?.stroke?.color === "string"
                ? resolvedStyle.stroke.color
                : undefined
            }
            onChange={(color) =>
              onUpdateLocalStyle({
                stroke: {
                  ...node.localStyle?.stroke,
                  color,
                  widthPt: shapeStrokeWidth,
                },
              })
            }
          />
          <label className={EDITOR_PROPERTY_ROW_CLASS}>
            Stroke width
            <input
              type="number"
              value={shapeStrokeWidth}
              min={0}
              max={24}
              step={0.5}
              onChange={(event) => {
                const parsed = parseFiniteNumberInput(
                  event.currentTarget.value,
                );
                const widthPt =
                  parsed === undefined
                    ? undefined
                    : sanitizeBoundedNumber(parsed, 0, 24);
                if (widthPt === undefined) return;
                onUpdateLocalStyle({
                  stroke: {
                    color: node.localStyle?.stroke?.color ?? currentStrokeColor,
                    widthPt,
                  },
                });
              }}
              className={editorControlClass("h-7")}
            />
          </label>
        </div>
      ) : null}
      {canEditConnector ? (
        <div className={EDITOR_FIELD_GRID_CLASS}>
          <EditorColorField
            targetKey={node.id}
            label="Line color"
            className="col-span-2"
            value={
              node.localStyle?.connector?.stroke?.color ??
              currentConnectorStrokeColor
            }
            resolvedValue={
              typeof resolvedStyle?.connector?.stroke?.color === "string"
                ? resolvedStyle.connector.stroke.color
                : undefined
            }
            onChange={(color) =>
              onUpdateLocalStyle({
                connector: {
                  ...node.localStyle?.connector,
                  stroke: {
                    ...node.localStyle?.connector?.stroke,
                    color,
                    widthPt: connectorWidth,
                  },
                },
              })
            }
          />
          <label className={EDITOR_FIELD_STACK_CLASS}>
            Line width
            <input
              type="number"
              value={connectorWidth}
              min={0.5}
              max={24}
              step={0.5}
              onChange={(event) => {
                const parsed = parseFiniteNumberInput(
                  event.currentTarget.value,
                );
                const widthPt =
                  parsed === undefined
                    ? undefined
                    : sanitizeBoundedNumber(parsed, 0.5, 24);
                if (widthPt === undefined) return;
                onUpdateLocalStyle({
                  connector: {
                    ...node.localStyle?.connector,
                    stroke: {
                      ...node.localStyle?.connector?.stroke,
                      color:
                        node.localStyle?.connector?.stroke?.color ??
                        currentConnectorStrokeColor,
                      widthPt,
                    },
                  },
                });
              }}
              className={editorControlClass("h-7")}
            />
          </label>
          <div className={EDITOR_FIELD_STACK_CLASS}>
            Dash
            <SelectMenu
              aria-label="Dash"
              variant="flat"
              value={connectorDash ?? "solid"}
              options={CONNECTOR_DASH_OPTIONS}
              onChange={(next) =>
                onUpdateLocalStyle({
                  connector: {
                    ...node.localStyle?.connector,
                    stroke: {
                      color: currentConnectorStrokeColor,
                      widthPt: connectorWidth,
                      dash: next as "solid" | "dashed" | "dotted",
                    },
                  },
                })
              }
            />
          </div>
          <div className={EDITOR_FIELD_STACK_CLASS}>
            Start arrow
            <SelectMenu
              aria-label="Start arrow"
              variant="flat"
              value={connectorStartArrow ?? "none"}
              options={CONNECTOR_ARROW_OPTIONS}
              onChange={(next) =>
                onUpdateLocalStyle({
                  connector: {
                    ...node.localStyle?.connector,
                    startArrow: next as "none" | "arrow" | "filled",
                  },
                })
              }
            />
          </div>
          <div className={EDITOR_FIELD_STACK_CLASS}>
            End arrow
            <SelectMenu
              aria-label="End arrow"
              variant="flat"
              value={connectorEndArrow ?? "arrow"}
              options={CONNECTOR_ARROW_OPTIONS}
              onChange={(next) =>
                onUpdateLocalStyle({
                  connector: {
                    ...node.localStyle?.connector,
                    endArrow: next as "none" | "arrow" | "filled",
                  },
                })
              }
            />
          </div>
        </div>
      ) : null}
      {canEditVisual ? (
        <div className={EDITOR_FIELD_GRID_CLASS}>
          <div className={EDITOR_FIELD_STACK_CLASS}>
            Visual theme
            <SelectMenu
              aria-label="Visual theme"
              variant="flat"
              value={node.localStyle?.visual?.styleThemeId ?? "default"}
              options={VISUAL_THEME_OPTIONS}
              onChange={(next) =>
                onUpdateLocalStyle({
                  visual: { styleThemeId: next },
                })
              }
            />
          </div>
          <label className="flex items-center gap-1.5 self-end text-xs text-ds-text-secondary">
            <input
              type="checkbox"
              checked={node.localStyle?.visual?.transparentBackground === true}
              onChange={(event) =>
                onUpdateLocalStyle({
                  visual: {
                    ...node.localStyle?.visual,
                    transparentBackground: event.currentTarget.checked,
                  },
                })
              }
            />
            Transparent
          </label>
          {(["primary", "secondary", "accent", "muted"] as const).map(
            (channel) => (
              <EditorColorField
                targetKey={node.id}
                key={channel}
                label={`${channel} color`}
                className="col-span-2"
                value={
                  node.localStyle?.visual?.channelColors?.[channel] ??
                  (channel === "primary"
                    ? "#2563eb"
                    : channel === "secondary"
                      ? "#64748b"
                      : channel === "accent"
                        ? "#f59e0b"
                        : "#94a3b8")
                }
                onChange={(color) =>
                  onUpdateLocalStyle({
                    visual: {
                      ...node.localStyle?.visual,
                      channelColors: {
                        ...node.localStyle?.visual?.channelColors,
                        [channel]: color,
                      },
                    },
                  })
                }
              />
            ),
          )}
        </div>
      ) : null}
      {canEditTable ? (
        <div className={EDITOR_FIELD_GRID_CLASS}>
          <EditorColorField
            targetKey={fillColorTarget(node.id, headerFill)}
            label="Header fill"
            className="col-span-2"
            value={
              editableFillColor(headerFill) ??
              (fillColorReadOnly(headerFill) ? "" : tableHeaderFillColor)
            }
            valueLabel={
              fillColorReadOnly(headerFill)
                ? headerFill?.type === "image"
                  ? "Image fill"
                  : "No color stop"
                : undefined
            }
            disabled={fillColorReadOnly(headerFill)}
            onChange={(color) =>
              onUpdateLocalStyle({
                table: {
                  ...node.localStyle?.table,
                  headerFill: fillColorPatch(headerFill, color),
                },
              })
            }
          />
          <EditorColorField
            targetKey={fillColorTarget(node.id, rowFill)}
            label="Row fill"
            className="col-span-2"
            value={
              editableFillColor(rowFill) ??
              (fillColorReadOnly(rowFill) ? "" : tableRowFillColor)
            }
            valueLabel={
              fillColorReadOnly(rowFill)
                ? rowFill?.type === "image"
                  ? "Image fill"
                  : "No color stop"
                : undefined
            }
            disabled={fillColorReadOnly(rowFill)}
            onChange={(color) =>
              onUpdateLocalStyle({
                table: {
                  ...node.localStyle?.table,
                  rowFill: fillColorPatch(rowFill, color),
                },
              })
            }
          />
          <EditorColorField
            targetKey={fillColorTarget(node.id, alternateFill)}
            label="Alternate fill"
            className="col-span-2"
            value={
              editableFillColor(alternateFill) ??
              (fillColorReadOnly(alternateFill) ? "" : tableAlternateFillColor)
            }
            valueLabel={
              fillColorReadOnly(alternateFill)
                ? alternateFill?.type === "image"
                  ? "Image fill"
                  : "No color stop"
                : undefined
            }
            disabled={fillColorReadOnly(alternateFill)}
            onChange={(color) =>
              onUpdateLocalStyle({
                table: {
                  ...node.localStyle?.table,
                  alternateRowFill: fillColorPatch(alternateFill, color),
                },
              })
            }
          />
          <EditorColorField
            targetKey={node.id}
            label="Border color"
            className="col-span-2"
            value={node.localStyle?.table?.border?.color ?? "#cbd5e1"}
            onChange={(color) =>
              onUpdateLocalStyle({
                table: {
                  ...node.localStyle?.table,
                  border: {
                    color,
                    widthPt: node.localStyle?.table?.border?.widthPt ?? 1,
                  },
                },
              })
            }
          />
          <label className={EDITOR_FIELD_STACK_CLASS}>
            Border width
            <input
              type="number"
              value={node.localStyle?.table?.border?.widthPt ?? 1}
              min={0}
              max={8}
              step={0.5}
              onChange={(event) => {
                const parsed = parseFiniteNumberInput(
                  event.currentTarget.value,
                );
                const widthPt =
                  parsed === undefined
                    ? undefined
                    : sanitizeBoundedNumber(parsed, 0, 8);
                if (widthPt === undefined) return;
                onUpdateLocalStyle({
                  table: {
                    ...node.localStyle?.table,
                    border: {
                      color:
                        typeof node.localStyle?.table?.border?.color ===
                        "string"
                          ? node.localStyle.table.border.color
                          : "#cbd5e1",
                      widthPt,
                    },
                  },
                });
              }}
              className={editorControlClass("h-7")}
            />
          </label>
          <label className={EDITOR_FIELD_STACK_CLASS}>
            Cell padding
            <input
              type="number"
              value={node.localStyle?.table?.cellPaddingPt?.top ?? 4}
              min={0}
              max={24}
              step={1}
              onChange={(event) => {
                const parsed = parseFiniteNumberInput(
                  event.currentTarget.value,
                );
                const padding =
                  parsed === undefined
                    ? undefined
                    : sanitizeBoundedNumber(parsed, 0, 24);
                if (padding === undefined) return;
                onUpdateLocalStyle({
                  table: {
                    ...node.localStyle?.table,
                    cellPaddingPt: {
                      top: padding,
                      right: padding,
                      bottom: padding,
                      left: padding,
                    },
                  },
                });
              }}
              className={editorControlClass("h-7")}
            />
          </label>
        </div>
      ) : null}
      <EditorRangeField
        label="Opacity"
        value={opacity}
        min={0}
        max={1}
        step={0.05}
        display={(value) => `${Math.round(value * 100)}%`}
        onChange={(value) => {
          const nextOpacity = sanitizeBoundedNumber(value, 0, 1);
          if (nextOpacity === undefined) return;
          onUpdateLocalStyle({ opacity: nextOpacity });
        }}
      />
    </section>
  );
}
