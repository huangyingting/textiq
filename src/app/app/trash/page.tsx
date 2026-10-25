import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";

import { requireUser } from "@/lib/session";
import { listTrashDocumentsForUser } from "@/lib/document/trash";

import { TrashList } from "./trash-list";

export const metadata: Metadata = {
  title: "Trash — TextIQ",
};

/**
 * Trash / Recently Deleted page.
 *
 * Lists the current user's soft-deleted documents that are still within the
 * 30-day recovery window (SOFT_DELETE_RETENTION_MS). Documents past the window
 * are excluded here — they will be purged opportunistically by the maintenance
 * sweep on the next dashboard load.
 *
 * Each row shows the deletion date and remaining recovery time computed via
 * `getTrashStatus`. The user can Restore (clears deletedAt) or permanently
 * Delete (hard delete) each document; both actions require manage/owner
 * capability enforced server-side.
 */
export default async function TrashPage() {
  const user = await requireUser(redirect);

  const documents = await listTrashDocumentsForUser(user.id);

  return (
    <main className="ds-page">
      <div className="ds-page-content">
        <header className="ds-page-header">
          <div className="flex flex-col gap-1">
            <h1 className="ds-page-title">Trash</h1>
            <p className="text-sm text-ds-text-secondary">
              Deleted documents are kept for 30 days, then permanently removed.
            </p>
          </div>
          <Link
            href="/app"
            className="ds-control flex h-8 items-center justify-center self-start rounded-ds-sm border border-ds-border-strong px-3 text-xs font-medium text-ds-text-secondary transition hover:bg-ds-surface-sunken hover:text-ds-text-primary sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-focus-ring"
          >
            ← Back to Dashboard
          </Link>
        </header>

        <TrashList documents={documents} />
      </div>
    </main>
  );
}
