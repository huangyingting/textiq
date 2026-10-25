import { BottomSheetSurface } from "@/components/ui/overlay-stack";
import { Dialog } from "@/components/ui/dialog";
import { renderClientMarkup } from "@/test/portal-dom";
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import type { SlidePresencePeer } from "@/lib/presentation/use-slide-presence";
import type { Deck } from "@/lib/presentation/schema";
import {
  buildDeck,
  buildSlide,
  buildTextNode,
} from "@/test/builders/presentation-deck";

import {
  diagnosticsSummary,
  presencePeerSummary,
  selectedSummary,
  SlideEditorFooter,
} from "./slide-editor-footer";
import {
  SlideEditorAddSlideDialog,
  SlideEditorDiagnosticsReviewDialog,
  SlideEditorInspectorRegion,
} from "./slide-editor-regions";

type ElementLike = ReactElement<Record<string, unknown>>;

function collectElements(node: ReactNode, collected: ElementLike[] = []) {
  if (Array.isArray(node)) {
    for (const child of node) collectElements(child, collected);
    return collected;
  }
  if (!isValidElement(node)) return collected;
  const element = node as ElementLike;
  collected.push(element);
  const props = element.props as { children?: ReactNode; trigger?: ReactNode };
  collectElements(props.children, collected);
  collectElements(props.trigger, collected);
  return collected;
}

function firstElement(
  node: ReactNode,
  predicate: (element: ElementLike) => boolean,
): ElementLike {
  const element = collectElements(node).find(predicate);
  assert.ok(element);
  return element;
}

function invokeProp(
  element: ElementLike,
  prop: string,
  argument?: unknown,
): void {
  const handler = element.props[prop];
  assert.equal(typeof handler, "function");
  (handler as (argument?: unknown) => void)(argument);
}

function deckFixture(): Deck {
  const slide = buildSlide("content", [buildTextNode({ id: "node-a" })], {
    id: "slide-a",
    name: "Revenue",
  });
  return buildDeck([slide], { title: "Quarterly Review" });
}

function peer(
  selectedSlideId: string | null,
  selectedNodeIds: string[] = [],
  userName = " Ada ",
): SlidePresencePeer {
  return {
    clientId: 1,
    self: false,
    documentId: "doc-1",
    userId: "user-1",
    userName,
    selectedSlideId,
    selectedNodeIds,
    editingMode: "selecting",
  };
}

function footerProps(
  overrides: Partial<Parameters<typeof SlideEditorFooter>[0]> = {},
) {
  const deck = deckFixture();
  return {
    deck,
    activeSlide: deck.slides[0],
    activeSlideIndex: 0,
    filmstripCollapsed: false,
    inspectorPanel: undefined,
    stageZoomPercent: 100,
    zoomMenuOpen: false,
    zoomMenuId: "zoom-menu",
    zoomMenuTriggerRef: { current: null },
    zoomMenuPanelRef: { current: null },
    footerStatusMenuOpen: false,
    footerStatusMenuId: "status-menu",
    footerStatusMenuTriggerRef: { current: null },
    footerStatusMenuPanelRef: { current: null },
    hasUnsavedWork: false,
    saveStatus: "saved",
    saveStatusLabel: "Saved",
    saveErrorMessage: null,
    sourceReviewCount: 0,
    sourceStatusLabel: "No source issues",
    diagnosticsCount: 0,
    tableEditingNodeId: null,
    selectionMode: "normal",
    selectedCount: 0,
    remotePresencePeers: [],
    onSave: () => undefined,
    onToggleFilmstripCollapsed: () => undefined,
    onNotesClick: () => undefined,
    onSetStageZoomPercent: () => undefined,
    onSetFooterZoom: () => undefined,
    onSetZoomMenuOpen: () => undefined,
    onSetFooterStatusMenuOpen: () => undefined,
    onCloseZoomMenuAndRestoreFocus: () => undefined,
    onCloseFooterStatusMenuAndRestoreFocus: () => undefined,
    onZoomMenuKeyDown: () => undefined,
    onFooterStatusMenuKeyDown: () => undefined,
    onReviewSourceLinks: () => undefined,
    onOpenDiagnosticsReview: () => undefined,
    ...overrides,
  } satisfies Parameters<typeof SlideEditorFooter>[0];
}

