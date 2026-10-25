"use client";

import type { JSX } from "react";

import type {
  NodeSourceMetadata,
  SlideChildNode,
} from "@/lib/presentation/schema";
import type { SourceBlockIndexEntry } from "@/lib/presentation/block-index";
import type { SourceLinkClassification } from "@/lib/presentation/source-links";

import { SelectMenu, type SelectMenuOption } from "@/components/ui/select-menu";
import {
  EDITOR_FIELD_STACK_CLASS,
  EDITOR_PROPERTY_ROW_CLASS,
  editorActionClass,
  editorControlClass,
} from "./editor-primitives";

export interface NodeSourcePanelProps {
  node: SlideChildNode;
  onUpdateSource: (source: NodeSourceMetadata | undefined) => void;
  onRefreshSource?: () => void;
  sourceRefreshPending?: boolean;
  onUnlinkSource?: () => void;
  onRelinkSource?: (block: SourceBlockIndexEntry) => void;
  classification?: SourceLinkClassification;
  availableBlocks?: readonly SourceBlockIndexEntry[];
}

const BLOCK_KIND_OPTIONS: NonNullable<NodeSourceMetadata["blockKind"]>[] = [
  "text",
  "visual",
  "table",
  "image",
];

const BLOCK_KIND_MENU_OPTIONS: readonly SelectMenuOption[] = [
  { value: "", label: "Unspecified" },
  ...BLOCK_KIND_OPTIONS.map((kind) => ({ value: kind, label: kind })),
];

export function sourceStatus(
  source: NodeSourceMetadata | undefined,
  classification?: SourceLinkClassification,
):
  | "Standalone"
  | "Fresh"
  | "Stale"
  | "Orphaned"
  | "Unknown"
  | "Unlinked"
  | "Dismissed"
  | "Linked"
  | "Draft link" {
  if (classification) {
    if (classification.dismissed === true) return "Dismissed";
    switch (classification.state) {
      case "fresh":
        return "Fresh";
      case "stale":
        return "Stale";
      case "orphan":
        return "Orphaned";
      case "unknown":
        return "Unknown";
      case "unlinked":
        return "Unlinked";
    }
  }
  const hasLink = Boolean(source?.documentId || source?.blockId);
  return !source
    ? "Standalone"
    : source.unlinked
      ? "Unlinked"
      : hasLink
        ? "Linked"
        : "Draft link";
}

export function sourceWithPatch(
  source: NodeSourceMetadata | undefined,
  patch: Partial<NodeSourceMetadata>,
): NodeSourceMetadata {
  return {
    documentId: source?.documentId ?? "",
    blockId: source?.blockId ?? "",
    ...(source?.blockKind ? { blockKind: source.blockKind } : {}),
    ...(source?.contentHash ? { contentHash: source.contentHash } : {}),
    ...(source?.blockRevision ? { blockRevision: source.blockRevision } : {}),
    ...(source?.linkedAt ? { linkedAt: source.linkedAt } : {}),
    ...(source?.display ? { display: source.display } : {}),
    ...(source?.refresh ? { refresh: source.refresh } : {}),
    ...(source?.unlinked ? { unlinked: source.unlinked } : {}),
    ...(source?.extra ? { extra: source.extra } : {}),
    ...patch,
  };
}

