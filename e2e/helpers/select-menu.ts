import { expect, type Locator, type Page } from "@playwright/test";

/** Captures opening-frame geometry, not only the menu's eventual stable box. */
export async function expectStableSelectMenuOpen(
  trigger: Locator,
): Promise<void> {
  const trace = await trigger.evaluateHandle((button) => {
    const state = {
      running: true,
      frames: [] as Array<{
        left: number;
        top: number;
        width: number;
        height: number;
        rightLimit: number;
        bottomLimit: number;
        leftLimit: number;
        topLimit: number;
        anchorTop: number;
        anchorBottom: number;
      }>,
    };
    const sample = () => {
      if (!state.running) return;
      const menu = document.getElementById(
        button.getAttribute("aria-controls") ?? "",
      );
      if (menu) {
        const box = menu.getBoundingClientRect();
        const style = getComputedStyle(menu);
        if (
          box.right > 0 &&
          box.bottom > 0 &&
          box.left < innerWidth &&
          box.top < innerHeight &&
          style.visibility !== "hidden" &&
          style.opacity !== "0"
        ) {
          const viewport = window.visualViewport;
          const anchor = button.getBoundingClientRect();
          const left = viewport?.offsetLeft ?? 0;
          const top = viewport?.offsetTop ?? 0;
          state.frames.push({
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
            leftLimit: left + 8,
            topLimit: top + 8,
            rightLimit: left + (viewport?.width ?? innerWidth) - 8,
            bottomLimit: top + (viewport?.height ?? innerHeight) - 8,
            anchorTop: anchor.top,
            anchorBottom: anchor.bottom,
          });
        }
      }
      if (state.frames.length === 12) state.running = false;
      else requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    return state;
  });
  try {
    await trigger.click();
    await expect
      .poll(() => trace.evaluate((state) => state.frames.length))
      .toBe(12);
    const frames = await trace.evaluate((state) => state.frames);
    const final = frames.at(-1)!;
    for (const frame of frames) {
      expect(
        Math.abs(frame.left - final.left),
        JSON.stringify(frames),
      ).toBeLessThan(1);
      expect(
        Math.abs(frame.top - final.top),
        JSON.stringify(frames),
      ).toBeLessThan(1);
      expect(frame.left).toBeGreaterThanOrEqual(frame.leftLimit - 1);
      expect(frame.top).toBeGreaterThanOrEqual(frame.topLimit - 1);
      expect(frame.left + frame.width).toBeLessThanOrEqual(
        frame.rightLimit + 1,
      );
      expect(frame.top + frame.height).toBeLessThanOrEqual(
        frame.bottomLimit + 1,
      );
      expect(
        frame.top >= frame.anchorBottom + 7 ||
          frame.top + frame.height <= frame.anchorTop - 7,
        "The menu must stay below or above its trigger without overlapping it",
      ).toBe(true);
    }
  } finally {
    await trace.evaluate((state) => {
      state.running = false;
    });
    await trace.dispose();
  }
}

/**
 * Drives the shared `SelectMenu` primitive (a button that opens a portaled
 * listbox) the way a user would: click the trigger, pick the option by its
 * visible label, and wait for the listbox to close. The listbox is portaled to
 * the document body, so options are always resolved from `page` even when the
 * trigger lives inside a scoped container.
 */
export async function chooseFromSelectMenu(
  page: Page,
  scope: Page | Locator,
  ariaLabel: string,
  optionName: string,
): Promise<void> {
  await scope.getByRole("button", { name: ariaLabel, exact: true }).click();
  const listbox = page.getByRole("listbox", { name: ariaLabel });
  await listbox.getByRole("option", { name: optionName, exact: true }).click();
  await expect(listbox).toHaveCount(0);
}

/** Property sections share the Design view; supporting tools stay separate. */
export const INSPECTOR_PANEL_LABEL: Record<string, string> = {
  slide: "Design",
  notes: "Notes",
  text: "Design",
  shape: "Design",
  image: "Design",
  adjust: "Design",
  arrange: "Design",
  style: "Design",
  effects: "Design",
  source: "Source",
  layers: "Layers",
  visual: "Design",
  line: "Design",
  table: "Design",
  diagnostics: "Diagnostics",
};
