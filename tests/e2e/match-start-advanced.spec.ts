import { expect, test } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import { BASE_URL, openApp } from "./helpers/match-flow";

test("Spieleliste behält Teilnehmerfilter, Status und eingeklappte Gruppen beim Aktualisieren und Reiterwechsel", async ({
  page,
}) => {
  await page.route("**/api/public/matches?*", (route) =>
    route.fulfill({
      json: {
        version: "fixture",
        matches: [{
          matchId: "active-mixed",
          status: "active",
          matchMode: "human_runner_vs_corp_ai",
          matchFormat: "rules_match",
          cardPool: "originalset",
          participantNames: { runner: "Ada", corp: "Oldboy" },
          createdAt: "2026-12-30T12:00:00Z",
          updatedAt: "2026-12-30T12:00:00Z",
        }],
      },
    }),
  );
  await openApp(page);
  const games = page.getByRole("button", {
    name: de.AppShell.navigation.games,
    exact: true,
  });
  const panel = page.getByTestId("public-games-panel");
  const kind = panel.getByRole("combobox");
  const active = panel.getByTestId("public-games-filter-active");
  const activeGroup = panel.getByTestId("public-games-group-active");
  await games.click();
  await expect(kind).toHaveValue("all");
  await kind.selectOption("mixed");
  await activeGroup.click();
  await expect(activeGroup).toHaveAttribute("aria-expanded", "false");
  await active.click();
  const checkSelection = async () => {
    await expect(kind).toHaveValue("mixed");
    await expect(active).toHaveAttribute("aria-pressed", "true");
    await expect(activeGroup).toHaveCount(0);
    await expect(panel.locator(".publicGameCard.active")).toBeVisible();
  };
  for (let i = 0; i < 2; i++) {
    const refreshed = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === "/api/public/matches" && url.searchParams.get("view") === "versioned";
    });
    await panel.getByTestId("refresh-public-games").click();
    expect((await refreshed).ok()).toBe(true);
    await expect(panel.getByTestId("refresh-public-games")).toBeEnabled();
    await checkSelection();
    await page.getByRole("button", { name: "Neues Spiel", exact: true }).click();
    await expect(panel).toHaveCount(0);
    await games.click();
    await checkSelection();
  }
  await page.reload();
  await games.click();
  await checkSelection();
  await panel.getByTestId("public-games-filter-all").click();
  await expect(activeGroup).toHaveAttribute("aria-expanded", "false");
});

