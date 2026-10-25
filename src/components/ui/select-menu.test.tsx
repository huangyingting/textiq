import assert from "node:assert/strict";
import { after, describe, test } from "node:test";
import type { ReactElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import {
  SelectMenu,
  type SelectMenuOption,
  type SelectMenuProps,
} from "@/components/ui/select-menu";
import { createPortalNodeMock, withPortalDom } from "@/test/portal-dom";

const originalConsoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  const [message] = args;
  if (
    typeof message === "string" &&
    message.startsWith("react-test-renderer is deprecated")
  ) {
    return;
  }
  originalConsoleError(...args);
};
after(() => {
  console.error = originalConsoleError;
});

type KeyEvent = {
  key: string;
  preventDefault: () => void;
  stopPropagation: () => void;
};

type MountedSelect = {
  renderer: ReactTestRenderer;
  changes: string[];
  focusCalls: string[];
  openChanges: boolean[];
};

const OPTIONS: SelectMenuOption[] = [
  { value: "one", label: "One" },
  { value: "two", label: "Two" },
  { value: "three", label: "Three" },
];

function mountSelectMenu(
  options: SelectMenuOption[] = OPTIONS,
  props: Pick<SelectMenuProps, "variant" | "disabled"> = {},
): MountedSelect {
  const changes: string[] = [];
  const focusCalls: string[] = [];
  const openChanges: boolean[] = [];
  let renderer!: ReactTestRenderer;

  act(() => {
    renderer = create(
      <SelectMenu
        {...props}
        aria-label="Choose item"
        value="one"
        options={options}
        onChange={(value) => changes.push(value)}
        onOpenChange={(open) => openChanges.push(open)}
      />,
      {
        createNodeMock: (element) => {
          const props = element.props as Record<string, unknown>;
          return {
            ...createPortalNodeMock(),
            focus:
              element.type === "button" && props["aria-label"] === "Choose item"
                ? () => focusCalls.push("trigger")
                : () => undefined,
          };
        },
      },
    );
  });

  return { renderer, changes, focusCalls, openChanges };
}

function getTrigger(renderer: ReactTestRenderer) {
  return renderer.root.find(
    (el) => el.type === "button" && el.props["aria-label"] === "Choose item",
  );
}

function getListbox(renderer: ReactTestRenderer) {
  const listboxes = renderer.root.findAll((el) => el.props.role === "listbox");
  return listboxes[0];
}

function pressTriggerKey(renderer: ReactTestRenderer, key: string): void {
  const event: KeyEvent = {
    key,
    preventDefault: () => undefined,
    stopPropagation: () => undefined,
  };
  act(() => {
    (getTrigger(renderer).props.onKeyDown as (event: KeyEvent) => void)(event);
  });
}

function pressListboxKey(renderer: ReactTestRenderer, key: string): void {
  const event: KeyEvent = {
    key,
    preventDefault: () => undefined,
    stopPropagation: () => undefined,
  };
  act(() => {
    (getListbox(renderer).props.onKeyDown as (event: KeyEvent) => void)(event);
  });
}