describe("SlideEditorFooter", () => {
  test("summarizes selection, diagnostics, and collaborators", () => {
    const deck = deckFixture();
    assert.equal(selectedSummary(0), "No selection");
    assert.equal(selectedSummary(1), "1 node selected");
    assert.equal(selectedSummary(3), "3 nodes selected");
    assert.equal(diagnosticsSummary(0), "No diagnostics");
    assert.equal(diagnosticsSummary(1), "1 diagnostic");
    assert.equal(diagnosticsSummary(2), "2 diagnostics");
    assert.equal(
      presencePeerSummary(peer(null), deck, "slide-a"),
      "Ada: in deck",
    );
    assert.equal(
      presencePeerSummary(peer("slide-a", ["node-a"]), deck, "slide-a"),
      "Ada: selecting 1 node",
    );
    assert.equal(
      presencePeerSummary(peer("slide-a", ["a", "b"]), deck, "slide-a"),
      "Ada: selecting 2 nodes",
    );
    assert.equal(
      presencePeerSummary(peer("slide-a"), deck, "slide-a"),
      "Ada: viewing this slide",
    );
    assert.equal(
      presencePeerSummary(peer("missing"), deck, "slide-a"),
      "Ada: in deck",
    );
  });

  test("renders rich status branches and wires footer callbacks", () => {
    const calls: string[] = [];
    const tree = SlideEditorFooter(
      footerProps({
        filmstripCollapsed: true,
        inspectorPanel: "notes",
        zoomMenuOpen: true,
        footerStatusMenuOpen: true,
        hasUnsavedWork: true,
        saveStatus: "error",
        saveStatusLabel: "Save failed",
        saveErrorMessage: "Network offline",
        sourceReviewCount: 2,
        sourceStatusLabel: "2 source issues",
        diagnosticsCount: 1,
        tableEditingNodeId: "table-a",
        selectionMode: "layers",
        selectedCount: 2,
        remotePresencePeers: [peer("slide-a", ["node-a"])],
        onSave: () => calls.push("save"),
        onSetFooterZoom: (percent) => calls.push(`zoom:${percent}`),
        onCloseZoomMenuAndRestoreFocus: () => calls.push("close-zoom"),
        onOpenDiagnosticsReview: () => calls.push("diagnostics"),
        onCloseFooterStatusMenuAndRestoreFocus: () =>
          calls.push("close-status"),
      }),
    );
    const html = renderToStaticMarkup(tree);
    assert.match(html, /Quarterly Review/);
    assert.match(html, /2 source/);
    assert.match(html, /Save failed/);
    assert.match(html, /Network offline/);
    assert.match(html, /1 diagnostic/);
    assert.doesNotMatch(html, /Group edit/);
    assert.match(html, /Table edit/);
    assert.match(html, /Layers mode/);
    assert.match(html, /2 nodes selected/);
    assert.match(html, /1 present/);

    invokeProp(
      firstElement(
        tree,
        (element) =>
          element.type === "button" && element.props.children === "Fit",
      ),
      "onClick",
    );
    invokeProp(
      firstElement(
        tree,
        (element) =>
          element.type === "button" &&
          element.props["aria-label"] ===
            "Open deck diagnostics review (1 diagnostic)",
      ),
      "onClick",
    );
    invokeProp(
      firstElement(
        tree,
        (element) =>
          element.type === "button" &&
          element.props["aria-label"] === "Save failed",
      ),
      "onClick",
    );
    assert.deepEqual(calls, [
      "zoom:100",
      "close-zoom",
      "diagnostics",
      "close-status",
      "save",
      "close-status",
    ]);
  });

  test("renders minimal saved footer and singular source status", () => {
    const plainDeck = { ...deckFixture(), title: "Slides" };
    const html = renderToStaticMarkup(
      SlideEditorFooter(
        footerProps({
          deck: plainDeck,
          activeSlide: undefined,
          activeSlideIndex: 3,
          filmstripCollapsed: false,
          saveStatus: "saved",
          hasUnsavedWork: false,
          sourceReviewCount: 1,
          diagnosticsCount: 0,
          remotePresencePeers: [],
          onSave: undefined,
        }),
      ),
    );
    assert.match(html, /Hide slide thumbnails/);
    assert.match(html, /1 source/);
    assert.doesNotMatch(html, /role="status"/);
  });
});

describe("SlideEditor regions", () => {
  test("renders one shell in each open inspector mode and delegates sheet dismissal", () => {
    const shell = () => <div data-inspector-shell="true">Inspector shell</div>;
    for (const desktop of [true, false]) {
      const tree = SlideEditorInspectorRegion({
        isDesktopInspectorViewport: desktop,
        activeSlide: deckFixture().slides[0],
        inspectorSheetOpen: true,
        onOpenMobileInspector: () => undefined,
        onCloseMobileInspector: () => undefined,
        renderInspectorShell: shell,
      });
      assert.match(renderClientMarkup(tree), /Inspector shell/);
    }
    assert.equal(
      renderClientMarkup(
        <SlideEditorInspectorRegion
          isDesktopInspectorViewport={false}
          activeSlide={undefined}
          inspectorSheetOpen={false}
          onOpenMobileInspector={() => undefined}
          onCloseMobileInspector={() => undefined}
          renderInspectorShell={shell}
        />,
      ),
      "",
    );
    let opened = 0;
    let closed = 0;
    const tree = SlideEditorInspectorRegion({
      isDesktopInspectorViewport: false,
      activeSlide: deckFixture().slides[0],
      inspectorSheetOpen: false,
      onOpenMobileInspector: () => {
        opened++;
      },
      onCloseMobileInspector: () => {
        closed++;
      },
      renderInspectorShell: shell,
    });
    invokeProp(
      firstElement(
        tree,
        (element) => element.props["aria-label"] === "Edit slide",
      ),
      "onClick",
    );
    const sheet = firstElement(
      tree,
      (element) => element.type === BottomSheetSurface,
    );
    assert.equal(sheet.props.open, false);
    invokeProp(sheet, "onClose");
    assert.equal(opened, 1);
    assert.equal(closed, 1);
  });

  test("wires add-slide and diagnostics dialogs through shared ownership and public callbacks", () => {
    let closed = 0;
    const dialog = SlideEditorAddSlideDialog({
      templates: [],
      onChoose: () => undefined,
      onClose: () => {
        closed++;
      },
      onEditSlideMaster: () => undefined,
    });
    assert.equal(dialog.type, Dialog);
    assert.equal(dialog.props.size, "studio");
    assert.equal(dialog.props.open, true);
    dialog.props.onClose();
    assert.equal(closed, 1);
    const diagnostics = SlideEditorDiagnosticsReviewDialog({
      diagnostics: [],
      onClose: () => undefined,
      onNavigate: () => undefined,
      onAction: () => undefined,
    });
    assert.ok(
      collectElements(diagnostics).some(
        (element) =>
          typeof element.type === "function" &&
          element.type.name === "DeckDiagnosticsReview",
      ),
    );
  });
});