test("PIN before deck choice, matching standard decks and lobby reconnect", async ({
  page: host,
  browser,
}, testInfo) => {
  const guest = await browser.newPage();
  try {
    let disconnect: (() => void) | undefined;
    await host.routeWebSocket("**/ws", (socket) => {
      socket.connectToServer();
      disconnect = () => {
        void socket.close({ code: 4011, reason: "test network interruption" });
      };
    });
    await openApp(host);
    await host.getByTestId("play-mode-human-vs-human").click();
    await host
      .getByRole("button", { name: de.MatchStart.access.pin, exact: true })
      .click();
    await host.locator(".lobbyPinField input").fill("0632");
    await host.getByLabel("Name", { exact: true }).fill("Rhea");
    await host
      .getByTestId("rules-format-select")
      .selectOption("revised_constructed");
    const advanced = host.getByTestId("advanced-match-options");
    const visibility = host.getByTestId("match-visibility");
    await expect(visibility).toContainText(de.MatchStart.access.pin);
    await expect(visibility).toContainText(de.MatchStart.visibility.yourReplay);
    await visibility.getByRole("button", { name: de.MatchStart.visibility.editLabel }).click();
    await expect(advanced.locator("summary")).toBeFocused();
    await expect(advanced.getByTestId("match-start-spectators-toggle")).toBeVisible();
    await advanced
      .getByRole("combobox", {
        name: de.MatchStart.advanced.playerTime,
        exact: true,
      })
      .selectOption("player_clock");
    await advanced
      .getByRole("combobox", { name: de.MatchStart.advanced.graceReset, exact: true })
      .selectOption("action");
    await advanced
      .getByTestId("trace-rules-profile")
      .selectOption("classic_blind");
    const counts: number[] = [];
    for (const trigger of await host
      .locator(".matchStartDecks .deckSlotTrigger")
      .all()) {
      await trigger.click();
      const options = host.locator(
        '.deckSlotMenu:popover-open [data-deck-value^="standard_"]:enabled',
      );
      await expect(options.first()).toBeVisible();
      counts.push(await options.count());
      await options.first().click();
    }
    expect(counts).toHaveLength(2);
    await host.getByTestId("create-match").click();
    await expect(
      host.getByTestId("start-lobby").locator(".statusPill.online"),
    ).toBeVisible();
    expect(disconnect).toBeDefined();
    disconnect!();
    await expect(host.getByTestId("lobby-reconnect")).toBeVisible();
    await host.getByTestId("start-lobby").locator("h2").click();
    await expect(
      host.getByTestId("start-lobby").locator(".statusPill.online"),
    ).toBeVisible();
    await openApp(guest);
    await guest
      .getByRole("button", { name: de.AppShell.navigation.games, exact: true })
      .click();
    const card = guest
      .locator(".publicGameCard.open")
      .filter({ hasText: "Revised Constructed" });
    await guest.setViewportSize({ width: 1600, height: 900 });
    const details = card.locator(".publicGameDetails");
    const toggle = card.getByRole("button", { name: de.Games.public.details });
    await expect(details).toBeHidden();
    await expect(card.locator(".publicGameOpenSummary")).toContainText("Revised Constructed");
    await expect(card.locator(".publicGameOpenSummary")).toContainText("Kulanz je Aktion");
    const dimensions = await card.evaluate((element) => {
      const row = element.querySelector(".publicGameRow")!;
      const action = element.querySelector(".publicGameActions .button")!;
      const summary = element.querySelector(".publicGameOpenSummary")!;
      return {
        row: row.getBoundingClientRect().height,
        action: action.getBoundingClientRect().height,
        sameLine: Math.abs(action.getBoundingClientRect().top + action.getBoundingClientRect().height / 2 -
          (summary.getBoundingClientRect().top + summary.getBoundingClientRect().height / 2)) <= 2,
      };
    });
    expect(dimensions.sameLine).toBe(true);
    expect(dimensions.row).toBeLessThanOrEqual(dimensions.action + 6);
    await guest.setViewportSize({ width: 390, height: 844 });
    await expect(card.locator(".publicGameOpenSummary")).toBeVisible();
    await expect(card.getByRole("button", { name: de.MatchStart.access.joinPin })).toBeVisible();
    expect(await card.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    const panel = guest.getByTestId("public-games-panel");
    await expect(panel).toBeInViewport();
    expect(await panel.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return bounds.left >= 0 && bounds.right <= document.documentElement.clientWidth + 1 &&
        element.scrollWidth <= element.clientWidth + 1;
    })).toBe(true);
    await toggle.click();
    await expect(details).toBeVisible();
    await expect(details).toContainText(de.MatchStart.lobby.trace.classic);
    await expect(details).toContainText("Kulanz je Aktion");
    await guest.setViewportSize({ width: 1280, height: 900 });
    await card
      .getByRole("button", { name: de.MatchStart.access.joinPin })
      .click();
    const pin = guest.locator(".joinPinCheck input");
    await pin.fill("1234");
    await guest.locator(".joinPinCheck button").click();
    await expect(guest.locator(".joinPinCheck [role=alert]")).toBeVisible();
    await expect(guest.getByTestId("public-games-panel")).toBeVisible();
    await expect(guest.locator(".joinConsole")).toHaveCount(0);
    await expect(guest.locator(".joinConsole .deckSlotTrigger")).toHaveCount(0);
    await pin.fill("0632");
    await guest.locator(".joinPinCheck button").click();
    await expect(guest.getByTestId("join-rules")).toContainText(
      "Revised Constructed",
    );
    await expect(guest.getByTestId("join-eligible")).toBeVisible();
    await expect(guest.getByTestId("join-eligible")).toContainText(
      `Runner ${counts[0]} · Korp ${counts[1]}`,
    );
    const triggers = guest.locator(".joinConsole .deckSlotTrigger");
    await expect(triggers).toHaveCount(2);
    for (const [index, count] of counts.entries()) {
      await triggers.nth(index).click();
      const options = guest.locator(
        '.deckSlotMenu:popover-open [data-deck-value^="standard_"]:enabled',
      );
      await expect(options).toHaveCount(count);
      await expect(options.first()).toBeInViewport();
      await options.first().click();
    }
    const tones = await host.evaluateHandle(() => {
      const nodes: OscillatorNode[] = [];
      const create = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () {
        const node = create.call(this);
        nodes.push(node);
        return node;
      };
      return nodes;
    });
    await guest.getByLabel("Name", { exact: true }).fill("Chrome Runner");
    await guest.getByTestId("join-match").click();
    await expect(guest.getByTestId("ready-toggle")).toBeVisible();
    await expect(host.getByTestId("ready-toggle")).toBeVisible();
    await expect
      .poll(() => tones.evaluate((nodes) => nodes.length))
      .toBeGreaterThan(0);
    const joinTones = await tones.evaluate((nodes) => nodes.length);
    const lobby = guest.getByTestId("start-lobby");
    await expect(lobby.locator(".lobbyGuest")).toHaveCount(2);
    await expect(lobby.locator("[data-ready=false]")).toHaveCount(2);
    await expect(lobby.locator(".lobbyDisconnected")).toHaveCount(0);
    disconnect!();
    await expect(lobby.locator(".lobbyDisconnected")).toBeVisible();
    await host.getByTestId("lobby-reconnect").click();
    await expect(
      host.getByTestId("start-lobby").locator(".statusPill.online"),
    ).toBeVisible();
    expect(await tones.evaluate((nodes) => nodes.length)).toBe(joinTones);
    await expect(lobby.locator(".lobbyDisconnected")).toHaveCount(0);
    await host.getByTestId("ready-toggle").click();
    const badges = lobby.locator(".lobbyReadyBadge");
    await expect(badges).toHaveText([/Nicht bereit$/, /Bereit$/]);
    await expect(host.locator(".lobbyReadyBadge")).toHaveText([
      /Bereit$/,
      /Nicht bereit$/,
    ]);
    const input = lobby.locator(".lobbyChatInput input");
    await expect(input).toHaveAttribute("maxlength", "300");
    await input.fill("Brauche noch 2 Minuten.");
    await input.press("Enter");
    const line = lobby.getByRole("log").locator("p").first();
    await expect(line).toContainText("Brauche noch 2 Minuten.");
    await expect(line.locator("time")).toBeVisible();
    await expect(lobby.locator(".lobbyDisconnected")).toHaveCount(0);
    await expect(host.locator(".lobbyDisconnected")).toHaveCount(0);
    await input.blur();
    await lobby.screenshot({ path: testInfo.outputPath("lobby-desktop.png") });
    await guest.setViewportSize({ width: 390, height: 844 });
    await guest.evaluate(() =>
      window.scrollTo({ top: 0, behavior: "instant" }),
    );
    await guest.screenshot({
      path: testInfo.outputPath("lobby-mobile.png"),
      fullPage: true,
    });
    const message = "a".repeat(300);
    await input.fill(message);
    await input.press("Enter");
    await expect(lobby.getByRole("log")).toContainText(message);
    expect(
      await lobby.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth &&
          el.getBoundingClientRect().right <= window.innerWidth,
      ),
    ).toBe(true);
    expect(
      await lobby
        .getByRole("log")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await host.getByTestId("ready-toggle").click();
    await expect(lobby.locator("[data-ready=false]")).toHaveCount(2);
    await host.getByTestId("ready-toggle").click();
    await guest.getByTestId("ready-toggle").click();
    await expect(host.getByTestId("active-game")).toBeVisible({
      timeout: 20000,
    });
    disconnect!();
    const manual = host.locator("[data-manual-reconnect]");
    await expect(manual).toBeVisible();
    await host.mouse.click(10, 10);
    await expect(manual).toBeHidden();
    await expect(host.getByTestId("active-game")).toBeVisible();
  } finally {
    await guest.close();
  }
});

