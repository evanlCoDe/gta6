import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";

const url = process.env.PLATFORM_TEST_URL ?? "http://127.0.0.1:3000/";
const baseOptions = { viewport: { width: 1440, height: 900 } };

async function browserPage(context, options = baseOptions, init) {
  const browser = await chromium.launch({ channel: process.env.PLATFORM_TEST_CHANNEL ?? "chrome" });
  context.after(() => browser.close());
  const page = await browser.newPage(options);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  context.after(() => assert.deepEqual(errors, []));
  if (init) await page.addInitScript(init);
  await page.goto(url);
  return page;
}

function tile(page, title) {
  return page.getByRole("region", { name: "Game selection" }).getByRole("button", { name: title, exact: true });
}

async function welcome(page) {
  await page.getByRole("heading", { name: "Welcome", exact: true }).waitFor();
  assert.equal(await tile(page, "Welcome").getAttribute("aria-pressed"), "true");
}

test("startup rotates platform inspirations in order and keeps the prefix stationary", async (context) => {
  const page = await browserPage(context, baseOptions, () => { Math.random = () => 0.99; });
  const prefix = page.locator("#startup-heading > span").first();
  await prefix.waitFor();
  const originalPosition = await prefix.boundingBox();
  const prefixText = await prefix.innerText();
  const labels = ["PlayStation® Network", "Steam®", "Epic Games®", "Roblox®", "Xbox® Network", "PlayStation® Network"];
  for (const label of labels) {
    const heading = page.getByRole("heading", { name: `${prefixText} ${label}`, exact: true });
    await heading.waitFor({ timeout: 2500 });
    assert.deepEqual(await prefix.boundingBox(), originalPosition);
  }

  assert.equal(await page.getByText("Interface inspiration", { exact: true }).count(), 0);
  if (new URL(url).protocol === "http:") {
    assert.equal(await page.getByText("Secure Connection", { exact: true }).count(), 0);
  }
  await welcome(page);
  assert.equal(await prefix.count(), 0);
});

test("Welcome dashboard includes a card for every game", async (context) => {
  const page = await browserPage(context);
  await welcome(page);
  for (const title of [
    "GTA 6 Free Trial",
    "Among Us",
    "Minecraft",
    "Escape Room: The Lost Archive",
    "Mountain Drift",
    "Metro Rush",
    "Smash Hit",
    "Fall Guys",
    "Crossy Road",
  ]) {
    const card = page.getByRole("article").filter({
      has: page.getByRole("heading", { name: title, exact: true }),
    });
    await card.waitFor();
    await card.getByRole("button", { name: "View game", exact: true }).waitFor();
  }

  const amongUsCard = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "Among Us", exact: true }),
  });
  const badge = amongUsCard.locator("[data-multiplayer-indicator]");
  await badge.waitFor({ state: "visible" });
  const geometry = await badge.evaluate((element) => {
    const card = element.closest("article");
    const cardBox = card.getBoundingClientRect();
    const badgeBox = element.getBoundingClientRect();
    const overlapsNeighbor = Array.from(card.parentElement.children).some((neighbor) => {
      if (neighbor === card) return false;
      const neighborBox = neighbor.getBoundingClientRect();
      return badgeBox.left < neighborBox.right &&
        badgeBox.right > neighborBox.left &&
        badgeBox.top < neighborBox.bottom &&
        badgeBox.bottom > neighborBox.top;
    });
    return {
      overlap: (cardBox.top - badgeBox.top) / badgeBox.height,
      cornerOverlap: (badgeBox.right - cardBox.right) / badgeBox.width,
      overlapsNeighbor,
      overflow: getComputedStyle(card).overflow,
    };
  });
  assert.ok(geometry.overlap >= 0.1 && geometry.overlap <= 0.3);
  assert.ok(geometry.cornerOverlap > 0.1 && geometry.cornerOverlap <= 0.25);
  assert.equal(geometry.overlapsNeighbor, false);
  assert.equal(geometry.overflow, "visible");
  for (const title of [
    "GTA 6 Free Trial",
    "Escape Room: The Lost Archive",
    "Mountain Drift",
    "Metro Rush",
    "Smash Hit",
    "Fall Guys",
    "Crossy Road",
    "Minecraft",
  ]) {
    const card = page.getByRole("article").filter({
      has: page.getByRole("heading", { name: title, exact: true }),
    });
    assert.equal(await card.locator("[data-multiplayer-indicator]").count(), 0, `${title} has no multiplayer badge`);
  }
});

