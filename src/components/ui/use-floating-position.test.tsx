import assert from "node:assert/strict";
import { test } from "node:test";
import { useRef } from "react";
import { act } from "react-test-renderer";

import { mountWithPortalDom, withPortalDom } from "@/test/portal-dom";
import { useFloatingPosition } from "./use-floating-position";

test("floating geometry observes delayed refs, viewport and anchor changes, and releases every resource", () => {
  withPortalDom(() => {
    let measures = 0;
    let frame: FrameRequestCallback | undefined;
    let cancelled = 0;
    let disconnected = 0;
    const observed = new Set<Element>();
    const callbacks: Array<() => void> = [];
    const events = new Map<string, Set<EventListenerOrEventListenerObject>>();
    const restores: Array<() => void> = [];
    const replace = (target: object, key: string, value: unknown) => {
      const descriptor = Object.getOwnPropertyDescriptor(target, key);
      Object.defineProperty(target, key, {
        configurable: true,
        writable: true,
        value,
      });
      restores.push(() =>
        descriptor
          ? Object.defineProperty(target, key, descriptor)
          : Reflect.deleteProperty(target, key),
      );
    };
    class Observer {
      constructor(callback: () => void) {
        callbacks.push(callback);
      }
      observe(target: Element) {
        observed.add(target);
      }
      disconnect() {
        disconnected++;
      }
    }
    replace(globalThis, "ResizeObserver", Observer);
    replace(globalThis, "MutationObserver", Observer);
    replace(
      window,
      "requestAnimationFrame",
      (callback: FrameRequestCallback) => {
        frame = callback;
        return 1;
      },
    );
    replace(window, "cancelAnimationFrame", () => {
      cancelled++;
    });
    replace(
      window,
      "addEventListener",
      (type: string, callback: EventListenerOrEventListenerObject) => {
        const listeners = events.get(type) ?? new Set();
        listeners.add(callback);
        events.set(type, listeners);
      },
    );
    replace(
      window,
      "removeEventListener",
      (type: string, callback: EventListenerOrEventListenerObject) =>
        events.get(type)?.delete(callback),
    );
    const measure = () => {
      measures++;
    };
    function Probe({ open, show }: { open: boolean; show: boolean }) {
      const anchor = useRef<HTMLButtonElement>(null);
      const surface = useRef<HTMLDivElement>(null);
      useFloatingPosition(open, measure, anchor, surface);
      return show ? (
        <>
          <button ref={anchor}>Anchor</button>
          <div ref={surface}>Surface</div>
        </>
      ) : null;
    }
    const renderer = mountWithPortalDom(<Probe open show={false} />);
    try {
      assert.equal(measures, 1);
      assert.equal(observed.size, 0);
      act(() => renderer.update(<Probe open show />));
      act(() => frame?.(0));
      assert.equal(observed.size, 2);
      for (const callback of callbacks) act(callback);
      assert.equal(measures, 4);
      assert.equal(events.get("resize")?.size, 1);
      assert.equal(events.get("scroll")?.size, 1);
      act(() => renderer.update(<Probe open={false} show />));
      assert.equal(disconnected, 2);
      assert.equal(cancelled, 1);
      assert.equal(events.get("resize")?.size, 0);
      assert.equal(events.get("scroll")?.size, 0);
    } finally {
      act(() => renderer.unmount());
      for (const restore of restores.toReversed()) restore();
    }
  });
});
