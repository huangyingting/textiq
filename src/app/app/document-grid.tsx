import type { DashboardDocument } from "@/lib/document/list";

import {
  DocumentCard,
  type DocumentCardData,
  type DocumentCardUpdate,
} from "./document-card";
import { NewDocumentButton } from "./new-document-button";

const primaryButtonClass =
  "ds-control flex h-8 items-center justify-center rounded-ds-sm bg-ds-accent px-3 text-xs font-medium text-ds-text-on-accent transition-colors hover:bg-ds-accent-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-focus-ring";

export function EmptyDocumentList() {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-12 text-center">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-medium text-ds-text-primary">
          No documents yet
        </h2>
        <p className="text-sm text-ds-text-secondary">
          Create your first document to start turning text into visuals.
        </p>
      </div>
      <NewDocumentButton className={primaryButtonClass}>
        Create your first document
      </NewDocumentButton>
    </div>
  );
}

export function DocumentGrid({
  visible,
  noTagMatch,
  selectedTagName,
  clearTag,
  noFavorites,
  onDelete,
  onUpdated,
  onRefreshRequested,
}: {
  visible: DashboardDocument[];
  noTagMatch: boolean;
  selectedTagName: string | null;
  clearTag: () => void;
  noFavorites: boolean;
  onDelete: (data: DocumentCardData) => void;
  onUpdated: (id: string, update: DocumentCardUpdate) => void;
  onRefreshRequested: () => void;
}) {
  if (noTagMatch) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-medium text-ds-text-primary">
            No documents tagged “{selectedTagName}”
          </h2>
          <p className="text-sm text-ds-text-secondary">
            Try a different tag or clear the filter.
          </p>
        </div>
        <button
          type="button"
          onClick={clearTag}
          className="ds-control rounded-ds-sm bg-ds-surface-sunken px-3 py-1.5 text-xs font-medium text-ds-text-primary transition-colors hover:bg-ds-state-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-focus-ring"
        >
          Clear filter
        </button>
      </div>
    );
  }

  if (noFavorites) {
    return (
      <div className="flex flex-col items-center gap-1 px-4 py-12 text-center">
        <h2 className="text-base font-medium text-ds-text-primary">
          No favorite documents yet
        </h2>
        <p className="text-sm text-ds-text-secondary">
          Star a document to keep it here for quick access.
        </p>
      </div>
    );
  }

  if (visible.length === 0) {
    return (
      <div className="flex flex-col items-center gap-1 px-4 py-12 text-center">
        <h2 className="text-base font-medium text-ds-text-primary">
          No documents match your search
        </h2>
        <p className="text-sm text-ds-text-secondary">
          Try different keywords or clear the search. Searches cover titles and
          document content.
        </p>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {visible.map((document) => (
        <DocumentCard
          key={document.id}
          id={document.id}
          title={document.title}
          favorite={document.favorite}
          editedLabel={document.editedLabel}
          workspaceName={document.workspaceName}
          thumbnail={document.thumbnail}
          excerpt={document.excerpt}
          readingMinutes={document.readingMinutes}
          canEdit={document.canEdit}
          canManage={document.canManage}
          onDelete={onDelete}
          onUpdated={onUpdated}
          onRefreshRequested={onRefreshRequested}
        />
      ))}
    </ul>
  );
}
