import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import {
  act,
  type ReactTestInstance,
  type ReactTestRenderer,
} from "react-test-renderer";

import { mountWithPortalDom, withPortalDom } from "@/test/portal-dom";
import { ColorPicker, type ColorPickerProps } from "./color-picker";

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

function renderPicker(
  overrides: Partial<ColorPickerProps> = {},
): ReturnType<typeof createElement> {
  return createElement(ColorPicker, {
    color: "#336699",
    "aria-label": "Accent color",
    onCommit: () => {},
    ...overrides,
  });
}

function trigger(
  renderer: ReactTestRenderer,
  label = "Accent color",
): ReactTestInstance {
  const match = renderer.root
    .findAllByType("button")
    .find((button) => button.props["aria-label"] === label);
  assert.ok(match, `expected ${label} trigger`);
  return match;
}

function pickerDialogs(renderer: ReactTestRenderer): ReactTestInstance[] {
  return renderer.root.findAll(
    (node) =>
      node.type === "div" &&
      node.props.role === "dialog" &&
      node.props["aria-label"] === "Accent color picker",
  );
}

function textOf(instance: ReactTestInstance): string {
  return instance.children
    .map((child) => (typeof child === "string" ? child : textOf(child)))
    .join("");
}

test("selection-preserving color triggers remain inline command surfaces after focus restoration", () => {
  withPortalDom(() => {
    for (const triggerChrome of ["swatch", "toolbar"] as const) {
      const renderer = mountWithPortalDom(
        renderPicker({
          triggerChrome,
          icon: createElement("span", null, "Color"),
          preserveSelection: true,
        }),
      );
      try {
        assert.equal(
          trigger(renderer).props["data-inline-text-command-surface"],
          "true",
        );
        act(() => renderer.update(renderPicker({ triggerChrome })));
        assert.equal(
          trigger(renderer).props["data-inline-text-command-surface"],
          undefined,
        );
      } finally {
        act(() => renderer.unmount());
      }
    }
  });
});

test("disabling an open ColorPicker closes it without reopening when re-enabled", () => {
  withPortalDom(() => {
    const renderer = mountWithPortalDom(renderPicker());
    try {
      act(() => trigger(renderer).props.onClick());
      assert.equal(trigger(renderer).props["aria-expanded"], true);
      assert.equal(pickerDialogs(renderer).length, 1);

      act(() => renderer.update(renderPicker({ disabled: true })));
      assert.equal(trigger(renderer).props["aria-expanded"], false);
      assert.equal(pickerDialogs(renderer).length, 0);

      act(() => renderer.update(renderPicker({ disabled: false })));
      assert.equal(
        trigger(renderer).props["aria-expanded"],
        false,
        "clearing a parent busy state must not reopen a picker the user did not reactivate",
      );
      assert.equal(pickerDialogs(renderer).length, 0);
    } finally {
      act(() => renderer.unmount());
    }
  });
});

test("ColorPicker reserves tooltip layering and honors semantic nested-menu overrides", () => {
  withPortalDom(() => {
    const renderer = mountWithPortalDom(
      renderPicker({ triggerChrome: "toolbar" }),
    );
    try {
      act(() => trigger(renderer).props.onClick());
      const dialog = pickerDialogs(renderer)[0];
      assert.ok(dialog);
      const scope = renderer.root.find(
        (element) =>
          element.type === "div" &&
          Boolean(element.props["data-ds-overlay-root"]),
      );
      assert.match(String(scope.props.className), /\bz-dropdown\b/);
      assert.doesNotMatch(String(scope.props.className), /\bz-tooltip\b/);

      act(() => renderer.update(renderPicker({ layer: "menu" })));
      const nestedDialog = pickerDialogs(renderer)[0];
      assert.ok(nestedDialog);
      assert.match(
        String(
          renderer.root.find(
            (element) =>
              element.type === "div" &&
              Boolean(element.props["data-ds-overlay-root"]),
          ).props.className,
        ),
        /\bz-menu\b/,
      );
    } finally {
      act(() => renderer.unmount());
    }
  });
});

test("closing ColorPicker during a custom-color drag removes global pointer listeners", () => {
  withPortalDom(() => {
    const listeners = new Map<string, Set<EventListener>>();
    window.addEventListener = ((type: string, listener: EventListener) => {
      const registered = listeners.get(type) ?? new Set<EventListener>();
      registered.add(listener);
      listeners.set(type, registered);
    }) as typeof window.addEventListener;
    window.removeEventListener = ((type: string, listener: EventListener) => {
      listeners.get(type)?.delete(listener);
    }) as typeof window.removeEventListener;

    const renderer = mountWithPortalDom(renderPicker({ customOnly: true }));
    try {
      act(() => trigger(renderer).props.onClick());
      const saturationSlider = renderer.root.findByProps({
        role: "slider",
        "aria-label": "Accent color saturation and brightness",
      });
      act(() =>
        saturationSlider.props.onPointerDown({
          clientX: 10,
          clientY: 10,
          preventDefault: () => undefined,
          stopPropagation: () => undefined,
        }),
      );
      assert.equal(listeners.get("pointermove")?.size, 1);
      assert.equal(listeners.get("pointerup")?.size, 1);
      assert.equal(listeners.get("pointercancel")?.size, 1);

      act(() => trigger(renderer).props.onClick());
      assert.equal(trigger(renderer).props["aria-expanded"], false);
      assert.equal(
        listeners.get("pointermove")?.size ?? 0,
        0,
        "a closed picker must stop receiving global drag updates",
      );
      assert.equal(listeners.get("pointerup")?.size ?? 0, 0);
      assert.equal(listeners.get("pointercancel")?.size ?? 0, 0);
    } finally {
      act(() => renderer.unmount());
    }
  });
});

