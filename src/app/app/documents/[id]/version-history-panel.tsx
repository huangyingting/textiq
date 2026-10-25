"use client";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { History as HistoryIcon, X } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type JSX } from "react";

import {
  EditorSidePanel,
  EditorSidePanelHeaderButton,
} from "@/components/editor/side-panel";
import { EditorToolbarButton } from "@/components/editor/toolbar-button";
import { cx, FOCUS_RING } from "@/components/ui/tokens";

import { listDocumentVersions, restoreDocumentVersion } from "./actions";
import type { DocumentVersionSummary } from "@/lib/document/persistence-types";
import { RESTORE_TAG } from "@/lib/content";

type HistoryActionKind = "load" | "restore";

const HISTORY_ACTION_CLASS = cx(
  "ds-control inline-flex min-h-7 items-center justify-center rounded-ds-sm px-2 text-xs font-medium transition-colors disabled:opacity-50",
  FOCUS_RING,
);

function formatTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Version History panel for the editor chrome (issue #158). Lists a document's
 * saved snapshots newest-first and lets an editor restore one. Mounted from
 * `lexical-editor.tsx`; lazily loads versions when first opened.
 *
 * Restore writes the chosen snapshot back as the current document state (after
 * checkpointing the pre-restore state server-side) and reloads so the
 * collaborative editor re-seeds from the restored content.
 */
interface VersionHistoryPanelProps {
  documentId: string;
  canEdit: boolean;
  iconOnly?: boolean;
}

export function VersionHistoryPanel(
  props: VersionHistoryPanelProps,
): JSX.Element {
  return <VersionHistoryPanelForDocument key={props.documentId} {...props} />;
}

function VersionHistoryPanelForDocument({
  documentId,
  canEdit,
  iconOnly = false,
}: VersionHistoryPanelProps) {
  const [editor] = useLexicalComposerContext();
  const [open, setOpen] = useState(false);
  const [versions, setVersions] = useState<DocumentVersionSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [pendingKind, setPendingKind] = useState<HistoryActionKind | null>(
    null,
  );
  const actionInFlightRef = useRef(false);
  const actionKindRef = useRef<HistoryActionKind | null>(null);
  const activeOperationRef = useRef<object | null>(null);
  const mountedRef = useRef(true);
  const mutationBusy = pendingKind !== null;
  const restoreBusy = pendingKind === "restore";

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      activeOperationRef.current = null;
      actionInFlightRef.current = false;
      actionKindRef.current = null;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (actionInFlightRef.current) return;

    actionInFlightRef.current = true;
    actionKindRef.current = "load";
    const operation = {};
    activeOperationRef.current = operation;
    setError(null);
    setPendingKind("load");
    try {
      const nextVersions = await listDocumentVersions(documentId);
      if (!mountedRef.current || activeOperationRef.current !== operation) {
        return;
      }
      setVersions(nextVersions);
      setLoaded(true);
    } catch (error) {
      unstable_rethrow(error);
      if (mountedRef.current && activeOperationRef.current === operation) {
        setError("Couldn't load version history. Please try again.");
      }
    } finally {
      if (activeOperationRef.current === operation) {
        activeOperationRef.current = null;
        actionInFlightRef.current = false;
        actionKindRef.current = null;
        if (mountedRef.current) {
          setPendingKind(null);
        }
      }
    }
  }, [documentId]);

  const toggleOpen = useCallback(async () => {
    if (open) {
      if (actionKindRef.current === "restore") return;
      setOpen(false);
      return;
    }

    setOpen(true);
    if (!loaded) await refresh();
  }, [loaded, open, refresh]);

  const restore = useCallback(
    async (versionId: string) => {
      if (actionInFlightRef.current) return;

      actionInFlightRef.current = true;
      actionKindRef.current = "restore";
      const operation = {};
      activeOperationRef.current = operation;
      setError(null);
      setPendingKind("restore");
      try {
        const res = await restoreDocumentVersion(versionId);
        if (!mountedRef.current || activeOperationRef.current !== operation) {
          return;
        }
        if (!res.ok) {
          setError(res.error);
          return;
        }
        const restoredState = editor.parseEditorState(
          JSON.stringify(res.data.contentJson),
        );
        editor.setEditorState(restoredState, { tag: RESTORE_TAG });
        setConfirmId(null);
        setOpen(false);
      } catch (error) {
        unstable_rethrow(error);
        if (mountedRef.current && activeOperationRef.current === operation) {
          setError("Couldn't restore this version. Please try again.");
        }
      } finally {
        if (activeOperationRef.current === operation) {
          activeOperationRef.current = null;
          actionInFlightRef.current = false;
          actionKindRef.current = null;
          if (mountedRef.current) {
            setPendingKind(null);
          }
        }
      }
    },
    [editor],
  );

  return (
    <>
      <EditorToolbarButton
        label="History"
        tooltip="Version history"
        icon={<HistoryIcon aria-hidden="true" className="h-3.5 w-3.5" />}
        iconOnly={iconOnly}
        onClick={toggleOpen}
        disabled={restoreBusy}
        aria-label="Version history"
        aria-expanded={open}
      />

      {open ? (
        <EditorSidePanel
          label="Version history"
          title="Version history"
          busy={mutationBusy}
          onClose={toggleOpen}
          actions={
            <>
              <EditorSidePanelHeaderButton
                onClick={refresh}
                disabled={mutationBusy}
                aria-label="Refresh version history"
              >
                Refresh
              </EditorSidePanelHeaderButton>
              <EditorSidePanelHeaderButton
                onClick={toggleOpen}
                disabled={restoreBusy}
                aria-label="Close version history"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </EditorSidePanelHeaderButton>
            </>
          }
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
            {error ? (
              <div
                role="alert"
                className="mb-3 flex flex-wrap items-center gap-2 text-xs text-ds-danger-text"
              >
                <span>{error}</span>
                <button
                  type="button"
                  disabled={mutationBusy}
                  onClick={() => setError(null)}
                  className={cx(
                    HISTORY_ACTION_CLASS,
                    "hover:bg-ds-danger-surface",
                  )}
                >
                  Dismiss error
                </button>
              </div>
            ) : null}

            {loaded && versions.length === 0 && !mutationBusy ? (
              <p className="text-sm text-ds-text-muted">
                No saved versions yet. Snapshots are captured periodically as
                you edit.
              </p>
            ) : null}

            {!loaded && mutationBusy ? (
              <p className="text-sm text-ds-text-muted">Loading…</p>
            ) : null}

            <ul className="flex flex-col divide-y divide-ds-border-subtle">
              {versions.map((version) => (
                <li key={version.id} className="py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 basis-36">
                      <p className="text-xs font-medium tabular-nums text-ds-text-primary">
                        {formatTime(version.createdAt)}
                      </p>
                      <p className="break-words text-xs text-ds-text-muted">
                        {version.label ? `${version.label} · ` : ""}
                        {version.authorName ?? "Unknown"}
                        {version.hasDeck ? " · deck" : ""}
                      </p>
                    </div>
                    {canEdit ? (
                      confirmId === version.id ? (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => restore(version.id)}
                            disabled={mutationBusy}
                            aria-label={
                              error ? "Try restore again" : "Confirm restore"
                            }
                            className={cx(
                              HISTORY_ACTION_CLASS,
                              "bg-ds-accent text-ds-text-on-accent hover:bg-ds-accent-hover",
                            )}
                          >
                            {restoreBusy
                              ? "Restoring…"
                              : error
                                ? "Try again"
                                : "Confirm"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmId(null)}
                            disabled={mutationBusy}
                            aria-label="Cancel restore"
                            className={cx(
                              HISTORY_ACTION_CLASS,
                              "text-ds-text-secondary hover:bg-ds-state-hover hover:text-ds-text-primary",
                            )}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setConfirmId(version.id);
                          }}
                          disabled={mutationBusy}
                          aria-label="Restore this version"
                          className={cx(
                            HISTORY_ACTION_CLASS,
                            "shrink-0 text-ds-text-secondary hover:bg-ds-state-hover hover:text-ds-text-primary",
                          )}
                        >
                          Restore
                        </button>
                      )
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </EditorSidePanel>
      ) : null}
    </>
  );
}
