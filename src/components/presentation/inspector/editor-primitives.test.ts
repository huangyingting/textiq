import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  Children,
  createElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  act,
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from "react-test-renderer";

import {
  EditorActionButton,
  EditorActionMenu,
  EditorColorField,
  EditorField,
  EditorNumberField,
  EditorRangeField,
  EDITOR_FIELD_GRID_CLASS,
  EDITOR_FIELD_STACK_CLASS,
  EDITOR_PROPERTY_ROW_CLASS,
  editorActionClass,
  editorControlClass,
  parseEditorNumberInput,
  type EditorActionDescriptor,
} from "./editor-primitives";
import { ColorPicker } from "@/components/ui/color-picker";
import { ContextToolbarNumberInput } from "../toolbar/context-toolbar-primitives";
import { LocalStylePanel } from "./local-style-panel";
import { buildTextNode } from "@/test/builders/presentation-deck";
import { createPortalNodeMock, withPortalDom } from "@/test/portal-dom";

type ElementWithProps = ReactElement<Record<string, unknown>>;

function fontSizeControl(
  surface: "inspector" | "toolbar",
  changes: number[],
  value = 18,
  nodeId = "text-one",
  inline = false,
) {
  return surface === "toolbar"
    ? createElement(ContextToolbarNumberInput, {
        key: nodeId,
        label: "Font size",
        value,
        min: 4,
        max: 160,
        inlineCommandSurface: inline,
        onChange: (next) => changes.push(next),
      })
    : createElement(LocalStylePanel, {
        node: buildTextNode({
          id: nodeId,
          localStyle: { text: { fontSizePt: value } },
        }),
        onUpdateLocalStyle: (patch) => {
          if (patch.text?.fontSizePt !== undefined)
            changes.push(patch.text.fontSizePt);
        },
      });
}

function fontSizeInput(renderer: ReactTestRenderer): ReactTestInstance {
  return renderer.root.find(
    (node) =>
      node.type === "input" && node.props.min === 4 && node.props.max === 160,
  );
}

function changeFontSize(renderer: ReactTestRenderer, value: string) {
  act(() =>
    fontSizeInput(renderer).props.onChange({ currentTarget: { value } }),
  );
}

function fontSizeKey(renderer: ReactTestRenderer, key: string) {
  const event = {
    key,
    preventDefault() {},
    stopPropagation() {},
  };
  act(() => fontSizeInput(renderer).props.onKeyDown(event));
}