test("custom hex validation exposes invalid state and recovery to assistive technology", () => {
  withPortalDom(() => {
    const changes: string[] = [];
    const renderer = mountWithPortalDom(
      renderPicker({
        onCommit: (value) => {
          changes.push(value);
        },
      }),
    );
    try {
      act(() => trigger(renderer).props.onClick());
      const customTab = renderer.root
        .findAllByType("button")
        .find((button) => textOf(button).toLowerCase() === "custom");
      assert.ok(customTab);
      act(() => customTab.props.onClick());

      const hexInput = renderer.root.findByProps({
        "aria-label": "Accent color hex value",
      });
      act(() => hexInput.props.onChange({ target: { value: "not-a-color" } }));

      const invalidInput = renderer.root.findByProps({
        "aria-label": "Accent color hex value",
      });
      assert.equal(invalidInput.props["aria-invalid"], true);
      const errorId = invalidInput.props["aria-describedby"];
      assert.equal(typeof errorId, "string");
      assert.match(
        textOf(renderer.root.findByProps({ id: errorId })),
        /six-digit hex color/i,
      );
      assert.deepEqual(changes, []);

      assert.equal(
        invalidInput.props.onBlur,
        undefined,
        "blur must not silently repair invalid input",
      );
      const recoveredInput = renderer.root.findByProps({
        "aria-label": "Accent color hex value",
      });
      assert.equal(recoveredInput.props.value, "not-a-color");
      act(() =>
        recoveredInput.props.onChange({ target: { value: "#ABCDEF" } }),
      );
      const validInput = renderer.root.findByProps({
        "aria-label": "Accent color hex value",
      });
      assert.equal(validInput.props["aria-invalid"], undefined);
      assert.equal(validInput.props["aria-describedby"], undefined);
      assert.deepEqual(changes, []);
      act(() => action(renderer, "Apply").props.onClick());
      assert.deepEqual(changes, ["#abcdef"]);
    } finally {
      act(() => renderer.unmount());
    }
  });
});

function action(renderer: ReactTestRenderer, label: string) {
  const button = renderer.root
    .findAllByType("button")
    .find((node) => textOf(node) === label);
  assert.ok(button, `expected ${label} action`);
  return button;
}

test("preset and channel drafts produce exactly one explicit commit", () => {
  withPortalDom(() => {
    const changes: string[] = [];
    const renderer = mountWithPortalDom(
      renderPicker({
        onCommit: (value) => {
          changes.push(value);
        },
      }),
    );
    try {
      act(() => trigger(renderer).props.onClick());
      act(() => trigger(renderer, "#ef4444").props.onClick());
      act(() => trigger(renderer, "#22c55e").props.onClick());
      assert.deepEqual(changes, []);
      act(() => action(renderer, "Apply").props.onClick());
      assert.deepEqual(changes, ["#22c55e"]);
      assert.equal(pickerDialogs(renderer).length, 0);
    } finally {
      act(() => renderer.unmount());
    }
  });
});

for (const dismissal of [
  "Cancel",
  "Close Accent color picker",
  "trigger",
  "unmount",
  "disabled",
] as const) {
  test(`${dismissal} discards an uncommitted preset`, () => {
    withPortalDom(() => {
      const changes: string[] = [];
      const props = {
        onCommit: (value: string) => {
          changes.push(value);
        },
      };
      const renderer = mountWithPortalDom(renderPicker(props));
      act(() => trigger(renderer).props.onClick());
      act(() => trigger(renderer, "#ef4444").props.onClick());
      if (dismissal === "unmount") act(() => renderer.unmount());
      else {
        act(() => {
          if (dismissal === "disabled")
            renderer.update(renderPicker({ ...props, disabled: true }));
          else if (dismissal === "trigger") trigger(renderer).props.onClick();
          else if (dismissal === "Cancel")
            action(renderer, dismissal).props.onClick();
          else trigger(renderer, dismissal).props.onClick();
        });
        assert.equal(pickerDialogs(renderer).length, 0);
        act(() => renderer.unmount());
      }
      assert.deepEqual(changes, []);
    });
  });
}

