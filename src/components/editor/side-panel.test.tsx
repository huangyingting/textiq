/** Mounted ownership, SSR, content and action contracts for editor panels. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";

import { EditorSidePanel, EditorSidePanelHeaderButton } from "./side-panel";
import { FOCUS_RING } from "@/components/ui/tokens";
import { OverlayScope } from "@/components/ui/overlay-stack";
import { act } from "react-test-renderer";
import {
  mountWithPortalDom,
  renderClientMarkup,
  withPortalDom,
} from "@/test/portal-dom";

describe("EditorSidePanel", () => {
  test("a narrow panel prevents scrim focus from overriding its restored opener", () => {
    withPortalDom(() => {
      const matchMedia = window.matchMedia;
      window.matchMedia = (query) => ({
        ...matchMedia(query),
        matches: query === "(max-width: 767px)",
      });
      let prevented = false;
      let closed = 0;
      const renderer = mountWithPortalDom(
        <EditorSidePanel
          label="History"
          title="History"
          onClose={() => {
            assert.equal(prevented, true);
            closed++;
          }}
        >
          History body
        </EditorSidePanel>,
      );
      try {
        assert.equal(
          renderer.root.findByType("aside").props["aria-modal"],
          true,
        );
        const scrim = renderer.root.find(
          (node) => node.props["aria-hidden"] === "true",
        );
        act(() =>
          scrim.props.onPointerDown({
            preventDefault: () => {
              prevented = true;
            },
          }),
        );
        assert.equal(closed, 1);
      } finally {
        act(() => renderer.unmount());
      }
    });
  });

  test("returns null when document is undefined", () => {
    assert.equal(typeof document, "undefined");
    const result = renderToStaticMarkup(
      <EditorSidePanel
        label="Comments"
        title="Comments"
        onClose={() => undefined}
      >
        {null}
      </EditorSidePanel>,
    );
    assert.equal(result, "");
  });

  test("returns a busy-aware owned panel with its dismissal and content composed", () => {
    withPortalDom(() => {
      const close = () => undefined;
      const renderer = mountWithPortalDom(
        <EditorSidePanel
          label="Comments panel"
          title="Comments"
          busy
          onClose={close}
        >
          panel body
        </EditorSidePanel>,
      );
      try {
        const result = renderer.root.findByType(OverlayScope);
        assert.equal(result.props.layer, "panel");
        assert.equal(result.props.open, true);
        assert.equal(result.props.onEscape, close);
        const aside = renderer.root.findByType("aside");
        assert.equal(aside.type, "aside");
        assert.equal(aside.props.role, "dialog");
        assert.equal(aside.props["aria-label"], "Comments panel");
        assert.equal(aside.props["aria-busy"], true);
        assert.equal(aside.props.children.at(-1), "panel body");
      } finally {
        act(() => renderer.unmount());
      }
    });
  });

  test("renders the actions slot in the header only when actions are provided", () => {
    const withActions = renderClientMarkup(
      <EditorSidePanel
        label="Comments panel"
        title="Comments"
        actions="close-action"
        onClose={() => undefined}
      >
        {null}
      </EditorSidePanel>,
    );
    assert.match(withActions, /close-action/);

    const withoutActions = renderClientMarkup(
      <EditorSidePanel
        label="Comments panel"
        title="Comments"
        onClose={() => undefined}
      >
        {null}
      </EditorSidePanel>,
    );
    assert.doesNotMatch(withoutActions, /close-action/);
  });
});

describe("EditorSidePanelHeaderButton", () => {
  test("renders a type=button element merging the caller's className with the base styles", () => {
    const element = EditorSidePanelHeaderButton({
      className: "custom-class",
      children: "Close",
    });
    assert.equal(element.type, "button");
    assert.equal(element.props.type, "button");
    assert.match(element.props.className, /custom-class/);
    assert.match(element.props.className, /ds-control/);
    assert.ok(element.props.className.includes(FOCUS_RING));
    const html = renderToStaticMarkup(element);
    assert.match(html, /custom-class/);
    assert.match(html, />Close</);
  });

  test("omits a trailing separator when no className is provided", () => {
    const element = EditorSidePanelHeaderButton({ children: "Close" });
    assert.doesNotMatch(element.props.className, /undefined/);
    assert.doesNotMatch(element.props.className.trim(), /\s$/);
  });

  test("forwards disabled and onClick wiring to the underlying button", () => {
    let clicked = 0;
    const element = EditorSidePanelHeaderButton({
      disabled: true,
      onClick: () => {
        clicked += 1;
      },
      children: "Close",
    });
    assert.equal(element.props.disabled, true);
    assert.equal(typeof element.props.onClick, "function");
    element.props.onClick();
    assert.equal(clicked, 1);
    const html = renderToStaticMarkup(element);
    assert.match(html, /disabled=""/);
  });
});
