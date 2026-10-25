import assert from "node:assert/strict";
import { test } from "node:test";

import { createHeadlessEditor } from "@lexical/headless";
import { createEmptyHistoryState, registerHistory } from "@lexical/history";
import { Doc, UndoManager } from "yjs";
import { LinkNode, TOGGLE_LINK_COMMAND } from "@lexical/link";
import {
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
  ListItemNode,
  ListNode,
  REMOVE_LIST_COMMAND,
} from "@lexical/list";
import { HorizontalRuleNode } from "@lexical/react/LexicalHorizontalRuleNode";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { TableCellNode, TableNode, TableRowNode } from "@lexical/table";
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $getSelection,
  $setSelection,
  $isElementNode,
  $isTextNode,
  FORMAT_ELEMENT_COMMAND,
  FORMAT_TEXT_COMMAND,
  UNDO_COMMAND,
  HISTORY_PUSH_TAG,
  type ElementNode,
  type LexicalCommand,
  type LexicalEditor,
} from "lexical";

import type { EditorContextSnapshot } from "./selection-snapshot";
import {
  createVisualInsertRunner,
  TOOL_APPLIERS,
  TOOL_RUNNERS,
  captureTextColorEdit,
} from "./tool-mutations";

function ctx(
  overrides: Partial<EditorContextSnapshot> = {},
): EditorContextSnapshot {
  return {
    kind: "range",
    editable: true,
    isCollapsed: false,
    blockType: "paragraph",
    activeFormats: new Set(),
    elementFormat: "",
    textColor: "",
    highlightColor: "",
    isLink: false,
    selectionText: "hello",
    isEmptyBlock: false,
    rects: { selection: null, block: null },
    ...overrides,
  };
}

