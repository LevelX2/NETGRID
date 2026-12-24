import { expect, test, type Page } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import {
  PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
  PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
} from "../../packages/runtime-data/src/product-default-decks";
import {
  BASE_URL,
  selectMatchStartDeck,
  waitForMatchStartPreferences,
} from "./helpers/match-flow";

const tab = (page: Page, name: string) =>
  page.locator(".entryTabs").getByRole("button", { name, exact: true });
const corpSlot = (page: Page) =>
  page.locator(".matchStartDecks .deckSlotSelect.corp").first();
const entryNotice = (page: Page) => page.locator(".entryNotice");

async function openMatchStart(page: Page) {
  await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("button", { name: /StatsAlpha.*Profil/ }),
  ).toBeVisible({ timeout: 45_000 });
  await tab(page, de.AppShell.navigation.play).click();
  await expect(page.getByTestId("match-start-account-name")).toBeVisible();
  await waitForMatchStartPreferences(page);
}

const preferencesSaved = (page: Page) =>
  page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/account/match-start-preferences") &&
      response.request().method() === "PUT",
  );

test("Neues Deck lässt die Matchauswahl stehen und Deckhinweise folgen der Auswahl", async ({
  page,
  context,
}) => {
  const server = process.env.NETGRID_E2E_SERVER_URL;
  if (!server) throw new Error("isolated_e2e_server_url_missing");
  await context.addCookies([
    { name: "netgrid.locale", value: "de", url: BASE_URL },
  ]);
  const login = await page.request.post(server + "/api/account/login", {
    headers: { origin: BASE_URL },
    data: {
      loginName: "stats_alpha",
      password: "Statistik Browser Alpha 2026!",
    },
  });
  expect(login.ok()).toBe(true);

  await openMatchStart(page);
  await selectMatchStartDeck(
    page,
    de.MatchStart.host.yourRunnerDeck,
    PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
  );
  const firstSave = preferencesSaved(page);
  await selectMatchStartDeck(
    page,
    de.MatchStart.host.yourCorpDeck,
    "random:standard",
  );
  const { preferences } = await (await firstSave).json();
  const create = page.getByTestId("create-match");
  await expect(create).toBeEnabled({ timeout: 45_000 });
  const chosen = await corpSlot(page)
    .locator(".deckSlotName")
    .first()
    .innerText();

  // An empty deck must not replace the playable match selection.
  await tab(page, "Deck-Editor").click();
  await page
    .getByRole("button", { name: "Neues Korp-Deck", exact: true })
    .click();
  await expect(entryNotice(page)).toContainText(de.Notices.personalDeckCreated);
  await tab(page, de.AppShell.navigation.play).click();
  await expect(corpSlot(page).locator(".deckSlotName").first()).toHaveText(
    chosen,
  );
  await expect(create).toBeEnabled();
  // The confirmation expires without another message replacing it.
  await expect(entryNotice(page)).toHaveCount(0);

  // A stored selection of that empty deck is reported at its own slot.
  const library = await (
    await page.request.get(server + "/api/account/decks")
  ).json();
  const emptyDeckId = library.decks.find(
    (record: { deck: { side: string; cards: unknown[] } }) =>
      record.deck.side === "corp" && record.deck.cards.length === 0,
  ).cloudDeckId;
  const session = await (
    await page.request.get(server + "/api/account/session")
  ).json();
  const invalid = await page.request.put(
    server + "/api/account/match-start-preferences",
    {
      headers: { origin: BASE_URL, "x-netgrid-csrf": session.csrfToken },
      data: {
        preferences: {
          ...preferences,
          corpDeck: { kind: "account", cloudDeckId: emptyDeckId },
        },
      },
    },
  );
  expect((await invalid.json()).invalidDeckSlots).toEqual(["corp"]);
  await openMatchStart(page);
  const problem = corpSlot(page).locator(".deckSlotProblem");
  await expect(problem).toBeVisible();
  await expect(problem).not.toHaveText(de.Decks.selection.checkingFormats, {
    timeout: 45_000,
  });
  await expect(problem).not.toHaveText("");
  await expect(create).toBeDisabled();
  await expect(entryNotice(page)).toHaveCount(0);

  const saved = preferencesSaved(page);
  await selectMatchStartDeck(
    page,
    de.MatchStart.host.yourCorpDeck,
    PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
  );
  await expect(problem).toHaveCount(0);
  await expect(create).toBeEnabled();
  expect((await (await saved).json()).invalidDeckSlots).toEqual([]);
  await expect(entryNotice(page)).toHaveCount(0);
});
