"use client";

import { useState, type JSX } from "react";
import {
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
  Columns3,
  Rows3,
  Trash2,
} from "lucide-react";

import type {
  ConnectorAnchor,
  ConnectorContent,
  ImageCrop,
  ShapeKind,
  SlideChildNode,
  TableContent,
  TextContent,
} from "@/lib/presentation/schema";
import { updateTableCellContent } from "@/lib/presentation/table-cell-editing";

import { SelectMenu, type SelectMenuOption } from "@/components/ui/select-menu";
import { Tooltip } from "@/components/ui/tooltip";
import { EDITOR_FOCUS_RING } from "@/components/ui/tokens";
import {
  parseFiniteNumberInput,
  sanitizePercentPoint,
  updateImageCropSide,
} from "./numeric-sanitization";
import {
  EDITOR_FIELD_STACK_CLASS,
  EDITOR_FIELD_GRID_CLASS,
  EDITOR_PROPERTY_ROW_CLASS,
  editorActionClass,
  editorControlClass,
} from "./editor-primitives";

export interface NodeContentPanelProps {
  node: SlideChildNode;
  onUpdateContent: (patch: Record<string, unknown>) => void;
  assetResolver?: (assetId: string) => string | undefined;
  onReplaceImage?: () => void;
  onReplaceVisual?: () => void;
}

const SHAPE_OPTIONS: ShapeKind[] = [
  "rect",
  "ellipse",
  "line",
  "triangle",
  "diamond",
  "circle",
  "square",
];

const CONNECTOR_ANCHORS: ConnectorAnchor[] = [
  "center",
  "top",
  "right",
  "bottom",
  "left",
];

const SHAPE_MENU_OPTIONS: readonly SelectMenuOption[] = SHAPE_OPTIONS.map(
  (shape) => ({ value: shape, label: shape }),
);

const IMAGE_FIT_OPTIONS: readonly SelectMenuOption[] = [
  { value: "contain", label: "contain" },
  { value: "cover", label: "cover" },
  { value: "fill", label: "fill" },
  { value: "none", label: "none" },
];

const CONNECTOR_ROUTING_OPTIONS: readonly SelectMenuOption[] = [
  { value: "straight", label: "straight" },
  { value: "curved", label: "curved" },
  { value: "elbow", label: "step" },
];

const CONNECTOR_ENDPOINT_KIND_OPTIONS: readonly SelectMenuOption[] = [
  { value: "point", label: "Point" },
  { value: "node", label: "Node" },
];

const CONNECTOR_ANCHOR_OPTIONS: readonly SelectMenuOption[] =
  CONNECTOR_ANCHORS.map((anchor) => ({ value: anchor, label: anchor }));

const TABLE_CELL_INPUT_CLASS = `ds-control h-7 min-w-0 w-full border-0 bg-transparent px-1.5 text-[11px] text-ds-text-primary ${EDITOR_FOCUS_RING}`;

const TABLE_STRUCTURE_ICONS = {
  row: { before: ArrowUpToLine, after: ArrowDownToLine, delete: Trash2 },
  column: { before: ArrowLeftToLine, after: ArrowRightToLine, delete: Trash2 },
} as const;

export function textValue(content: TextContent): string {
  return content.paragraphs.map((paragraph) => paragraph.text).join("\n");
}

export function textContentFromValue(
  value: string,
  idPrefix: string,
): TextContent {
  const lines = value.split("\n");
  return {
    paragraphs: lines.map((text, index) => ({
      id: `${idPrefix}-p-${index + 1}`,
      text,
    })),
  };
}

export function updateTableCell(
  table: TableContent,
  rowIndex: number,
  cellIndex: number,
  text: string,
): TableContent {
  return updateTableCellContent(table, rowIndex, cellIndex, (cell) => ({
    ...cell,
    text,
  }));
}

export function emptyTableRow(table: TableContent, id: string) {
  return { id, cells: table.columns.map(() => ({ text: "" })) };
}