test("a captured color edit commits once and one undo restores the selected text style", async () => {
  const editor = makeEditor();
  const history = createEmptyHistoryState();
  const dispose = registerHistory(editor, history, 0);
  try {
    seedParagraph(editor);
    editor.update(
      () => {
        const text = $getRoot().getFirstDescendant();
        assert.ok($isTextNode(text));
        text.select(0, 5);
      },
      { discrete: true, tag: HISTORY_PUSH_TAG },
    );
    const edit = captureTextColorEdit(editor, TOOL_APPLIERS.textColor);
    assert.ok(edit);
    const count = history.undoStack.length;
    assert.equal(edit.commit("#ef4444"), true);
    assert.match(firstTextStyle(editor), /color: #ef4444/);
    assert.equal(history.undoStack.length, count + 1);
    editor.dispatchCommand(UNDO_COMMAND, undefined);
    await new Promise<void>((resolve) => queueMicrotask(resolve));
    assert.equal(firstTextStyle(editor), "");
  } finally {
    dispose();
  }
});

test("a collaborative color edit isolates initialization and subsequent edits from its undo item", () => {
  const editor = makeEditor();
  const doc = new Doc();
  const content = doc.getMap<string>("content");
  const manager = new UndoManager(content);
  Reflect.set(editor, Symbol.for("@lexical/yjs/UndoManager"), manager);
  const dispose = editor.registerUpdateListener(({ editorState }) => {
    content.set("state", JSON.stringify(editorState.toJSON()));
  });
  try {
    seedParagraph(editor);
    editor.update(
      () => {
        const text = $getRoot().getFirstDescendant();
        assert.ok($isTextNode(text));
        text.select(0, 5);
      },
      { discrete: true },
    );
    const baseline = content.get("state");
    assert.ok(baseline?.includes("hello world"));
    const edit = captureTextColorEdit(editor, TOOL_APPLIERS.textColor);
    assert.ok(edit);
    assert.equal(edit.commit("#ef4444"), true);
    const colored = content.get("state");
    assert.notEqual(colored, baseline);
    content.set("subsequent", "unrelated edit");
    manager.undo();
    assert.equal(content.get("subsequent"), undefined);
    assert.equal(content.get("state"), colored);
    manager.undo();
    assert.equal(content.get("state"), baseline);
    manager.redo();
    assert.equal(content.get("state"), colored);
  } finally {
    dispose();
    manager.destroy();
    doc.destroy();
  }
});

test("cancel restores logical selection without a content or history mutation", () => {
  const editor = makeEditor();
  seedParagraph(editor);
  const history = createEmptyHistoryState();
  const dispose = registerHistory(editor, history, 0);
  try {
    const before = editor.getEditorState().toJSON();
    const edit = captureTextColorEdit(editor, TOOL_APPLIERS.textColor);
    assert.ok(edit);
    editor.update(() => $setSelection(null), { discrete: true });
    const count = history.undoStack.length;
    assert.equal(edit.restore(), true);
    assert.deepEqual(editor.getEditorState().toJSON(), before);
    assert.equal(history.undoStack.length, count);
    assert.ok(editor.getEditorState().read(() => $getSelection()));
  } finally {
    dispose();
  }
});

for (const change of [
  "selection",
  "content",
  "deleted",
  "read-only",
] as const) {
  test(`a ${change} change invalidates a captured color edit without overwriting it`, () => {
    const editor = makeEditor();
    seedParagraph(editor);
    const edit = captureTextColorEdit(editor, TOOL_APPLIERS.textColor);
    assert.ok(edit);
    if (change === "read-only") editor.setEditable(false);
    else
      editor.update(
        () => {
          const text = $getRoot().getFirstDescendant();
          assert.ok($isTextNode(text));
          if (change === "selection") text.select(2, 4);
          else if (change === "content")
            text.setTextContent("changed remotely").select(0, 7);
          else $getRoot().clear().append($createParagraphNode());
        },
        { discrete: true },
      );
    const before = editor.getEditorState().toJSON();
    assert.equal(edit.commit("#ef4444"), false);
    assert.equal(edit.restore(), false);
    assert.deepEqual(editor.getEditorState().toJSON(), before);
  });
}

function makeEditor(): LexicalEditor {
  const editor = createHeadlessEditor({
    namespace: "tool-mutations-test",
    nodes: [
      HeadingNode,
      QuoteNode,
      ListNode,
      ListItemNode,
      LinkNode,
      TableNode,
      TableRowNode,
      TableCellNode,
      HorizontalRuleNode,
    ],
    onError(error) {
      throw error;
    },
  });
  editor.focus = (() => {}) as LexicalEditor["focus"];
  return editor;
}

function seedParagraph(editor: LexicalEditor, text = "hello world"): string {
  let blockKey = "";
  editor.update(
    () => {
      const paragraph = $createParagraphNode();
      paragraph.append($createTextNode(text));
      $getRoot().clear().append(paragraph);
      blockKey = paragraph.getKey();
      paragraph.selectStart();
    },
    { discrete: true },
  );
  return blockKey;
}

function firstBlock(editor: LexicalEditor): ElementNode {
  return editor.getEditorState().read(() => {
    const block = $getRoot().getFirstChild();
    assert.ok(block && $isElementNode(block), "expected first block element");
    return block;
  });
}

function firstTextStyle(editor: LexicalEditor): string {
  return editor.getEditorState().read(() => {
    const block = $getRoot().getFirstChild();
    assert.ok(block && $isElementNode(block));
    const text = block.getFirstChild();
    assert.ok(text && $isTextNode(text), "expected first text node");
    return text.getStyle();
  });
}

function firstNodeType(editor: LexicalEditor): string {
  return editor.getEditorState().read(() => {
    const node = $getRoot().getFirstChild();
    assert.ok(node, "expected first node");
    return node.getType();
  });
}

function commandRecorder(): {
  editor: LexicalEditor;
  calls: Array<{ command: LexicalCommand<unknown>; payload: unknown }>;
} {
  const calls: Array<{ command: LexicalCommand<unknown>; payload: unknown }> =
    [];
  const editor = {
    dispatchCommand(command: LexicalCommand<unknown>, payload: unknown) {
      calls.push({ command, payload });
      return true;
    },
  } as LexicalEditor;
  return { editor, calls };
}

test("toolbar format and alignment runners dispatch the expected Lexical commands", () => {
  const { editor, calls } = commandRecorder();

  for (const [runner, payload] of [
    [TOOL_RUNNERS.formatBold, "bold"],
    [TOOL_RUNNERS.formatItalic, "italic"],
    [TOOL_RUNNERS.formatUnderline, "underline"],
    [TOOL_RUNNERS.formatStrikethrough, "strikethrough"],
    [TOOL_RUNNERS.formatCode, "code"],
  ] as const) {
    runner(editor);
    assert.equal(calls.at(-1)?.command, FORMAT_TEXT_COMMAND);
    assert.equal(calls.at(-1)?.payload, payload);
  }

  for (const [runner, payload] of [
    [TOOL_RUNNERS.alignLeft, "left"],
    [TOOL_RUNNERS.alignCenter, "center"],
    [TOOL_RUNNERS.alignRight, "right"],
    [TOOL_RUNNERS.alignJustify, "justify"],
  ] as const) {
    runner(editor);
    assert.equal(calls.at(-1)?.command, FORMAT_ELEMENT_COMMAND);
    assert.equal(calls.at(-1)?.payload, payload);
  }
});

test("link runner unlinks, cancels, trims URLs, and treats blank input as removal", () => {
  const { editor, calls } = commandRecorder();
  const originalPrompt = globalThis.window?.prompt;
  const originalWindow = globalThis.window;
  const prompts: Array<string | null> = [
    null,
    "  https://example.com  ",
    "   ",
  ];
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { prompt: () => prompts.shift() ?? null },
  });

  try {
    TOOL_RUNNERS.formatLink(editor, ctx({ isLink: true }));
    assert.equal(calls.at(-1)?.command, TOGGLE_LINK_COMMAND);
    assert.equal(calls.at(-1)?.payload, null);

    TOOL_RUNNERS.formatLink(editor, ctx({ isLink: false }));
    assert.equal(calls.length, 1, "cancelled prompt should not dispatch");

    TOOL_RUNNERS.formatLink(editor, ctx({ isLink: false }));
    assert.equal(calls.at(-1)?.payload, "https://example.com");

    TOOL_RUNNERS.formatLink(editor, ctx({ isLink: false }));
    assert.equal(calls.at(-1)?.payload, null);
  } finally {
    if (originalWindow === undefined) {
      Reflect.deleteProperty(globalThis, "window");
    } else {
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: originalWindow,
      });
      if (originalPrompt) originalWindow.prompt = originalPrompt;
    }
  }
});

