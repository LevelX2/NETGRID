import { expect, test } from "@playwright/test";
import { createHumanVsAiGame } from "./helpers/match-flow";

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
  const face = board.locator(".card.withImage[data-known=true]").first();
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
      await page.locator(".optionsTabs button").nth(1).click();
      await page.locator(".themeToggle button").first().click();
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await open("catalog");
  const nav = page.locator(".activeWorkspaceNav");
  await expect(nav.getByRole("button")).toHaveCount(6);
  for (const button of await nav.getByRole("button").all()) {
    await expect(button).toBeInViewport({ ratio: 1 });
  }
  await open("game");
  await expect(board).toBeVisible();
  await expect(page.locator(".workspaceSurface")).toHaveCount(0);
});