for (const [locale, messages] of Object.entries({ de, en, fr })) {
  test(
    "explains advanced lobby settings and fixes the format in " + locale,
    async ({ page, context }) => {
      await context.addCookies([
        { name: "netgrid.locale", value: locale, url: BASE_URL },
      ]);
      await openApp(page);
      await page.getByTestId("play-mode-human-vs-human").click();
      const advanced = page.getByTestId("advanced-match-options");
      if ((await advanced.getAttribute("open")) === null)
        await advanced.locator("summary").click();
      const t = messages.MatchStart.advanced;
      const reset = advanced.getByRole("combobox", { name: t.graceReset, exact: true });
      await expect(reset).toHaveCount(0);
      await advanced
        .getByRole("combobox", { name: t.playerTime, exact: true })
        .selectOption("player_clock");
      const seconds = advanced.getByRole("combobox", { name: t.gracePeriod, exact: true });
      await expect(reset).toHaveValue("player_change");
      await seconds.selectOption("0");
      await expect(reset).toHaveCount(0);
      await seconds.selectOption("10");
      await advanced
        .getByRole("combobox", { name: t.timePerSide, exact: true })
        .selectOption("15");
      await expect(reset).toHaveValue("player_change");
      for (const [label, help] of [
        [t.testSetup, t.testSetupHelp],
        [t.countdown, t.countdownHelp],
        [t.gracePeriod, t.gracePeriodHelp],
        [t.graceReset, t.onPlayerChangeHelp],
      ] as const) {
        const field = advanced.getByRole(
          label === t.testSetup ? "checkbox" : "combobox",
          { name: label, exact: true },
        );
        const tooltip = advanced.getByText(help, { exact: true });
        await expect(field).toHaveAccessibleDescription(help);
        await field.evaluate((element) =>
          element.scrollIntoView({ block: "center", behavior: "instant" }),
        );
        await field.hover();
        await expect(tooltip).toHaveCSS("opacity", "1");
        await page.mouse.move(0, 0);
        await expect(tooltip).toBeHidden();
        await field.focus();
        await expect(tooltip).toHaveCSS("opacity", "1");
        await field.blur();
      }
      await page.getByTestId("create-match").click();
      const lobby = page.getByTestId("start-lobby");
      await expect(lobby).toContainText(messages.MatchStart.lobby.rulesFormat);
      await expect(lobby).toContainText(
        messages.MatchStart.lobby.playerTimeOnChange
          .replace("{minutes}", "15")
          .replace("{seconds}", "10"),
      );
      await expect(
        lobby.getByRole("combobox", {
          name: messages.MatchStart.lobby.rulesFormat,
        }),
      ).toHaveCount(0);
    },
  );
}
