import { expect, test, type Locator, type Page } from "@playwright/test";

import { login } from "../helpers/auth";
import {
  presentationTestFixture,
  type PresentationTestFixtureName,
} from "../helpers/presentation-fixtures";
import {
  E2E_PROFILE_FIXTURE,
  e2eProfileEnabled,
  fixturePngBuffer,
  profileDocPath,
  profileOwnerCredentials,
} from "../helpers/profile";
import {
  waitForSlideAutosave,
  waitForSlideAutosaveAfter,
  waitForStableSlideStage,
} from "../helpers/readiness";
import {
  chooseFromSelectMenu,
  expectStableSelectMenuOpen,
} from "../helpers/select-menu";

const toolbar = (page: Page) =>
  page.getByRole("toolbar", { name: "Context toolbar" });
const button = (page: Page, name: string) =>
  toolbar(page).getByRole("button", { name, exact: true });

async function openEditor(page: Page, fixture: PresentationTestFixtureName) {
  await login(
    page,
    profileOwnerCredentials(),
    `${profileDocPath(fixture, test.info())}/slides`,
  );
  const editor = page.locator('[data-slide-editor="true"]').first();
  const canvas = editor
    .locator('[data-slide-stage-viewport="true"] [data-slide-canvas="true"]')
    .first();
  await expect(editor).toBeVisible({ timeout: 30_000 });
  await waitForStableSlideStage(canvas);
  const node = (id: string) =>
    canvas.locator(`[data-node-id="${id}"][data-node-type]`);
  return { editor, canvas, node };
}

async function clearSelection(page: Page) {
  await page
    .locator('[data-slide-stage-viewport="true"]')
    .click({ position: { x: 5, y: 5 } });
  await expect(button(page, "Insert text")).toBeVisible();
}

async function clickSaved(page: Page, name: string) {
  await waitForSlideAutosaveAfter(page, () => button(page, name).click());
}

async function setNumber(page: Page, label: string, value: string) {
  const input = toolbar(page).getByRole("spinbutton", { name: label });
  await input.click();
  await expect(input).toBeFocused();
  await input.press("ControlOrMeta+A");
  await input.press("Backspace");
  await expect(input).toHaveValue("");
  await input.pressSequentially(value);
  await waitForSlideAutosaveAfter(page, () => input.press("Enter"));
  await expect(input).toHaveValue(value);
}

async function setColor(page: Page, label: string, color: string) {
  await button(page, label).click();
  const picker = page.getByRole("dialog", { name: `${label} picker` });
  await picker.getByRole("button", { name: "custom", exact: true }).click();
  await picker.getByRole("textbox", { name: `${label} hex value` }).fill(color);
  await waitForSlideAutosaveAfter(page, () =>
    picker.getByRole("button", { name: "Apply", exact: true }).click(),
  );
  await expect(picker).toHaveCount(0);
}

async function openInspector(page: Page, kind: string) {
  await button(page, `Open ${kind} inspector`).click();
  const inspector = page.getByRole("region", { name: "Inspector" });
  await expect(inspector).toBeVisible();
  await expect(
    inspector.getByRole("button", { name: "Inspector panel", exact: true }),
  ).toContainText("Design");
  return inspector;
}

async function history(
  page: Page,
  editor: Locator,
  before: () => Promise<void>,
  after: () => Promise<void>,
) {
  await waitForSlideAutosaveAfter(page, () =>
    editor.getByRole("button", { name: "Undo", exact: true }).click(),
  );
  await before();
  await waitForSlideAutosaveAfter(page, () =>
    editor.getByRole("button", { name: "Redo", exact: true }).click(),
  );
  await after();
}

async function reload(page: Page, canvas: Locator) {
  await waitForSlideAutosave(page);
  await page.reload();
  await waitForStableSlideStage(canvas);
}

async function selectText(inline: Locator, text: string) {
  await inline.evaluate((element, selectedText) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current) {
      const start = current.textContent?.indexOf(selectedText) ?? -1;
      if (start >= 0) {
        const range = document.createRange();
        range.setStart(current, start);
        range.setEnd(current, start + selectedText.length);
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);
        (element as HTMLElement).focus();
        return;
      }
      current = walker.nextNode();
    }
    throw new Error(`Cannot select ${selectedText} in the inline editor`);
  }, text);
  await expect
    .poll(() => inline.page().evaluate(() => window.getSelection()?.toString()))
    .toBe(text);
}