describe("font-size editing", () => {
  for (const surface of ["inspector", "toolbar"] as const) {
    test(`${surface} keeps partial input local and commits once on Enter then blur`, () => {
      withPortalDom(() => {
        const changes: number[] = [];
        let renderer!: ReactTestRenderer;
        act(() => {
          renderer = create(fontSizeControl(surface, changes), {
            createNodeMock: createPortalNodeMock,
          });
        });
        try {
          changeFontSize(renderer, "");
          assert.equal(fontSizeInput(renderer).props.value, "");
          changeFontSize(renderer, "1");
          assert.equal(fontSizeInput(renderer).props.value, "1");
          assert.deepEqual(changes, []);
          changeFontSize(renderer, "12");
          fontSizeKey(renderer, "Enter");
          act(() => fontSizeInput(renderer).props.onBlur({}));
          assert.deepEqual(changes, [12]);
          assert.equal(Number(fontSizeInput(renderer).props.value), 12);
        } finally {
          act(() => renderer.unmount());
        }
      });
    });

    test(`${surface} cancels drafts, bounds committed sizes and follows model or target changes`, () => {
      withPortalDom(() => {
        const changes: number[] = [];
        let renderer!: ReactTestRenderer;
        act(() => {
          renderer = create(fontSizeControl(surface, changes), {
            createNodeMock: createPortalNodeMock,
          });
        });
        try {
          changeFontSize(renderer, "100");
          fontSizeKey(renderer, "Escape");
          assert.equal(Number(fontSizeInput(renderer).props.value), 18);
          assert.deepEqual(changes, []);
          for (const [draft, expected] of [
            ["1", 4],
            ["200", 160],
            ["12.5", 12.5],
          ] as const) {
            changeFontSize(renderer, draft);
            act(() => fontSizeInput(renderer).props.onBlur({}));
            assert.equal(changes.at(-1), expected);
          }
          changeFontSize(renderer, "");
          act(() => fontSizeInput(renderer).props.onBlur({}));
          assert.equal(Number(fontSizeInput(renderer).props.value), 12.5);
          assert.equal(changes.length, 3);
          changeFontSize(renderer, "99");
          act(() => renderer.update(fontSizeControl(surface, changes, 24)));
          assert.equal(Number(fontSizeInput(renderer).props.value), 24);
          act(() => fontSizeInput(renderer).props.onBlur({}));
          assert.equal(changes.length, 3);
          changeFontSize(renderer, "88");
          act(() =>
            renderer.update(fontSizeControl(surface, changes, 24, "text-two")),
          );
          assert.equal(Number(fontSizeInput(renderer).props.value), 24);
          act(() => fontSizeInput(renderer).props.onBlur({}));
          assert.equal(changes.length, 3);
        } finally {
          act(() => renderer.unmount());
        }
      });
    });
  }

  test("toolbar inputs allow pointer focus and keep caret keys out of toolbar navigation", () => {
    withPortalDom(() => {
      let renderer!: ReactTestRenderer;
      act(() => {
        renderer = create(fontSizeControl("toolbar", []), {
          createNodeMock: createPortalNodeMock,
        });
      });
      try {
        let prevented = false;
        let stopped = false;
        act(() =>
          fontSizeInput(renderer).props.onMouseDown({
            preventDefault: () => (prevented = true),
            stopPropagation: () => (stopped = true),
          }),
        );
        assert.equal(prevented, false);
        assert.equal(stopped, true);
        for (const key of ["ArrowLeft", "ArrowRight", "Home", "End"]) {
          stopped = false;
          act(() =>
            fontSizeInput(renderer).props.onKeyDown({
              key,
              preventDefault: () => (prevented = true),
              stopPropagation: () => (stopped = true),
            }),
          );
          assert.equal(stopped, true, key);
          assert.equal(prevented, false, key);
        }
      } finally {
        act(() => renderer.unmount());
      }
    });
  });

  test("inline toolbar retains its applied value until the model catches up", () => {
    withPortalDom(() => {
      const changes: number[] = [];
      let renderer!: ReactTestRenderer;
      act(() => {
        renderer = create(
          fontSizeControl("toolbar", changes, 18, "text-one", true),
          { createNodeMock: createPortalNodeMock },
        );
      });
      try {
        assert.equal(
          fontSizeInput(renderer).props["data-inline-text-command-surface"],
          "true",
        );
        changeFontSize(renderer, "24");
        fontSizeKey(renderer, "Enter");
        act(() =>
          renderer.update(
            fontSizeControl("toolbar", changes, 18, "text-one", true),
          ),
        );
        assert.equal(Number(fontSizeInput(renderer).props.value), 24);
        assert.deepEqual(changes, [24]);
      } finally {
        act(() => renderer.unmount());
      }
    });
  });

  test("inline formatting that synchronously blurs the input commits only once", () => {
    withPortalDom(() => {
      const changes: number[] = [];
      let renderer!: ReactTestRenderer;
      act(() => {
        renderer = create(
          createElement(ContextToolbarNumberInput, {
            label: "Font size",
            value: 18,
            min: 4,
            max: 160,
            inlineCommandSurface: true,
            onChange: (value) => {
              changes.push(value);
              fontSizeInput(renderer).props.onBlur({});
            },
          }),
          { createNodeMock: createPortalNodeMock },
        );
      });
      try {
        changeFontSize(renderer, "24");
        fontSizeKey(renderer, "Enter");
        assert.deepEqual(changes, [24]);
      } finally {
        act(() => renderer.unmount());
      }
    });
  });
});