function uniqueTableItemId(prefix: string, existingIds: string[]): string {
  const usedIds = new Set(existingIds);
  const baseId = `${prefix}-${Date.now().toString(36)}`;
  let candidate = baseId;
  let suffix = 1;

  while (usedIds.has(candidate)) {
    candidate = `${baseId}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

export function insertTableRow(
  table: TableContent,
  index: number,
  position: "before" | "after",
  nodeId: string,
): TableContent {
  const rows = [...table.rows];
  const target = position === "before" ? index : index + 1;
  rows.splice(
    Math.max(0, Math.min(rows.length, target)),
    0,
    emptyTableRow(
      table,
      uniqueTableItemId(
        `${nodeId}-row`,
        table.rows.map((row) => row.id),
      ),
    ),
  );
  return { ...table, rows };
}

export function deleteTableRow(
  table: TableContent,
  index: number,
): TableContent {
  if (table.rows.length <= 1) return table;
  return { ...table, rows: table.rows.filter((_row, i) => i !== index) };
}

export function insertTableColumn(
  table: TableContent,
  index: number,
  position: "before" | "after",
  nodeId: string,
): TableContent {
  const target = position === "before" ? index : index + 1;
  const columnIndex = Math.max(0, Math.min(table.columns.length, target));
  const column = {
    id: uniqueTableItemId(
      `${nodeId}-col`,
      table.columns.map((column) => column.id),
    ),
    label: `Column ${columnIndex + 1}`,
  };
  return {
    ...table,
    columns: [
      ...table.columns.slice(0, columnIndex),
      column,
      ...table.columns.slice(columnIndex),
    ],
    rows: table.rows.map((row) => ({
      ...row,
      cells: [
        ...row.cells.slice(0, columnIndex),
        { text: "" },
        ...row.cells.slice(columnIndex),
      ],
    })),
  };
}

export function deleteTableColumn(
  table: TableContent,
  index: number,
): TableContent {
  if (table.columns.length <= 1) return table;
  return {
    ...table,
    columns: table.columns.filter((_column, i) => i !== index),
    rows: table.rows.map((row) => ({
      ...row,
      cells: row.cells.filter((_cell, i) => i !== index),
    })),
  };
}

export function updateConnectorPoint(
  content: ConnectorContent,
  side: "from" | "to",
  axis: "x" | "y",
  value: number,
): ConnectorContent {
  const sanitized = sanitizePercentPoint(value);
  if (sanitized === undefined) return content;
  const endpoint = content[side];
  if (endpoint.kind !== "point") return content;
  return {
    ...content,
    [side]: {
      ...endpoint,
      point: { ...endpoint.point, [axis]: sanitized },
    },
  };
}

export function nextImageCrop(
  crop: ImageCrop | undefined,
  side: keyof ImageCrop,
  value: number,
): ImageCrop | undefined {
  return updateImageCropSide(crop, side, value);
}

export function NodeContentPanel({
  node,
  onUpdateContent,
  assetResolver,
  onReplaceImage,
  onReplaceVisual,
}: NodeContentPanelProps): JSX.Element {
  const [targetRowIndex, setTargetRowIndex] = useState(0);
  const [targetColumnIndex, setTargetColumnIndex] = useState(0);
  const tableRowIndex =
    node.type === "table"
      ? Math.max(0, Math.min(targetRowIndex, node.content.rows.length - 1))
      : 0;
  const tableColumnIndex =
    node.type === "table"
      ? Math.max(
          0,
          Math.min(targetColumnIndex, node.content.columns.length - 1),
        )
      : 0;
  return (
    <section aria-label="Content" className="flex flex-col gap-2 px-2.5 pb-1.5">
      {node.type === "text" ? (
        <label className={EDITOR_FIELD_STACK_CLASS}>
          Text content
          <textarea
            value={textValue(node.content)}
            rows={3}
            onChange={(event) =>
              onUpdateContent(
                textContentFromValue(event.currentTarget.value, node.id),
              )
            }
            className={editorControlClass("h-16 w-full")}
          />
        </label>
      ) : null}
      {node.type === "shape" ? (
        <div className={EDITOR_PROPERTY_ROW_CLASS}>
          Shape
          <SelectMenu
            aria-label="Shape"
            variant="flat"
            value={node.content.shape}
            options={SHAPE_MENU_OPTIONS}
            onChange={(next) =>
              onUpdateContent({
                shape: next as ShapeKind,
              })
            }
          />
        </div>
      ) : null}
      {node.type === "image" ? (
        <>
          {(() => {
            const assetPreview = assetResolver?.(node.content.assetId);
            return (
              <>
                <div className="overflow-hidden rounded-ds-sm bg-ds-surface-sunken">
                  {assetPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={assetPreview}
                      alt={node.content.alt ?? ""}
                      className="h-24 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-24 items-center justify-center text-xs text-ds-text-muted">
                      No image preview
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-ds-text-muted">
                  {assetPreview
                    ? "Image snapshot is available."
                    : "Image snapshot is unavailable."}
                </p>
              </>
            );
          })()}
          <button
            type="button"
            onClick={onReplaceImage}
            disabled={onReplaceImage === undefined}
            className={editorActionClass("self-start")}
          >
            Replace image
          </button>
          <div className={EDITOR_PROPERTY_ROW_CLASS}>
            Fit
            <SelectMenu
              aria-label="Fit"
              variant="flat"
              value={node.content.fit ?? "cover"}
              options={IMAGE_FIT_OPTIONS}
              onChange={(next) => onUpdateContent({ fit: next })}
            />
          </div>
          <label className={EDITOR_FIELD_STACK_CLASS}>
            Alt text
            <input
              value={node.content.alt ?? ""}
              onChange={(event) =>
                onUpdateContent({ alt: event.currentTarget.value })
              }
              className={editorControlClass("py-1.5")}
            />
          </label>
          <div className={EDITOR_FIELD_GRID_CLASS}>
            {(["top", "right", "bottom", "left"] as const).map((side) => (
              <label key={side} className={EDITOR_FIELD_STACK_CLASS}>
                Crop {side}
                <input
                  type="number"
                  value={node.content.crop?.[side] ?? 0}
                  min={0}
                  max={95}
                  step={1}
                  onChange={(event) => {
                    const next = parseFiniteNumberInput(
                      event.currentTarget.value,
                    );
                    if (next === undefined) return;
                    const crop = nextImageCrop(node.content.crop, side, next);
                    if (crop === undefined) return;
                    onUpdateContent({ crop });
                  }}
                  className={editorControlClass("py-1.5")}
                />
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onUpdateContent({ crop: undefined })}
            disabled={node.content.crop === undefined}
            className={editorActionClass("self-start")}
          >
            Reset crop
          </button>
          <details className="rounded-ds-sm px-2 py-1.5">
            <summary className="cursor-pointer text-xs font-medium text-ds-text-secondary">
              Debug identifiers
            </summary>
            <label className="mt-1.5 flex flex-col gap-1 text-xs text-ds-text-secondary">
              Image asset id
              <input
                value={node.content.assetId}
                readOnly
                className={editorControlClass("bg-ds-surface-raised py-1.5")}
              />
            </label>
          </details>
        </>
      ) : null}
      {node.type === "visual" ? (
        <>
          {(() => {
            const assetPreview = node.content.assetId
              ? assetResolver?.(node.content.assetId)
              : undefined;
            const statusLabel = node.content.visualId
              ? node.content.assetId
                ? "Linked visual with snapshot asset."
                : "Linked visual without snapshot asset."
              : node.content.assetId
                ? "Snapshot asset is linked."
                : "Visual source is unavailable.";
            return (
              <>
                <div className="overflow-hidden rounded-ds-sm bg-ds-surface-sunken">
                  {assetPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={assetPreview}
                      alt={node.content.alt ?? ""}
                      className="h-24 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-24 items-center justify-center text-xs text-ds-text-muted">
                      No visual preview
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-ds-text-muted">{statusLabel}</p>
              </>
            );
          })()}
          <button
            type="button"
            onClick={onReplaceVisual}
            disabled={onReplaceVisual === undefined}
            className={editorActionClass("self-start")}
          >
            Replace visual
          </button>
          <label className={EDITOR_FIELD_STACK_CLASS}>
            Alt text
            <input
              value={node.content.alt ?? ""}
              onChange={(event) =>
                onUpdateContent({ alt: event.currentTarget.value })
              }
              className={editorControlClass("py-1.5")}
            />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-ds-text-secondary">
            <input
              type="checkbox"
              checked={node.content.transparentBackground === true}
              onChange={(event) =>
                onUpdateContent({
                  transparentBackground: event.currentTarget.checked,
                })
              }
            />
            Transparent background
          </label>
          <details className="rounded-ds-sm px-2 py-1.5">
            <summary className="cursor-pointer text-xs font-medium text-ds-text-secondary">
              Debug identifiers
            </summary>
            <div className="mt-1.5 grid gap-1.5">
              <label className={EDITOR_FIELD_STACK_CLASS}>
                Visual id
                <input
                  value={node.content.visualId ?? ""}
                  readOnly
                  className={editorControlClass("bg-ds-surface-raised py-1.5")}
                />
              </label>
              <label className={EDITOR_FIELD_STACK_CLASS}>
                Visual asset id
                <input
                  value={node.content.assetId ?? ""}
                  readOnly
                  className={editorControlClass("bg-ds-surface-raised py-1.5")}
                />
              </label>
            </div>
          </details>
        </>
      ) : null}
      {node.type === "table" ? (
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex min-h-7 items-center gap-1.5 text-[11px]">
              <span className="font-medium text-ds-text-secondary">Cells</span>
              <span
                aria-label={`${node.content.rows.length} rows, ${node.content.columns.length} columns`}
                className="min-w-0 flex-1 tabular-nums text-ds-text-muted"
              >
                {node.content.rows.length} x {node.content.columns.length}
              </span>
              {(["row", "column"] as const).map((kind) => {
                const Icon = kind === "row" ? Rows3 : Columns3;
                return (
                  <Tooltip key={kind} label={`Add ${kind}`} delay={250}>
                    <button
                      type="button"
                      aria-label={`Add ${kind}`}
                      onClick={() =>
                        onUpdateContent(
                          kind === "row"
                            ? insertTableRow(
                                node.content,
                                node.content.rows.length - 1,
                                "after",
                                node.id,
                              )
                            : insertTableColumn(
                                node.content,
                                node.content.columns.length - 1,
                                "after",
                                node.id,
                              ),
                        )
                      }
                      className={editorActionClass(
                        "flex h-7 w-7 shrink-0 items-center justify-center",
                      )}
                    >
                      <Icon size={14} aria-hidden="true" />
                    </button>
                  </Tooltip>
                );
              })}
            </div>
            <div
              role="region"
              aria-label="Table cells"
              tabIndex={0}
              className={`isolate max-h-48 min-w-0 overflow-auto rounded-ds-sm border border-ds-border-subtle ${EDITOR_FOCUS_RING}`}
            >
              <table
                aria-label="Editable table content"
                className="w-full table-fixed border-separate border-spacing-0 text-[11px]"
                style={{
                  minWidth: `${node.content.columns.length * 6 + 1.75}rem`,
                }}
              >
                <colgroup>
                  <col className="w-7" />
                  {node.content.columns.map((column) => (
                    <col key={column.id} />
                  ))}
                </colgroup>
                <thead className="sticky top-0 bg-ds-surface-sunken">
                  <tr>
                    <th
                      scope="col"
                      className="border-b border-r border-ds-border-subtle text-center font-normal text-ds-text-muted"
                    >
                      <span className="sr-only">Row</span>
                      <span aria-hidden="true">#</span>
                    </th>
                    {node.content.columns.map((column, columnIndex) => (
                      <th
                        key={column.id}
                        scope="col"
                        className="border-b border-r border-ds-border-subtle p-0 last:border-r-0"
                      >
                        <input
                          value={column.label}
                          aria-label={`Column ${columnIndex + 1} label`}
                          onFocus={() => setTargetColumnIndex(columnIndex)}
                          onChange={(event) =>
                            onUpdateContent({
                              columns: node.content.columns.map(
                                (candidate, currentIndex) =>
                                  currentIndex === columnIndex
                                    ? {
                                        ...candidate,
                                        label: event.currentTarget.value,
                                      }
                                    : candidate,
                              ),
                            })
                          }
                          className={`${TABLE_CELL_INPUT_CLASS} font-medium`}
                        />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {node.content.rows.map((row, rowIndex) => (
                    <tr
                      key={row.id}
                      className="last:[&>th]:border-b-0 last:[&>td]:border-b-0"
                    >
                      <th
                        scope="row"
                        className="border-b border-r border-ds-border-subtle bg-ds-surface-sunken text-center font-normal tabular-nums text-ds-text-muted"
                      >
                        {rowIndex + 1}
                      </th>
                      {row.cells.map((cell, cellIndex) => (
                        <td
                          key={`${row.id}-${cellIndex}`}
                          className={`border-b border-r border-ds-border-subtle p-0 last:border-r-0 ${rowIndex === tableRowIndex && cellIndex === tableColumnIndex ? "bg-ds-accent-surface" : ""}`}
                        >
                          <input
                            value={cell.text}
                            aria-label={`Row ${rowIndex + 1} cell ${cellIndex + 1}`}
                            onFocus={() => {
                              setTargetRowIndex(rowIndex);
                              setTargetColumnIndex(cellIndex);
                            }}
                            onChange={(event) =>
                              onUpdateContent(
                                updateTableCell(
                                  node.content,
                                  rowIndex,
                                  cellIndex,
                                  event.currentTarget.value,
                                ),
                              )
                            }
                            className={TABLE_CELL_INPUT_CLASS}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-2 border-t border-ds-border-subtle pt-2">
            {(["row", "column"] as const).map((kind) => {
              const isRow = kind === "row";
              const targetIndex = isRow ? tableRowIndex : tableColumnIndex;
              const count = isRow
                ? node.content.rows.length
                : node.content.columns.length;
              return (
                <div key={kind} className="flex min-w-0 flex-col gap-1.5">
                  <div className={EDITOR_PROPERTY_ROW_CLASS}>
                    <span>{isRow ? "Row" : "Column"}</span>
                    <SelectMenu
                      aria-label={`Target ${kind}`}
                      variant="flat"
                      value={String(targetIndex)}
                      options={
                        isRow
                          ? node.content.rows.map((_row, index) => ({
                              value: String(index),
                              label: `Row ${index + 1}`,
                            }))
                          : node.content.columns.map((column, index) => ({
                              value: String(index),
                              label: column.label || `Column ${index + 1}`,
                            }))
                      }
                      onChange={(next) =>
                        (isRow ? setTargetRowIndex : setTargetColumnIndex)(
                          Number(next),
                        )
                      }
                    />
                  </div>
                  <div
                    role="group"
                    aria-label={`${isRow ? "Row" : "Column"} actions`}
                    className="grid min-w-0 grid-cols-3 gap-1.5"
                  >
                    {(["before", "after", "delete"] as const).map((action) => {
                      const Icon = TABLE_STRUCTURE_ICONS[kind][action];
                      return (
                        <button
                          key={action}
                          type="button"
                          aria-label={
                            action === "delete"
                              ? `Delete target ${kind}`
                              : `Insert ${kind} ${action}`
                          }
                          disabled={action === "delete" && count <= 1}
                          onClick={() => {
                            if (action === "delete") {
                              onUpdateContent(
                                isRow
                                  ? deleteTableRow(node.content, targetIndex)
                                  : deleteTableColumn(
                                      node.content,
                                      targetIndex,
                                    ),
                              );
                            } else {
                              onUpdateContent(
                                isRow
                                  ? insertTableRow(
                                      node.content,
                                      targetIndex,
                                      action,
                                      node.id,
                                    )
                                  : insertTableColumn(
                                      node.content,
                                      targetIndex,
                                      action,
                                      node.id,
                                    ),
                              );
                            }
                          }}
                          className={editorActionClass(
                            `flex h-7 min-w-0 items-center justify-center gap-1 ${action === "delete" ? "hover:text-ds-danger-text" : ""}`,
                          )}
                        >
                          <Icon
                            size={14}
                            aria-hidden="true"
                            className="shrink-0"
                          />
                          {action === "before"
                            ? "Before"
                            : action === "after"
                              ? "After"
                              : "Delete"}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex min-w-0 flex-col gap-1.5 border-t border-ds-border-subtle pt-2">
            <label
              className={`${EDITOR_PROPERTY_ROW_CLASS} [@media(pointer:coarse)]:min-h-11`}
            >
              <span>Header row</span>
              <input
                type="checkbox"
                checked={node.content.header === true}
                onChange={(event) =>
                  onUpdateContent({ header: event.currentTarget.checked })
                }
                className="justify-self-start"
              />
            </label>
            <label className={EDITOR_FIELD_STACK_CLASS}>
              Caption
              <input
                value={node.content.caption ?? ""}
                onChange={(event) =>
                  onUpdateContent({ caption: event.currentTarget.value })
                }
                className={editorControlClass("h-7")}
              />
            </label>
          </div>
        </div>
      ) : null}
      {node.type === "connector" ? (
        <div className="flex flex-col gap-2">
          <div className={EDITOR_PROPERTY_ROW_CLASS}>
            Routing
            <SelectMenu
              aria-label="Routing"
              variant="flat"
              value={node.content.routing ?? "straight"}
              options={CONNECTOR_ROUTING_OPTIONS}
              onChange={(next) => onUpdateContent({ routing: next })}
            />
          </div>
          <div className={EDITOR_FIELD_GRID_CLASS}>
            {(["from", "to"] as const).map((side) => {
              const endpoint = node.content[side];
              return (
                <div
                  key={side}
                  className="flex min-w-0 flex-col gap-1 rounded-ds-sm bg-ds-surface-sunken p-1.5"
                >
                  <span className="text-xs font-medium text-ds-text-secondary">
                    {side}
                  </span>
                  <SelectMenu
                    aria-label={`${side} endpoint kind`}
                    variant="flat"
                    value={endpoint.kind}
                    options={CONNECTOR_ENDPOINT_KIND_OPTIONS}
                    onChange={(next) => {
                      const kind = next;
                      onUpdateContent({
                        [side]:
                          kind === "node"
                            ? { kind: "node", nodeId: "", anchor: "center" }
                            : {
                                kind: "point",
                                point:
                                  endpoint.kind === "point"
                                    ? endpoint.point
                                    : { x: 50, y: 50 },
                              },
                      });
                    }}
                  />
                  {endpoint.kind === "point" ? (
                    <>
                      <input
                        type="number"
                        value={endpoint.point.x}
                        min={0}
                        max={100}
                        step={1}
                        aria-label={`${side} x`}
                        onChange={(event) => {
                          const next = parseFiniteNumberInput(
                            event.currentTarget.value,
                          );
                          if (next === undefined) return;
                          onUpdateContent(
                            updateConnectorPoint(node.content, side, "x", next),
                          );
                        }}
                        className={editorControlClass()}
                      />
                      <input
                        type="number"
                        value={endpoint.point.y}
                        min={0}
                        max={100}
                        step={1}
                        aria-label={`${side} y`}
                        onChange={(event) => {
                          const next = parseFiniteNumberInput(
                            event.currentTarget.value,
                          );
                          if (next === undefined) return;
                          onUpdateContent(
                            updateConnectorPoint(node.content, side, "y", next),
                          );
                        }}
                        className={editorControlClass()}
                      />
                    </>
                  ) : (
                    <>
                      <input
                        value={endpoint.nodeId}
                        aria-label={`${side} node id`}
                        placeholder="Node id"
                        onChange={(event) =>
                          onUpdateContent({
                            [side]: {
                              ...endpoint,
                              nodeId: event.currentTarget.value,
                            },
                          })
                        }
                        className={editorControlClass()}
                      />
                      <SelectMenu
                        aria-label={`${side} anchor`}
                        variant="flat"
                        value={endpoint.anchor}
                        options={CONNECTOR_ANCHOR_OPTIONS}
                        onChange={(next) =>
                          onUpdateContent({
                            [side]: {
                              ...endpoint,
                              anchor: next as ConnectorAnchor,
                            },
                          })
                        }
                      />
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
      {node.type === "group" ? (
        <p className="text-xs text-ds-text-secondary">
          Group children are edited on the stage.
        </p>
      ) : null}
    </section>
  );
}
