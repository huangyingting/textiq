import { BottomSheetSurface } from "@/components/ui/overlay-stack";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";

import { buildSlide } from "@/test/builders/presentation-deck";
import { SlideEditorInspectorRegion } from "./slide-editor-regions";

function collectElements(node: ReactNode, elements: ReactElement[] = []) {
  if (Array.isArray(node)) {
    for (const child of node) collectElements(child, elements);
    return elements;
  }
  if (!isValidElement(node)) return elements;
  elements.push(node);
  collectElements((node.props as { children?: ReactNode }).children, elements);
  return elements;
}

test("SlideEditorInspectorRegion delegates mobile dismissal to one owned sheet", () => {
  const calls: string[] = [];
  const tree = SlideEditorInspectorRegion({
    isDesktopInspectorViewport: false,
    activeSlide: buildSlide(),
    inspectorSheetOpen: true,
    onOpenMobileInspector: () => calls.push("open"),
    onCloseMobileInspector: () => calls.push("close"),
    renderInspectorShell: () =>
      createElement("div", { "data-inspector-shell": "true" }, "Inspector"),
  });
  const elements = collectElements(tree);
  const opener = elements.find(
    (element) =>
      (element.props as Record<string, unknown>)["aria-label"] === "Edit slide",
  );
  const sheet = elements.find((element) => element.type === BottomSheetSurface);
  assert.ok(opener);
  assert.ok(sheet);
  const props = sheet.props as {
    open: boolean;
    onClose: () => void;
    "aria-label": string;
  };
  assert.equal(props.open, true);
  assert.equal(props["aria-label"], "Slide inspector");
  (opener.props as { onClick: () => void }).onClick();
  props.onClose();
  assert.equal(
    elements.filter(
      (element) =>
        (element.props as Record<string, unknown>)["data-inspector-shell"] ===
        "true",
    ).length,
    1,
  );
  assert.deepEqual(calls, ["open", "close"]);
});

test("SlideEditorInspectorRegion retains selection context without a duplicated chip navigation", () => {
  const tree = SlideEditorInspectorRegion({
    isDesktopInspectorViewport: false,
    activeSlide: buildSlide(),
    inspectorSheetOpen: true,
    onOpenMobileInspector: () => undefined,
    onCloseMobileInspector: () => undefined,
    renderInspectorShell: () =>
      createElement("div", { "data-inspector-shell": "true" }, "Inspector"),
    mobileInspectorContext: {
      targetLabel: "Text",
      actionLabel: "Edit text",
      dialogLabel: "Text inspector",
      activePanel: "text",
      activePanelLabel: "Text",
      panels: [
        { id: "text", label: "Text" },
        { id: "arrange", label: "Arrange" },
      ],
      onSelectPanel: () => undefined,
    },
  });
  const elements = collectElements(tree);
  assert.ok(
    elements.find(
      (element) =>
        (element.props as Record<string, unknown>)["aria-label"] ===
        "Edit text",
    ),
  );
  const sheet = elements.find((element) => element.type === BottomSheetSurface);
  assert.ok(sheet);
  assert.equal(
    (sheet.props as Record<string, unknown>)["aria-label"],
    "Text inspector",
  );
  assert.equal(
    elements.filter((element) =>
      String(
        (element.props as Record<string, unknown>)["aria-label"] ?? "",
      ).startsWith("Show "),
    ).length,
    0,
  );
});
