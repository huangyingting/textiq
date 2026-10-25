"use client";

/**
 * Document-level export control rendered in the editor header.
 *
 * Distinct from the per-visual `ExportMenu` (which exports one visual to
 * SVG/PNG/PDF/PPTX). This button exports the *entire* document:
 *   – "Export as PDF"        → multi-page PDF (text + every visual in reading order)
 *   – "Export as PPTX"       → the edited deck (honoring `deckJson`: slide order,
 *                              retitling, free-form elements, per-slide theming)
 *   – "Infographic PNG/PDF"  → one tall composed image (text + visuals in order)
 *
 * It reads the current Lexical editor state to traverse the document blocks
 * and resolves each visual's live SVG element via the `VisualSvgRegistry`. The
 * PPTX path additionally prefers the freshest saved `deckJson` (re-fetched on
 * export, then the page-load prop) so it reflects slide-editor changes.
 */

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { FileDown, Image as ImageIcon, X } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { FOCUS_RING } from "@/components/ui/tokens";
import { Popover, IconButton, BottomSheetSurface } from "@/components/ui";
import { DialogHeader } from "@/components/ui/dialog";
import { EditorToolbarButton } from "@/components/editor/toolbar-button";
import { ExportWorkflowMessage } from "@/components/visual/export-workflow-chrome";
import { useVisualSvgRegistry } from "@/components/editor/visual-svg-registry";
import type { DeckFetchPort } from "@/lib/action-ports";
import { collectDocumentBlocks } from "@/lib/content";
import { loadSlideFonts } from "@/lib/presentation/slide-font-loading";
import {
  INFOGRAPHIC_WIDTH_PRESETS,
  DEFAULT_INFOGRAPHIC_CONFIG,
  type InfographicWidthPreset,
} from "@/lib/visual/infographic-layout";
import { downloadBlob } from "@/lib/visual/export";
import { sanitizeFilename } from "@/lib/visual/export-filename";
import { useUserEntitlements } from "@/lib/billing/use-user-entitlements";
import { resolveExportPolicy } from "@/lib/visual/export-policy";
import { resolveDeckExportContext } from "@/lib/visual/deck-export-context";
import {
  bucketBytes,
  bucketDurationMs,
  emitProductTelemetry,
} from "@/lib/telemetry/product";

interface DocumentExportButtonProps {
  documentTitle: string;
  /** Document id — used to re-fetch the freshest saved deck for PPTX export. */
  documentId: string;
  deckPort: DeckFetchPort;
  /** Page-load `deckJson`, used as a fallback when the re-fetch is unavailable. */
  initialDeckJson?: unknown;
  iconOnly?: boolean;
}

type ExportStatus = "idle" | "exporting" | "error";

/** Ordered list of infographic width presets shown in the sub-menu. */
const WIDTH_PRESET_LIST = (
  Object.keys(INFOGRAPHIC_WIDTH_PRESETS) as InfographicWidthPreset[]
).map((k) => ({ key: k, ...INFOGRAPHIC_WIDTH_PRESETS[k] }));

/**
 * A dropdown button placed in the editor header that exports the whole
 * document as a PDF, PPTX deck, or infographic PNG/PDF.
 * Uses `--ds-*` semantic tokens so it matches the surrounding app chrome.
 *
 * Fetches the current user's plan entitlements via /api/user/entitlements so
 * that PPTX export and watermark removal are gated correctly for free, Plus,
 * and Pro users (issue #93).
 */
export function DocumentExportButton({ ...props }: DocumentExportButtonProps) {
  return <DocumentExportButtonForDocument key={props.documentId} {...props} />;
}

