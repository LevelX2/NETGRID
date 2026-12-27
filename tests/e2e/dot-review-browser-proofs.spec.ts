import { expect, test, type Page } from "@playwright/test";
import { applyAction, createGameAfterSetup, getLegalActions, getPlayerView, hashState } from "../../packages/engine/src/index";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import { APP_LOCALE_COOKIE_NAME } from "../../apps/web/i18n/locale";
import { CARD_DISPLAY_MODE_STORAGE_KEY } from "../../apps/web/lib/storage-keys";

const baseURL = process.env.PLAYWRIGHT_BASE_URL;
if (!baseURL) throw new Error("PLAYWRIGHT_BASE_URL must name the verified test target");
const origin = new URL(baseURL).origin;
const replayId = "dot-review-synthetic-replay";
const locales = [["de", de], ["en", en], ["fr", fr]] as const;

function nativeReplay() {
  let state = createGameAfterSetup({ seed: "dot-review-browser-proof" });
  const states = [state];
  for (const type of ["mandatory_draw", "gain_credit"] as const) {
    const offer = getLegalActions(state, state.activeSide).find(action => action.type === type);
    if (!offer) throw new Error(`Missing native replay action ${type}`);
    const result = applyAction(state, {
      matchId: state.matchId, side: state.activeSide, actionId: offer.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
    states.push(state);
  }
  return {
    replayId, matchId: replayId, perspective: "local_analysis",
    metadata: {
      replayId, matchId: replayId, status: "finished", matchMode: "human_vs_human",
      matchFormat: "rules_match", createdAt: "2026-12-24T12:00:00Z", updatedAt: "2026-12-24T12:01:00Z",
      finalStateHash: hashState(state), replayOk: true,
      participantNames: { runner: "Synthetic Runner", corp: "Synthetic Corp" },
    },
    publicEvents: getPlayerView(state, "runner").publicEvents,
    timeline: [], replayErrors: [],
    openHands: true,
    frames: states.map((snapshot, index) => ({
      index, stateVersion: snapshot.stateVersion, stateHash: hashState(snapshot), stateHashVerified: true,
      activeSide: snapshot.activeSide, phase: snapshot.phase, timingPoint: snapshot.timingPoint,
      playerViews: { runner: getPlayerView(snapshot, "runner"), corp: getPlayerView(snapshot, "corp") },
    })),
  };
}

async function isolate(page: Page, locale: string) {
  const unexpected: string[] = [];
  const errors: string[] = [];
  const requests: string[] = [];
  const replay = nativeReplay();
  page.on("pageerror", error => errors.push(error.message));
  await page.context().addCookies([{ name: APP_LOCALE_COOKIE_NAME, value: locale, url: origin }]);
  await page.route("**/api/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    requests.push(`${request.method()} ${path}`);
    if (path === `/api/replays/${replayId}`) {
      expect(request.method()).toBe("GET");
      expect(new URL(request.url()).searchParams.get("perspective")).toBe("local_analysis");
      return route.fulfill({ json: replay });
    }
    if (path === "/api/account/access-policy") return route.fulfill({ json: {
      mode: "simple", source: "configured_default", selfServiceEnabled: false,
      selfRegistrationOpen: false, publicOverviewEnabled: false,
    } });
    if (path === "/api/account/session") return route.fulfill({ status: 401, json: { error: { code: "AUTH_REQUIRED" } } });
    if (path === "/api/account/profiles") return route.fulfill({ json: { profiles: [] } });
    if (path === "/api/card-images/warmup") return route.fulfill({ status: 204 });
    if (path.startsWith("/api/card-images/")) return route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="700"><rect width="500" height="700" fill="#224466"/></svg>' });
    // The catalog contains static product definitions, never account or match data.
    if (path.startsWith("/api/cards/")) return route.continue();
    if (path === "/api/decks/standards") return route.fulfill({ json: { catalog: { decks: [], snapshots: [] } } });
    if (path === "/api/decks/templates") return route.fulfill({ json: { templates: [] } });
    if (path === "/api/decks/library") return route.fulfill({ json: { decks: [], storagePath: "synthetic-browser-library" } });
    if (path === "/api/server/overview") return route.fulfill({ json: { serverTime: Date.now(), playerCount: 0, announcement: null } });
    unexpected.push(`${request.method()} ${path}`);
    return route.fulfill({ status: 418, json: { error: { code: "UNEXPECTED_TEST_REQUEST" } } });
  });
  return { replay, requests, errors, unexpected };
}

for (const [locale, messages] of locales) {
  test(`F13: loaded replay navigation and state hints in ${locale}`, async ({ page }, info) => {
    const proof = await isolate(page, locale);
    await page.goto(`${origin}/replays?matchId=${replayId}`);
    const scrubber = page.getByTestId("replay-scrubber");
    await expect(scrubber).toBeVisible();
    await expect(page.locator(".replayStatePanel")).toBeVisible();
    await expect(page.locator(".replayStepCount")).toHaveText("1 / 3");
    const next = page.getByRole("button", { name: messages.Replay.next, exact: true });
    const previous = page.getByRole("button", { name: messages.Replay.previous, exact: true });
    const hint = (index: number) => messages.Replay.stateVersion.replace("{version}", String(proof.replay.frames[index]!.stateVersion));
    await expect(page.locator(".replayLearningHint")).toHaveText(hint(0));
    await expect(previous).toBeDisabled();
    await next.click();
    await expect(scrubber).toHaveValue("1");
    await expect(page.locator(".replayLearningHint")).toHaveText(hint(1));
    await next.click();
    await expect(scrubber).toHaveValue("2");
    await expect(next).toBeDisabled();
    await expect(page.locator(".replayLearningHint")).toHaveText(hint(2));
    await expect(page.locator(".replayStatePanel")).toContainText(messages.Replay.board.hashVerified);
    await previous.click();
    await expect(scrubber).toHaveValue("1");
    await page.getByRole("button", { name: messages.Replay.toStart, exact: true }).click();
    await expect(scrubber).toHaveValue("0");
    const corp = page.locator(".replayPerspectiveSwitch").getByRole("button", { name: messages.Replay.side.corp, exact: true });
    await corp.click();
    await expect(corp).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: messages.Replay.play, exact: true }).click();
    await expect(scrubber).toHaveValue("2");
    await expect(page.getByRole("button", { name: messages.Replay.play, exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath(`replay-${locale}.png`), fullPage: true });
    expect(proof.requests).toContain(`GET /api/replays/${replayId}`);
    expect(proof.unexpected).toEqual([]);
    expect(proof.errors).toEqual([]);
  });

  test(`F26: hydrated card modes and locale cookie refresh in ${locale}`, async ({ page }, info) => {
    const proof = await isolate(page, locale);
    await page.goto(origin);
    await page.getByRole("button", { name: messages.AppShell.navigation.options, exact: true }).click();
    await page.getByRole("tab", { name: messages.Settings.tabs.cards, exact: true }).click();
    for (const [id, mode] of [["card-display-text", "text-card"], ["card-display-compact", "compact"], ["card-display-image", "placeholder"]] as const) {
      const button = page.getByTestId(id);
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      for (const other of ["card-display-text", "card-display-compact", "card-display-image"].filter(other => other !== id)) await expect(page.getByTestId(other)).toHaveAttribute("aria-pressed", "false");
      await expect.poll(() => page.evaluate(key => localStorage.getItem(key), CARD_DISPLAY_MODE_STORAGE_KEY)).toBe(mode);
    }
    const target = locales[(locales.findIndex(entry => entry[0] === locale) + 1) % locales.length]!;
    const selection = page.locator(".optionsHeaderLocaleSelect select");
    await expect(selection).toHaveValue(locale);
    await selection.selectOption(target[0]);
    await expect(page.locator("html")).toHaveAttribute("lang", target[0]);
    await expect(page.getByRole("tab", { name: target[1].Settings.tabs.cards, exact: true })).toBeVisible();
    await expect(selection).toHaveValue(target[0]);
    expect((await page.context().cookies()).find(cookie => cookie.name === APP_LOCALE_COOKIE_NAME)?.value).toBe(target[0]);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", target[0]);
    await page.getByRole("button", { name: target[1].AppShell.navigation.options, exact: true }).click();
    await expect(page.locator(".optionsHeaderLocaleSelect select")).toHaveValue(target[0]);
    await page.screenshot({ path: info.outputPath(`hydration-${locale}.png`), fullPage: true });
    expect(proof.unexpected).toEqual([]);
    expect(proof.errors).toEqual([]);
  });

  test(`F26: maintenance flag menu changes locale in ${locale}`, async ({ page }, info) => {
    const proof = await isolate(page, locale);
    await page.route("**/api/storage/maintenance/auth/session", route => route.fulfill({ status: 401, json: { error: { code: "maintenance_auth_required" } } }));
    await page.goto(`${origin}/maintenance`);
    const menu = page.locator(".localeFlagMenu").first();
    const trigger = menu.getByRole("button", { expanded: false });
    await expect(trigger).toBeVisible();
    await expect(menu.locator("[data-locale-flag]")).toHaveAttribute("data-locale-flag", locale);
    await trigger.click();
    const target = locales[(locales.findIndex(entry => entry[0] === locale) + 1) % locales.length]!;
    const key = { de: "german", en: "english", fr: "french" }[target[0]] as "german" | "english" | "french";
    await menu.getByRole("menuitemradio", { name: messages.LocaleSettings[key], exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", target[0]);
    await expect(menu.locator("[data-locale-flag]")).toHaveAttribute("data-locale-flag", target[0]);
    await expect(menu.getByRole("button", { expanded: false })).toBeVisible();
    expect((await page.context().cookies()).find(cookie => cookie.name === APP_LOCALE_COOKIE_NAME)?.value).toBe(target[0]);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", target[0]);
    await expect(menu.locator("[data-locale-flag]")).toHaveAttribute("data-locale-flag", target[0]);
    await page.screenshot({ path: info.outputPath(`flag-menu-${locale}.png`), fullPage: true });
    expect(proof.unexpected).toEqual([]);
    expect(proof.errors).toEqual([]);
  });
}
