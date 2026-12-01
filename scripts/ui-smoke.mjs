import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium } from "playwright";

const baseUrl = new URL(
  process.env.UI_BASE_URL ?? "http://localhost:4173/Tiny-Habit-Garden/",
);
const screenshotDirectory = process.env.UI_SCREENSHOT_DIR
  ? path.resolve(process.env.UI_SCREENSHOT_DIR)
  : fileURLToPath(new URL("../review-screenshots/", import.meta.url));
const errors = [];
const failedResponses = [];
const browser = await chromium.launch({ headless: true });

try {
  await mkdir(screenshotDirectory, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1100, height: 900 },
  });
  await context.addInitScript(() => {
    if (!sessionStorage.getItem("tiny-habit-garden:ui-smoke-initialized")) {
      localStorage.clear();
      sessionStorage.setItem("tiny-habit-garden:welcome-seen", "true");
      sessionStorage.setItem("tiny-habit-garden:ui-smoke-initialized", "true");
    }
  });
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

  await page.goto(route());
  await page.getByText("A new garden is ready for its first check-in.").waitFor();
  await page.goto(route("app"));
  await page.getByRole("heading", { name: "Your tiny habits" }).waitFor();
  await page.getByText("Your garden is waiting for its first plant").waitFor();
  assert.equal(await page.locator(".garden-scene").getAttribute("data-plant-count"), "0");
  assert.equal(
    await page.locator(".garden-scene").getAttribute("aria-label"),
    "Empty garden scene, ready for your first plant",
  );
  assert.equal(await page.locator(".garden-decoration-flower").count(), 0);
  await save("empty-garden-dashboard.png", true);
  await page.locator(".garden-pane").screenshot({
    path: path.join(screenshotDirectory, "garden-compact-0-plants.png"),
  });

  await page.getByRole("button", { name: "Expand task list to full screen" }).click();
  await page.getByRole("dialog").getByRole("status").waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".expanded-pane-dialog").count(), 0);
  assert.equal(
    await page.evaluate(() => document.activeElement?.getAttribute("aria-label")),
    "Expand task list to full screen",
  );

  await page.goto(route("garden"));
  await page.getByText("Your garden is waiting for its first plant").waitFor();
  assert.equal(await page.locator("#page-title").count(), 1);
  assert.equal(
    await page.locator(".garden-panel > .panel-heading h2").textContent(),
    "Garden scene",
  );
  await save("empty-garden-page.png", true);
  await page.getByRole("button", { name: "Map", exact: true }).click();
  await page.locator(".garden-map-canvas").waitFor();
  await page.waitForFunction(
    () => document.querySelector(".garden-map-canvas")?.dataset.rendered === "true",
  );
  await page.getByText("Your garden is a fresh, open space.").waitFor();
  assert.equal(await page.locator(".garden-map-plant-list li").count(), 0);
  assert.equal(
    await page.locator(".garden-map-viewport canvas").getAttribute("aria-hidden"),
    "true",
  );
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    ),
    false,
  );
  await save("garden-map-empty-desktop.png", true);
  const emptyMapViewport = page.locator(".garden-map-viewport");
  const emptyMapBounds = await emptyMapViewport.boundingBox();
  await emptyMapViewport.click({
    position: {
      x: emptyMapBounds.width * 0.48,
      y: emptyMapBounds.height * 0.66,
    },
  });
  await page.getByRole("region", { name: "An open garden plot" }).waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".garden-map-selection").waitFor({ state: "detached" });
  const initialMapZoom = Number(
    (await page.locator(".garden-map-zoom").innerText()).replace("%", ""),
  );
  await page.getByRole("button", { name: "Zoom in" }).click();
  const zoomedMapZoom = Number(
    (await page.locator(".garden-map-zoom").innerText()).replace("%", ""),
  );
  assert.ok(zoomedMapZoom > initialMapZoom, "Map zoom control should zoom in");
  await page.getByRole("button", { name: "Fit garden" }).click();
  await emptyMapViewport.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("0");
  const fittedMapZoom = Number(
    (await page.locator(".garden-map-zoom").innerText()).replace("%", ""),
  );
  await page.mouse.move(
    emptyMapBounds.x + emptyMapBounds.width / 2,
    emptyMapBounds.y + emptyMapBounds.height / 2,
  );
  await page.mouse.wheel(0, -100);
  await page.waitForFunction(
    (previousZoom) =>
      Number(
        document.querySelector(".garden-map-zoom")?.textContent?.replace("%", ""),
      ) > previousZoom,
    fittedMapZoom,
  );
  const wheelZoom = Number(
    (await page.locator(".garden-map-zoom").innerText()).replace("%", ""),
  );
  await emptyMapViewport.dblclick({
    position: {
      x: emptyMapBounds.width / 2,
      y: emptyMapBounds.height / 2,
    },
  });
  await page.waitForFunction(
    (previousZoom) =>
      Number(
        document.querySelector(".garden-map-zoom")?.textContent?.replace("%", ""),
      ) > previousZoom,
    wheelZoom,
  );
  await page.getByRole("button", { name: "Fit garden" }).click();

  await page.getByRole("button", { name: "Decorate" }).click();
  await page.getByRole("button", { name: "Place", exact: true }).click();
  await emptyMapViewport.focus();
  await page.keyboard.press("Enter");
  await page.getByText("1 of 500 decorations", { exact: false }).waitFor();
  await page.waitForFunction(() => {
    const saved = JSON.parse(
      localStorage.getItem("tiny-habit-garden:decorations:v1:guest") ?? "null",
    );
    return saved?.version === 1 && saved?.pieces?.length === 1;
  });
  await page.getByRole("button", { name: "Undo" }).click();
  await page.waitForFunction(() => {
    const saved = JSON.parse(
      localStorage.getItem("tiny-habit-garden:decorations:v1:guest") ?? "null",
    );
    return saved?.pieces?.length === 0;
  });
  await page.getByRole("button", { name: "Redo" }).click();
  await page.waitForFunction(() => {
    const saved = JSON.parse(
      localStorage.getItem("tiny-habit-garden:decorations:v1:guest") ?? "null",
    );
    return saved?.pieces?.length === 1;
  });
  await page.reload();
  await page.locator(".garden-map-canvas").waitFor();
  await page.getByRole("button", { name: "Decorate" }).click();
  await page.getByText("1 of 500 decorations", { exact: false }).waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Undo" }).isDisabled(),
    true,
    "Decoration undo history is session-only and resets after refresh",
  );
  await page.getByRole("button", { name: "Signpost", exact: true }).click();
  await emptyMapViewport.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await page.getByLabel("Signpost label").fill("Quiet corner");
  await page.getByRole("button", { name: "Save label" }).click();
  await page
    .locator("#garden-map-decoration-list li")
    .filter({ hasText: "Signpost, labelled Quiet corner" })
    .waitFor({ state: "attached" });
  await page.getByRole("button", { name: "Clear all" }).click();
  await page.keyboard.press("Escape");
  assert.equal(
    await page.locator(".garden-map-clear-dialog").evaluate((dialog) => dialog.open),
    false,
    "The clear confirmation should close with Escape",
  );
  assert.equal(
    await page.evaluate(() => document.activeElement?.textContent?.trim()),
    "Clear all",
    "Closing the clear confirmation should restore focus",
  );
  await page.getByRole("button", { name: "Clear all" }).click();
  await page.getByRole("button", { name: "Clear decorations", exact: true }).click();
  await page.waitForFunction(() => {
    const saved = JSON.parse(
      localStorage.getItem("tiny-habit-garden:decorations:v1:guest") ?? "null",
    );
    return saved?.pieces?.length === 0;
  });
  await page.getByRole("button", { name: "Undo" }).click();
  await page.waitForFunction(() => {
    const saved = JSON.parse(
      localStorage.getItem("tiny-habit-garden:decorations:v1:guest") ?? "null",
    );
    return saved?.pieces?.length === 2;
  });
  await page.getByRole("button", { name: "Done decorating" }).click();
  await page.getByRole("button", { name: "Postcard", exact: true }).click();
  await page.locator(".garden-scene").waitFor();
  await page.waitForFunction(
    () => localStorage.getItem("tiny-habit-garden:display-mode:v1") === "postcard",
  );
  await page.reload();
  await page.getByRole("button", { name: "Postcard", exact: true }).waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Postcard", exact: true }).getAttribute("aria-pressed"),
    "true",
    "Garden display preference should persist after refresh",
  );
  await page.getByRole("button", { name: "Explore garden extras" }).click();
  await page.getByRole("dialog", { name: "Garden extras" }).waitFor();
  await page.keyboard.press("Escape");
  assert.equal(
    await page.locator(".garden-extras-dialog").evaluate((dialog) => dialog.open),
    false,
  );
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

  await page.goto(route());
  assert.equal(
    await page.locator(".home-stat-card strong").nth(1).textContent(),
    "4 plants are in your garden · no check-ins this week yet.",
  );
  await page.goto(route("habits"));
  const firstHabitRow = page.locator(".habit-table tbody tr").first();
  const firstHabitCheckIn = firstHabitRow.getByRole("checkbox");
  await firstHabitCheckIn.check();
  await page.waitForFunction(() => {
    const artwork = document.querySelector(".habit-table tbody tr .plant-art");
    return (artwork?.getAttribute("alt") ?? artwork?.getAttribute("aria-label") ?? "")
      .toLowerCase()
      .includes("sprout stage");
  });
  assert.equal(
    (await firstHabitRow.locator("td").nth(2).textContent())?.trim(),
    "1 day",
  );
  assert.match(
    await firstHabitRow.locator(".habit-table-milestone").textContent(),
    /3 more completions/,
  );
  await page.goto(route());
  assert.equal(
    await page.locator(".home-stat-card strong").nth(1).textContent(),
    "4 plants are in your garden · 1 check-in this week.",
  );
  await page.goto(route("habits"));
  const updatedFirstHabitRow = page.locator(".habit-table tbody tr").first();
  await updatedFirstHabitRow.getByRole("checkbox").uncheck();
  assert.equal(
    await updatedFirstHabitRow.locator("td").first().locator(".plant-art").evaluate(
      (artwork) =>
        (
          artwork.getAttribute("alt") ??
          artwork.getAttribute("aria-label") ??
          ""
        ).toLowerCase(),
    ),
    "tulsi, seed stage plant",
  );
  await page.waitForFunction(() => {
    const stored = JSON.parse(
      localStorage.getItem("tiny-habit-garden:guest:v2") ?? "null",
    );
    return stored?.habits?.every((habit) => habit.completions.length === 0);
  });
  await page.reload();
  const reloadedRow = page.locator(".habit-table tbody tr").first();
  await reloadedRow.waitFor();
  assert.equal(await reloadedRow.getByRole("checkbox").isChecked(), false);
  assert.equal(
    await reloadedRow.locator("td").first().locator(".plant-art").evaluate(
      (artwork) =>
        (
          artwork.getAttribute("alt") ??
          artwork.getAttribute("aria-label") ??
          ""
        ).toLowerCase(),
    ),
    "tulsi, seed stage plant",
  );
  await reloadedRow.getByRole("button", { name: "Rename" }).click();
  await reloadedRow.getByLabel("Rename Drink water").fill("Water pause");
  await reloadedRow.getByRole("button", { name: "Save" }).click();
  assert.equal(await reloadedRow.locator("th[scope='row']").textContent(), "Water pause");
  page.once("dialog", (dialog) => dialog.accept());
  await reloadedRow.getByRole("button", { name: "Remove" }).click();
  assert.equal(await page.locator(".habit-table tbody tr").count(), 3);

  await page.goto(route("app"));
  await page.getByRole("button", { name: /What small habit do you want to grow/ }).click();
  await page.locator("#habit-name").waitFor();
  const minimumDateAfterToday = (days) =>
    page.evaluate((minimumDays) => {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() + minimumDays - 1);
      return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");
    }, days);
  await page.locator("#habit-difficulty").selectOption("medium");
  await page.locator("#habit-duration").selectOption("time_limited");
  assert.equal(
    await page.locator("#habit-end-date").getAttribute("min"),
    await minimumDateAfterToday(20),
  );
  await page.getByText("Medium goals need at least 20 days, counting today.").waitFor();
  await page.locator("#habit-difficulty").selectOption("hard");
  assert.equal(
    await page.locator("#habit-end-date").getAttribute("min"),
    await minimumDateAfterToday(46),
  );
  await page.getByText("Hard goals need at least 46 days, counting today.").waitFor();
  await page.locator("#habit-end-date").press("Escape");
  assert.equal(await page.locator(".habit-form").count(), 0);
  await page.locator('.garden-scene[data-plant-count="3"]').waitFor();
  assert.ok(await page.locator(".garden-decoration-flower").count() > 0);

  for (const width of [320, 360, 375, 600, 700, 768, 900, 1100, 1366]) {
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
    if (width <= 560) {
      const mobileRows = await header.evaluate((element) => {
        const brand = element.querySelector(".brand");
        const menu = element.querySelector(".site-pages-menu");
        const account = element.querySelector(".site-account-control");
        const brandName = brand.querySelector(".brand-name");
        return {
          brandMenuAligned:
            Math.abs(
              brand.getBoundingClientRect().top -
                menu.getBoundingClientRect().top,
            ) < 16,
          accountBelowBrand:
            account.getBoundingClientRect().top >
            brand.getBoundingClientRect().top,
          brandNameVisible:
            brandName.scrollWidth <= brandName.clientWidth,
        };
      });
      assert.ok(mobileRows.brandMenuAligned, `Header rows collide at ${width}px`);
      assert.ok(mobileRows.accountBelowBrand, `Account control is misplaced at ${width}px`);
      assert.ok(mobileRows.brandNameVisible, `Brand name is clipped at ${width}px`);
    } else {
      assert.ok(
        Math.max(...metrics.centers) - Math.min(...metrics.centers) < 16,
        `Header children do not share one row at ${width}px`,
      );
    }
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
  const firstFaq = page.locator(".faq-item").first();
  await firstFaq.locator("summary").click();
  assert.equal(await firstFaq.evaluate((item) => item.open), true);

  for (const width of [320, 360, 375, 600, 700, 768, 900, 1100, 1366]) {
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
    assert.equal(
      await page.locator(".garden-pane .garden-view-switch").count(),
      0,
      "The compact dashboard should keep its postcard view",
    );
  }

  for (const width of [320, 375, 600, 768]) {
    await page.setViewportSize({ width, height: 820 });
    for (const pathname of [
      "",
      "garden",
      "habits",
      "plants",
      "how-it-works",
      "about",
    ]) {
      await page.goto(route(pathname));
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      assert.equal(overflow, false, `${pathname || "home"} overflows at ${width}px`);
      if (width === 375 && ["", "garden", "habits"].includes(pathname)) {
        await save(`${pathname || "home"}-mobile-375.png`, true);
      }
      if (pathname === "garden") {
        await page.getByRole("button", { name: "Map", exact: true }).click();
        await page.locator(".garden-map-canvas").waitFor();
        await page.waitForFunction(
          () =>
            document.querySelector(".garden-map-canvas")?.dataset.rendered ===
            "true",
        );
        const mapOverflows = await page.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        );
        assert.equal(
          mapOverflows,
          false,
          `Garden map overflows at ${width}px`,
        );
        if (width === 375) await save("garden-map-mobile-375.png", true);
        await page.getByRole("button", { name: "Postcard", exact: true }).click();
      }
      if (pathname === "habits") {
        const tableOverflow = await page.locator(".habit-table-scroll").evaluate(
          (element) => element.scrollWidth > element.clientWidth,
        );
        assert.equal(
          tableOverflow,
          false,
          `Habits table scrolls horizontally at ${width}px`,
        );
      }
    }
  }

  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto(route("garden"));
    await page.locator(".full-garden-page").waitFor();
    const gardenScroll = await page.evaluate(() => {
      const scroller = document.scrollingElement;
      const mainBottom =
        document.querySelector("#page-content").getBoundingClientRect().bottom +
        scroller.scrollTop;
      window.scrollTo(0, scroller.scrollHeight);
      return {
        mainBottom,
        documentBottom: scroller.scrollHeight,
        reachedPageEnd:
          scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1,
      };
    });
    assert.ok(
      gardenScroll.mainBottom <= gardenScroll.documentBottom + 1,
      `Garden content is clipped at ${viewport.width}px`,
    );
    assert.equal(
      gardenScroll.reachedPageEnd,
      true,
      `Garden page cannot scroll to its end at ${viewport.width}px`,
    );
    await page.screenshot({
      path: path.join(
        screenshotDirectory,
        `garden-page-end-${viewport.width}x${viewport.height}.png`,
      ),
    });
  }

  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ]) {
    const seededContext = await createSeededContext(
      60,
      viewport.width,
      viewport.height,
    );
    const seededPage = await seededContext.newPage();
    watchPage(seededPage);
    await seededPage.goto(route("habits"));
    const lastHabitRow = seededPage.locator(".habit-table tbody tr").last();
    await lastHabitRow.waitFor();
    const tableScroll = await seededPage.evaluate(() => {
      const scroller = document.scrollingElement;
      const table = document.querySelector(".habit-table-scroll");
      const lastRow = document.querySelector(
        ".habit-table tbody tr:last-child",
      );
      const metrics = {
        tableHeight: table.clientHeight,
        tableContentHeight: table.scrollHeight,
        documentHeight: scroller.scrollHeight,
        lastRowBottom: lastRow.getBoundingClientRect().bottom + scroller.scrollTop,
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: document.documentElement.clientWidth,
      };
      window.scrollTo(0, scroller.scrollHeight);
      return {
        ...metrics,
        documentEndReached:
          scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1,
      };
    });
    assert.ok(
      tableScroll.tableHeight >= tableScroll.tableContentHeight,
      `Habit list needs nested vertical scrolling at ${viewport.width}px`,
    );
    assert.equal(
      tableScroll.documentWidth,
      tableScroll.viewportWidth,
      `Habit list creates page-width overflow at ${viewport.width}px`,
    );
    assert.ok(
      tableScroll.lastRowBottom <= tableScroll.documentHeight + 1,
      `Last habit row is clipped at ${viewport.width}px`,
    );
    assert.equal(
      tableScroll.documentEndReached,
      true,
      `Habits page cannot scroll to its end at ${viewport.width}px`,
    );
    await seededPage.screenshot({
      path: path.join(
        screenshotDirectory,
        `habits-page-end-${viewport.width}x${viewport.height}.png`,
      ),
    });
    await seededContext.close();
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

    await seededPage.goto(route("garden"));
    await seededPage.getByRole("button", { name: "Map", exact: true }).click();
    await seededPage.locator(".garden-map-canvas").waitFor();
    await seededPage.waitForFunction(
      () => document.querySelector(".garden-map-canvas")?.dataset.rendered === "true",
    );
    assert.equal(
      await seededPage.locator(".garden-map-plant-list li").count(),
      count,
      `Map plant list should include all ${count} active plants`,
    );
    assert.equal(
      await seededPage.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      ),
      false,
      `Garden map overflows at ${count} plants`,
    );
    await seededPage.locator(".garden-map").screenshot({
      path: path.join(screenshotDirectory, `garden-map-${count}-plants.png`),
    });

    if (count === 7) {
      await seededPage.getByRole("button", { name: "Postcard", exact: true }).click();
      await seededPage.goto(route("app"));
      await seededPage
        .getByRole("button", { name: "Expand garden to full screen" })
        .click();
      const mapDialog = seededPage.locator(".expanded-pane-dialog");
      await mapDialog.waitFor();
      await mapDialog.getByRole("button", { name: "Map", exact: true }).click();
      await mapDialog.locator(".garden-map-canvas").waitFor();
      await seededPage.waitForFunction(
        (dialog) =>
          dialog.querySelector(".garden-map-canvas")?.dataset.rendered === "true",
        await mapDialog.elementHandle(),
      );
      assert.equal(
        await mapDialog.locator(".garden-map-plant-list li").count(),
        count,
        "Expanded map should include every active plant",
      );
      await mapDialog.screenshot({
        path: path.join(screenshotDirectory, "expanded-garden-map-7-plants.png"),
      });
      await seededPage.keyboard.press("Escape");
      assert.equal(await mapDialog.count(), 0);
      assert.equal(
        await seededPage.evaluate(
          () => document.activeElement?.getAttribute("aria-label"),
        ),
        "Expand garden to full screen",
      );
      assert.equal(
        await seededPage.locator(".garden-pane .garden-view-switch").count(),
        0,
        "Map mode should not replace the compact dashboard postcard",
      );
    }

    if (count === 60) {
      await seededPage.getByRole("button", { name: "Zoom in" }).click();
      await seededPage.waitForTimeout(100);
      await seededPage.locator(".garden-map").screenshot({
        path: path.join(screenshotDirectory, "garden-map-60-plants-zoomed.png"),
      });
      const mapBounds = await seededPage.locator(".garden-map-viewport").boundingBox();
      const dragStart = {
        x: mapBounds.x + mapBounds.width * 0.55,
        y: mapBounds.y + mapBounds.height * 0.55,
      };
      const panStartedAt = Date.now();
      await seededPage.mouse.move(dragStart.x, dragStart.y);
      await seededPage.mouse.down();
      for (let step = 1; step <= 12; step += 1) {
        await seededPage.mouse.move(
          dragStart.x - step * 6,
          dragStart.y + step * 3,
        );
      }
      await seededPage.mouse.up();
      const panDuration = Date.now() - panStartedAt;
      assert.ok(
        panDuration < 3000,
        `Garden map pan took too long (${panDuration} ms)`,
      );
      console.log(
        `Garden map pan: 12 pointer updates in ${panDuration} ms.`,
      );
      await seededPage.setViewportSize({ width: 375, height: 820 });
      await seededPage.getByRole("button", { name: "Fit garden" }).click();
      assert.equal(
        await seededPage.evaluate(
          () =>
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth,
        ),
        false,
        "Mobile garden map should not create horizontal scrolling",
      );
      await seededPage.locator(".garden-map").screenshot({
        path: path.join(screenshotDirectory, "garden-map-60-plants-mobile.png"),
      });
      await seededPage.getByRole("button", { name: "Postcard", exact: true }).click();
      await seededPage.goto(route("app"));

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
        if (viewport.width === 1366) {
          await seededPage.keyboard.press("Escape");
          assert.equal(await dialog.count(), 0);
        } else {
          await dialog.getByRole("button", { name: "Close" }).click();
        }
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
  await galleryPage.getByLabel("Filter by difficulty").selectOption("hard");
  assert.equal(await galleryPage.locator(".plant-gallery-detail").count(), 4);
  await galleryPage.getByLabel("Filter by difficulty").selectOption("all");
  assert.equal(await galleryPage.locator(".plant-gallery-detail").count(), 13);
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

  const mapFallbackContext = await browser.newContext({
    viewport: { width: 1100, height: 900 },
  });
  const mapFallbackPage = await mapFallbackContext.newPage();
  await mapFallbackPage.addInitScript(() => {
    localStorage.setItem("tiny-habit-garden:display-mode:v1", "map");
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === "2d") return null;
      return originalGetContext.call(this, type, ...args);
    };
  });
  await mapFallbackPage.goto(route("garden"));
  await mapFallbackPage.getByRole("alert").waitFor();
  await mapFallbackPage.getByText("Your saved garden is safe.").waitFor();
  await mapFallbackPage
    .getByRole("button", { name: "Show postcard garden" })
    .click();
  await mapFallbackPage.locator(".garden-scene").waitFor();
  assert.equal(await mapFallbackPage.locator(".garden-map-viewport").count(), 0);
  await mapFallbackContext.close();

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
console.log(`Screenshots saved to ${screenshotDirectory}.`);