function DocumentExportButtonForDocument({
  documentTitle,
  documentId,
  deckPort,
  initialDeckJson = null,
  iconOnly = false,
}: DocumentExportButtonProps) {
  const [editor] = useLexicalComposerContext();
  const registry = useVisualSvgRegistry();
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<ExportStatus>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infogramWidth, setInfogramWidth] =
    useState<InfographicWidthPreset>("1080");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const mountedRef = useRef(true);
  const exportOperationIdRef = useRef(0);
  const exportInFlightRef = useRef(false);

  const entitlements = useUserEntitlements();
  const exportPolicy = resolveExportPolicy(entitlements);
  const canPptx = exportPolicy.canPptx;
  const canRemoveWatermark = exportPolicy.canRemoveWatermark;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      exportOperationIdRef.current += 1;
      exportInFlightRef.current = false;
    };
  }, []);

  const ownsExport = (operationId: number): boolean =>
    mountedRef.current && exportOperationIdRef.current === operationId;

  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const sync = () => setNarrow(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  const getBlocks = useCallback(() => {
    return new Promise<ReturnType<typeof collectDocumentBlocks>>((resolve) => {
      editor.getEditorState().read(() => {
        const json = JSON.stringify(editor.getEditorState().toJSON());
        resolve(collectDocumentBlocks(json));
      });
    });
  }, [editor]);

  const getSvg = useCallback(
    (visualId: string): SVGSVGElement | null => {
      if (!registry) return null;
      const getter = registry.get(visualId);
      return getter ? getter() : null;
    },
    [registry],
  );

  const safeFilename = (ext: string) => {
    return `${sanitizeFilename(documentTitle, "document")}.${ext}`;
  };

  const trackExportStart = (outputFormat: string) => {
    emitProductTelemetry("product.export.started", {
      exportKind: "document",
      outputFormat,
    });
    return performance.now();
  };

  const trackExportSuccess = (
    outputFormat: string,
    startedAt: number,
    blob: Blob,
  ) => {
    emitProductTelemetry("product.export.succeeded", {
      durationBucket: bucketDurationMs(performance.now() - startedAt),
      exportKind: "document",
      fileSizeBucket: bucketBytes(blob.size),
      outputFormat,
    });
  };

  const trackExportFailure = (
    outputFormat: string,
    startedAt: number,
    failureReason: string,
  ) => {
    emitProductTelemetry("product.export.failed", {
      durationBucket: bucketDurationMs(performance.now() - startedAt),
      exportKind: "document",
      failureReason,
      outputFormat,
    });
  };

  const fetchDeckJson = async (): Promise<unknown> => {
    try {
      const fetched = await deckPort.fetchDeckJson(documentId);
      return fetched.ok ? fetched.deckJson : null;
    } catch (error) {
      unstable_rethrow(error);
      return null;
    }
  };

  const handleExportPDF = async () => {
    if (exportInFlightRef.current) return;
    exportInFlightRef.current = true;
    const operationId = ++exportOperationIdRef.current;
    setErrorMsg(null);
    setStatus("exporting");
    setIsOpen(false);
    const startedAt = trackExportStart("pdf");
    try {
      const { exportDocumentAsPDF } =
        await import("@/lib/visual/document-export-targets");
      if (!ownsExport(operationId)) return;
      const blocks = await getBlocks();
      if (!ownsExport(operationId)) return;
      // Load self-hosted slide fonts before rasterizing the PDF pages.
      await loadSlideFonts();
      if (!ownsExport(operationId)) return;
      const blob = await exportDocumentAsPDF(
        blocks,
        documentTitle || "Untitled",
        getSvg,
      );
      if (!ownsExport(operationId)) return;
      if (!blob) {
        trackExportFailure("pdf", startedAt, "empty_blob");
        setErrorMsg("PDF export failed");
        setStatus("error");
        return;
      }
      trackExportSuccess("pdf", startedAt, blob);
      downloadBlob(blob, safeFilename("pdf"));
      setStatus("idle");
    } catch (error) {
      if (ownsExport(operationId)) setStatus("idle");
      unstable_rethrow(error);
      if (!ownsExport(operationId)) return;
      trackExportFailure("pdf", startedAt, "exception");
      setErrorMsg("PDF export failed");
      setStatus("error");
    } finally {
      if (ownsExport(operationId)) {
        exportInFlightRef.current = false;
      }
    }
  };

  const handleExportPPTX = async () => {
    if (!canPptx) return;
    if (exportInFlightRef.current) return;
    exportInFlightRef.current = true;
    const operationId = ++exportOperationIdRef.current;
    setErrorMsg(null);
    setStatus("exporting");
    setIsOpen(false);
    const startedAt = trackExportStart("pptx");
    try {
      const fetchedDeckJson = await fetchDeckJson();
      if (!ownsExport(operationId)) return;
      const context = resolveDeckExportContext(
        fetchedDeckJson,
        initialDeckJson,
      );
      if (context.kind === "error") {
        trackExportFailure("pptx", startedAt, "deck_context_error");
        setErrorMsg(context.message);
        setStatus("error");
        return;
      }
      const { exportDeckAsPPTX } =
        await import("@/lib/presentation/pptx-apply");
      if (!ownsExport(operationId)) return;
      const blob = await exportDeckAsPPTX(context.deck);
      if (!ownsExport(operationId)) return;
      if (!blob) {
        trackExportFailure("pptx", startedAt, "empty_blob");
        setErrorMsg("PPTX export failed");
        setStatus("error");
        return;
      }
      trackExportSuccess("pptx", startedAt, blob);
      downloadBlob(blob, safeFilename("pptx"));
      setStatus("idle");
    } catch (error) {
      if (ownsExport(operationId)) setStatus("idle");
      unstable_rethrow(error);
      if (!ownsExport(operationId)) return;
      trackExportFailure("pptx", startedAt, "exception");
      setErrorMsg("PPTX export failed");
      setStatus("error");
    } finally {
      if (ownsExport(operationId)) {
        exportInFlightRef.current = false;
      }
    }
  };

  const handleExportInfographic = async (format: "png" | "pdf") => {
    if (exportInFlightRef.current) return;
    exportInFlightRef.current = true;
    const operationId = ++exportOperationIdRef.current;
    const outputFormat = `infographic-${format}`;
    setErrorMsg(null);
    setStatus("exporting");
    setIsOpen(false);
    const startedAt = trackExportStart(outputFormat);
    try {
      const { exportDocumentAsInfographic } =
        await import("@/lib/visual/document-export-targets");
      if (!ownsExport(operationId)) return;
      const blocks = await getBlocks();
      if (!ownsExport(operationId)) return;
      const presetWidth = INFOGRAPHIC_WIDTH_PRESETS[infogramWidth].width;
      const blob = await exportDocumentAsInfographic(
        blocks,
        documentTitle || "Untitled",
        getSvg,
        {
          config: {
            ...DEFAULT_INFOGRAPHIC_CONFIG,
            width: presetWidth,
          },
          watermark: exportPolicy.defaultWatermark,
          outputFormat: format,
        },
      );
      if (!ownsExport(operationId)) return;
      if (!blob) {
        trackExportFailure(outputFormat, startedAt, "empty_blob");
        setErrorMsg("Infographic export failed");
        setStatus("error");
        return;
      }
      trackExportSuccess(outputFormat, startedAt, blob);
      downloadBlob(blob, safeFilename(format));
      setStatus("idle");
    } catch (error) {
      if (ownsExport(operationId)) setStatus("idle");
      unstable_rethrow(error);
      if (!ownsExport(operationId)) return;
      trackExportFailure(outputFormat, startedAt, "exception");
      setErrorMsg("Infographic export failed");
      setStatus("error");
    } finally {
      if (ownsExport(operationId)) {
        exportInFlightRef.current = false;
      }
    }
  };

  const isExporting = status === "exporting";

  const panel = (
    <div className="min-h-0 overflow-y-auto overscroll-contain">
      {/* ── Standard document formats ────────────────────────────── */}
      <div className="p-1">
        <p className="px-3 py-2 text-xs font-semibold text-ds-text-muted">
          Document
        </p>

        <button
          type="button"

          onClick={handleExportPDF}
          className={`tiq-touch-target flex w-full items-center justify-between rounded-ds-sm px-3 py-2 text-left text-sm text-ds-text-primary transition-colors hover:bg-ds-state-hover active:bg-ds-state-active ${FOCUS_RING}`}
        >
          <span>PDF</span>
          <span className="text-xs text-ds-text-muted">Text + all visuals</span>
        </button>

        <button
          type="button"

          onClick={handleExportPPTX}
          disabled={!canPptx}
          aria-disabled={!canPptx}
          className={`tiq-touch-target flex w-full items-center justify-between rounded-ds-sm px-3 py-2 text-left text-sm transition-colors ${canPptx ? `text-ds-text-primary hover:bg-ds-state-hover active:bg-ds-state-active ${FOCUS_RING}` : "cursor-not-allowed text-ds-text-muted"}`}
        >
          <span>PPTX deck</span>
          <span className="text-xs text-ds-text-muted">
            {canPptx ? "Your edited deck" : "Plus / Pro"}
          </span>
        </button>
        {!canPptx && (
          <p className="px-3 pb-2 text-[10px] text-ds-text-muted">
            PPTX export requires Plus or Pro.{" "}
            <a
              href="/app/settings/billing"
              className="tiq-touch-target inline-flex items-center underline"
              onClick={() => setIsOpen(false)}
            >
              Upgrade
            </a>{" "}
            to unlock.
          </p>
        )}
      </div>

      {/* ── Infographic section ───────────────────────────────────── */}
      <div className="border-t border-ds-border-subtle p-1">
        <p className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-ds-text-muted">
          <ImageIcon size={12} aria-hidden="true" />
          Infographic
        </p>

        {/* Width preset chips */}
        <div className="mb-2 flex gap-1 px-3">
          {WIDTH_PRESET_LIST.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={infogramWidth === p.key}
              onClick={() => setInfogramWidth(p.key)}
              className={`tiq-touch-target rounded-ds-sm border px-2 py-0.5 text-[10px] font-medium transition-colors ${FOCUS_RING} ${
                infogramWidth === p.key
                  ? "border-ds-accent bg-ds-accent text-ds-text-on-accent"
                  : "border-ds-border-subtle bg-ds-surface-base text-ds-text-secondary hover:border-ds-border-strong"
              }`}
            >
              {p.width}px
            </button>
          ))}
        </div>

        <button
          type="button"

          onClick={() => handleExportInfographic("png")}
          className={`tiq-touch-target flex w-full items-center justify-between rounded-ds-sm px-3 py-2 text-left text-sm text-ds-text-primary transition-colors hover:bg-ds-state-hover active:bg-ds-state-active ${FOCUS_RING}`}
        >
          <span>Infographic PNG</span>
          <span className="text-xs text-ds-text-muted">One tall image</span>
        </button>

        <button
          type="button"

          onClick={() => handleExportInfographic("pdf")}
          className={`tiq-touch-target flex w-full items-center justify-between rounded-ds-sm px-3 py-2 text-left text-sm text-ds-text-primary transition-colors hover:bg-ds-state-hover active:bg-ds-state-active ${FOCUS_RING}`}
        >
          <span>Infographic PDF</span>
          <span className="text-xs text-ds-text-muted">Single page PDF</span>
        </button>

        {!canRemoveWatermark && (
          <p className="px-3 pb-2 text-[10px] text-ds-text-muted">
            Free plan: includes watermark.{" "}
            <a
              href="/app/settings/billing"
              className="tiq-touch-target inline-flex items-center underline"
              onClick={() => setIsOpen(false)}
            >
              Upgrade
            </a>{" "}
            to remove.
          </p>
        )}
      </div>
    </div>
  );
  return (
    <div className="relative">
      <Popover
        open={isOpen && !isExporting && !narrow}
        onClose={() => setIsOpen(false)}
        trigger={
          <EditorToolbarButton
            label={isExporting ? "Exporting…" : "Export"}
            tooltip="Export document"
            icon={
              isExporting ? (
                <span
                  aria-hidden="true"
                  className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
                />
              ) : (
                <FileDown size={15} aria-hidden="true" />
              )
            }
            iconOnly={iconOnly}
            disabled={isExporting}
            aria-label="Export document"
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            onClick={() => {
              setErrorMsg(null);
              setIsOpen((o) => !o);
            }}
            ref={triggerRef}
          />
        }
        role="dialog"
        aria-label="Export document"
        restoreFocusOnClose
        restoreFocusRef={triggerRef}
        className="flex w-80 min-h-0 flex-col overflow-hidden"
      >
        <DialogHeader>
          <h2 className="text-sm font-semibold text-ds-text-primary">
            Export document
          </h2>
          <IconButton
            aria-label="Close export options"
            size="sm"
            variant="plain"
            onClick={() => setIsOpen(false)}
          >
            <X size={16} aria-hidden="true" />
          </IconButton>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">{panel}</div>
      </Popover>
      <BottomSheetSurface
        open={isOpen && !isExporting && narrow}
        onClose={() => setIsOpen(false)}
        aria-label="Export document"
        restoreFocusRef={triggerRef}
      >
        <DialogHeader>
          <h2 className="text-sm font-semibold text-ds-text-primary">
            Export document
          </h2>
          <IconButton
            aria-label="Close export options"
            size="sm"
            variant="plain"
            onClick={() => setIsOpen(false)}
          >
            <X size={16} aria-hidden="true" />
          </IconButton>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
          {panel}
        </div>
      </BottomSheetSurface>
      {isOpen && !isExporting ? (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 z-overlay bg-ds-backdrop sm:hidden"
            onClick={() => setIsOpen(false)}
          />
          <div
            role="menu"
            aria-label="Export document"
            className="tiq-mobile-sheet fixed inset-x-0 bottom-0 z-dropdown flex flex-col overflow-hidden rounded-t-ds-xl border-t border-ds-border-subtle bg-ds-surface-raised shadow-ds-overlay sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-1 sm:min-w-[240px] sm:rounded-ds-lg sm:border"
          >
            <div className="flex items-center justify-between px-4 pb-2 pt-4 sm:hidden">
              <p className="text-xs font-semibold uppercase tracking-wide text-ds-text-muted">
                Export document
              </p>
              <button
                type="button"
                aria-label="Close export menu"
                onClick={() => setIsOpen(false)}
                className={`tiq-touch-target flex h-8 w-8 items-center justify-center rounded-ds-md text-ds-text-muted transition-colors hover:bg-ds-state-hover hover:text-ds-text-primary ${FOCUS_RING}`}
              >
                ×
              </button>
            </div>
            <div className="min-h-0 overflow-y-auto overscroll-contain">
              {/* ── Standard document formats ────────────────────────────── */}
              <div className="p-1">
                <p className="px-3 py-2 text-xs font-semibold text-ds-text-muted">
                  Document
                </p>

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportPDF}
                  className={`tiq-touch-target flex w-full items-center justify-between rounded-ds-sm px-3 py-2 text-left text-sm text-ds-text-primary transition-colors hover:bg-ds-state-hover active:bg-ds-state-active ${FOCUS_RING}`}
                >
                  <span>PDF</span>
                  <span className="text-xs text-ds-text-muted">
                    Text + all visuals
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportPPTX}
                  disabled={!canPptx}
                  aria-disabled={!canPptx}
                  className={`tiq-touch-target flex w-full items-center justify-between rounded-ds-sm px-3 py-2 text-left text-sm transition-colors ${canPptx ? `text-ds-text-primary hover:bg-ds-state-hover active:bg-ds-state-active ${FOCUS_RING}` : "cursor-not-allowed text-ds-text-muted"}`}
                >
                  <span>PPTX deck</span>
                  <span className="text-xs text-ds-text-muted">
                    {canPptx ? "Your edited deck" : "Plus / Pro"}
                  </span>
                </button>
                {!canPptx && (
                  <p className="px-3 pb-2 text-[10px] text-ds-text-muted">
                    PPTX export requires Plus or Pro.{" "}
                    <a
                      href="/app/settings/billing"
                      className="tiq-touch-target inline-flex items-center underline"
                      onClick={() => setIsOpen(false)}
                    >
                      Upgrade
                    </a>{" "}
                    to unlock.
                  </p>
                )}
              </div>

              {/* ── Infographic section ───────────────────────────────────── */}
              <div className="border-t border-ds-border-subtle p-1">
                <p className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-ds-text-muted">
                  <ImageIcon size={12} aria-hidden="true" />
                  Infographic
                </p>

                {/* Width preset chips */}
                <div className="mb-2 flex gap-1 px-3">
                  {WIDTH_PRESET_LIST.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      aria-pressed={infogramWidth === p.key}
                      onClick={() => setInfogramWidth(p.key)}
                      className={`tiq-touch-target rounded-ds-sm border px-2 py-0.5 text-[10px] font-medium transition-colors ${FOCUS_RING} ${
                        infogramWidth === p.key
                          ? "border-ds-accent bg-ds-accent text-ds-text-on-accent"
                          : "border-ds-border-subtle bg-ds-surface-base text-ds-text-secondary hover:border-ds-border-strong"
                      }`}
                    >
                      {p.width}px
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportInfographic("png")}
                  className={`tiq-touch-target flex w-full items-center justify-between rounded-ds-sm px-3 py-2 text-left text-sm text-ds-text-primary transition-colors hover:bg-ds-state-hover active:bg-ds-state-active ${FOCUS_RING}`}
                >
                  <span>Infographic PNG</span>
                  <span className="text-xs text-ds-text-muted">
                    One tall image
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportInfographic("pdf")}
                  className={`tiq-touch-target flex w-full items-center justify-between rounded-ds-sm px-3 py-2 text-left text-sm text-ds-text-primary transition-colors hover:bg-ds-state-hover active:bg-ds-state-active ${FOCUS_RING}`}
                >
                  <span>Infographic PDF</span>
                  <span className="text-xs text-ds-text-muted">
                    Single page PDF
                  </span>
                </button>

                {!canRemoveWatermark && (
                  <p className="px-3 pb-2 text-[10px] text-ds-text-muted">
                    Free plan: includes watermark.{" "}
                    <a
                      href="/app/settings/billing"
                      className="tiq-touch-target inline-flex items-center underline"
                      onClick={() => setIsOpen(false)}
                    >
                      Upgrade
                    </a>{" "}
                    to remove.
                  </p>
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}
      {isExporting ? (
        <ExportWorkflowMessage kind="status">
          Preparing export. Keep this tab open.
        </ExportWorkflowMessage>
      ) : null}
      {status === "error" && !isOpen && errorMsg ? (
        <div className="flex items-center gap-2">
          <ExportWorkflowMessage kind="error">{errorMsg}</ExportWorkflowMessage>
          <button
            type="button"
            aria-label="Dismiss export error"
            onClick={() => {
              setErrorMsg(null);
              setStatus("idle");
            }}
            className={`mt-1 shrink-0 rounded-ds-sm px-1.5 py-0.5 text-xs font-semibold text-ds-danger-text hover:bg-ds-danger-surface ${FOCUS_RING}`}
          >
            Dismiss
          </button>
        </div>
      ) : null}
    </div>
  );
}