test("game tabs and welcome cards follow the requested order", async (context) => {
  const page = await browserPage(context);
  await welcome(page);
  const expected = [
    "GTA 6 Free Trial",
    "Among Us",
    "Minecraft",
    "Escape Room: The Lost Archive",
    "Mountain Drift",
    "Metro Rush",
    "Smash Hit",
    "Fall Guys",
    "Crossy Road",
  ];
  const tabs = await page.getByRole("region", { name: "Game selection" })
    .getByRole("button")
    .allTextContents();
  assert.deepEqual(tabs.map((title) => title.trim()).filter((title) => expected.includes(title)), expected);
  const cards = (await page.locator("article h2").allTextContents())
    .map((title) => title.trim())
    .filter((title) => expected.includes(title));
  assert.deepEqual(cards, expected);
});

test("game editions appear on separate lines", async (context) => {
  const page = await browserPage(context);
  await welcome(page);
  const closeNotice = page.getByRole("button", { name: "Close notification" });
  if (await closeNotice.isVisible()) await closeNotice.click();
  const region = page.getByRole("region", { name: "Game selection" });

  for (const [title, edition] of [
    ["Smash Hit", "Smash Hit (Browser Edition)"],
    ["Minecraft", "Minecraft (Browser Edition)"],
    ["Fall Guys", "Fall Guys (Browser Edition)"],
    ["Crossy Road", "Crossy Road (Browser Edition)"],
  ]) {
    await region.getByRole("button", { name: title, exact: true }).click();
    const description = page.getByRole("region", { name: title }).locator("p").nth(1);
    await description.waitFor();
    assert.equal(await description.locator("br").count(), 1);
    assert.ok((await description.innerText()).startsWith(`${edition}\n`));
  }
});

test("Fall Guys shows its media and reaches the supplied game through its loader", async (context) => {
  const page = await browserPage(context);
  await welcome(page);
  const closeNotice = page.getByRole("button", { name: "Close notification" });
  if (await closeNotice.isVisible()) await closeNotice.click();
  await tile(page, "Fall Guys").click();

  await page.getByRole("button", { name: "Media", exact: true }).click();
  assert.equal(await page.getByRole("button", { name: /^Open screenshot \d+:/ }).count(), 6);

  await page.getByRole("button", { name: "Games", exact: true }).click();
  const gamePanel = page.getByRole("region", { name: "Fall Guys", exact: true });
  await gamePanel.getByRole("button", { name: "Play", exact: true }).click();

  const loader = page.frameLocator('iframe[title="Fall Guys gameplay"]');
  await loader.locator("#ready").waitFor({ state: "visible", timeout: 25000 });
  await loader.locator("#ready").click();
  await loader.frameLocator('iframe[title="Fall Guys game"]').locator("#play").waitFor();
});

test("standalone game logos share rounded corners", async (context) => {
  const page = await browserPage(context);
  await welcome(page);
  const closeNotice = page.getByRole("button", { name: "Close notification" });
  if (await closeNotice.isVisible()) await closeNotice.click();

  const logos = ["Mountain Drift", "Metro Rush", "Smash Hit", "Fall Guys", "Crossy Road"];
  const radii = [];
  for (const title of logos) {
    await tile(page, title).click();
    const logo = page.getByRole("region", { name: title, exact: true })
      .locator('div[aria-hidden="true"]').first();
    await logo.waitFor({ state: "visible" });
    const radius = await logo.evaluate((element) => getComputedStyle(element).borderTopLeftRadius);
    assert.ok(Number.parseFloat(radius) > 0, `${title} has rounded artwork`);
    radii.push(radius);
  }
  assert.equal(new Set(radii).size, 1);
});

