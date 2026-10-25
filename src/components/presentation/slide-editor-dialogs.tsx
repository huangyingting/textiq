import type { JSX } from "react";
import { Edit3 } from "lucide-react";

import { Dialog } from "@/components/ui/dialog";
import { BottomSheetSurface } from "@/components/ui/overlay-stack";
import { cx, FOCUS_RING } from "@/components/ui/tokens";
import type {
  DiagnosticAction,
  PresentationDiagnostic,
} from "@/lib/presentation/diagnostics";
import type { InspectorPanelId } from "@/lib/presentation/inspector-panel-ui";
import type { SlideNode } from "@/lib/presentation/schema";

import {
  AddSlideTemplatePicker,
  type AddSlideTemplateChoice,
} from "./add-slide-template-picker";
import { DeckDiagnosticsReview } from "./deck-diagnostics-review";
import type { MobileInspectorContext } from "./mobile-inspector-context";

interface SlideEditorInspectorRegionProps {
  isDesktopInspectorViewport: boolean;
  activeSlide: SlideNode | undefined;
  inspectorSheetOpen: boolean;
  onOpenMobileInspector: () => void;
  onCloseMobileInspector: () => void;
  renderInspectorShell: () => JSX.Element;
  mobileInspectorContext?: MobileInspectorContext & {
    onSelectPanel: (panel: InspectorPanelId) => void;
  };
}

export function SlideEditorInspectorRegion({
  isDesktopInspectorViewport,
  activeSlide,
  inspectorSheetOpen,
  onOpenMobileInspector,
  onCloseMobileInspector,
  renderInspectorShell,
  mobileInspectorContext,
}: SlideEditorInspectorRegionProps): JSX.Element {
  if (!activeSlide) return <></>;
  if (isDesktopInspectorViewport)
    return inspectorSheetOpen ? (
      <div className="relative flex h-full w-72 shrink-0 overflow-hidden border-l border-ds-border-subtle bg-ds-surface">
        {renderInspectorShell()}
      </div>
    ) : (
      <></>
    );
  return (
    <>
      <button
        type="button"
        data-floating-panel="true"
        aria-label={mobileInspectorContext?.actionLabel ?? "Edit slide"}
        aria-haspopup="dialog"
        aria-expanded={inspectorSheetOpen}
        onClick={onOpenMobileInspector}
        className={cx(
          "tiq-safe-fab ds-control absolute z-canvas flex min-h-11 max-w-[calc(100vw-2rem)] items-center gap-2 rounded-ds-md bg-ds-accent px-3 py-2 text-xs font-medium text-ds-text-on-accent hover:bg-ds-accent-hover",
          FOCUS_RING,
        )}
      >
        <Edit3 aria-hidden="true" className="h-4 w-4" />
        <span className="truncate">
          {mobileInspectorContext?.targetLabel ?? "Slide"}
        </span>
      </button>
      <BottomSheetSurface
        open={inspectorSheetOpen}
        onClose={onCloseMobileInspector}
        aria-label={mobileInspectorContext?.dialogLabel ?? "Slide inspector"}
        className="h-[85dvh]"
      >
        {renderInspectorShell()}
      </BottomSheetSurface>
    </>
  );
}

interface SlideEditorAddSlideDialogProps {
  templates: Parameters<typeof AddSlideTemplatePicker>[0]["templates"];
  onChoose: (choice: AddSlideTemplateChoice) => void;
  onClose: () => void;
  onEditSlideMaster?: () => void;
}

export function SlideEditorAddSlideDialog({
  templates,
  onChoose,
  onClose,
  onEditSlideMaster,
}: SlideEditorAddSlideDialogProps): JSX.Element {
  return (
    <Dialog
      open
      onClose={onClose}
      size="studio"
      aria-label="Add semantic slide"
    >
      <AddSlideTemplatePicker
        templates={templates}
        onChoose={onChoose}
        onClose={onClose}
        onEditSlideMaster={onEditSlideMaster}
      />
    </Dialog>
  );
}

interface SlideEditorDiagnosticsReviewDialogProps {
  diagnostics: readonly PresentationDiagnostic[];
  onClose: () => void;
  onNavigate: (diagnostic: PresentationDiagnostic) => void;
  onAction: (
    action: DiagnosticAction,
    diagnostic: PresentationDiagnostic,
  ) => void;
}

export function SlideEditorDiagnosticsReviewDialog(
  props: SlideEditorDiagnosticsReviewDialogProps,
): JSX.Element {
  return <DeckDiagnosticsReview {...props} />;
}