test("list runners remove the current list or dispatch the requested list insertion", () => {
  const { editor, calls } = commandRecorder();

  TOOL_RUNNERS.blockBullet(editor, ctx({ blockType: "bullet" }));
  assert.equal(calls.at(-1)?.command, REMOVE_LIST_COMMAND);

  TOOL_RUNNERS.blockBullet(editor, ctx({ blockType: "paragraph" }));
  assert.equal(calls.at(-1)?.command, INSERT_UNORDERED_LIST_COMMAND);

  TOOL_RUNNERS.blockNumber(editor, ctx({ blockType: "number" }));
  assert.equal(calls.at(-1)?.command, REMOVE_LIST_COMMAND);

  TOOL_RUNNERS.blockNumber(editor, ctx({ blockType: "paragraph" }));
  assert.equal(calls.at(-1)?.command, INSERT_ORDERED_LIST_COMMAND);
});

function tick(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

test("block runners toggle headings and quotes through the active range selection", async () => {
  for (const [runner, activeType, expectedType] of [
    [TOOL_RUNNERS.blockH1, "paragraph", "heading"],
    [TOOL_RUNNERS.blockH2, "paragraph", "heading"],
    [TOOL_RUNNERS.blockH3, "paragraph", "heading"],
    [TOOL_RUNNERS.blockQuote, "paragraph", "quote"],
    [TOOL_RUNNERS.blockH1, "h1", "paragraph"],
  ] as const) {
    const editor = makeEditor();
    seedParagraph(editor);
    runner(editor, ctx({ blockType: activeType }));
    await tick();
    assert.equal(firstBlock(editor).getType(), expectedType);
  }
});

test("color applicators patch a real range selection and ignore a missing selection", async () => {
  const editor = makeEditor();
  seedParagraph(editor, "colored");
  editor.update(
    () => {
      const block = $getRoot().getFirstChild();
      assert.ok(block && $isElementNode(block));
      const text = block.getFirstChild();
      assert.ok(text && $isTextNode(text));
      text.select(0, 7);
    },
    { discrete: true },
  );

  TOOL_APPLIERS.textColor(editor, "#123456");
  TOOL_APPLIERS.highlightColor(editor, "#abcdef");
  await tick();
  assert.match(firstTextStyle(editor), /color: #123456/);
  assert.match(firstTextStyle(editor), /background-color: #abcdef/);

  editor.update(() => {
    $getRoot().selectEnd();
  });
  TOOL_APPLIERS.textColor(editor, null);
});

test("block insert runners replace the selected block using block key and fallback selection", async () => {
  for (const [runner, expectedType] of [
    [TOOL_RUNNERS.insertH1, "heading"],
    [TOOL_RUNNERS.insertH2, "heading"],
    [TOOL_RUNNERS.insertH3, "heading"],
    [TOOL_RUNNERS.insertQuote, "quote"],
    [TOOL_RUNNERS.insertDivider, "horizontalrule"],
  ] as const) {
    const editor = makeEditor();
    const blockKey = seedParagraph(editor, "replace me");
    runner(editor, ctx({ blockKey }));
    await tick();
    assert.equal(firstNodeType(editor), expectedType);
  }

  const editor = makeEditor();
  seedParagraph(editor, "selection fallback");
  TOOL_RUNNERS.insertQuote(editor, ctx({ blockKey: undefined }));
  await tick();
  assert.equal(firstBlock(editor).getType(), "quote");
});

test("insertTable runner replaces the selected block with a simple table", async () => {
  const editor = makeEditor();
  const blockKey = seedParagraph(editor, "replace me");
  TOOL_RUNNERS.insertTable(editor, ctx({ blockKey }));
  await tick();
  assert.equal(firstNodeType(editor), "table");
});

test("block insertion no-ops when no block can be resolved and visual insert dispatches transient keys", async () => {
  const editor = makeEditor();
  seedParagraph(editor, "unchanged");
  TOOL_RUNNERS.insertH1(editor, ctx({ blockKey: "missing-key" }));
  await tick();
  assert.equal(firstBlock(editor).getType(), "paragraph");

  const { editor: commandEditor, calls } = commandRecorder();
  createVisualInsertRunner("flowchart")(
    commandEditor,
    ctx({ blockKey: "live-node-key" }),
  );
  assert.deepEqual(calls.at(-1)?.payload, {
    kind: "flowchart",
    afterNodeKey: "live-node-key",
  });
});