for (const color of [
  "#abc",
  "#12345678",
  "rgba(1, 2, 3, 0.4)",
  "hsl(120 50% 50%)",
  "transparent",
  "rebeccapurple",
  "token:color.accent",
  "",
]) {
  test(`opening ${JSON.stringify(color)} preserves the original without a fallback write`, () => {
    withPortalDom(() => {
      const changes: string[] = [];
      const renderer = mountWithPortalDom(
        renderPicker({
          color,
          onCommit: (value) => {
            changes.push(value);
          },
          customOnly: true,
        }),
      );
      try {
        act(() => trigger(renderer).props.onClick());
        const input = renderer.root.findByProps({
          "aria-label": "Accent color hex value",
        });
        assert.equal(input.props.value, color);
        assert.equal(action(renderer, "Apply").props.disabled, true);
        act(() => action(renderer, "Cancel").props.onClick());
        assert.deepEqual(changes, []);
      } finally {
        act(() => renderer.unmount());
      }
    });
  });
}

test("reset is a cancellable draft and Apply calls the owner reset once", () => {
  withPortalDom(() => {
    let resets = 0;
    const renderer = mountWithPortalDom(
      renderPicker({
        onReset: () => {
          resets++;
        },
      }),
    );
    try {
      act(() => trigger(renderer).props.onClick());
      act(() => action(renderer, "Default").props.onClick());
      assert.equal(resets, 0);
      act(() => action(renderer, "Cancel").props.onClick());
      assert.equal(resets, 0);
      act(() => trigger(renderer).props.onClick());
      act(() => action(renderer, "Default").props.onClick());
      act(() => action(renderer, "Apply").props.onClick());
      assert.equal(resets, 1);
    } finally {
      act(() => renderer.unmount());
    }
  });
});

test("selection or collaboration changes abandon drafts with visible feedback", () => {
  withPortalDom(() => {
    const changes: string[] = [];
    const props = {
      targetKey: "node-1",
      onCommit: (value: string) => {
        changes.push(value);
      },
    };
    const renderer = mountWithPortalDom(renderPicker(props));
    try {
      act(() => trigger(renderer).props.onClick());
      act(() => trigger(renderer, "#ef4444").props.onClick());
      act(() =>
        renderer.update(renderPicker({ ...props, targetKey: "node-2" })),
      );
      assert.equal(pickerDialogs(renderer).length, 0);
      assert.match(
        textOf(renderer.root.findByProps({ role: "status" })),
        /discarded/i,
      );
      act(() => trigger(renderer).props.onClick());
      act(() => trigger(renderer, "#ef4444").props.onClick());
      act(() =>
        renderer.update(
          renderPicker({ ...props, targetKey: "node-2", color: "#ffffff" }),
        ),
      );
      assert.equal(pickerDialogs(renderer).length, 0);
      assert.deepEqual(changes, []);
    } finally {
      act(() => renderer.unmount());
    }
  });
});

test("HSV channels have independent numeric alternatives and keyboard changes stay local", () => {
  withPortalDom(() => {
    const changes: string[] = [];
    const renderer = mountWithPortalDom(
      renderPicker({
        customOnly: true,
        onCommit: (value) => {
          changes.push(value);
        },
      }),
    );
    try {
      act(() => trigger(renderer).props.onClick());
      for (const label of ["saturation", "brightness"]) {
        const input = renderer.root.findByProps({
          "aria-label": `Accent color ${label}`,
        });
        assert.equal(input.props.type, "number");
        act(() =>
          input.props.onChange({
            currentTarget: { value: "50", valueAsNumber: 50 },
          }),
        );
      }
      const slider = renderer.root.findByProps({
        "aria-label": "Accent color hue",
      });
      for (const key of ["Home", "ArrowRight", "End", "ArrowLeft"])
        act(() =>
          slider.props.onKeyDown({
            key,
            shiftKey: true,
            preventDefault() {},
            stopPropagation() {},
          }),
        );
      assert.deepEqual(changes, []);
      act(() => action(renderer, "Apply").props.onClick());
      assert.equal(changes.length, 1);
      assert.match(changes[0], /^#[0-9a-f]{6}$/);
    } finally {
      act(() => renderer.unmount());
    }
  });
});

test("unchanged resolved bindings are not converted, while choosing a literal is explicit", () => {
  withPortalDom(() => {
    const changes: string[] = [];
    const renderer = mountWithPortalDom(
      renderPicker({
        color: "#ef4444",
        valueLabel: "Theme: accent",
        onCommit: (value) => {
          changes.push(value);
        },
      }),
    );
    try {
      act(() => trigger(renderer).props.onClick());
      act(() => action(renderer, "Apply").props.onClick());
      assert.deepEqual(changes, []);
      act(() => trigger(renderer).props.onClick());
      act(() => trigger(renderer, "#ef4444").props.onClick());
      act(() => action(renderer, "Apply").props.onClick());
      assert.deepEqual(changes, ["#ef4444"]);
    } finally {
      act(() => renderer.unmount());
    }
  });
});