test("Crossy Road starts the supplied browser game", async (context) => {
  const page = await browserPage(context);
  await welcome(page);
  const closeNotice = page.getByRole("button", { name: "Close notification" });
  if (await closeNotice.isVisible()) await closeNotice.click();
  await tile(page, "Crossy Road").click();

  const gamePanel = page.getByRole("region", { name: "Crossy Road", exact: true });
  const cover = gamePanel.locator('div[aria-hidden="true"]').first();
  assert.ok((await cover.evaluate((element) => getComputedStyle(element).backgroundImage))
    .includes("/assets/crossy-road/logo.png"));

  await page.getByRole("button", { name: "Media", exact: true }).click();
  await page.getByRole("navigation", { name: "Game media" })
    .getByRole("button", { name: "Crossy Road", exact: true }).click();
  const screenshots = page.locator('button[aria-label^="Open screenshot"]');
  assert.equal(await screenshots.count(), 6);
  const imageWidths = await screenshots.locator("img").evaluateAll(async (images) =>
    Promise.all(images.map(async (image) => {
      await image.decode();
      return image.naturalWidth;
    }))
  );
  assert.ok(imageWidths.every((width) => width > 0));
  await page.getByRole("button", { name: "Games", exact: true }).click();

  await gamePanel.getByRole("button", { name: "Play", exact: true }).click();
  const game = page.frameLocator('iframe[title="Crossy Road gameplay"]');
  await game.locator("#progress").waitFor();
  const playPrompt = game.locator("#play-prompt");
  assert.equal(await playPrompt.isVisible(), false);
  await game.locator("body").evaluate(() => window.crossyLoading.complete());
  await playPrompt.waitFor({ state: "visible" });
  const promptPosition = await playPrompt.evaluate((element) => {
    const prompt = element.getBoundingClientRect();
    const screen = document.querySelector(".screen").getBoundingClientRect();
    return {
      text: element.textContent.trim(),
      rightOffset: screen.right - prompt.right,
      bottomOffset: screen.bottom - prompt.bottom,
      screenWidth: screen.width,
    };
  });
  assert.match(promptPosition.text, /Press Enter to play/);
  assert.ok(promptPosition.rightOffset >= 0 && promptPosition.rightOffset < promptPosition.screenWidth * 0.05);
  assert.ok(promptPosition.bottomOffset >= 0 && promptPosition.bottomOffset < promptPosition.screenWidth * 0.05);
  await playPrompt.press("Enter");
  await game.locator("#world").waitFor();
  assert.equal(await game.locator(".footer").count(), 0);
  assert.equal(
    await game.locator("body").evaluate(() => globalThis.__crossyState().state),
    "run",
  );
});

test("only the Among Us carousel tile shows a responsive multiplayer indicator", async (context) => {
  const page = await browserPage(context);
  await welcome(page);
  const closeNotice = page.getByRole("button", { name: "Close notification" });
  if (await closeNotice.isVisible()) await closeNotice.click();
  const amongUs = tile(page, "Among Us");
  const indicator = amongUs.locator("[data-multiplayer-indicator]");
  await indicator.waitFor({ state: "visible" });

  for (const title of [
    "Welcome",
    "GTA 6 Free Trial",
    "Mountain Drift",
    "Metro Rush",
    "Minecraft",
    "Escape Room: The Lost Archive",
    "Smash Hit",
    "Fall Guys",
    "Crossy Road",
    "Game Library",
  ]) {
    assert.equal(await tile(page, title).locator("[data-multiplayer-indicator]").count(), 0, `${title} has no multiplayer badge`);
  }
  assert.equal(
    await indicator.locator("img").getAttribute("src"),
    `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/assets/among-us-multiplayer-icon.png`,
  );

  await tile(page, "Game Library").click();
  const amongUsCard = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "Among Us", exact: true }),
  });
  await amongUsCard.getByRole("button", { name: "Add favorite" }).click();
  await amongUs.click();
  const favorite = amongUs.locator("svg[class*='tileFavorite']");
  await favorite.waitFor({ state: "visible" });
  assert.equal(await favorite.evaluate((heart) => {
    const badge = heart.parentElement.querySelector("[data-multiplayer-indicator]");
    return heart.getBoundingClientRect().right <= badge.getBoundingClientRect().left;
  }), true);

  const measure = () => indicator.evaluate((element) => {
    const tile = element.closest("[data-platform-tile]");
    const tileBox = tile.getBoundingClientRect();
    const badgeBox = element.getBoundingClientRect();
    const railBox = tile.parentElement.getBoundingClientRect();
    const nextTileBox = tile.nextElementSibling?.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      tileWidth: tileBox.width,
      width: badgeBox.width,
      height: badgeBox.height,
      topInset: badgeBox.top - tileBox.top,
      railTopInset: badgeBox.top - railBox.top,
      rightInset: tileBox.right - badgeBox.right,
      nextTileGap: nextTileBox ? nextTileBox.left - badgeBox.right : null,
      position: style.position,
      pointerEvents: style.pointerEvents,
    };
  });

  const desktop = await measure();
  assert.equal(desktop.position, "relative");
  assert.equal(desktop.pointerEvents, "none");
  assert.ok(Math.abs(desktop.width - desktop.height) < 1);
  assert.ok(desktop.width / desktop.tileWidth > 0.3 && desktop.width / desktop.tileWidth < 0.4);
  assert.ok(desktop.topInset < 0);
  assert.ok(-desktop.topInset / desktop.height >= 0.1 && -desktop.topInset / desktop.height <= 0.3);
  assert.ok(desktop.railTopInset >= 0);
  assert.ok(desktop.rightInset < 0);
  assert.ok(desktop.nextTileGap >= 0);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await measure();
  assert.ok(mobile.width < desktop.width);
  assert.ok(mobile.width / mobile.tileWidth > 0.3 && mobile.width / mobile.tileWidth < 0.4);
  assert.ok(mobile.topInset < 0);
  assert.ok(-mobile.topInset / mobile.height >= 0.1 && -mobile.topInset / mobile.height <= 0.3);
  assert.ok(mobile.railTopInset >= 0);
  assert.ok(mobile.rightInset < 0);
  assert.ok(mobile.nextTileGap >= 0);
});

