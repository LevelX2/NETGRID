import { expect, test } from "@playwright/test";
import images from "../../apps/web/lib/shell-images.json" with { type: "json" };
import { createHumanVsAiGame, openApp } from "./helpers/match-flow";

test("backgrounds wait for decoding and only preload the selected board", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/backgrounds/")) requests.push(path);
  });
  await page.addInitScript(({ world, white }) => {
    localStorage.setItem("netgrid-color-scheme", "white");
    const decode = HTMLImageElement.prototype.decode;
    const held = new Promise<void>((resolve) =>
      window.addEventListener("release-backgrounds", () => resolve(), {
        once: true,
      }),
    );
    HTMLImageElement.prototype.decode = async function () {
      await decode.call(this);
      const path = new URL(this.src).pathname;
      if (path === world || path === white) {
        document.documentElement.setAttribute(
          path === world ? "data-world-loaded" : "data-board-loaded",
          "",
        );
        await held;
      }
    };
  }, images);
  await openApp(page);
  const setup = page.getByTestId("setup-screen");
  const background = () =>
    setup.evaluate((el) => getComputedStyle(el, "::before").backgroundImage);
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-world-loaded", "");
  await expect(root).toHaveAttribute("data-board-loaded", "");
  expect(await background()).toBe("none");
  await expect(page.locator("main.app")).toHaveCSS("--board-image", "none");
  await page.evaluate(() =>
    window.dispatchEvent(new Event("release-backgrounds")),
  );
  await expect.poll(background).toContain(images.world);
  await expect
    .poll(() =>
      page
        .locator("main.app")
        .evaluate((el) =>
          getComputedStyle(el).getPropertyValue("--board-image"),
        ),
    )
    .toContain(images.white);
  expect(requests).not.toContain(images.black);
});

test("disabled cyberspace does not preload either board", async ({ page }) => {
  const boards: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path === images.black || path === images.white) boards.push(path);
  });
  await page.addInitScript(() => {
    localStorage.setItem(
      "netgrid.gameplaySettings.v1",
      JSON.stringify({ cyberspaceBackgroundEnabled: false }),
    );
  });
  await openApp(page);
  await page.getByRole("button", { name: "Optionen", exact: true }).click();
  await page.getByRole("tab", { name: "Darstellung" }).click();
  await expect(
    page.getByTestId("cyberspace-background-toggle"),
  ).not.toBeChecked();
  expect(boards).toEqual([]);
});

test("known board cards show their own names while their images load", async ({
  page,
}) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    (url) =>
      url.pathname.startsWith("/api/card-images/") &&
      url.searchParams.get("variant") === "thumb",
    async (route) => {
      await held;
      await route.continue();
    },
  );
  const board = page.getByTestId("active-game");
  const face = board
    .locator('.card.withImage[data-known=true]:has(img[src*="variant=thumb"])')
    .first();
  try {
    await createHumanVsAiGame(page, "board-image-load", "corp");
    const title = face.locator(".cardImagePending");
    await expect(title).toBeVisible();
    await expect(title).toHaveCSS("z-index", "-1");
    await expect(title).toHaveText(/\S/);
    expect(await face.getAttribute("aria-label")).toContain(
      await title.innerText(),
    );
    await expect(face.locator("img.cardImage")).toHaveAttribute(
      "loading",
      "eager",
    );
    await expect(
      board.locator(".card[data-known=false] .cardImagePending"),
    ).toHaveCount(0);
  } finally {
    release();
  }
  await expect(face.locator("img.cardImage")).toHaveJSProperty(
    "complete",
    true,
  );
  await expect(face.locator(".cardImagePending")).toHaveCount(0);
});

test("the running game reuses the start screen panel styles in both themes", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("netgrid-color-scheme", "white"),
  );
  await createHumanVsAiGame(page, "workspace-theme", "corp");
  const board = page.getByTestId("active-game");
  const open = async (id: string) => {
    await page
      .locator(`[aria-describedby="workspace-nav-tooltip-${id}"]`)
      .click();
  };
  const panels = {
    catalog: ".catalogPanel",
    decks: ".deckPanel",
    games: ".publicGamesPanel",
    recent: ".recentGamesPanel",
    options: ".optionsPanel",
  };
  for (const [mode, accent] of [
    ["white", "#006a70"],
    ["black", "#65e9ce"],
  ] as const) {
    await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
    await expect
      .poll(() => board.evaluate((el) => getComputedStyle(el).backgroundImage))
      .toContain(images[mode]);
    for (const [id, selector] of Object.entries(panels)) {
      await open(id);
      const panel = page.getByTestId(`active-match-${id}`).locator(selector);
      await expect(panel).toBeVisible();
      await expect(panel).toHaveCSS("--start-accent", accent);
      await expect(panel).toHaveCSS("background-image", /linear-gradient/);
      if (id === "catalog")
        await expect(panel.locator(".entryTitle > svg")).toHaveCSS(
          "clip-path",
          /polygon/,
        );
      if (id === "decks")
        await expect(panel.locator(".deckPickerHeader")).toHaveCSS(
          "background-image",
          /match-circuit/,
        );
    }
    if (mode === "white") {
      await page.getByRole("tab", { name: "Darstellung", exact: true }).click();
      await page.locator(".themeToggle button").first().click();
      await open("game");
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await open("catalog");
  const nav = page.locator(".activeWorkspaceNav");
  for (const id of ["game", ...Object.keys(panels)]) {
    await expect(
      nav.locator(`[aria-describedby="workspace-nav-tooltip-${id}"]`),
    ).toHaveCount(1);
  }
  for (const button of await nav.getByRole("button").all()) {
    await expect(button).toBeInViewport({ ratio: 1 });
  }
  await open("game");
  await expect(board).toBeVisible();
  await expect(page.locator(".workspaceSurface")).toHaveCount(0);
});
