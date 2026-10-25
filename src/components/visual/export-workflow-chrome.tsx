"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";

import { IconButton } from "@/components/ui";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import type { BackgroundMode } from "@/lib/visual/export-options";

export function VisualExportDialogShell({
  title,
  onClose,
  busy = false,
  children,
}: {
  title: string;
  onClose: () => void;
  busy?: boolean;
  children: ReactNode;
}) {
  return (
    <Dialog
      open
      onClose={onClose}
      aria-label={title}
      aria-busy={busy}
      size="review"
    >
      <DialogHeader>
        <h2 className="text-sm font-semibold text-ds-text-primary">{title}</h2>
        <IconButton
          aria-label="Close export dialog"
          variant="plain"
          size="sm"
          disabled={busy}
          onClick={onClose}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </IconButton>
      </DialogHeader>
      {children}
    </Dialog>
  );
}

export function ExportPreviewThumbnail({
  dataUrl,
  background,
  customBackground,
  status,
  message,
}: {
  dataUrl: string | undefined;
  background: BackgroundMode;
  customBackground?: string;
  status?: "loading" | "ready" | "unavailable" | "error";
  message?: string;
}) {
  const isTransparent = background === "transparent";
  const customFill =
    background === "custom" ? (customBackground ?? "#ffffff") : undefined;

  return (
    <div
      className="relative flex min-w-0 max-h-[220px] w-full max-w-[320px] items-center justify-center overflow-hidden rounded-ds-md border border-ds-border-subtle"
      style={
        isTransparent
          ? {
              backgroundImage:
                "linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)",
              backgroundSize: "12px 12px",
              backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0px",
            }
          : customFill
            ? { backgroundColor: customFill }
            : { backgroundColor: "#ffffff" }
      }
    >
      {dataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={dataUrl}
          alt="Export preview"
          className="max-h-[220px] max-w-full object-contain"
          draggable={false}
        />
      ) : status === "unavailable" || status === "error" ? (
        <p
          role={status === "error" ? "alert" : "status"}
          className="p-4 text-center text-xs text-ds-text-secondary"
        >
          {message ?? "Preview unavailable"}
        </p>
      ) : (
        <div className="flex h-32 w-48 items-center justify-center">
          <span
            aria-hidden="true"
            className="h-5 w-5 animate-spin rounded-full border-2 border-ds-border-strong border-t-ds-text-muted"
          />
        </div>
      )}
    </div>
  );
}

export function ExportWorkflowMessage({
  kind,
  children,
}: {
  kind: "error" | "warning" | "status";
  children: ReactNode;
}) {
  const role = kind === "error" ? "alert" : "status";
  const classes =
    kind === "error"
      ? "text-ds-danger-text"
      : kind === "warning"
        ? "text-ds-warning-text"
        : "text-ds-text-muted";
  return (
    <p role={role} className={`mt-1 text-xs ${classes}`}>
      {children}
    </p>
  );
}