test("platform navigation, search, settings, library and media keep one top-level URL", async (context) => {
  const page = await browserPage(context);
  await welcome(page);
  assert.equal(await page.locator("iframe").count(), 0);
  const initialUrl = page.url();
  let navigations = 0;
  page.on("framenavigated", (frame) => { if (frame === page.mainFrame()) navigations++; });
  await tile(page, "Welcome").focus();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("region", { name: "GTA 6 Free Trial home screen" }).getByRole("button", { name: "Play", exact: true }).waitFor();
  assert.equal(await tile(page, "GTA 6 Free Trial").getAttribute("aria-pressed"), "true");
  await page.keyboard.press("ArrowRight");
  await page.getByRole("heading", { name: "Among Us", exact: true }).waitFor();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("heading", { name: "Minecraft", exact: true }).waitFor();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("heading", { name: "Escape Room: The Lost Archive", exact: true }).waitFor();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("heading", { name: "Mountain Drift", exact: true }).waitFor();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("heading", { name: "Metro Rush", exact: true }).waitFor();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("heading", { name: "Smash Hit", exact: true }).waitFor();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("heading", { name: "Fall Guys", exact: true }).waitFor();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("heading", { name: "Crossy Road", exact: true }).waitFor();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("heading", { name: "Game library", exact: true }).waitFor();
  const gtaCard = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "GTA 6 Free Trial", exact: true }) });
  await gtaCard.getByRole("button", { name: "Add favorite" }).click();
  await page.getByRole("combobox", { name: "Filter library" }).selectOption("favorites");
  await page.getByRole("button", { name: "Remove favorite" }).waitFor();
  await page.getByRole("textbox", { name: "Search library" }).fill("unknown");
  await page.getByText("No games match this view.").waitFor();
  await page.getByRole("button", { name: "Search games" }).click();
  const search = page.getByRole("textbox", { name: "Search your games" });
  await search.fill("GTA");
  await search.press("ArrowDown");
  await page.keyboard.press("Enter");
  assert.equal(await tile(page, "GTA 6 Free Trial").getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("combobox", { name: "Animations" }).selectOption("reduce");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Media", exact: true }).click();
  await page.getByRole("heading", { name: "GTA 6 Free Trial", exact: true }).waitFor();
  await page.getByRole("button", { name: /Open screenshot 1/ }).waitFor();

  await page.evaluate(() => {
    for (const id of ["welcome", "gta6-free-trial", "library", "welcome"]) {
      document.querySelector(`[data-tile="${id}"]`).click();
    }
  });
  await welcome(page);
  assert.equal(await page.locator("[data-active] img[src*='console-jason']").count(), 0);
  assert.match(await page.locator("header time").first().innerText(), /\d/);
  assert.equal(page.url(), initialUrl);
  assert.equal(navigations, 0);
  assert.equal(page.context().pages().length, 1);
});

