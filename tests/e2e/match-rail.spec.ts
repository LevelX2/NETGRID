import { expect, test, type Page, type Locator } from "@playwright/test";
import {
  createHumanVsAiGame,
  createHumanVsHumanLobby,
  joinHumanVsHumanLobby,
  readyAndWaitForActive,
  clickFirstAction,
} from "./helpers/match-flow";
import { expectNoDomOrLocalStorageLeaks } from "./helpers/leak-scan";

const desktop = { width: 1440, height: 900 };
const title = (p: Page, id: string) =>
  p.locator('[data-rail-title="' + id + '"]');
const toggle = (p: Page, id: string) =>
  title(p, id).locator("button[aria-expanded]");
const chatInput = (p: Page) => p.locator(".matchChatForm input");
const log = (p: Page) => p.locator(".matchChatList");
const width = (el: Locator) =>
  el.evaluate((e) => e.getBoundingClientRect().width);
const height = (el: Locator) =>
  el.evaluate((e) => e.getBoundingClientRect().height);
async function detach(p: Page, id: string) {
  const wait = p.waitForEvent("popup");
  await title(p, id).locator(".railMove").click();
  const child = await wait;
  await expect(title(child, id)).toBeVisible();
  await expect(title(p, id)).toHaveCount(0);
  await expect(child.locator("script")).toHaveCount(0);
  await expect(title(child, id)).toHaveCSS("display", "flex");
  return child;
}
async function drag(page: Page, el: Locator, dx: number, dy: number) {
  const box = (await el.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 5 });
  await page.mouse.up();
}
async function send(p: Page, text: string, enter = true) {
  await chatInput(p).fill(text);
  if (enter) await chatInput(p).press("Enter");
  else await p.locator(".matchChatForm button").click();
  await expect(chatInput(p)).toHaveValue("");
  await expect(log(p).locator(".mine").last()).toContainText(text);
}
async function picture(page: Page, name: string) {
  await page.screenshot({ path: test.info().outputPath(name + ".png") });
}

async function leaveMatch(page: Page) {
  await page.getByRole("button", { name: "Aufgeben", exact: true }).click();
  await page
    .getByRole("alertdialog", { name: "Spiel aufgeben?" })
    .getByRole("button", { name: "Aufgeben" })
    .click();
  await page.getByRole("button", { name: "Spielfeld ansehen" }).click();
  await page.getByRole("button", { name: "Startbildschirm" }).click();
  await expect(page.getByTestId("setup-screen")).toBeVisible();
}

test("system chat shows departure and return without unread badges", async ({
  page: corp,
  browser,
}) => {
  const other = await browser.newContext({ viewport: desktop });
  try {
    await corp.setViewportSize(desktop);
    const runner = await other.newPage();
    const join = await createHumanVsHumanLobby(corp, "corp");
    await joinHumanVsHumanLobby(runner, join);
    await readyAndWaitForActive(corp, runner);
    await runner.locator('[aria-controls="match-details-strip"]').click();
    await runner
      .getByTestId("floating-legal-actions")
      .getByRole("button", { name: "Aktionsfenster andocken" })
      .click();
    await runner.getByRole("button", { name: "Partie verlassen" }).click();
    await expect(corp.locator(".opponentOffline")).toHaveText("Offline");
    await expect(title(corp, "chat").locator(".chatUnread")).toHaveCount(0);
    await toggle(corp, "chat").click();
    const notices = log(corp).locator(".system");
    await expect(notices).toHaveCount(1);
    await expect(notices.first()).toContainText("hat die Partie verlassen.");
    await runner
      .locator(".resumeSessionInline")
      .getByRole("button", {
        name: "Fortsetzen",
        exact: true,
      })
      .click();
    await expect(corp.locator(".opponentOffline")).toHaveCount(0);
    await expect(notices).toHaveCount(2);
    await expect(notices.last()).toContainText("ist wieder verbunden.");
    await expect(title(corp, "chat").locator(".chatUnread")).toHaveCount(0);
    await expect(corp.locator(".chronicleList")).not.toContainText(
      "hat die Partie verlassen.",
    );
  } finally {
    await other.close();
  }
});