function elements(root: ReactNode): ElementWithProps[] {
  const found: ElementWithProps[] = [];
  function visit(node: ReactNode): void {
    Children.forEach(node, (child) => {
      if (!isValidElement(child)) return;
      const element = child as ElementWithProps;
      found.push(element);
      visit(element.props.children as ReactNode);
    });
  }
  visit(root);
  return found;
}

describe("editor inspector primitives", () => {
  test("property rows and paired fields share the inspector alignment grammar", () => {
    assert.match(
      EDITOR_PROPERTY_ROW_CLASS,
      /grid-cols-\[minmax\(0,5rem\)_minmax\(0,1fr\)\]/,
    );
    for (const className of [
      EDITOR_PROPERTY_ROW_CLASS,
      EDITOR_FIELD_STACK_CLASS,
      EDITOR_FIELD_GRID_CLASS,
    ]) {
      assert.match(className, /\bmin-w-0\b/);
      assert.doesNotMatch(className, /\bjustify-between\b/);
    }
    assert.match(EDITOR_FIELD_GRID_CLASS, /\bgrid-cols-2\b/);
    assert.match(EDITOR_FIELD_GRID_CLASS, /\bitems-end\b/);
    assert.match(EDITOR_FIELD_GRID_CLASS, /\bgap-1\.5\b/);
    assert.equal(
      EditorColorField({
        label: "Fill color",
        value: "#123456",
        onChange() {},
      }).props.className,
      EDITOR_PROPERTY_ROW_CLASS,
    );
  });

  test("editor controls share borderless chrome and retain visible keyboard focus", () => {
    for (const className of [editorControlClass(), editorActionClass()]) {
      assert.match(className, /\bborder-0\b/);
      assert.doesNotMatch(className, /\bborder(?:\s|$)/);
      assert.match(className, /\bfocus-visible:ring-1\b/);
      assert.match(className, /\bfocus-visible:ring-inset\b/);
    }
    assert.match(editorControlClass(), /\bfont-sans\b/);
  });

  test("color fields pair an accessible compact swatch with its hex value", () => {
    const changes: string[] = [];
    const field = EditorColorField({
      label: "Text color",
      value: "#123456",
      disabled: true,
      onChange: (value) => changes.push(value),
    });
    const html = renderToStaticMarkup(field);
    assert.match(html, /grid-cols-/);
    assert.match(html, /#123456/);
    assert.doesNotMatch(html, /\bfont-mono\b/);
    const input = elements(field).find(
      (element) => element.type === ColorPicker,
    );
    assert.ok(input);
    assert.equal(input.props["aria-label"], "Text color");
    assert.equal(input.props.color, "#123456");
    assert.equal(input.props.disabled, true);
    const enabled = EditorColorField({
      label: "Text color",
      value: "#123456",
      onChange: (value) => changes.push(value),
    });
    const enabledInput = elements(enabled).find(
      (element) => element.type === ColorPicker,
    );
    assert.ok(enabledInput);
    (enabledInput.props.onCommit as (value: string) => void)("#abcdef");
    assert.deepEqual(changes, ["#abcdef"]);
    assert.match(editorControlClass(), /\bresize-none\b/);
  });

  test("range fields keep label, thin track, and formatted value on a single row", () => {
    const changes: number[] = [];
    const element = EditorRangeField({
      label: "Opacity",
      min: 0,
      max: 1,
      step: 0.05,
      value: 0.5,
      display: (value) => `${value * 100}%`,
      onChange: (value) => changes.push(value),
    });
    const html = renderToStaticMarkup(element);
    assert.match(html, /grid-cols-/);
    assert.match(html, /presentation-range/);
    assert.match(html, /50%/);
    const input = elements(element).find(
      (candidate) => candidate.type === "input",
    );
    assert.ok(input);
    assert.equal(input.props["aria-label"], "Opacity");
    assert.equal(input.props.min, 0);
    assert.equal(input.props.max, 1);
    assert.equal(input.props.step, 0.05);
    (
      input.props.onChange as (event: {
        currentTarget: { value: string };
      }) => void
    )({
      currentTarget: { value: "0.75" },
    });
    assert.deepEqual(changes, [0.75]);
  });

  test("EditorField wires labels with description, help, and error text", () => {
    const html = renderToStaticMarkup(
      createElement(
        EditorField,
        {
          id: "field-1",
          label: "Field label",
          description: "What this field owns",
          helpText: "Helpful guidance",
          errorText: "Invalid value",
        },
        createElement("input", {
          id: "field-1",
          "aria-describedby": "field-1-description field-1-help field-1-error",
        }),
      ),
    );

    assert.match(html, /for="field-1"/);
    assert.match(html, /id="field-1-description"/);
    assert.match(html, /Helpful guidance/);
    assert.match(html, /Invalid value/);
  });

  test("EditorNumberField parses finite values and exposes field state", () => {
    const values: Array<number | undefined> = [];
    const element = EditorNumberField({
      id: "width",
      label: "Width",
      description: "Width in points",
      min: 0,
      step: 0.25,
      value: 1.5,
      onValueChange: (value) => values.push(value),
    });
    const input = elements(element).find(
      (candidate) => candidate.type === "input",
    );

    assert.equal(parseEditorNumberInput("2.25"), 2.25);
    assert.equal(parseEditorNumberInput("not a number"), undefined);
    assert.ok(input);
    assert.equal(input.props["aria-describedby"], "width-description");
    (
      input.props.onChange as (event: {
        currentTarget: { value: string };
      }) => void
    )({ currentTarget: { value: "3.5" } });
    (
      input.props.onChange as (event: {
        currentTarget: { value: string };
      }) => void
    )({ currentTarget: { value: "bad" } });
    assert.deepEqual(values, [3.5, undefined]);
  });

  test("EditorActionButton carries descriptors, shortcuts, and live messages", () => {
    const action: EditorActionDescriptor = {
      id: "duplicate",
      label: "Duplicate",
      description: "Duplicate selection",
      shortcut: "⌘D",
      liveMessage: "Selection duplicated",
    };
    const announcements: string[] = [];
    let clicked = false;
    const element = EditorActionButton({
      action,
      onClick: () => {
        clicked = true;
      },
      onAnnounce: (message) => announcements.push(message),
    });

    assert.equal(element.props["data-command-id"], "duplicate");
    assert.match(String(element.props.title), /Shortcut: ⌘D/);
    (element.props.onClick as (event: { defaultPrevented: boolean }) => void)({
      defaultPrevented: false,
    });
    assert.equal(clicked, true);
    assert.deepEqual(announcements, ["Selection duplicated"]);
  });

  test("EditorActionMenu renders grouped descriptors and disabled reasons", () => {
    const actions: EditorActionDescriptor[] = [
      { id: "align-left", label: "Align left" },
      {
        id: "group",
        label: "Group",
        disabledReason: "Select at least two objects",
      },
    ];
    const invoked: string[] = [];
    const element = createElement(EditorActionMenu, {
      label: "Arrange actions",
      groups: [{ label: "Arrange", actions }],
      onAction: (action) => invoked.push(action.id),
    });
    const html = renderToStaticMarkup(element);

    assert.match(html, /role="menu"/);
    assert.match(html, /Arrange actions/);
    assert.match(html, /Disabled: Select at least two objects/);

    const menu = EditorActionMenu({
      label: "Arrange actions",
      groups: [{ label: "Arrange", actions }],
      onAction: (action) => invoked.push(action.id),
    });
    const firstAction = elements(menu).find(
      (candidate) =>
        candidate.type === EditorActionButton &&
        (candidate.props.action as EditorActionDescriptor).id === "align-left",
    );
    assert.ok(firstAction);
    (firstAction.props.onClick as () => void)();
    assert.deepEqual(invoked, ["align-left"]);
  });
});
