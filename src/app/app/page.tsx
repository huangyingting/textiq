import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getLocale } from "@/lib/i18n/server";
import { loadDashboardViewModel } from "@/lib/dashboard/loader";
import { requireUser } from "@/lib/session";
import Link from "next/link";

import { DocumentList } from "./document-list";
import { ImportDocumentButton } from "./import-document-button";
import { NewDocumentButton } from "./new-document-button";
import { OnboardingChecklist } from "./onboarding-checklist";

export const metadata: Metadata = {
  title: "Dashboard — TextIQ",
};

const primaryButtonClass =
  "ds-control flex h-8 items-center justify-center rounded-ds-sm bg-ds-accent px-3 text-xs font-medium text-ds-text-on-accent transition-colors hover:bg-ds-accent-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-focus-ring";

export default async function DashboardPage() {
  const user = await requireUser(redirect);
  const locale = await getLocale();
  const viewModel = await loadDashboardViewModel({
    userId: user.id,
    userEmail: user.email ?? "",
    locale,
  });

  return (
    <main className="ds-page">
      <div className="ds-page-content">
        <header className="ds-page-header">
          <div className="flex flex-col gap-1">
            <h1 className="ds-page-title">{viewModel.title}</h1>
            <p className="text-sm text-ds-text-secondary">
              {viewModel.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/app/trash"
              className="ds-control flex h-8 items-center justify-center rounded-ds-sm border border-ds-border-strong px-3 text-xs font-medium text-ds-text-secondary transition hover:bg-ds-surface-sunken hover:text-ds-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-focus-ring"
            >
              Trash
            </Link>
            <ImportDocumentButton className={`${primaryButtonClass} gap-2`} />
            <NewDocumentButton className={primaryButtonClass} enableShortcut>
              {viewModel.newDocumentLabel}
            </NewDocumentButton>
          </div>
        </header>

        {viewModel.onboarding.show && (
          <OnboardingChecklist steps={viewModel.onboarding.steps} />
        )}

        <DocumentList
          documents={viewModel.documents}
          availableTags={viewModel.availableTags}
          listCapped={viewModel.listCapped}
        />
      </div>
    </main>
  );
}