test("all panel combinations, two players, live windows, reading position and recovery", async ({
  page: corp,
  browser,
}) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  const other = await browser.newContext({ viewport: desktop });
  try {
    const runner = await other.newPage();
    await runner.addInitScript(() => {
      // Exercise the alternate board with opponent HQ backs and a non-overlapping grip.
      localStorage.setItem(
        "netgrid.gameplaySettings.v1",
        JSON.stringify({ fortColumns: false, handPlacement: "board" }),
      );
      window.WebSocket = class extends WebSocket {
        constructor(url: string | URL, protocols?: string | string[]) {
          super(url, protocols);
          if (new URL(url, location.href).pathname === "/ws")
            window.addEventListener("test-offline", () => this.close(), {
              once: true,
            });
        }
      };
    });
    for (const p of [corp, runner])
      p.on("pageerror", (err) => errors.push(err.message));
    await corp.setViewportSize(desktop);
    const join = await createHumanVsHumanLobby(corp, "corp");
    await joinHumanVsHumanLobby(runner, join);
    await readyAndWaitForActive(corp, runner);
    const rail = runner.locator(".rightRail");
    await expect(toggle(runner, "chat")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await picture(runner, "default");
    const panels = ["preview", "chronicle", "chat"];
    for (let mask = 0; mask < 8; mask++) {
      let count = 0;
      for (const [index, id] of panels.entries()) {
        const button = toggle(runner, id);
        const open = Boolean(mask & (1 << index));
        if ((await button.getAttribute("aria-expanded")) !== String(open))
          await button.click();
        await expect(button).toHaveAttribute("aria-expanded", String(open));
        if (open) count++;
      }
      await expect(rail.locator(".section:not(.collapsed)")).toHaveCount(count);
      await expect(rail.locator(".railSplit")).toHaveCount(
        Math.max(0, count - 1),
      );
      for (const el of await rail.locator(".section:not(.collapsed)").all())
        expect(await height(el)).toBeGreaterThan(100);
    }
    const before = await width(rail);
    await drag(runner, rail.locator(".railWidth"), -54, 0);
    expect(await width(rail)).toBeCloseTo(before + 54, 0);
    const preview = runner.getByTestId("card-preview");
    const oldHeight = await height(preview);
    await drag(runner, rail.locator(".railSplit").first(), 0, -42);
    expect(await height(preview)).toBeCloseTo(oldHeight - 42, 0);
    const adjusted = await height(preview);
    await toggle(runner, "chronicle").click();
    expect(await height(preview)).toBeGreaterThan(adjusted);
    await toggle(runner, "chronicle").click();
    expect(await height(preview)).toBeCloseTo(adjusted, 0);

    const plain = "<img src=x onerror=alert(1)> Bin kurz weg.";
    await corp.locator(".matchTopbarToggle").click();
    await send(runner, plain);
    await expect(corp.locator(".matchTopbarToggle .chatUnread")).toHaveText(
      "1",
    );
    expect(await width(corp.locator(".matchTopbarToggle"))).toBe(28);
    await corp.locator(".matchTopbarToggle").click();
    await expect(title(corp, "chat").locator(".chatUnread")).toHaveText("1");
    await toggle(corp, "chat").click();
    await corp.bringToFront();
    await expect(log(corp).locator(".theirs")).toContainText(plain);
    await expect(log(corp).locator("img")).toHaveCount(0);
    await expect(title(corp, "chat").locator(".chatUnread")).toHaveCount(0);
    await send(corp, "Alles klar.", false);
    await expect(log(runner)).toContainText("Alles klar.");
    await expect(runner.getByTestId("chronicle")).not.toContainText(plain);
    await send(runner, "Bin in fünf Minuten zurück.");
    await send(corp, "Gut, ich warte hier.");
    await expect(log(runner)).toContainText("Gut, ich warte hier.");
    await picture(runner, "conversation");
    for (let i = 0; i < 5; i++) await send(corp, "Absprache " + i);
    await runner.bringToFront();
    await chatInput(runner).click();
    await expect(log(runner).locator("article").last()).toBeInViewport();
    await log(runner).evaluate((e) => {
      e.scrollTop = 0;
    });
    await expect(log(runner).locator("article").first()).toBeInViewport();
    await send(corp, "Unten angefügt");
    await expect(log(runner)).toContainText("Unten angefügt");
    await expect(log(runner).locator("article").first()).toBeInViewport();
    await expect(title(runner, "chat").locator(".chatUnread")).toBeVisible();
    await runner.bringToFront();
    await log(runner).evaluate((e) => {
      e.scrollTop = e.scrollHeight;
    });
    await chatInput(runner).click();
    await expect(title(runner, "chat").locator(".chatUnread")).toHaveCount(0);
    const field = runner.getByTestId("active-board");
    const boardWidth = await width(field);
    const card = await detach(runner, "preview");
    await card.setViewportSize({ width: 1024, height: 850 });
    const shown = card.locator(".card.preview");
    await expect(shown).toBeVisible();
    await expect.poll(() => height(shown)).toBeGreaterThan(770);
    expect((await width(shown)) / (await height(shown))).toBeCloseTo(5 / 7, 2);
    const hand = runner.locator(".runnerGripZone").getByTestId("known-card");
    await expect(hand.first()).toBeVisible();
    for (const n of [1, 0]) {
      const chosen = hand.nth(n);
      await chosen.hover();
      const selectedTitle = (await chosen.getAttribute("aria-label"))!.split(
        ", ",
      )[0]!;
      await expect
        .poll(() => shown.getAttribute("aria-label"))
        .toContain(selectedTitle);
    }
    await picture(card, "large-preview");
    const hidden = runner
      .locator(".corpOpponentHqHandPanel")
      .getByTestId("hidden-card")
      .last();
    await hidden.hover();
    await expect(card.getByTestId("hidden-card")).toBeVisible();
    await expect(card.getByTestId("known-card")).toHaveCount(0);
    await expectNoDomOrLocalStorageLeaks(card);
    const history = await detach(runner, "chronicle");
    const latest = history.locator(".chronicleContent").first();
    const anchor = await latest.getAttribute("data-read-key");
    await clickFirstAction(corp, "gain_credit");
    await expect(latest).not.toHaveAttribute("data-read-key", anchor!);
    await history.setViewportSize({ width: 480, height: 240 });
    const list = history.locator(".chronicleList");
    await expect
      .poll(() => list.evaluate((e) => e.scrollHeight - e.clientHeight))
      .toBeGreaterThan(30);
    await list.evaluate((e) => {
      e.scrollTop = e.scrollHeight;
    });
    const last = history.locator(".chronicleEntry").last();
    await expect(last).toBeInViewport();
    await clickFirstAction(corp, "gain_credit");
    await expect(last).toBeInViewport();
    await picture(history, "history");

    await chatInput(runner).fill("Entwurf");
    const chat = await detach(runner, "chat");
    await expect(chatInput(chat)).toHaveValue("Entwurf");
    await chat.bringToFront();
    await chatInput(chat).click();
    await expect(runner.locator(".railMenuToggle .chatUnread")).toHaveCount(0);
    await expect(rail).toHaveCount(0);
    expect(await width(field)).toBeGreaterThan(boardWidth);
    await send(chat, "Im Fenster");
    await expect(log(corp)).toContainText("Im Fenster");
    // Reading above the bottom is observable even when headless windows both have focus.
    await chat.setViewportSize({ width: 370, height: 300 });
    await log(chat).evaluate((e) => {
      e.scrollTop = 0;
    });
    await expect(log(chat).locator("article").first()).toBeInViewport();
    await expect(log(chat).locator("article").last()).not.toBeInViewport();
    await runner.bringToFront();
    await send(corp, "Neue Nachricht");
    await expect(log(chat)).toContainText("Neue Nachricht");
    await expect(runner.locator(".railMenuToggle .chatUnread")).toHaveText("1");
    await chat.bringToFront();
    await log(chat).evaluate((e) => {
      e.scrollTop = e.scrollHeight;
    });
    await chatInput(chat).click();
    await expect(runner.locator(".railMenuToggle .chatUnread")).toHaveCount(0);
    await picture(chat, "chat");
    await chatInput(chat).fill("Weiter schreiben");
    // This click closes its own page before Firefox can acknowledge the input.
    await title(chat, "chat")
      .locator(".railMove")
      .evaluate((el) => {
        requestAnimationFrame(() => (el as HTMLButtonElement).click());
      });
    await expect.poll(() => chat.isClosed()).toBe(true);
    await expect(chatInput(runner)).toHaveValue("Weiter schreiben");
    await expect
      .poll(() =>
        runner.evaluate(
          () =>
            JSON.parse(localStorage.getItem("netgrid.matchRail.v1")!).windows
              .preview,
        ),
      )
      .toMatchObject({ width: 1024, height: 850 });
    await card.close();
    await expect(title(runner, "preview")).toBeVisible();
    await history.close();
    await expect(title(runner, "chronicle")).toBeVisible();
    await expect(rail.locator(".railTitle")).toHaveText([
      "Kartenvorschau",
      "Spielchronik",
      "Chat",
    ]);
    await expect(runner.locator(".chronicleEntry").last()).toBeInViewport();
    await runner.evaluate(() =>
      window.dispatchEvent(new Event("test-offline")),
    );
    const reconnect = runner.getByRole("button", {
      name: "Wieder verbinden",
      exact: true,
    });
    await expect(reconnect).toBeVisible();
    await send(corp, "Während der Unterbrechung");
    await reconnect.click();
    await expect(log(runner)).toContainText("Während der Unterbrechung");
    await expect(chatInput(runner)).toHaveValue("Weiter schreiben");
    await send(runner, "Wieder da");
    await expect(log(corp)).toContainText("Wieder da");

    const detached = await detach(runner, "chat");
    await runner.reload();
    await expect.poll(() => detached.isClosed()).toBe(true);
    await expect(log(runner)).toContainText("Wieder da");
    await expect(log(runner)).toContainText(plain);
    expect(await width(rail)).toBeCloseTo(before + 54, 0);
    await expect.poll(() => height(preview)).toBeCloseTo(adjusted, 0);
    await runner.locator(".railMenuToggle").click();
    await expect(runner.locator(".railMenu [data-preferred]")).toContainText(
      "Chat",
    );
    await runner
      .getByRole("button", { name: "Aufteilung zurücksetzen" })
      .click();
    await expect(toggle(runner, "chat")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(await width(rail)).toBeCloseTo(before, 0);
    await expectNoDomOrLocalStorageLeaks(runner, [plain]);
    const previousChat = await detach(runner, "chat");
    await expect(log(previousChat)).toContainText("Wieder da");
    await leaveMatch(runner);
    await expect.poll(() => previousChat.isClosed()).toBe(true);
    await createHumanVsAiGame(runner, "v1-0-7-ai-desktop");
    await expect(runner.getByTestId("match-chat")).toHaveCount(0);
    await expectNoDomOrLocalStorageLeaks(runner, [plain, "Wieder da"]);
    expect(errors).toEqual([]);
  } finally {
    await other.close();
  }
});

test("AI match, blocked popup, smaller displays, return to start", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await createHumanVsAiGame(page, "v1-0-7-ai-desktop");
  await expect(page.getByTestId("match-chat")).toHaveCount(0);
  await page.evaluate(() => {
    window.open = () => null;
  });
  await title(page, "preview").locator(".railMove").click();
  await expect(page.locator(".railBlocked")).toBeVisible();
  await expect(page.locator(".card.preview")).toBeVisible();
  await page.locator(".railBlocked button").click();
  await picture(page, "laptop");
  await page.setViewportSize({ width: 1000, height: 780 });
  await expect(page.locator(".railWidth")).toBeHidden();
  await expect(title(page, "chronicle")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".phoneBoardBar nav button").nth(2).click();
  await expect(title(page, "preview")).toBeVisible();
  await expect(title(page, "chronicle")).toBeVisible();
  const chrome = (await page.locator(".activeMatchChrome").boundingBox())!;
  expect(
    (await title(page, "preview").boundingBox())!.y,
  ).toBeGreaterThanOrEqual(chrome.y + chrome.height);
  await picture(page, "phone");
  await page.setViewportSize(desktop);
  await page.reload();
  await expect(title(page, "preview")).toBeVisible();
  const first = await detach(page, "preview");
  const second = await detach(page, "chronicle");
  await expect(page.locator(".rightRail")).toHaveCount(0);
  await page.getByRole("button", { name: "Alle Fenster zurückholen" }).click();
  await expect.poll(() => first.isClosed() && second.isClosed()).toBe(true);
  await expect(title(page, "preview")).toBeVisible();
  await expect(title(page, "chronicle")).toBeVisible();
  const win = await detach(page, "preview");
  await leaveMatch(page);
  await expect.poll(() => win.isClosed()).toBe(true);
});