export function NodeSourcePanel({
  node,
  onUpdateSource,
  onRefreshSource,
  sourceRefreshPending = false,
  onUnlinkSource,
  onRelinkSource,
  classification,
  availableBlocks = [],
}: NodeSourcePanelProps): JSX.Element {
  const source = node.source;
  const status = sourceStatus(source, classification);
  const relinkBlocks = availableBlocks.slice(0, 8);

  function updateSource(patch: Partial<NodeSourceMetadata>) {
    onUpdateSource(sourceWithPatch(source, patch));
  }

  return (
    <section className="flex flex-col gap-2 px-2.5 py-1.5">
      <h4 className="text-[10px] font-bold uppercase tracking-[0.06em] text-ds-text-muted">
        Source
      </h4>
      <div className="rounded-ds-sm bg-ds-surface-sunken px-2 py-1.5 text-xs text-ds-text-secondary">
        <div className="font-medium text-ds-text-primary">{status}</div>
        {source?.linkedAt ? (
          <div className="mt-0.5 text-[11px] text-ds-text-muted">
            Linked {source.linkedAt}
          </div>
        ) : null}
        {source?.contentHash ? (
          <div className="mt-0.5 truncate text-[11px] text-ds-text-muted">
            Hash {source.contentHash}
          </div>
        ) : null}
        {classification ? (
          <div className="mt-1 text-[11px] text-ds-text-muted">
            {classification.reason}
          </div>
        ) : null}
        {classification?.block ? (
          <div className="mt-1 text-[11px] text-ds-text-muted">
            Current block: {classification.block.displayLabel} ·{" "}
            <span>{classification.block.hash}</span>
          </div>
        ) : source?.display?.blockLabel ? (
          <div className="mt-1 text-[11px] text-ds-text-muted">
            Source block: {source.display.blockLabel}
          </div>
        ) : null}
      </div>
      <label className={EDITOR_FIELD_STACK_CLASS}>
        Document id
        <input
          value={source?.documentId ?? ""}
          onChange={(event) =>
            updateSource({ documentId: event.currentTarget.value })
          }
          className={editorControlClass("py-1.5")}
        />
      </label>
      <label className={EDITOR_FIELD_STACK_CLASS}>
        Block id
        <input
          value={source?.blockId ?? ""}
          onChange={(event) =>
            updateSource({ blockId: event.currentTarget.value })
          }
          className={editorControlClass("py-1.5")}
        />
      </label>
      <div className={EDITOR_PROPERTY_ROW_CLASS}>
        Kind
        <SelectMenu
          aria-label="Kind"
          variant="flat"
          value={source?.blockKind ?? ""}
          options={BLOCK_KIND_MENU_OPTIONS}
          onChange={(next) =>
            updateSource({
              blockKind: next as NonNullable<NodeSourceMetadata["blockKind"]>,
            })
          }
        />
      </div>
      <label className="flex items-center gap-1.5 text-xs text-ds-text-secondary">
        <input
          type="checkbox"
          checked={source?.unlinked === true}
          onChange={(event) =>
            updateSource({ unlinked: event.currentTarget.checked })
          }
        />
        Unlinked
      </label>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          disabled={!source}
          onClick={() =>
            updateSource({
              linkedAt: new Date().toISOString(),
              unlinked: false,
            })
          }
          className={editorActionClass()}
        >
          Mark updated
        </button>
        <button
          type="button"
          disabled={
            !source || onRefreshSource === undefined || sourceRefreshPending
          }
          aria-busy={sourceRefreshPending}
          onClick={onRefreshSource}
          className={editorActionClass()}
        >
          {sourceRefreshPending ? "Updating…" : "Update from document"}
        </button>
        <button
          type="button"
          disabled={!source || source.unlinked === true}
          onClick={() => {
            if (onUnlinkSource) {
              onUnlinkSource();
              return;
            }
            updateSource({ unlinked: true });
          }}
          className={editorActionClass()}
        >
          Unlink
        </button>
        <button
          type="button"
          disabled={
            !source || onRelinkSource === undefined || relinkBlocks.length === 0
          }
          onClick={() => {
            if (onRelinkSource && relinkBlocks[0]) {
              onRelinkSource(relinkBlocks[0]);
            }
          }}
          className={editorActionClass()}
        >
          Relink to first local block
        </button>
      </div>
      {onRelinkSource && relinkBlocks.length > 0 ? (
        <div className="rounded-ds-sm bg-ds-surface-sunken px-2 py-1.5">
          <div className="text-[11px] font-medium text-ds-text-secondary">
            Explicit relink choices
          </div>
          <div className="mt-1 flex max-h-36 flex-col gap-1 overflow-auto">
            {relinkBlocks.map((block) => (
              <button
                key={`${block.kind}-${block.id}`}
                type="button"
                onClick={() => onRelinkSource(block)}
                className={editorActionClass(
                  "text-left text-[11px] hover:text-ds-text-primary",
                )}
              >
                <span className="font-medium">{block.displayLabel}</span>
                <span className="ml-1 text-ds-text-muted">
                  {block.kind}:{block.id}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {source ? (
        <button
          type="button"
          onClick={() => onUpdateSource(undefined)}
          className={editorActionClass("self-start")}
        >
          Clear source
        </button>
      ) : null}
    </section>
  );
}
