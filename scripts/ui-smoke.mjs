import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium } from "playwright";

const baseUrl = new URL(
  process.env.UI_BASE_URL ?? "http://localhost:4173/Tiny-Habit-Garden/",
);
const screenshotDirectory = fileURLToPath(
  new URL("../review-screenshots/", import.meta.url),
);
const errors = [];
const failedResponses = [];
const browser = await chromium.launch({ headless: true });

try {
  await mkdir(screenshotDirectory, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1100, height: 900 },
  });
  await context.addInitScript(() => localStorage.clear());
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) {
      failedResponses.push(`${response.status()} ${response.url()}`);
    }
  });

  const route = (pathname = "") =>
    `${baseUrl.href}#/${pathname.replace(/^\/+/, "")}`;
  const save = (name, fullPage = false) =>
    page.screenshot({
      path: path.join(screenshotDirectory, name),
      fullPage,
    });

  await page.goto(route("app"));
  await page.getByRole("heading", { name: "Your tiny habits" }).waitFor();
  await page.getByText("Your garden is waiting for its first plant").waitFor();
  assert.equal(await page.locator(".garden-scene").getAttribute("data-plant-count"), "0");
  assert.equal(await page.locator(".garden-decoration-flower").count(), 0);
  await save("empty-garden-dashboard.png", true);

  await page.getByRole("button", { name: "Expand task list to full screen" }).click();
  await page.getByRole("dialog").getByRole("status").waitFor();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();

  await page.goto(route("garden"));
  await page.getByText("Your garden is waiting for its first plant").waitFor();
  assert.equal(await page.locator("#page-title").count(), 1);
  assert.equal(
    await page.locator(".garden-panel > .panel-heading h2").textContent(),
    "Garden scene",
  );
  await save("empty-garden-page.png", true);
  await page.getByRole("button", { name: "Plant your first habit" }).last().click();
  await page.locator("#habit-name").waitFor();

  await page.goto(route("habits"));
  await page.getByRole("status").getByRole("heading", { name: "No habits yet" }).waitFor();
  await save("empty-habits.png", true);
  await page.getByRole("button", { name: "Try example habits" }).click();
  await page.locator(".habit-table tbody tr").first().waitFor();
  await page.getByLabel("Difficulty").selectOption("hard");
  await page.getByRole("status").getByText("No habits match this filter").waitFor();
  await save("empty-filter-result.png", true);
  await page.getByRole("button", { name: "Clear filter" }).click();
  assert.equal(await page.locator(".habit-table tbody tr").count(), 4);
  await page.getByRole("link", { name: "Quick Dashboard", exact: true }).click();
  await page.locator('.garden-scene[data-plant-count="4"]').waitFor();
  assert.ok(await page.locator(".garden-decoration-flower").count() > 0);

  for (const width of [600, 700, 768, 900, 1100, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(route("about"));
    const header = page.locator(".site-header");
    const metrics = await header.evaluate((element) => {
      const brand = element.querySelector(".brand");
      const menu = element.querySelector(".site-pages-menu");
      const links = element.querySelector(".site-page-links");
      const account = element.querySelector(".site-account-control");
      const center = (node) => {
        const rect = node.getBoundingClientRect();
        return rect.top + rect.height / 2;
      };
      return {
        height: element.getBoundingClientRect().height,
        scrollWidth: element.scrollWidth,
        clientWidth: element.clientWidth,
        brandNote: getComputedStyle(brand.querySelector(".brand-note")).display,
        centers: [brand, menu, links, account]
          .filter((node) => node && getComputedStyle(node).display !== "none")
          .map(center),
      };
    });
    assert.ok(metrics.height <= 84, `Header wraps at ${width}px`);
    assert.ok(metrics.scrollWidth <= metrics.clientWidth, `Header overflows at ${width}px`);
    assert.ok(
      Math.max(...metrics.centers) - Math.min(...metrics.centers) < 16,
      `Header children do not share one row at ${width}px`,
    );
    if (width <= 900) assert.equal(metrics.brandNote, "none");
    await page.locator(".site-header").screenshot({
      path: path.join(screenshotDirectory, `header-${width}.png`),
    });
  }

  await page.setViewportSize({ width: 700, height: 900 });
  await page.goto(route());
  await page.locator(".site-home-sections-menu > summary").click();
  await page.getByRole("navigation", { name: "Main navigation" }).waitFor();
  await page.getByRole("navigation", { name: "Home sections" }).waitFor();
  await page.locator(".site-home-sections-menu > summary").click();

  for (const width of [600, 700, 768, 900, 1100, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(route("app"));
    const header = page.locator(".app-header");
    const metrics = await header.evaluate((element) => ({
      height: element.getBoundingClientRect().height,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
      brandNote: getComputedStyle(
        element.querySelector(".brand-note"),
      ).display,
    }));
    assert.ok(metrics.height <= 84, `Dashboard header wraps at ${width}px`);
    assert.ok(
      metrics.scrollWidth <= metrics.clientWidth,
      `Dashboard header overflows at ${width}px`,
    );
    if (width <= 900) assert.equal(metrics.brandNote, "none");
    const gridMetrics = await page.locator(".dashboard-grid").evaluate((grid) => {
      const task = grid.querySelector(".task-pane").getBoundingClientRect();
      const garden = grid.querySelector(".garden-pane").getBoundingClientRect();
      return {
        sideBySide: Math.abs(task.top - garden.top) < 2,
        horizontalOverflow:
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      };
    });
    assert.equal(
      gridMetrics.sideBySide,
      width >= 1100,
      `Dashboard pane layout changed at ${width}px`,
    );
    assert.equal(
      gridMetrics.horizontalOverflow,
      false,
      `Dashboard overflows at ${width}px`,
    );
  }

  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto(route());
  await page.reload();
  await page.locator("#page-title").waitFor();
  assert.equal(
    await page.locator("#page-title").evaluate((heading) => document.activeElement !== heading),
    true,
  );
  await page.getByRole("link", { name: "About", exact: true }).first().click();
  await page.waitForFunction(
    () => document.activeElement?.id === "page-title",
  );
  const mouseFocus = await page.locator("#page-title").evaluate((heading) => ({
    focused: document.activeElement === heading,
    focusVisible: heading.matches(":focus-visible"),
    outline: getComputedStyle(heading).outlineStyle,
  }));
  assert.deepEqual(mouseFocus, {
    focused: true,
    focusVisible: false,
    outline: "none",
  });

  await page.goto(route());
  await page.reload();
  await page.locator("#page-title").waitFor();
  let keyboardTarget = "";
  for (
    let index = 0;
    index < 16 && !keyboardTarget.endsWith("/about");
    index += 1
  ) {
    await page.keyboard.press("Tab");
    keyboardTarget = await page.evaluate(
      () => document.activeElement.getAttribute("href") ?? "",
    );
  }
  assert.ok(keyboardTarget.endsWith("/about"));
  await page.keyboard.press("Enter");
  await page.waitForFunction(
    () => document.activeElement?.id === "page-title",
  );
  const keyboardFocus = await page.locator("#page-title").evaluate((heading) => ({
    focused: document.activeElement === heading,
    focusVisible: heading.matches(":focus-visible"),
    outline: getComputedStyle(heading).outlineStyle,
    outlineWidth: getComputedStyle(heading).outlineWidth,
  }));
  assert.equal(keyboardFocus.focused, true);
  assert.equal(keyboardFocus.focusVisible, true);
  assert.equal(keyboardFocus.outline, "solid");
  await save("keyboard-navigation.png");

  assert.deepEqual(errors, [], `Browser console errors: ${errors.join("; ")}`);
  assert.deepEqual(
    failedResponses,
    [],
    `Failed requests: ${failedResponses.join("; ")}`,
  );
  await context.close();
} finally {
  await browser.close();
}

console.log("Playwright UI checks passed.");
console.log("Screenshots saved to ./review-screenshots/.");