describe("SelectMenu keyboard interaction", () => {
  test("popup placement stays above or below the trigger regardless of the selected option", () => {
    for (const [anchorTop, expectedTop] of [
      [140, 176],
      [340, 376],
      [620, 324],
    ]) {
      withPortalDom(() => {
        const createNodeMock = (element: ReactElement) => {
          const node = createPortalNodeMock();
          if (element.type === "ul")
            return {
              ...node,
              offsetWidth: 285,
              offsetHeight: 288,
              scrollHeight: 680,
              children: Array.from({ length: 24 }, (_, index) => ({
                offsetTop: 4 + index * 28,
                offsetHeight: 28,
              })),
            };
          if (element.type === "button") {
            node.getBoundingClientRect = () => ({
              top: anchorTop,
              bottom: anchorTop + 28,
              left: 908,
              right: 1090,
              width: 182,
              height: 28,
              x: 908,
              y: anchorTop,
              toJSON: () => ({}),
            });
          }
          return node;
        };
        Reflect.set(document, "createElement", () => ({
          ...createPortalNodeMock(),
          createNodeMock,
        }));
        let renderer!: ReactTestRenderer;
        const renderSelect = (selected: number) => (
          <SelectMenu
            aria-label="Choose item"
            variant="flat"
            value={String(selected)}
            options={Array.from({ length: 24 }, (_, index) => ({
              value: String(index),
              label: `Item ${index + 1}`,
            }))}
            onChange={() => undefined}
          />
        );
        act(() => {
          renderer = create(renderSelect(0), { createNodeMock });
        });
        try {
          for (const selected of [0, 15, 23]) {
            act(() => renderer.update(renderSelect(selected)));
            pressTriggerKey(renderer, "ArrowDown");
            assert.equal(
              getListbox(renderer).props.style.top,
              expectedTop,
              `anchor ${anchorTop}, selected row ${selected + 1}`,
            );
            pressListboxKey(renderer, "Escape");
          }
        } finally {
          act(() => renderer.unmount());
        }
      });
    }
  });

  test("bottom placement uses full content rather than its previously clipped height", () => {
    withPortalDom(() => {
      const resize = new Set<() => void>();
      let anchorTop = 720;
      let contentHeight = 220;
      Reflect.set(
        window,
        "addEventListener",
        (type: string, listener: () => void) => {
          if (type === "resize") resize.add(listener);
        },
      );
      Reflect.set(
        window,
        "removeEventListener",
        (type: string, listener: () => void) => {
          if (type === "resize") resize.delete(listener);
        },
      );
      const createNodeMock = (element: ReactElement) => {
        const node = createPortalNodeMock();
        const props = element.props as Record<string, unknown>;
        if (element.type === "ul")
          return {
            ...node,
            offsetWidth: 160,
            offsetHeight: 16,
            get scrollHeight() {
              return contentHeight;
            },
          };
        if (
          element.type === "button" &&
          props["aria-label"] === "Choose item"
        ) {
          const bounds = node.getBoundingClientRect();
          node.getBoundingClientRect = () => ({
            ...bounds,
            top: anchorTop,
            bottom: anchorTop + 32,
            height: 32,
            width: 100,
          });
        }
        return node;
      };
      Reflect.set(document, "createElement", () => ({
        ...createPortalNodeMock(),
        createNodeMock,
      }));
      let renderer!: ReactTestRenderer;
      act(() => {
        renderer = create(
          <SelectMenu
            aria-label="Choose item"
            value="one"
            options={OPTIONS}
            onChange={() => undefined}
            scrollable={false}
          />,
          { createNodeMock },
        );
      });
      try {
        pressTriggerKey(renderer, "ArrowDown");
        act(() => {
          for (const measure of resize) measure();
        });
        assert.equal(getListbox(renderer).props.style.top, 492);
        assert.equal(getListbox(renderer).props.style.maxHeight, 704);
        assert.match(getListbox(renderer).props.className, /overflow-y-auto/);
        Reflect.set(window, "innerHeight", 280);
        anchorTop = 200;
        contentHeight = 316;
        act(() => {
          for (const measure of resize) measure();
        });
        assert.equal(getListbox(renderer).props.style.top, 8);
        assert.equal(getListbox(renderer).props.style.maxHeight, 184);
      } finally {
        act(() => renderer.unmount());
      }
    });
  });

  test("every variant keeps the keyboard-active option scrolled into view", () => {
    for (const variant of ["ghost", "field", "flat"] as const) {
      withPortalDom(() => {
        const scrolled: string[] = [];
        Reflect.set(document, "getElementById", (id: string) => ({
          scrollIntoView: () => scrolled.push(id),
        }));
        const { renderer } = mountSelectMenu(OPTIONS, { variant });
        try {
          pressTriggerKey(renderer, "End");
          assert.match(scrolled.at(-1) ?? "", /-three$/, variant);
        } finally {
          act(() => renderer.unmount());
        }
      });
    }
  });

  test("flat editor selects have borderless chrome and an anchored fixed popup", () => {
    withPortalDom(() => {
      const { renderer } = mountSelectMenu(OPTIONS, { variant: "flat" });
      assert.match(getTrigger(renderer).props.className, /\bborder-0\b/);
      assert.match(
        getTrigger(renderer).props.className,
        /\bfocus-visible:ring-1\b/,
      );
      pressTriggerKey(renderer, "ArrowDown");
      assert.match(getListbox(renderer).props.className, /\bfixed\b/);
      assert.doesNotMatch(
        getListbox(renderer).props.className,
        /\bborder(?:\s|$)/,
      );
      assert.equal(getListbox(renderer).props.style.maxWidth, 1264);
      act(() => renderer.unmount());
    });
  });

  test("disabled editor selects cannot open through pointer or keyboard", () => {
    withPortalDom(() => {
      const { renderer, openChanges } = mountSelectMenu(OPTIONS, {
        variant: "flat",
        disabled: true,
      });
      assert.equal(getTrigger(renderer).props.disabled, true);
      pressTriggerKey(renderer, "ArrowDown");
      pressTriggerKey(renderer, "Home");
      act(() => getTrigger(renderer).props.onClick());
      assert.equal(getListbox(renderer), undefined);
      assert.deepEqual(openChanges, []);
      act(() => renderer.unmount());
    });
  });

  test("disabling an open select closes it and releases parent coordination", () => {
    withPortalDom(() => {
      const { renderer, openChanges } = mountSelectMenu(OPTIONS, {
        variant: "flat",
      });
      pressTriggerKey(renderer, "ArrowDown");
      const props = renderer.root.findByType(SelectMenu)
        .props as SelectMenuProps;
      act(() => renderer.update(<SelectMenu {...props} disabled />));
      assert.equal(getListbox(renderer), undefined);
      assert.deepEqual(openChanges, [true, false]);
      act(() => renderer.update(<SelectMenu {...props} disabled={false} />));
      assert.equal(getListbox(renderer), undefined);
      act(() => renderer.unmount());
    });
  });

  test("Home and End skip disabled options and Tab closes without trapping focus", () => {
    withPortalDom(() => {
      const { renderer, changes, focusCalls } = mountSelectMenu([
        { value: "zero", label: "Zero", disabled: true },
        ...OPTIONS,
        { value: "four", label: "Four", disabled: true },
      ]);
      pressTriggerKey(renderer, "End");
      assert.match(
        getListbox(renderer).props["aria-activedescendant"],
        /-three$/,
      );
      pressListboxKey(renderer, "Home");
      assert.match(
        getListbox(renderer).props["aria-activedescendant"],
        /-one$/,
      );
      let prevented = false;
      let stopped = false;
      act(() =>
        getListbox(renderer).props.onKeyDown({
          key: "Tab",
          preventDefault: () => {
            prevented = true;
          },
          stopPropagation: () => {
            stopped = true;
          },
        }),
      );
      assert.equal(prevented, false);
      assert.equal(
        stopped,
        true,
        "popup keys must not trigger canvas commands",
      );
      assert.equal(getListbox(renderer), undefined);
      assert.deepEqual(changes, []);
      assert.deepEqual(focusCalls, ["trigger"]);
      act(() => renderer.unmount());
    });
  });

  test("type-ahead matches visible labels, skips disabled choices, and cycles repeated letters", () => {
    withPortalDom(() => {
      const { renderer, changes } = mountSelectMenu([
        ...OPTIONS,
        { value: "ten", label: "Ten", disabled: true },
      ]);
      pressTriggerKey(renderer, "t");
      assert.match(
        getListbox(renderer).props["aria-activedescendant"],
        /-two$/,
      );
      pressListboxKey(renderer, "t");
      assert.match(
        getListbox(renderer).props["aria-activedescendant"],
        /-three$/,
      );
      pressListboxKey(renderer, "t");
      assert.match(
        getListbox(renderer).props["aria-activedescendant"],
        /-two$/,
      );
      pressListboxKey(renderer, "Enter");
      assert.deepEqual(changes, ["two"]);
      act(() => renderer.unmount());
    });
  });

  test("type-ahead accepts explicit text for formatted option labels", () => {
    withPortalDom(() => {
      const { renderer, changes } = mountSelectMenu([
        ...OPTIONS,
        {
          value: "custom",
          label: <span>Formatted font</span>,
          textValue: "Formatted font",
        },
      ]);
      pressTriggerKey(renderer, "f");
      pressListboxKey(renderer, "o");
      pressListboxKey(renderer, "Enter");
      assert.deepEqual(changes, ["custom"]);
      act(() => renderer.unmount());
    });
  });

  test("ArrowDown opens, moves the active option, and Enter selects it from the focused trigger", () => {
    withPortalDom(() => {
      const { renderer, changes, focusCalls } = mountSelectMenu();

      pressTriggerKey(renderer, "ArrowDown");
      pressTriggerKey(renderer, "ArrowDown");
      const host = renderer.root.find(
        (element) =>
          element.type === "div" &&
          Boolean(element.props["data-ds-overlay-root"]),
      );
      assert.match(host.props.className, /\bz-menu\b/);
      assert.doesNotMatch(
        getListbox(renderer).props.className as string,
        /\bz-tooltip\b/,
      );
      assert.match(
        getListbox(renderer).props["aria-activedescendant"] as string,
        /-two$/,
      );

      pressTriggerKey(renderer, "Enter");

      assert.deepEqual(changes, ["two"]);
      assert.equal(
        renderer.root.findAll((el) => el.props.role === "listbox").length,
        0,
      );
      assert.deepEqual(focusCalls, ["trigger"]);
    });
  });

  test("Space selects the active option while focus remains on the trigger", () => {
    withPortalDom(() => {
      const { renderer, changes } = mountSelectMenu();

      pressTriggerKey(renderer, "ArrowDown");
      pressTriggerKey(renderer, "ArrowDown");
      pressTriggerKey(renderer, "ArrowDown");
      assert.match(
        getListbox(renderer).props["aria-activedescendant"] as string,
        /-three$/,
      );

      pressTriggerKey(renderer, " ");

      assert.deepEqual(changes, ["three"]);
      assert.equal(
        renderer.root.findAll((el) => el.props.role === "listbox").length,
        0,
      );
    });
  });

  test("trigger arrow navigation skips disabled options before Enter selection", () => {
    withPortalDom(() => {
      const { renderer, changes } = mountSelectMenu([
        { value: "one", label: "One" },
        { value: "two", label: "Two", disabled: true },
        { value: "three", label: "Three" },
      ]);

      pressTriggerKey(renderer, "ArrowDown");
      pressTriggerKey(renderer, "ArrowDown");

      assert.match(
        getListbox(renderer).props["aria-activedescendant"] as string,
        /-three$/,
      );

      pressTriggerKey(renderer, "Enter");

      assert.deepEqual(changes, ["three"]);
    });
  });

  test("ArrowUp skips disabled options while opening and navigating", () => {
    withPortalDom(() => {
      const { renderer, changes } = mountSelectMenu([
        { value: "one", label: "One" },
        { value: "two", label: "Two", disabled: true },
        { value: "three", label: "Three" },
        { value: "four", label: "Four", disabled: true },
      ]);

      pressTriggerKey(renderer, "ArrowDown");
      assert.match(
        getListbox(renderer).props["aria-activedescendant"] as string,
        /-one$/,
      );

      pressTriggerKey(renderer, "ArrowUp");
      assert.match(
        getListbox(renderer).props["aria-activedescendant"] as string,
        /-three$/,
      );

      pressListboxKey(renderer, "ArrowUp");
      assert.match(
        getListbox(renderer).props["aria-activedescendant"] as string,
        /-one$/,
      );

      pressListboxKey(renderer, "ArrowUp");
      assert.match(
        getListbox(renderer).props["aria-activedescendant"] as string,
        /-three$/,
      );

      pressListboxKey(renderer, "Enter");
      assert.deepEqual(changes, ["three"]);
    });
  });

  test("Escape closes the listbox and restores focus to the trigger", () => {
    withPortalDom(() => {
      const { renderer, changes, focusCalls, openChanges } = mountSelectMenu();

      pressTriggerKey(renderer, "ArrowDown");
      assert.equal(getTrigger(renderer).props["aria-expanded"], true);
      assert.notEqual(getListbox(renderer), undefined);

      pressListboxKey(renderer, "Escape");

      assert.deepEqual(changes, []);
      assert.equal(getTrigger(renderer).props["aria-expanded"], false);
      assert.equal(
        renderer.root.findAll((el) => el.props.role === "listbox").length,
        0,
      );
      assert.deepEqual(focusCalls, ["trigger"]);
      assert.deepEqual(openChanges, [true, false]);
    });
  });

  test("unmounting an open menu releases parent-owned open coordination", () => {
    withPortalDom(() => {
      const { renderer, openChanges } = mountSelectMenu();

      pressTriggerKey(renderer, "ArrowDown");
      assert.deepEqual(openChanges, [true]);

      act(() => renderer.unmount());
      assert.deepEqual(
        openChanges,
        [true, false],
        "responsive toolbar teardown must not leave stage interaction blocking active",
      );
    });
  });
});
