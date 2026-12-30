import { expect, test, type Page } from "@playwright/test";
import {
  BASE_URL,
  createHumanVsAiGame,
  openApp,
  waitForMatchStartPreferences,
} from "./helpers/match-flow";
import { mockDiagnosticAccount } from "./helpers/diagnostic-account";
import {
  AUDIO_STORAGE_KEY,
  BACKGROUND_MUTE_STORAGE_KEY,
  CARD_SIZE_SETTINGS_STORAGE_KEY,
  GAMEPLAY_SETTINGS_STORAGE_KEY,
  ACTION_CUE_POSITION_STORAGE_KEY,
  MATCH_START_SETTINGS_STORAGE_KEY,
} from "../../apps/web/lib/storage-keys";
import { DEFAULT_CUE_POSITION } from "../../apps/web/features/actions/cue-position";

async function openOptions(page: Page) {
  await page.getByRole("button", { name: "Optionen", exact: true }).click();
  await expect(page.getByRole("tabpanel")).toBeVisible();
}
const stored = (page: Page, key: string) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);

test("Neues Profil startet mit flexiblen Kartengrößen und schwebenden Aktionen", async ({
  page,
}) => {
  await mockDiagnosticAccount(page);
  await page.addInitScript(
    ([sizes, gameplay]) => {
      localStorage.setItem(
        sizes,
        JSON.stringify({ handPercent: 85, tooltipPercent: 90 }),
      );
      localStorage.setItem(
        gameplay,
        JSON.stringify({ actionPanelMode: "docked" }),
      );
    },
    [CARD_SIZE_SETTINGS_STORAGE_KEY, GAMEPLAY_SETTINGS_STORAGE_KEY] as const,
  );
  const loaded = page.waitForResponse("**/api/account/ui-preferences");
  await page.goto(BASE_URL);
  await loaded;
  await openOptions(page);
  await page.getByRole("tab", { name: "Darstellung", exact: true }).click();
  await expect(page.getByTestId("floating-action-panel-toggle")).toBeChecked();
  await page.getByRole("tab", { name: "Karten", exact: true }).click();
  const slider = (name: string) =>
    page.getByRole("slider", { name, exact: true });
  await expect(slider("Vorschau")).toHaveValue("170");
  for (const [label, low, high] of [
    ["Handkarten", 40, 170],
    ["Archiv", 25, 50],
    ["Stack/Ablage", 25, 70],
    ["Forts außer Archiv", 40, 80],
    ["Rig", 25, 70],
    ["Spezialzonen", 25, 100],
  ] as const) {
    await expect(slider(label + " · Min.")).toHaveValue(String(low));
    await expect(slider(label + " · Max.")).toHaveValue(String(high));
  }
});

