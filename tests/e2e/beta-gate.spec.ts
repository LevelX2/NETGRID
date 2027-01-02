import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };

const web = new URL("../../apps/web/", import.meta.url);
const cssUrl = new URL("app/globals.css", web);
const css = readFileSync(cssUrl, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, p: string) => readFileSync(new URL(p, cssUrl), "utf8"),
);
const client = build({
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(web),
    contents: `
import {createRoot} from "react-dom/client";
import {IntlProvider} from "use-intl/react";
import {BetaGate} from "./features/account/BetaGate";
import {AccountPanel} from "./features/account/AccountPanel";
import {useEffect} from "react";
import {ProfilePreferences} from "./features/settings/ProfilePreferences";
const accountSession = {
  status: "authenticated", account: { accountId:"test", displayName: "Rin", role: window.role }, session: { sessionId: "test-session", authStrength: "password" },
  accessPolicy: { mode: window.lan ? "protected" : "invite_only", betaAdmissionEnabled: !window.lan, legalPages: { imprint: "## Betreiber\\nRin Beispiel\\nMusterweg 1\\n\\nKontakt: <b>rin</b>", privacyDe: "", privacyEn: "English text", privacyFr: "Texte français", termsDe: "Fair spielen", termsEn: "", termsFr: "" } }, csrfToken: "test-csrf", required: true,
};
function Game() {
  useEffect(() => {
    window.playing = true;
    return () => { window.playing = false; };
  }, []);
  return <input aria-label="Draft"/>;
}
createRoot(document.querySelector("#root")).render(
  <IntlProvider locale="de" timeZone="Europe/Berlin" messages={window.messages}>
    <ProfilePreferences session={accountSession}>
      <BetaGate accountSession={accountSession}>
        {() => window.lan ? <AccountPanel accountSession={accountSession}/> : <Game/>}
      </BetaGate>
    </ProfilePreferences>
  </IntlProvider>
);
    `,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    "process.env": "{}",
  },
});

for (const [lan, origin, statusUrl] of [
  [true, "http://192.168.1.20:13100", "http://127.0.0.1:13100/maintenance/status"],
  [false, "https://netgrid.test", "https://netgrid.test/maintenance/status"],
] as const) {
  test("maintenance links from " + origin, async ({ page }) => {
    await page.route("**/*", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/")
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><html data-netgrid-server-origin="' +
            origin + '"><body><div id="root"></div></body></html>',
        });
      if (path === "/api/account/beta")
        return route.fulfill({
          json: { state: "outside", serverTime: Date.now(), maintenance: "off" },
        });
      if (path === "/api/account/ui-preferences")
        return route.fulfill({ json: { options: {} } });
      return route.abort();
    });
    await page.goto(origin + "/?matchId=example#game");
    await page.addScriptTag({
      content:
        'window.role="admin";window.lan=' + lan + ";window.messages=" +
        JSON.stringify(de) + ";" + (await client).outputFiles[0]!.text,
    });
    if (!lan) await page.getByRole("button", { name: /Rin.*Profil/ }).click();
    await page.getByText(de.Account.panel.administration, { exact: true }).click();
    const links = page.getByRole("link", { name: de.Account.panel.backend });
    await expect(links).toHaveCount(lan ? 1 : 2);
    for (const link of await links.all()) {
      await expect(link).toHaveJSProperty("href", statusUrl);
      await expect(link).toHaveAttribute("target", "_blank");
    }
  });
}