test("full HOT badge overlaps the card at phone size and the layout fits", async (context) => {
  const page = await browserPage(context, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await welcome(page);
  const card = page.locator("article").filter({ has: page.getByText("FEATURED GAME", { exact: true }) });
  const geometry = await card.evaluate((element) => {
    const cardBox = element.getBoundingClientRect();
    const badge = element.querySelector("[class*='featureBadge']");
    const box = badge.getBoundingClientRect();
    return {
      overlap: (cardBox.top - box.top) / box.height,
      width: box.width,
      overflow: getComputedStyle(element).overflow,
      fits: document.documentElement.scrollWidth <= window.innerWidth,
    };
  });
  assert.ok(geometry.overlap >= 0.4 && geometry.overlap <= 0.65);
  assert.ok(geometry.width >= 72 && geometry.width <= 92);
  assert.equal(geometry.overflow, "visible");
  assert.ok(geometry.fits);
});

test("Play has no time limit and Home returns to the game selection", async (context) => {
  const page = await browserPage(context);
  await welcome(page);
  const initialUrl = page.url();
  await tile(page, "GTA 6 Free Trial").click();
  const gameHome = page.getByRole("region", { name: "GTA 6 Free Trial home screen" });
  assert.ok(await gameHome.getByText(/Pre-Installed/i).count());
  assert.equal(await gameHome.getByText(/5 Hour/i).count(), 0);
  const play = gameHome.getByRole("button", { name: "Play", exact: true });
  const session = page.locator("iframe[title='GTA 6 Free Trial gameplay']");
  const runtime = session.contentFrame();

  async function launch() {
    await play.click();
    const compatibility = page.getByRole("dialog", { name: "GAME COMPATIBILITY" });
    await compatibility.getByRole("button", { name: "Continue", exact: true }).click();
    await runtime.getByRole("button", { name: "Home", exact: true }).waitFor();
    assert.equal(await session.count(), 1);
    assert.equal(page.url(), initialUrl);
  }

  await launch();
  assert.equal(await runtime.getByLabel("Free Trial Time Remaining").count(), 0);
  assert.equal(await page.evaluate(() => "__gtgtaFreeTrial" in window), false);
  assert.equal(await runtime.getByRole("dialog", { name: "Free Trial Ended" }).count(), 0);
  await runtime.locator("#game").waitFor();
  await runtime.getByRole("button", { name: "Home", exact: true }).click();
  await session.waitFor({ state: "detached" });
  assert.equal(await tile(page, "GTA 6 Free Trial").getAttribute("aria-pressed"), "true");
  assert.equal(page.url(), initialUrl);
});

test("Palmera Bay opens in a new tab without loading the local GTA mini-game", async (context) => {
  const page = await browserPage(context);
  await welcome(page);
  await tile(page, "GTA 6 Free Trial").click();
  await page.getByRole("region", { name: "GTA 6 Free Trial home screen" })
    .getByRole("button", { name: "Play", exact: true }).click();
  await page.getByRole("dialog", { name: "GAME COMPATIBILITY" })
    .getByRole("button", { name: "Continue", exact: true }).click();

  const session = page.locator("iframe[title='GTA 6 Free Trial gameplay']");
  const runtime = session.contentFrame();
  await runtime.locator("#game").waitFor();
  assert.equal(await runtime.getByLabel("Free Trial Time Remaining").count(), 0);
  assert.equal(await page.evaluate(() => "__gtgtaFreeTrial" in window), false);
  await runtime.getByRole("button", { name: "Home", exact: true }).waitFor();
  assert.equal(await runtime.locator("#stillwater, iframe").count(), 0);

  await runtime.locator("html").evaluate(() => {
    clearTimeout(loadingTimer);
    scene = "loading";
    downloadReady = true;
    launchReady = true;
    launchProgress = 100;
    returningFromIntro = true;
    downloadHud.setAttribute("data-resuming", "");
    downloadHud.setAttribute("data-complete", "");
    const start = downloadHud.querySelector(".download-start");
    start.hidden = false;
    start.querySelector(".button-label").textContent = "Continue";
  });
  const popupPromise = page.waitForEvent("popup");
  await runtime.locator(".download-start").click();
  const popup = await popupPromise;
  await popup.waitForURL("https://palmerabay.blametheprompt.com/stage-4/");
  assert.equal(await popup.evaluate(() => window.opener), null);
  assert.equal(await runtime.locator("#download-detail").innerText(), "GTA 6 Free Trial has been opened.");
});

test("a blocked Palmera Bay tab shows the existing retry message", async (context) => {
  const page = await browserPage(context);
  await page.goto(new URL("play/", page.url()).href);
  await page.locator("#game").waitFor();
  await page.evaluate(() => {
    clearTimeout(loadingTimer);
    scene = "loading";
    downloadReady = true;
    launchReady = true;
    launchProgress = 100;
    returningFromIntro = true;
    downloadHud.setAttribute("data-resuming", "");
    downloadHud.setAttribute("data-complete", "");
    downloadHud.querySelector(".download-start").hidden = false;
    window.open = () => null;
  });
  await page.locator(".download-start").click();
  await page.locator("#download-detail").getByText("Your browser blocked the new tab.", { exact: false }).waitFor();
  assert.equal((await page.locator(".download-start .button-label").innerText()).toLowerCase(), "retry");
});

test("Mountain Drift loads the supplied game, exposes its media, and returns to its tab", async (context) => {
  const page = await browserPage(context);
  await welcome(page);
  const home = page.url();
  await tile(page, "Mountain Drift").click();
  await page.getByRole("button", { name: "Media", exact: true }).click();
  await page.getByRole("heading", { name: "Mountain Drift", exact: true }).waitFor();
  await page.getByText("JDM: Japanese Drift Master reference images").waitFor();
  await page.getByRole("button", { name: /Open screenshot 1:/ }).click();
  await page.getByRole("dialog", { name: "Screenshot viewer" }).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Games", exact: true }).click();

  await page.getByRole("region", { name: "Mountain Drift", exact: true }).getByRole("button", { name: "Play", exact: true }).click();
  const session = page.locator("iframe[title='Mountain Drift gameplay']");
  const runtime = session.contentFrame();
  await runtime.getByText("Loading Mountain Drift", { exact: true }).waitFor();
  await runtime.getByRole("link", { name: /Enter.*to play/ }).click({ timeout: 12000 });
  const start = runtime.locator("#start");
  await start.click();
  const canvas = runtime.locator("#view");
  await canvas.waitFor();
  await page.keyboard.down("w");
  try {
    await runtime.locator("#view").evaluate(() => new Promise((resolve, reject) => {
      const deadline = performance.now() + 4000;
      function check() {
        if (window.__gameState().speed > 1) resolve();
        else if (performance.now() >= deadline) reject(new Error("The car did not accelerate."));
        else requestAnimationFrame(check);
      }
      check();
    }));
  } finally {
    await page.keyboard.up("w");
  }
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await session.waitFor({ state: "detached" });
  assert.equal(await tile(page, "Mountain Drift").getAttribute("aria-pressed"), "true");
  assert.equal(page.url(), home);
});

test("Mountain Drift shows the supplied error screen and retries a failed launch", async (context) => {
  const page = await browserPage(context);
  await welcome(page);
  await page.route("**/mountain-drift/loading.html", (route) => route.abort(), { times: 1 });
  await page.route("**/mountain-drift/game.html", (route) => route.fulfill({ status: 503, body: "Unavailable" }), { times: 1 });
  await tile(page, "Mountain Drift").click();
  await page.getByRole("region", { name: "Mountain Drift", exact: true }).getByRole("button", { name: "Play", exact: true }).click();
  const session = page.frameLocator("iframe[title='Mountain Drift gameplay']");
  const retry = session.getByRole("button", { name: /retry/i });

  await retry.click();
  await session.getByText("Loading Mountain Drift", { exact: true }).waitFor();
  await session.getByRole("link", { name: /Enter.*to play/ }).click({ timeout: 12000 });
  await retry.click();
  await session.getByText("Loading Mountain Drift", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.locator("iframe[title='Mountain Drift gameplay']").waitFor({ state: "detached" });
});

test("Among Us launches on demand, runs an offline bot match, and releases its frames", async (context) => {
  const page = await browserPage(context, { ...baseOptions, deviceScaleFactor: 2 }, () => {
    Object.defineProperty(navigator, "hardwareConcurrency", { value: 2 });
    Object.defineProperty(navigator, "deviceMemory", { value: 2 });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.testAudioStarts = (window.testAudioStarts ?? 0) + 1;
      return start.apply(this, args);
    };
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  const initialUrl = page.url();
  const runtimeRequests = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.includes("/among-us/") && !new URL(request.url()).pathname.includes("/assets/")) {
      runtimeRequests.push(request.url());
    }
  });

  await welcome(page);
  const closeNotice = page.getByRole("button", { name: "Close notification" });
  if (await closeNotice.isVisible()) await closeNotice.click();
  const preview = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Among Us", exact: true }) });
  await preview.getByRole("button", { name: "View game" }).click();
  const panel = page.getByRole("region", { name: "Among Us", exact: true });
  await panel.getByText("Pre-Intalled (Ready to Play)", { exact: true }).waitFor();
  await page.locator('[data-active] img[src*="/among-us/background.jpg"]').waitFor({ state: "attached" });
  await page.locator('[data-tile="library"]').click();
  const library = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Among Us", exact: true }) });
  await library.getByRole("button", { name: "Add favorite" }).click();
  assert.equal(await library.locator('svg[class*="libraryFavorite"]').count(), 1);
  assert.equal(await tile(page, "Among Us").locator('svg[fill="currentColor"]').count(), 1);
  await tile(page, "Among Us").click();
  await panel.getByRole("button", { name: "More options" }).click();
  await page.getByRole("dialog", { name: "Game options" }).getByRole("button", { name: "View media" }).click();
  await page.getByRole("button", { name: /Open screenshot 5/ }).waitFor();
  assert.equal(await page.locator('img[src*="/among-us/amongmedia"]').count(), 5);
  await tile(page, "Among Us").click();
  assert.deepEqual(runtimeRequests, []);
  assert.equal(await page.locator("iframe").count(), 0);

  await panel.getByRole("button", { name: "Play", exact: true }).click();
  const loader = page.frameLocator('iframe[title="Among Us gameplay"]');
  await loader.locator("#ready").waitFor({ timeout: 20_000 });
  const runnerGap = await loader.locator("#fill").evaluate((fill) => {
    const fillEnd = fill.getBoundingClientRect().right;
    const runnerStart = document.querySelector("#bob").getBoundingClientRect().left;
    return Math.abs(fillEnd - runnerStart);
  });
  assert.ok(runnerGap < 2, `The loader runner should touch the progress fill; gap was ${runnerGap}px.`);
  await loader.locator("#ready").click();
  const game = loader.frameLocator("#game");
  assert.deepEqual(await game.locator("#count option").allTextContents(), ["8 players", "6 players", "10 players"]);
  await game.locator("#start").click();
  await game.getByRole("heading", { name: "Finding Nearby Players", exact: true }).waitFor();
  assert.equal(await game.locator("#lobby .eyebrow, #searchCount").count(), 0);
  await game.locator("#hud.show").waitFor({ timeout: 20_000 });
  const canvas = game.locator("#world");
  const before = await canvas.evaluate(() => window.__amongState());
  assert.equal(before.phase, "play");
  assert.equal(before.players.filter((player) => player.imp).length, 1);
  assert.ok(await canvas.evaluate((element) => window.amongRuntime.performance && element.width / innerWidth < .8));
  assert.ok(await canvas.evaluate(() => window.testAudioStarts > 0));

  await page.keyboard.down("a");
  await page.waitForTimeout(450);
  await page.keyboard.up("a");
  const after = await canvas.evaluate(() => window.__amongState());
  assert.ok(after.players[0].x < before.players[0].x);
  await game.locator("#mapBtn").click();
  await game.locator("#pauseBtn").click();
  await game.locator("#resume").click();
  await page.getByRole("button", { name: "Fullscreen", exact: true }).click();
  await page.waitForFunction(() => document.fullscreenElement !== null);

  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.locator("iframe").waitFor({ state: "detached" });
  await welcome(page);
  assert.ok(!page.frames().some((frame) => frame.url().includes("/among-us/")));
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem("platform-history")));
  assert.equal(history.lastGame, "among-us");
  assert.ok(history.playtimeMs["among-us"] > 0);
  assert.equal(page.url(), initialUrl);
  assert.equal(page.context().pages().length, 1);

  const gamePath = "**/among-us/game.html";
  await page.route(gamePath, (route) => route.fulfill({
    contentType: "text/html",
    body: '<script>parent.postMessage({channel:"among-us-game",type:"failed"},location.origin)</script>',
  }));
  await tile(page, "Among Us").click();
  await panel.getByRole("button", { name: "Play", exact: true }).click();
  await page.getByRole("heading", { name: "UNABLE TO START GAME" }).waitFor();
  await page.unroute(gamePath);
  await page.getByRole("button", { name: "Retry in Performance Mode" }).click();
  await loader.locator("#ready").waitFor({ timeout: 20_000 });
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.locator("iframe").waitFor({ state: "detached" });
});
