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
  const watchPage = (target) => {
    target.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    target.on("pageerror", (error) => errors.push(error.message));
    target.on("response", (response) => {
      if (response.status() >= 400) {
        failedResponses.push(`${response.status()} ${response.url()}`);
      }
    });
  };
  const createSeededContext = async (count, width, height) => {
    const seededContext = await browser.newContext({
      viewport: { width, height },
    });
    await seededContext.addInitScript((habitCount) => {
      localStorage.clear();
      const now = new Date();
      const today = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
      ].join("-");
      const habits = Array.from({ length: habitCount }, (_, index) => ({
        id: `layout-habit-${index}`,
        name: `Garden plant ${index + 1}`,
        createdAt: now.toISOString(),
        completions: [],
        kind: "habit",
        dailyAmount: 10,
        slotIndex: index,
        archivedAt: null,
        growthTotal: 0,
        difficulty: "easy",
        durationType: "ongoing",
        startDate: today,
        endDate: null,
        plantSpecies: "tulsi",
        status: "active",
        goalText: null,
        goalNote: null,
        goalOutcome: null,
        goalOutcomeNote: null,
        completionNotes: {},
      }));
      localStorage.setItem(
        "tiny-habit-garden:guest:v2",
        JSON.stringify({
          habits,
          growthTotals: Object.fromEntries(
            habits.map((habit) => [habit.id, 0]),
          ),
        }),
      );
    }, count);
    return seededContext;
  };

  await page.goto(route("app"));
  await page.getByRole("heading", { name: "Your tiny habits" }).waitFor();
  await page.getByText("Your garden is waiting for its first plant").waitFor();
  assert.equal(await page.locator(".garden-scene").getAttribute("data-plant-count"), "0");
  assert.equal(await page.locator(".garden-decoration-flower").count(), 0);
  await save("empty-garden-dashboard.png", true);
  await page.locator(".garden-pane").screenshot({
    path: path.join(screenshotDirectory, "garden-compact-0-plants.png"),
  });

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

  for (const count of [7, 60]) {
    const seededContext = await createSeededContext(count, 1366, 900);
    const seededPage = await seededContext.newPage();
    watchPage(seededPage);
    await seededPage.goto(route("app"));
    const scene = seededPage.locator(
      `.garden-scene[data-plant-count="${count}"]`,
    );
    await scene.waitFor();
    await seededPage.waitForFunction(
      (expectedCount) => {
        const element = document.querySelector(".garden-scene");
        return (
          element?.getAttribute("data-plant-count") ===
            String(expectedCount) &&
          element?.getAttribute("data-layout-ready") === "true"
        );
      },
      count,
    );
    const positionCheck = await scene.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      const horizon = bounds.top + bounds.height * 0.38;
      const positions = [
        ...element.querySelectorAll(".garden-plant, .garden-decoration"),
      ].map((item) => item.getBoundingClientRect().top);
      return {
        horizon,
        positions,
      };
    });
    assert.ok(
      positionCheck.positions.every((top) => top > positionCheck.horizon),
      `Plants or ground scenery crossed the horizon with ${count} plants`,
    );
    await seededPage.locator(".garden-pane").screenshot({
      path: path.join(screenshotDirectory, `garden-compact-${count}-plants.png`),
    });

    if (count === 60) {
      for (const viewport of [
        { width: 1366, height: 650 },
        { width: 1920, height: 1080 },
      ]) {
        await seededPage.setViewportSize(viewport);
        await seededPage.getByRole("button", {
          name: "Expand garden to full screen",
        }).click();
        const dialog = seededPage.locator(".expanded-pane-dialog");
        await dialog.waitFor();
        const expandedScene = dialog.locator(".garden-scene");
        await expandedScene.waitFor();
        const expandedPositions = await expandedScene.evaluate((element) => {
          const bounds = element.getBoundingClientRect();
          const horizon = bounds.top + bounds.height * 0.38;
          return [
            ...element.querySelectorAll(".garden-plant, .garden-decoration"),
          ].map((item) => item.getBoundingClientRect().top - horizon);
        });
        assert.ok(
          expandedPositions.every((offset) => offset > 0),
          `Expanded garden crossed the horizon at ${viewport.width}x${viewport.height}`,
        );
        await dialog.screenshot({
          path: path.join(
            screenshotDirectory,
            `expanded-garden-${viewport.width}x${viewport.height}.png`,
          ),
        });
        await dialog.getByRole("button", { name: "Close" }).click();
      }
    }
    await seededContext.close();
  }

  const galleryContext = await browser.newContext({
    viewport: { width: 1200, height: 900 },
  });
  const galleryPage = await galleryContext.newPage();
  watchPage(galleryPage);
  await galleryPage.goto(route("plants"));
  await galleryPage.locator(".plant-gallery-full").waitFor();
  await galleryPage.screenshot({
    path: path.join(screenshotDirectory, "plant-gallery.png"),
    fullPage: true,
  });
  const photoPaths = [
    "tulsi",
    "marigold",
    "succulent",
    "daisy",
    "chilli-plant",
    "rose-bush",
    "hibiscus",
    "jasmine",
    "lemon-tree",
    "mango",
    "neem",
    "banyan",
    "coconut-palm",
  ];
  const loadedPhotos = await galleryPage.evaluate(
    async ({ basePath, names }) =>
      Promise.all(
        names.map(
          (name) =>
            new Promise((resolve) => {
              const image = new Image();
              image.onload = () =>
                resolve({
                  name,
                  loaded: true,
                  width: image.naturalWidth,
                  height: image.naturalHeight,
                });
              image.onerror = () => resolve({ name, loaded: false });
              image.src = `${basePath}plants/photos/${name}.webp`;
            }),
        ),
      ),
    { basePath: baseUrl.pathname, names: photoPaths },
  );
  assert.ok(
    loadedPhotos.every((photo) => photo.loaded && photo.width > 0),
    "Every local plant photo should load under the static base path",
  );

  const previewCases = [
    { species: "Tulsi", commonName: "Tulsi", difficulty: "easy" },
    { species: "Rose bush", commonName: "Rose", difficulty: "medium" },
    { species: "Mango", commonName: "Mango", difficulty: "hard" },
  ];
  for (const preview of previewCases) {
    await galleryPage
      .getByRole("button", {
        name: `Preview ${preview.species} growth stages`,
      })
      .click();
    const plantDialog = galleryPage.getByRole("dialog");
    await plantDialog
      .getByRole("heading", { name: preview.commonName })
      .waitFor();
    assert.equal(
      await plantDialog.locator(".plant-preview-difficulty span").textContent(),
      preview.difficulty,
    );
    await plantDialog.getByRole("heading", { name: "Did you know?" }).waitFor();
    await plantDialog.getByRole("heading", { name: "Care and growing" }).waitFor();
    await plantDialog.getByRole("heading", { name: "Growth stages" }).waitFor();
    assert.ok((await plantDialog.locator(".plant-preview-stages article").count()) >= 4);
    const image = plantDialog.locator(".plant-preview-photo img");
    await image.waitFor();
    await image.evaluate((element) => element.decode());
    assert.ok(
      await image.evaluate(
        (element) =>
          element.complete &&
          element.naturalWidth > 0 &&
          element.loading === "lazy" &&
          element.alt.length > 0,
      ),
    );
    await plantDialog.screenshot({
      path: path.join(
        screenshotDirectory,
        `plant-preview-${preview.difficulty}.png`,
      ),
    });
    await galleryPage.keyboard.press("Escape");
  }

  const tulsiTrigger = galleryPage.getByRole("button", {
    name: "Preview Tulsi growth stages",
  });
  await tulsiTrigger.click();
  let previewDialog = galleryPage.getByRole("dialog");
  await previewDialog.getByRole("heading", { name: "Tulsi" }).waitFor();
  assert.equal(await previewDialog.getAttribute("aria-labelledby"), "plant-preview-title");
  assert.equal(await previewDialog.getAttribute("aria-describedby"), "plant-preview-description");
  await previewDialog.getByRole("button", { name: "Next plant: Marigold" }).click();
  await previewDialog.getByRole("heading", { name: "Marigold" }).waitFor();
  await galleryPage.keyboard.press("ArrowRight");
  await previewDialog.getByRole("heading", { name: "Succulent" }).waitFor();
  await galleryPage.keyboard.press("ArrowLeft");
  await previewDialog.getByRole("heading", { name: "Marigold" }).waitFor();
  await galleryPage.keyboard.press("Escape");
  assert.equal(
    await galleryPage.evaluate(
      () => document.activeElement?.getAttribute("aria-label"),
    ),
    "Preview Tulsi growth stages",
  );
  await galleryContext.close();

  const fallbackContext = await browser.newContext({
    viewport: { width: 1100, height: 900 },
  });
  const fallbackPage = await fallbackContext.newPage();
  await fallbackPage.route("**/plants/photos/tulsi.webp", (route) =>
    route.fulfill({ status: 404, body: "not found" }),
  );
  await fallbackPage.goto(route("plants"));
  await fallbackPage
    .getByRole("button", { name: "Preview Tulsi growth stages" })
    .click();
  await fallbackPage.locator(".plant-preview-photo-fallback").waitFor();
  assert.equal(await fallbackPage.locator(".plant-preview-photo img").count(), 0);
  await fallbackContext.close();
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(baseUrl.href);
  await page.reload();
  const waitForRoute = async (pathname) => {
    await page.waitForFunction(
      (hash) => window.location.hash === hash,
      `#/${pathname.replace(/^\/+/, "")}`,
    );
    await page.locator("#page-title").waitFor();
  };
  const waitForVisiblePage = async () => {
    await page.waitForFunction(() => {
      const content = document.querySelector("#page-content");
      const overlay = document.querySelector(".garden-transition-overlay");
      return (
        content &&
        Number(getComputedStyle(content).opacity) >= 0.99 &&
        getComputedStyle(content).transform === "none" &&
        !content.hasAttribute("data-transition-active") &&
        overlay &&
        getComputedStyle(overlay).display === "none"
      );
    });
  };
  const mainNavigationLink = (name) =>
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name, exact: true });

  await page.getByRole("link", { name: "Quick Dashboard", exact: true }).first().click();
  await waitForRoute("app");
  await page.waitForTimeout(120);
  await save("page-transition-midway.png");
  await page.getByRole("heading", { name: "Your tiny habits" }).waitFor();
  await page.locator(".dashboard-pages-menu > summary").click();
  await mainNavigationLink("Garden").click();
  await waitForRoute("garden");
  await mainNavigationLink("Habits").click();
  await waitForRoute("habits");
  await mainNavigationLink("Plants").click();
  await waitForRoute("plants");
  await mainNavigationLink("How it works").click();
  await waitForRoute("how-it-works");
  await waitForVisiblePage();

  await page.goto(baseUrl.href);
  await page.reload();
  const tabToText = async (text, direction = "Tab") => {
    for (let index = 0; index < 32; index += 1) {
      await page.keyboard.press(direction);
      const activeText = await page.evaluate(() =>
        (document.activeElement?.textContent ?? "")
          .replace(/\s+/g, " ")
          .trim(),
      );
      if (activeText === text) return;
    }
    throw new Error(`Could not reach "${text}" by keyboard.`);
  };
  await tabToText("Quick Dashboard");
  await page.keyboard.press("Enter");
  await waitForRoute("app");
  await tabToText("Pages", "Shift+Tab");
  await page.keyboard.press("Enter");
  await tabToText("Garden");
  await page.keyboard.press("Enter");
  await waitForRoute("garden");
  await tabToText("Habits", "Shift+Tab");
  await page.keyboard.press("Enter");
  await waitForRoute("habits");
  await tabToText("Plants", "Shift+Tab");
  await page.keyboard.press("Enter");
  await waitForRoute("plants");
  await tabToText("How it works", "Shift+Tab");
  await page.keyboard.press("Enter");
  await waitForRoute("how-it-works");
  await waitForVisiblePage();

  await page.addInitScript(() => {
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: undefined,
    });
  });
  await page.goto(baseUrl.href);
  await page.reload();
  await page.getByRole("link", { name: "Quick Dashboard", exact: true }).first().click();
  await waitForRoute("app");
  await page.waitForFunction(() =>
    document
      .querySelector("#page-content")
      ?.hasAttribute("data-transition-fallback"),
  );
  await waitForVisiblePage();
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