test("Die Optionen trennen Spielablauf, Spielfeld, Karten, Audio und Diagnose", async ({
  page,
}) => {
  await openApp(page);
  for (const id of ["human-vs-ai", "ai-vs-ai"]) {
    await page.getByTestId("play-mode-" + id).click();
    await expect(
      page.locator(
        '.matchStartConsole option[value="easy"],.matchStartConsole option[value="hard"]',
      ),
    ).toHaveCount(0);
  }
  await expect
    .poll(() => stored(page, MATCH_START_SETTINGS_STORAGE_KEY))
    .toMatchObject({ runnerDifficulty: "hard", corpDifficulty: "hard" });
  await openOptions(page);
  const wiki = page.getByRole("link", { name: /GitHub-Wiki/ });
  await expect(wiki).toBeVisible();
  await expect(wiki).toHaveAttribute(
    "href",
    "https://github.com/LevelX2/NETGRID/wiki",
  );
  await expect(wiki).toHaveAttribute("target", "_blank");
  await page.getByRole("button", { name: "Über NETGRID" }).click();
  await expect(
    page.getByRole("dialog", { name: "Über NETGRID" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  const tabs = page.locator(".optionsTabs").getByRole("tab");
  for (const name of [
    "Spielablauf",
    "Darstellung",
    "Karten",
    "Audio",
    "System",
  ]) {
    await expect(
      page.locator(".optionsTabs").getByRole("tab", { name, exact: true }),
    ).toHaveCount(1);
  }
  const area = page.getByRole("tabpanel");
  const position = area
    .locator("summary")
    .filter({ hasText: "Hinweisposition" });
  await expect(position).toBeVisible();
  await expect(
    area.getByRole("slider", { name: "Meldungsposition" }),
  ).toHaveCount(0);
  await position.press("Enter");
  const cues = area.getByRole("checkbox", { name: "Hinweise anzeigen" });
  await cues.uncheck();
  await expect(area.getByRole("combobox")).toBeDisabled();
  await expect(
    area.getByRole("slider", { name: "Meldungsposition" }),
  ).toBeDisabled();
  await cues.check();
  await area.getByRole("combobox").selectOption("center");
  await area
    .getByRole("slider", { name: "Meldungsposition" })
    .press("Shift+ArrowUp");
  await expect
    .poll(() => stored(page, ACTION_CUE_POSITION_STORAGE_KEY))
    .toEqual({ kind: "custom", xPercent: 50, yPercent: 40 });
  await area.getByRole("button", { name: "Standardposition" }).click();
  expect(await stored(page, ACTION_CUE_POSITION_STORAGE_KEY)).toEqual(
    DEFAULT_CUE_POSITION,
  );
  await tabs.first().press("ArrowRight");
  await expect(tabs.nth(1)).toBeFocused();
  await page.getByRole("tab", { name: "Darstellung", exact: true }).click();
  const floating = area.getByTestId("floating-action-panel-toggle");
  await expect(floating).toBeChecked();
  await floating.uncheck();
  await area.getByRole("button", { name: "Helles Farbschema" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "white");
  await area.getByRole("button", { name: "Fest", exact: true }).click();
  await area.getByRole("slider", { name: "ICE-Überdeckung" }).fill("33");
  await page.getByRole("tab", { name: "Karten", exact: true }).click();
  await area.getByTestId("card-display-text").click();
  await area.getByTestId("card-tooltip-compact").click();
  await area.getByRole("slider", { name: "Rig · Min." }).fill("140");
  await expect(area.getByRole("slider", { name: "Rig · Max." })).toHaveValue(
    "140",
  );
  await page.getByRole("tab", { name: "Karten", exact: true }).press("End");
  await expect(tabs.last()).toBeFocused();
  await page.getByRole("tab", { name: "System", exact: true }).click();
  await expect(area.getByTestId("ai-detail-information-toggle")).toHaveCount(0);
  await expect(
    area.getByTestId("ai-decision-debug-overlay-toggle"),
  ).toHaveCount(0);
  await expect(
    area.getByRole("heading", { name: "NETGRID-Version" }),
  ).toBeVisible();
  await expect(area.getByText("Produktversion", { exact: true })).toBeVisible();
  const commit = area.getByText("Commit", { exact: true });
  await expect(commit).toBeHidden();
  await area.getByText("Technische Details", { exact: true }).click();
  await expect(commit).toBeVisible();
  await tabs.last().press("Home");
  await expect(tabs.first()).toBeFocused();
  await page.reload();
  await waitForMatchStartPreferences(page);
  await openOptions(page);
  await page.getByRole("tab", { name: "Darstellung", exact: true }).click();
  await expect(floating).not.toBeChecked();
  await expect(
    area.getByRole("slider", { name: "ICE-Überdeckung" }),
  ).toHaveValue("33");
  await page.getByRole("tab", { name: "Karten", exact: true }).click();
  await expect(area.getByTestId("card-display-text")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(area.getByTestId("card-tooltip-compact")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(area.getByRole("slider", { name: "Rig · Min." })).toHaveValue(
    "140",
  );
  await tabs.first().press("ArrowLeft");
  await expect(tabs.last()).toBeFocused();
  await page.getByRole("tab", { name: "System", exact: true }).click();
  await expect(area.getByText("Bot-Diagnose auf diesem Gerät")).toHaveCount(0);
});

test("Nur Admins sehen beide KI-Diagnoseoptionen auf demselben Gerät", async ({
  page,
}) => {
  const switchRole = await mockDiagnosticAccount(page);
  await page.goto(BASE_URL);
  await expect(page.locator(".playerIdentity")).toHaveAttribute(
    "title",
    "Test admin",
  );
  await openOptions(page);
  await page.getByRole("tab", { name: "System", exact: true }).click();
  const details = page.getByTestId("ai-detail-information-toggle");
  const debug = page.getByTestId("ai-decision-debug-overlay-toggle");
  await details.check();
  await debug.check();
  await switchRole("user");
  await expect(page.locator(".playerIdentity")).toHaveAttribute(
    "title",
    "Test user",
  );
  await openOptions(page);
  await page.getByRole("tab", { name: "System", exact: true }).click();
  await expect(details).toHaveCount(0);
  await expect(debug).toHaveCount(0);
  await expect(page.getByText("Bot-Diagnose auf diesem Gerät")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "NETGRID-Version" }),
  ).toBeVisible();
  await switchRole("admin");
  await expect(page.locator(".playerIdentity")).toHaveAttribute(
    "title",
    "Test admin",
  );
  await openOptions(page);
  await page.getByRole("tab", { name: "System", exact: true }).click();
  await expect(details).toBeChecked();
  await expect(debug).toBeChecked();
});

test("Tonspuren, Probehören, Stummschaltung und gespeicherte Pegel", async ({
  page,
}) => {
  // Observe automation on the actual output buses. AudioParam.value depends on
  // the audio rendering clock, which can stop on a headless CI audio backend.
  await page.addInitScript(() => {
    const buses: GainNode[] = [];
    const scheduled = new Map<AudioParam, number>();
    const original = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function () {
      const node = original.call(this);
      const observe = <Args extends number[]>(
        method: (...args: Args) => AudioParam,
      ) =>
        new Proxy(method, {
          apply(target, receiver, args) {
            const result = Reflect.apply(target, receiver, args);
            scheduled.set(node.gain, args[0]);
            return result;
          },
        });
      node.gain.setValueAtTime = observe(node.gain.setValueAtTime);
      node.gain.setTargetAtTime = observe(node.gain.setTargetAtTime);
      const connect = node.connect.bind(node);
      node.connect = new Proxy(connect, {
        apply(target, receiver, args) {
          if (args[0] === node.context.destination) buses.push(node);
          return Reflect.apply(target, receiver, args);
        },
      });
      return node;
    };
    Object.defineProperty(window, "suspendOptionAudio", {
      value: async () => {
        const contexts = [...new Set(buses.map((node) => node.context))];
        if (!contexts.every((context) => context instanceof AudioContext))
          throw new Error("Output bus is not using a live AudioContext");
        await Promise.all(contexts.map((context) => context.suspend()));
        return contexts.map((context) => context.state);
      },
    });
    Object.defineProperty(window, "optionGains", {
      get: () =>
        buses
          .map((node) => {
            const value = scheduled.get(node.gain);
            if (value === undefined)
              throw new Error("Output bus has no gain automation");
            return Math.round(value * 1000);
          })
          .sort((a, b) => a - b),
    });
  });
  const gains = () =>
    page.evaluate(
      () => (window as Window & { optionGains?: number[] }).optionGains,
    );
  await openApp(page);
  await openOptions(page);
  const audio = page.getByRole("tab", { name: "Audio", exact: true });
  await audio.click();
  const area = page.getByRole("tabpanel");
  const sliders = area.getByRole("slider");
  const mute = area.getByRole("checkbox", { name: "Alles stummschalten" });
  const background = area.getByRole("checkbox", {
    name: "Im Hintergrund stummschalten",
  });
  await expect(sliders).toHaveCount(5);
  for (const [i, value] of [50, 20, 30, 40, 70].entries())
    await sliders.nth(i).fill(String(value));
  const previews = area.locator(".previewAudio");
  for (const button of await previews.all()) await button.click();
  await expect.poll(gains).toEqual([100, 150, 200, 350]);
  // Controls must also schedule the right levels while the render clock is stopped.
  expect(
    await page.evaluate(() =>
      (
        window as unknown as {
          suspendOptionAudio(): Promise<string[]>;
        }
      ).suspendOptionAudio(),
    ),
  ).toEqual(["suspended"]);
  await sliders.first().fill("100");
  await expect.poll(gains).toEqual([200, 300, 400, 700]);
  await sliders.nth(2).press("Home");
  await expect(previews.first()).toBeDisabled();
  await expect.poll(gains).toEqual([0, 200, 400, 700]);
  await background.check();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      value: true,
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(gains).toEqual([0, 0, 0, 0]);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(gains).toEqual([0, 200, 400, 700]);
  await mute.check();
  await expect.poll(gains).toEqual([0, 0, 0, 0]);
  await expect(previews.last()).toBeDisabled();
  expect(await stored(page, AUDIO_STORAGE_KEY)).toEqual({
    enabled: false,
    volume: 1,
    mix: { menuMusic: 0.2, actions: 0, warnings: 0.4, music: 0.7 },
  });
  expect(await stored(page, BACKGROUND_MUTE_STORAGE_KEY)).toBe(true);
  await page.reload();
  await waitForMatchStartPreferences(page);
  await openOptions(page);
  await audio.click();
  await expect(mute).toBeChecked();
  await expect(background).toBeChecked();
  await expect(sliders.nth(2)).toHaveValue("0");
  await mute.uncheck();
  await area.getByRole("button", { name: "Lautstärken zurücksetzen" }).click();
  expect(await stored(page, AUDIO_STORAGE_KEY)).toEqual({
    enabled: true,
    volume: 0.45,
    mix: { menuMusic: 0.4, actions: 1, warnings: 1, music: 1 },
  });
  await expect(background).toBeChecked();
});

test("System zeigt im Spiel die feste Trace-Regel ohne Spielzugang", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("netgrid.aiDecisionDebugOverlay.v1", "true");
  });
  await createHumanVsAiGame(page, "options-in-match", "corp");
  await expect(page.getByTestId("ai-decision-debug-overlay")).toHaveCount(0);
  await page.getByRole("button", { name: "Optionen öffnen" }).click();
  await page.getByRole("tab", { name: "System", exact: true }).click();
  const area = page.getByRole("tabpanel");
  await expect(area.getByText("Trace-Regel", { exact: true })).toBeVisible();
  await expect(area.getByText("Bot-Diagnose auf diesem Gerät")).toHaveCount(0);
  await expect(area.getByText("Spielzugang", { exact: true })).toHaveCount(0);
  await expect(
    area.getByRole("textbox", { name: "Wiederverbindungslink" }),
  ).toHaveCount(0);
  await expect(
    area.getByRole("button", { name: "Lokale Sitzung löschen" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Über NETGRID" }).click();
  const about = page.getByRole("dialog", { name: "Über NETGRID" });
  await expect(about).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(about).toBeHidden();
  await expect(area).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Optionen öffnen" }),
  ).toBeFocused();
  await expect(page.getByTestId("active-game")).toBeVisible();
});