for (const role of ["user", "admin"] as const) {
  test(`waiting room for ${role} limits polling and only runs the game with a slot`, async ({
    page,
  }, testInfo) => {
    const admin = role === "admin";
    const portrait = admin ? "netgrid" : "runner-1";
    const commands: string[] = [];
    const revisions: string[] = [];
    const pictures: string[] = [];
    let state = admin ? "outside" : "waiting";
    let revision = "a";
    const origin = "https://netgrid.test";
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.clock.install();
    // Five equal ranges leave one value unused. Retry it before loading a picture.
    await page.addInitScript((last) => {
      const original = crypto.getRandomValues.bind(crypto);
      // Returning from the game mounts a new waiting room with its own draw.
      const values = [0xffffffff, last ? 0xfffffffe : 0, 0x80000000];
      crypto.getRandomValues = (array) => {
        if (!(array instanceof Uint32Array) || array.length !== 1)
          return original(array);
        if (!values.length) throw Error("unexpected waiting room image draw");
        array.fill(values.shift()!);
        return array;
      };
    }, admin);
    await page.route(origin + "/**", async (route) => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      if (path === "/")
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><html lang="de" data-netgrid-server-origin="https://netgrid.test"><body><div id="root"></div></body></html>',
        });
      if (path === "/api/account/ui-preferences")
        return route.fulfill({
          json: { chronicleWidth: "wide", options: { portrait } },
        });
      if (/^\/(brand|backgrounds|portraits)\/[\w.-]+\.webp$/.test(path)) {
        if (path.startsWith("/backgrounds/")) pictures.push(path);
        return route.fulfill({
          path: fileURLToPath(new URL("public" + path, web)),
        });
      }
      if (path !== "/api/account/beta") return route.abort();
      const body = req.postDataJSON();
      commands.push(body.action);
      if (body.knownRevision) revisions.push(body.knownRevision);
      expect(body.waitingRoom).toBe(true);
      const serverTime = Date.now();
      if (body.knownRevision === revision)
        return route.fulfill({ json: { unchanged: true, serverTime } });
      if (body.action === "accept" && body.offerId === "reserved")
        state = "seated";
      if (body.action === "join")
        state = admin && revision === "a" ? "waiting" : "seated";
      return route.fulfill({
        json: {
          state,
          used: 20,
          limit: 20,
          admissionOpen: true,
          newMatchesOpen: true,
          maintenance: "off",
          serverTime,
          revision: state === "seated" ? undefined : revision,
          queuePosition: 4,
          announcement: {
            text: revision === "a" ? "Heute Freibier!" : "Morgen Wartung",
            important: false,
            deadlineAt: null,
          },
          offerId: "reserved",
          offerExpiresAt: serverTime + 90000,
        },
      });
    });
    await page.goto(origin);
    await page.addStyleTag({ content: css });
    await page.addScriptTag({
      content:
        "window.role=" +
        JSON.stringify(role) +
        ";window.messages=" +
        JSON.stringify(de) +
        ";" +
        (await client).outputFiles[0]!.text,
    });
    if (admin) {
      await expect(
        page.getByRole("link", { name: de.Account.panel.backend }),
      ).toBeVisible();
      await expect(page.getByText(de.BetaPlayerAccess.full)).toBeVisible();
      expect(commands).toEqual(["presence"]);
      await page
        .getByRole("button", { name: de.BetaPlayerAccess.queue })
        .click();
    } else {
      await expect(
        page.getByRole("link", { name: de.Account.panel.backend }),
      ).toHaveCount(0);
    }
    await expect(page.getByRole("heading", { name: "Platz 4" })).toBeVisible();
    await expect(page.getByText("Noch 3 Spieler vor dir")).toBeVisible();
    await expect(page.getByText(de.BetaPlayerAccess.explanation)).toBeVisible();
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await expect(page.getByText(de.BetaPlayerAccess.hosting)).toBeVisible();
    const installation = page.getByRole("link", {name: de.BetaPlayerAccess.installation});
    await expect(installation).toHaveAttribute("href", "https://github.com/LevelX2/NETGRID/wiki/Installation");
    await expect(installation).toHaveAttribute("target", "_blank");
    const guide = page.getByRole("link", {
      name: de.BetaPlayerAccess.playGuide,
    });
    await expect(guide).toBeVisible();
    await expect(guide).toHaveAttribute(
      "href",
      "https://boardgamegeek.com/thread/736406/guide-how-to-play-netrunner",
    );
    await expect(guide).toHaveAttribute("hreflang", "en");
    await expect(guide).toHaveAttribute("target", "_blank");
    await expect(guide).toHaveAttribute("rel", "noopener noreferrer");
    const project = page.getByRole("link", { name: de.Account.panel.project });
    await expect(project).toBeVisible();
    await expect(project).toHaveAttribute(
      "href",
      "https://github.com/LevelX2/NETGRID",
    );
    await expect(project).toHaveAttribute("target", "_blank");
    const updates = page.getByRole("link", { name: de.Settings.whatsNew });
    await expect(updates).toBeVisible();
    await expect(updates).toHaveAttribute(
      "href",
      "https://github.com/LevelX2/NETGRID/wiki/Update-History",
    );
    await expect(updates).toHaveAttribute("target", "_blank");
    await expect(updates).toHaveAttribute("rel", "noopener noreferrer");
    const info = page.getByRole("dialog");
    await page.getByRole("button", { name: de.About.link }).click();
    await expect(info).toContainText("Richard Garfield");
    for (const description of [
      de.About.setOriginal,
      de.About.setSilent,
      de.About.setChrysalid,
      de.About.setPatterns,
      de.About.setMaintenance,
    ]) {
      await expect(
        info.getByRole("listitem").filter({ hasText: description }),
      ).toHaveCount(1);
    }
    await page.keyboard.press("Escape");
    await expect(info).not.toBeVisible();
    // Without a German version an available one is shown.
    await page.getByRole("button", { name: de.About.privacy }).click();
    await expect(info.locator('[lang="en"]')).toHaveText("English text");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: de.About.terms }).click();
    await expect(info.locator('[lang="de"]')).toHaveText("Fair spielen");
    await page.keyboard.press("Escape");
    // Operator text is never read as markup.
    await page.getByRole("button", { name: de.About.imprint }).click();
    await expect(
      info.getByRole("heading", { name: "Betreiber" }),
    ).toBeVisible();
    await expect(info).toContainText("Kontakt: <b>rin</b>");
    await info.getByRole("button", { name: de.About.close }).click();
    await expect(info).not.toBeVisible();
    await expect(page.getByRole("img", { name: "NETGRID" })).toBeVisible();
    const profile = page.getByRole("button", { name: /Rin.*Profil/ });
    await expect(
      profile.locator(`[data-portrait="${portrait}"]`),
    ).toBeVisible();
    await page.evaluate(async () =>
      Promise.all(Array.from(document.images, (img) => img.decode())),
    );
    await page.screenshot({ path: testInfo.outputPath("desktop.png") });
    await page
      .getByRole("button", { name: de.ServerOverview.collapseNotice })
      .click();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(updates).toBeVisible();
    await expect(page.getByText("Heute Freibier!")).toHaveCount(0);
    await page.screenshot({
      path: testInfo.outputPath("mobile.png"),
      fullPage: true,
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    await page.clock.fastForward(11000);
    const initial = admin ? ["presence", "join"] : ["presence"];
    expect(commands).toEqual(initial);
    const poll = async (ms: number) => {
      const done = page.waitForResponse(origin + "/api/account/beta");
      await page.clock.fastForward(ms);
      await (await done).finished();
    };
    await poll(4100);
    expect(commands).toEqual([...initial, "presence"]);
    expect(revisions).toEqual(["a"]);
    await expect(
      page.getByRole("button", { name: de.ServerOverview.expandNotice }),
    ).toBeVisible();
    revision = "b";
    state = "offered";
    await poll(15100);
    await expect(
      page.getByText("Morgen Wartung", { exact: false }),
    ).toBeVisible();
    await expect(guide).toHaveCount(0);
    expect(pictures).toHaveLength(1);
    expect(pictures[0]).toContain(
      admin ? "netgrid-queue-5." : "netgrid-queue-1.",
    );
    await page
      .getByRole("button", { name: de.BetaPlayerAccess.accept })
      .click();
    const draft = page.getByRole("textbox");
    await draft.fill("Unsaved");
    await expect.poll(() => page.evaluate("window.playing")).toBe(true);
    state = "outside";
    await poll(4200);
    await expect(draft).toBeHidden();
    await expect.poll(() => page.evaluate("window.playing")).toBe(false);
    await expect(page.locator(".betaGateImage")).toHaveAttribute(
      "src",
      /netgrid-queue-3\./,
    );
    await page.getByRole("button", { name: de.BetaPlayerAccess.queue }).click();
    await expect(draft).toHaveValue("Unsaved");
  });
}