test.describe("slide popup toolbar functions", () => {
  // e2e-governance-allow test-skip: these mutations require isolated seeded profile documents and authorized rooms.
  test.skip(!e2eProfileEnabled(), "Requires the seeded deterministic profile");
  test.setTimeout(180_000);

  test("canvas tools insert every node type and document source", async ({
    page,
  }) => {
    const { canvas } = await openEditor(page, "popupCanvas");
    const nodes = canvas.locator('[data-node-id][role="button"]');
    await clearSelection(page);
    await setColor(page, "Slide background", "#123456");
    await expect(canvas).toHaveCSS("background-color", "rgb(18, 52, 86)");
    await openInspector(page, "Object");

    for (const [label, type] of [
      ["Insert text", "text"],
      ["Insert shape", "shape"],
      ["Insert connector", "connector"],
      ["Insert table", "table"],
    ]) {
      await test.step(label, async () => {
        await clearSelection(page);
        const count = await nodes.count();
        await clickSaved(page, label);
        await expect(nodes).toHaveCount(count + 1);
        await expect(
          canvas.locator('[data-node-selected="true"]'),
        ).toHaveAttribute("data-node-type", type);
      });
    }

    await test.step("Insert image uploads the selected file", async () => {
      await clearSelection(page);
      const count = await canvas.locator('[data-node-type="image"]').count();
      const choosing = page.waitForEvent("filechooser");
      await button(page, "Insert image").click();
      const chooser = await choosing;
      await waitForSlideAutosaveAfter(page, () =>
        chooser.setFiles({
          name: "popup-toolbar.png",
          mimeType: "image/png",
          buffer: fixturePngBuffer(),
        }),
      );
      await expect(canvas.locator('[data-node-type="image"]')).toHaveCount(
        count + 1,
      );
      await expect(
        canvas.locator('[data-node-selected="true"] img'),
      ).toBeVisible();
    });

    await test.step("Insert visual selects an existing document visual", async () => {
      await clearSelection(page);
      await button(page, "Insert visual").click();
      const picker = page.getByRole("dialog", { name: "Choose visual" });
      await waitForSlideAutosaveAfter(page, () =>
        picker
          .getByRole("button", {
            name: E2E_PROFILE_FIXTURE.visualId,
            exact: true,
          })
          .click(),
      );
      await expect(
        canvas.locator('[data-node-type="visual"] svg[role="img"]'),
      ).toBeVisible();
    });

    await clearSelection(page);
    await button(page, "From document").click();
    const menu = page.getByRole("menu", { name: "Insert from document" });
    const names = await menu.getByRole("menuitem").allTextContents();
    expect(names.length).toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    for (let index = 0; index < names.length; index += 1) {
      await test.step(`From document: ${names[index]}`, async () => {
        await clearSelection(page);
        const count = await nodes.count();
        await button(page, "From document").click();
        await waitForSlideAutosaveAfter(page, () =>
          menu.getByRole("menuitem").nth(index).click(),
        );
        await expect(nodes).toHaveCount(count + 1);
        const selected = canvas.locator(
          '[data-node-selected="true"][data-node-type]',
        );
        const kind = await selected.getAttribute("data-node-type");
        if (kind === "text") {
          await expect(selected).toHaveText(
            E2E_PROFILE_FIXTURE.documentBodyText,
          );
        } else {
          expect(kind).toBe("visual");
          await expect(selected.getByRole("img")).toBeVisible();
        }
        const inspector = await openInspector(
          page,
          kind === "text" ? "Text" : "Visual",
        );
        await chooseFromSelectMenu(
          page,
          inspector,
          "Inspector panel",
          "Source",
        );
        await expect(
          inspector.getByLabel("Document id", { exact: true }),
        ).toHaveValue(
          presentationTestFixture("popupCanvas", test.info()).documentId,
        );
        await expect(
          inspector.getByLabel("Block id", { exact: true }),
        ).not.toHaveValue("");
        await expect(
          inspector.getByRole("checkbox", { name: "Unlinked", exact: true }),
        ).not.toBeChecked();
      });
    }
    const count = await nodes.count();
    await reload(page, canvas);
    await expect(nodes).toHaveCount(count);
    await expect(canvas).toHaveCSS("background-color", "rgb(18, 52, 86)");
  });

  test("text formatting, font drafts, layers and rotation change the selected object", async ({
    page,
  }) => {
    const { editor, canvas, node } = await openEditor(page, "popupText");
    const title = node("fixture-title");
    await title.click();
    if ((await button(page, "Bold").getAttribute("aria-pressed")) === "true") {
      await clickSaved(page, "Bold");
    }
    for (const [label, property, value] of [
      ["Bold", "font-weight", "700"],
      ["Italic", "font-style", "italic"],
      ["Underline", "text-decoration-line", "underline"],
      ["Strikethrough", "text-decoration-line", "line-through"],
    ]) {
      await test.step(label, async () => {
        await clickSaved(page, label);
        await expect(button(page, label)).toHaveAttribute(
          "aria-pressed",
          "true",
        );
        await expect(title).toHaveCSS(property, new RegExp(value));
        await clickSaved(page, label);
        await expect(button(page, label)).toHaveAttribute(
          "aria-pressed",
          "false",
        );
      });
    }
    for (const align of ["center", "right", "left"]) {
      await clickSaved(page, `Align ${align}`);
      await expect(title).toHaveCSS("text-align", align);
    }
    await setColor(page, "Text color", "#e11d48");
    await expect(title).toHaveCSS("color", "rgb(225, 29, 72)");
    await setNumber(page, "Font size", "24");
    await expect(title).toHaveCSS("font-size", "32px");
    const font = toolbar(page).getByRole("spinbutton", { name: "Font size" });
    await font.fill("72");
    await font.press("Escape");
    await expect(font).toHaveValue("24");
    await expect(title).toHaveCSS("font-size", "32px");
    const inspector = await openInspector(page, "Text");
    const inspectorFont = inspector.getByRole("spinbutton", {
      name: "Font size",
      exact: true,
    });
    await inspectorFont.click();
    await inspectorFont.press("ControlOrMeta+A");
    await inspectorFont.press("Backspace");
    await expect(inspectorFont).toHaveValue("");
    await inspectorFont.pressSequentially("12");
    await waitForSlideAutosaveAfter(page, () => inspectorFont.press("Enter"));
    await expect(title).toHaveCSS("font-size", "16px");
    await expect(font).toHaveValue("12");
    await history(
      page,
      editor,
      () => expect(title).toHaveCSS("font-size", "32px"),
      () => expect(title).toHaveCSS("font-size", "16px"),
    );
    for (const label of ["Rotate left 15°", "Rotate right 15°"]) {
      await clickSaved(page, label);
      await expect
        .poll(() => title.evaluate((element) => element.style.transform))
        .toContain(label.includes("left") ? "rotate(345deg)" : "rotate(0deg)");
    }
    const layerIndex = () =>
      canvas
        .locator("[data-node-id][data-node-type]")
        .evaluateAll((elements) =>
          elements.findIndex(
            (element) =>
              element.getAttribute("data-node-id") === "fixture-title",
          ),
        );
    const initial = await layerIndex();
    await clickSaved(page, "Bring forward");
    expect(await layerIndex()).toBeGreaterThan(initial);
    await clickSaved(page, "Send backward");
    expect(await layerIndex()).toBe(initial);
    await clickSaved(page, "Bring to front");
    expect(await layerIndex()).toBeGreaterThan(initial);
    await clickSaved(page, "Send to back");
    expect(await layerIndex()).toBe(initial);
    await reload(page, canvas);
    await expect(title).toHaveCSS("font-size", "16px");
    await expect(title).toHaveCSS("color", "rgb(225, 29, 72)");
    expect(await layerIndex()).toBe(initial);
    await title.click();
    await button(page, "Bold").focus();
    await page.keyboard.press("ArrowRight");
    await expect(button(page, "Italic")).toBeFocused();
    await page.keyboard.press("End");
    await expect(button(page, "Open Text inspector")).toBeFocused();
    await page.keyboard.press("Home");
    await expect(button(page, "Bold")).toBeFocused();
    const tooltip = page.getByRole("tooltip").filter({ hasText: /^Bold$/ });
    await expect(tooltip).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tooltip).toHaveCount(0);
    await expect(button(page, "Bold")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(title).toBeFocused();
  });

  test("inline commands format only the preserved text range and edit links and lists", async ({
    page,
  }) => {
    const { editor, canvas, node } = await openEditor(page, "popupInlineText");
    const title = node("fixture-title");
    await title.click();
    if ((await button(page, "Bold").getAttribute("aria-pressed")) === "true") {
      await clickSaved(page, "Bold");
    }
    await title.dblclick();
    const inline = page.getByRole("textbox", { name: "Edit text" });
    await inline.fill("Alpha Beta Gamma");
    await selectText(inline, "Beta");
    for (const [label, property, value] of [
      ["Bold", "fontWeight", "700"],
      ["Italic", "fontStyle", "italic"],
      ["Underline", "textDecorationLine", "underline"],
      ["Strikethrough", "textDecorationLine", "line-through"],
    ] as const) {
      await button(page, label).click();
      await expect
        .poll(() =>
          inline.evaluate(
            (element, [cssProperty, expected]) =>
              Array.from(element.querySelectorAll("span")).some(
                (span) =>
                  span.textContent === "Beta" &&
                  getComputedStyle(span)[cssProperty].includes(expected),
              ),
            [property, value] as const,
          ),
        )
        .toBe(true);
      await expect(inline).toHaveText("Alpha Beta Gamma");
    }
    await setColorInline(page, "#2563eb");
    await expect(inline).toBeVisible();
    await setInlineNumber(page, "30");
    await expect(inline).toBeVisible();
    await button(page, "Link").click();
    const link = page.getByRole("dialog", { name: "Add link" });
    await link.getByLabel("URL").fill("https://example.com/popup-toolbar");
    await link.getByRole("button", { name: "Apply link" }).click();
    await expect(inline.locator("a")).toHaveText("Beta");
    await expect(inline.locator("a")).toHaveAttribute(
      "href",
      "https://example.com/popup-toolbar",
    );
    await button(page, "Link").click();
    await link.getByRole("button", { name: "Remove link" }).click();
    await expect(inline.locator("a")).toHaveCount(0);
    for (const align of ["center", "right", "left"]) {
      await button(page, `Align ${align}`).click();
      await expect(inline.locator("p").first()).toHaveCSS("text-align", align);
    }
    await inline.focus();
    await waitForSlideAutosaveAfter(page, () => page.keyboard.press("Escape"));
    await expect(title).toHaveText("Alpha Beta Gamma");
    await expect(
      title
        .locator("span")
        .filter({ hasText: /^Beta$/ })
        .last(),
    ).toHaveCSS("font-size", "40px");
    await history(
      page,
      editor,
      () => expect(title).toHaveText("Release Gate Fixture Slide"),
      () => expect(title).toHaveText("Alpha Beta Gamma"),
    );
    await reload(page, canvas);
    await expect(title).toHaveText("Alpha Beta Gamma");

    const bullets = node("fixture-bullets");
    await bullets.dblclick();
    await inline.focus();
    await inline.press("ControlOrMeta+A");
    await button(page, "Numbered list").click();
    await expect(inline.locator("ol")).toHaveCount(1);
    await button(page, "Bullet list").click();
    await expect(inline.locator("ul")).toHaveCount(1);
    await expect(inline.locator("ol")).toHaveCount(0);
    await selectText(inline, "Second deterministic point");
    const secondItem = inline
      .locator("li, p[data-list-kind]")
      .filter({ hasText: "Second deterministic point" });
    await expect(secondItem).toBeVisible();
    await button(page, "Indent list").click();
    await expect(secondItem).toHaveAttribute("data-list-indent", "1");
    await expect
      .poll(() => secondItem.evaluate((element) => element.style.paddingLeft))
      .toBe("1.5em");
    await button(page, "Outdent list").click();
    await expect(secondItem).not.toHaveAttribute("data-list-indent");
    await expect
      .poll(() => secondItem.evaluate((element) => element.style.paddingLeft))
      .toBe("");
    await inline.focus();
    await page.keyboard.press("Escape");
    await expect(inline).toHaveCount(0);
    await reload(page, canvas);
    await expect(bullets.locator("p")).toHaveCount(2);
    await expect(bullets.locator("p > span[aria-hidden=true]")).toHaveText([
      "•",
      "•",
    ]);
    await expect(bullets.locator("p").last()).toContainText(
      "Second deterministic point",
    );
    await expect(bullets.locator("p").last()).toHaveCSS("padding-left", "0px");
  });

  test("shape fill, stroke, width and opacity apply and persist", async ({
    page,
  }) => {
    const { editor, canvas } = await openEditor(page, "popupShape");
    await clearSelection(page);
    await clickSaved(page, "Insert shape");
    const shape = canvas.locator('[data-node-type="shape"]');
    await setColor(page, "Fill color", "#f59e0b");
    await expect(shape).toHaveCSS("background-color", "rgb(245, 158, 11)");
    await setColor(page, "Stroke color", "#7c3aed");
    await expect(shape).toHaveCSS("border-top-color", "rgb(124, 58, 237)");
    await setNumber(page, "Stroke width", "3.5");
    await expect
      .poll(() => shape.evaluate((element) => element.style.borderWidth))
      .toBe("3.5pt");
    await setNumber(page, "Opacity", "45");
    await expect(shape).toHaveCSS("opacity", "0.45");
    await history(
      page,
      editor,
      () => expect(shape).toHaveCSS("opacity", "1"),
      () => expect(shape).toHaveCSS("opacity", "0.45"),
    );
    await openInspector(page, "Shape");
    await reload(page, canvas);
    await expect(shape).toHaveCSS("background-color", "rgb(245, 158, 11)");
    await expect(shape).toHaveCSS("opacity", "0.45");
  });

  test("image crop, reset, every fit mode and opacity update rendering", async ({
    page,
  }) => {
    const { editor, canvas, node } = await openEditor(page, "popupImage");
    const image = node("fixture-image");
    await image.click();
    await expect(button(page, "Reset crop")).toBeDisabled();
    await clickSaved(page, "Crop image");
    await expect(button(page, "Crop image")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(button(page, "Reset crop")).toBeEnabled();
    await clickSaved(page, "Reset crop");
    await expect(button(page, "Reset crop")).toBeDisabled();
    await clickSaved(page, "Crop image");
    await clickSaved(page, "Crop image");
    await expect(button(page, "Crop image")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    for (const [label, fit] of [
      ["Cover", "cover"],
      ["Fill", "fill"],
      ["None", "none"],
      ["Contain", "contain"],
    ]) {
      await waitForSlideAutosaveAfter(page, () =>
        chooseFromSelectMenu(page, toolbar(page), "Image fit", label),
      );
      await expect(image.locator("img")).toHaveCSS("object-fit", fit);
    }
    await setNumber(page, "Opacity", "60");
    await expect(image).toHaveCSS("opacity", "0.6");
    await history(
      page,
      editor,
      () => expect(image).toHaveCSS("opacity", "1"),
      () => expect(image).toHaveCSS("opacity", "0.6"),
    );
    await openInspector(page, "Image");
    await reload(page, canvas);
    await expect(image).toHaveCSS("opacity", "0.6");
    await expect(image.locator("img")).toHaveCSS("object-fit", "contain");
  });

  test("visual transparency toggles the rendered SVG background", async ({
    page,
  }) => {
    const { editor, canvas } = await openEditor(page, "popupVisual");
    await clearSelection(page);
    await button(page, "Insert visual").click();
    const picker = page.getByRole("dialog", { name: "Choose visual" });
    await waitForSlideAutosaveAfter(page, () =>
      picker
        .getByRole("button", {
          name: E2E_PROFILE_FIXTURE.visualId,
          exact: true,
        })
        .click(),
    );
    const visual = canvas.locator('[data-node-type="visual"]');
    const background = visual.locator("svg[role=img] > rect");
    await expect(background).toHaveCount(1);
    await expect(button(page, "Transparent background")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await clickSaved(page, "Transparent background");
    await expect(button(page, "Transparent background")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(background).toHaveCount(0);
    await clickSaved(page, "Transparent background");
    await expect(background).toHaveCount(1);
    await history(
      page,
      editor,
      () => expect(background).toHaveCount(0),
      () => expect(background).toHaveCount(1),
    );
    await openInspector(page, "Visual");
    await reload(page, canvas);
    await expect(background).toHaveCount(1);
  });

  test("connector routing, color, width and all arrow options alter the SVG", async ({
    page,
  }) => {
    const { editor, canvas } = await openEditor(page, "popupConnector");
    await clearSelection(page);
    await clickSaved(page, "Insert connector");
    const connector = canvas.locator('[data-node-type="connector"]');
    const path = connector.locator("svg > path");
    for (const [label, command] of [
      ["Curved", "C"],
      ["Step", "L"],
      ["Straight", "L"],
    ]) {
      await waitForSlideAutosaveAfter(page, () =>
        chooseFromSelectMenu(page, toolbar(page), "Connector routing", label),
      );
      const segments = (await path.getAttribute("d"))!
        .split(" ")
        .filter((part) => part === command);
      expect(segments).toHaveLength(label === "Step" ? 3 : 1);
    }
    await setColor(page, "Line color", "#dc2626");
    await expect(path).toHaveAttribute("stroke", "#dc2626");
    await setNumber(page, "Line width", "3.5");
    await expect(path).toHaveAttribute("stroke-width", "3.5");
    for (const edge of ["Start", "End"]) {
      for (const option of edge === "Start"
        ? ["arrow", "filled", "none"]
        : ["none", "arrow", "filled"]) {
        await waitForSlideAutosaveAfter(page, () =>
          chooseFromSelectMenu(
            page,
            toolbar(page),
            `${edge} arrow`,
            `${edge}: ${option}`,
          ),
        );
        const marker = connector.locator(
          `marker[id*="-${edge.toLowerCase()}-"]`,
        );
        await expect(marker).toHaveCount(option === "none" ? 0 : 1);
        if (option !== "none") {
          await expect(marker.locator("path")).toHaveAttribute(
            "fill",
            option === "filled" ? "#dc2626" : "none",
          );
          await expect(path).toHaveAttribute(
            `marker-${edge.toLowerCase()}`,
            /url\(#connector-/,
          );
        } else {
          await expect(path).not.toHaveAttribute(
            `marker-${edge.toLowerCase()}`,
          );
        }
      }
    }
    await history(
      page,
      editor,
      () =>
        expect(connector.locator('marker[id*="-end-"] path')).toHaveAttribute(
          "fill",
          "none",
        ),
      () =>
        expect(connector.locator('marker[id*="-end-"] path')).toHaveAttribute(
          "fill",
          "#dc2626",
        ),
    );
    await expect(button(page, "Rotate left 15°")).toHaveCount(0);
    await openInspector(page, "Connector");
    await reload(page, canvas);
    await expect(path).toHaveAttribute("stroke", "#dc2626");
    await expect(path).toHaveAttribute("stroke-width", "3.5");
    await expect(connector.locator('marker[id*="-end-"] path')).toHaveAttribute(
      "fill",
      "#dc2626",
    );
  });

  test("table cell editing and all structure controls respect minimum sizes", async ({
    page,
  }) => {
    const { editor, canvas, node } = await openEditor(page, "popupTable");
    const table = node("fixture-table");
    await table.click();
    await button(page, "Edit table cells").click();
    const first = table.locator('[data-table-cell="0:0"]');
    await expect(first).toBeFocused();
    await first.fill("Popup edited cell");
    await waitForSlideAutosaveAfter(page, () => first.press("Escape"));
    await expect(table.locator("tbody td").first()).toHaveText(
      "Popup edited cell",
    );
    await clickSaved(page, "Insert row");
    await expect(table.locator("tbody tr")).toHaveCount(3);
    await clickSaved(page, "Insert column");
    await expect(table.locator("tbody td")).toHaveCount(9);
    await clickSaved(page, "Toggle header row");
    await expect(table.locator("thead")).toHaveCount(0);
    await clickSaved(page, "Toggle header row");
    await expect(table.locator("thead")).toHaveCount(1);
    for (let count = 2; count >= 1; count -= 1) {
      await clickSaved(page, "Delete row");
      await expect(table.locator("tbody tr")).toHaveCount(count);
    }
    await expect(button(page, "Delete row")).toBeDisabled();
    for (let count = 2; count >= 1; count -= 1) {
      await clickSaved(page, "Delete column");
      await expect(table.locator("tbody td")).toHaveCount(count);
    }
    await expect(button(page, "Delete column")).toBeDisabled();
    await history(
      page,
      editor,
      () => expect(table.locator("tbody td")).toHaveCount(2),
      () => expect(table.locator("tbody td")).toHaveCount(1),
    );
    const inspector = await openInspector(page, "Table");
    const cells = inspector.getByRole("region", {
      name: "Table cells",
      exact: true,
    });
    await expect(
      cells.getByRole("table", { name: "Editable table content" }),
    ).toBeVisible();
    await waitForSlideAutosaveAfter(page, () =>
      cells
        .getByRole("textbox", { name: "Column 1 label", exact: true })
        .fill("Revenue"),
    );
    await waitForSlideAutosaveAfter(page, () =>
      cells
        .getByRole("textbox", { name: "Row 1 cell 1", exact: true })
        .fill("Inspector edited cell"),
    );
    for (const kind of ["row", "column"]) {
      await waitForSlideAutosaveAfter(page, () =>
        inspector
          .getByRole("button", { name: `Add ${kind}`, exact: true })
          .click(),
      );
    }
    await expect(table.locator("tbody tr")).toHaveCount(2);
    await expect(table.locator("tbody td")).toHaveCount(4);
    await cells
      .getByRole("textbox", { name: "Row 2 cell 2", exact: true })
      .click();
    await expect(
      inspector.getByRole("button", { name: "Target row", exact: true }),
    ).toContainText("Row 2");
    await expect(
      inspector.getByRole("button", { name: "Target column", exact: true }),
    ).toContainText("Column 2");
    const columnLabel = cells.getByRole("textbox", {
      name: "Column 2 label",
      exact: true,
    });
    const longLabel = "Quarterly recurring revenue in USD";
    await waitForSlideAutosaveAfter(page, () => columnLabel.fill(longLabel));
    const menuPositions: Array<{ top: number; left: number }> = [];
    for (const nextColumn of ["Revenue", longLabel]) {
      await expectStableSelectMenuOpen(
        inspector.getByRole("button", { name: "Target column", exact: true }),
      );
      const menu = page.getByRole("listbox", {
        name: "Target column",
        exact: true,
      });
      menuPositions.push(
        await menu.evaluate((element) => {
          const box = element.getBoundingClientRect();
          return { top: box.top, left: box.left };
        }),
      );
      await menu.getByRole("option", { name: nextColumn, exact: true }).click();
    }
    expect(Math.abs(menuPositions[0].top - menuPositions[1].top)).toBeLessThan(
      1,
    );
    expect(
      Math.abs(menuPositions[0].left - menuPositions[1].left),
    ).toBeLessThan(1);
    await waitForSlideAutosaveAfter(page, () => columnLabel.fill("Column 2"));
    for (const kind of ["row", "column"]) {
      const group = inspector.getByRole("group", {
        name: `${kind === "row" ? "Row" : "Column"} actions`,
        exact: true,
      });
      const boxes = await group
        .getByRole("button")
        .evaluateAll((buttons) =>
          buttons.map((button) => button.getBoundingClientRect().toJSON()),
        );
      expect(boxes).toHaveLength(3);
      expect(
        boxes.every(
          (box) =>
            Math.abs(box.width - boxes[0].width) < 1 &&
            Math.abs(box.y - boxes[0].y) < 1,
        ),
      ).toBe(true);
      for (const action of ["before", "after"]) {
        await waitForSlideAutosaveAfter(page, () =>
          inspector
            .getByRole("button", {
              name: `Insert ${kind} ${action}`,
              exact: true,
            })
            .click(),
        );
      }
      if (kind === "row")
        await expect(table.locator("tbody tr")).toHaveCount(4);
      else await expect(table.locator("thead th")).toHaveCount(4);
      for (let index = 0; index < 2; index += 1) {
        await waitForSlideAutosaveAfter(page, () =>
          inspector
            .getByRole("button", { name: `Delete target ${kind}`, exact: true })
            .click(),
        );
      }
    }
    await expect(table.locator("tbody tr")).toHaveCount(2);
    await expect(table.locator("tbody td")).toHaveCount(4);
    const header = inspector.getByRole("checkbox", {
      name: "Header row",
      exact: true,
    });
    await waitForSlideAutosaveAfter(page, () => header.uncheck());
    await expect(table.locator("thead")).toHaveCount(0);
    await waitForSlideAutosaveAfter(page, () => header.check());
    const caption = inspector.getByRole("textbox", {
      name: "Caption",
      exact: true,
    });
    await waitForSlideAutosaveAfter(page, () =>
      caption.fill("Quarterly results"),
    );
    await history(
      page,
      editor,
      () => expect(caption).not.toHaveValue("Quarterly results"),
      () => expect(caption).toHaveValue("Quarterly results"),
    );
    await reload(page, canvas);
    await expect(table.locator("tbody td").first()).toHaveText(
      "Inspector edited cell",
    );
    await expect(table.locator("thead th").first()).toHaveText("Revenue");
    await expect(table.locator("tbody tr")).toHaveCount(2);
    await table.click();
    await openInspector(page, "Table");
    await expect(caption).toHaveValue("Quarterly results");
    await expect(table.locator("thead")).toHaveCount(1);
  });

  test("multi-selection aligns, distributes and matches dimensions with history", async ({
    page,
  }) => {
    const { editor, canvas, node } = await openEditor(page, "popupArrange");
    const selected = ["a", "b", "c"].map((id) => node(`arrange-node-${id}`));
    const selectAll = async () => {
      await clearSelection(page);
      await selected[0].click();
      await selected[1].click({ modifiers: ["Shift"] });
      await selected[2].click({ modifiers: ["Shift"] });
      await expect(
        canvas.locator('[data-node-selected="true"][data-node-type]'),
      ).toHaveCount(3);
    };
    const frames = () =>
      Promise.all(
        selected.map((item) =>
          item.evaluate((element) => ({
            x: parseFloat(element.style.left),
            y: parseFloat(element.style.top),
            w: parseFloat(element.style.width),
            h: parseFloat(element.style.height),
          })),
        ),
      );
    await selected[0].click();
    await selected[1].click({ modifiers: ["Shift"] });
    await expect(button(page, "Distribute horizontally")).toBeDisabled();
    await expect(button(page, "Distribute vertically")).toBeDisabled();
    await selected[2].click({ modifiers: ["Shift"] });
    const original = await frames();
    for (const mode of ["left", "center", "right", "top", "middle", "bottom"]) {
      await test.step(`Align ${mode}`, async () => {
        await selectAll();
        await clickSaved(page, `Align ${mode}`);
        const result = await frames();
        const edges = result.map((frame) => {
          switch (mode) {
            case "left":
              return frame.x;
            case "center":
              return frame.x + frame.w / 2;
            case "right":
              return frame.x + frame.w;
            case "top":
              return frame.y;
            case "middle":
              return frame.y + frame.h / 2;
            default:
              return frame.y + frame.h;
          }
        });
        expect(Math.max(...edges) - Math.min(...edges)).toBeLessThan(0.01);
        await waitForSlideAutosaveAfter(page, () =>
          editor.getByRole("button", { name: "Undo", exact: true }).click(),
        );
        expect(await frames()).toEqual(original);
      });
    }
    for (const axis of ["horizontally", "vertically"]) {
      await selectAll();
      await clickSaved(page, `Distribute ${axis}`);
      const result = await frames();
      const gaps =
        axis === "horizontally"
          ? [
              result[1].x - result[0].x - result[0].w,
              result[2].x - result[1].x - result[1].w,
            ]
          : [
              result[1].y - result[0].y - result[0].h,
              result[2].y - result[1].y - result[1].h,
            ];
      expect(Math.abs(gaps[0] - gaps[1])).toBeLessThan(0.01);
      await waitForSlideAutosaveAfter(page, () =>
        editor.getByRole("button", { name: "Undo", exact: true }).click(),
      );
      expect(await frames()).toEqual(original);
    }
    for (const mode of ["width", "height", "size"]) {
      await selectAll();
      await clickSaved(page, `Match ${mode}`);
      const result = await frames();
      if (mode !== "height")
        expect(new Set(result.map((frame) => frame.w)).size).toBe(1);
      if (mode !== "width")
        expect(new Set(result.map((frame) => frame.h)).size).toBe(1);
      await history(
        page,
        editor,
        async () => {
          expect(await frames()).toEqual(original);
        },
        async () => {
          expect(await frames()).toEqual(result);
        },
      );
      if (mode !== "size") {
        await waitForSlideAutosaveAfter(page, () =>
          editor.getByRole("button", { name: "Undo", exact: true }).click(),
        );
      }
    }
    await selectAll();
    await openInspector(page, "Selection");
    const final = await frames();
    await reload(page, canvas);
    expect(await frames()).toEqual(final);
  });

  test("group popup rotates the group and opens its inspector without editing children", async ({
    page,
  }) => {
    const { editor, canvas, node } = await openEditor(page, "popupGroup");
    await node("group-back").click();
    await node("group-front").click({ modifiers: ["Shift"] });
    const inspector = await openInspector(page, "Selection");
    await waitForSlideAutosaveAfter(page, () =>
      inspector.getByRole("button", { name: "Group", exact: true }).click(),
    );
    const group = canvas.locator('[data-node-type="group"]');
    await expect(group).toHaveCount(1);
    await clickSaved(page, "Rotate right 15°");
    await expect
      .poll(() => group.evaluate((element) => element.style.transform))
      .toContain("rotate(15deg)");
    await clickSaved(page, "Rotate left 15°");
    await expect
      .poll(() => group.evaluate((element) => element.style.transform))
      .toContain("rotate(0deg)");
    await history(
      page,
      editor,
      async () => {
        await expect
          .poll(() => group.evaluate((element) => element.style.transform))
          .toContain("rotate(15deg)");
      },
      async () => {
        await expect
          .poll(() => group.evaluate((element) => element.style.transform))
          .toContain("rotate(0deg)");
      },
    );
    await openInspector(page, "Group");
    await reload(page, canvas);
    await expect(group).toHaveCount(1);
    await expect(node("group-back")).toBeVisible();
    await expect(node("group-front")).toBeVisible();
  });

  test("generated-element popup opens its inspector without exposing mutable object controls", async ({
    page,
  }) => {
    const { canvas } = await openEditor(page, "popupGenerated");
    await clearSelection(page);
    const inspector = await openInspector(page, "Object");
    await chooseFromSelectMenu(page, inspector, "Inspector panel", "Layers");
    const generated = inspector.locator(
      '[data-layer-source="themeDecoration"]',
    );
    await expect(generated.first()).toBeVisible();
    await generated.first().getByRole("button").first().click();
    await expect(toolbar(page)).toContainText("Theme decoration");
    await expect(toolbar(page).getByRole("button")).toHaveCount(1);
    await openInspector(page, "Generated element");
    await expect(inspector).toContainText(
      "This element is generated by the theme package.",
    );
    await expect(
      inspector.getByRole("button", { name: "Detach from theme", exact: true }),
    ).toBeVisible();
    await expect(
      canvas.locator('[data-node-source="themeDecoration"]'),
    ).not.toHaveCount(0);
  });
});

async function setInlineNumber(page: Page, value: string) {
  const input = toolbar(page).getByRole("spinbutton", { name: "Font size" });
  await input.click();
  await expect(input).toBeFocused();
  await input.fill(value);
  await input.press("Enter");
}

async function setColorInline(page: Page, color: string) {
  await button(page, "Text color").click();
  const picker = page.getByRole("dialog", { name: "Text color picker" });
  await picker.getByRole("button", { name: "custom", exact: true }).click();
  await picker
    .getByRole("textbox", { name: "Text color hex value" })
    .fill(color);
  await picker.getByRole("button", { name: "Apply", exact: true }).click();
}
