import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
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
 import {StartScreen} from "./features/app-shell/StartScreen";
 import {ActiveMatchTopbar} from "./features/app-shell/ActiveMatchTopbar";
 const {locale,messages,enabled,area,diagnostics,privateOnly,internetBeta=enabled}=window.fixture;
 const csrf=enabled?"test":undefined;
 const status={connection:"online",statusText:"Online",privateInternetBeta:internetBeta,releaseChannel:internetBeta?"beta":undefined};
 const lobbyProps={
   lobby:{matchId:"example",matchStatus:"waiting_for_runner",matchVersion:1,
     isPublic:false,side:"corp",eventTail:[],opponentStatus:{side:"runner",connected:false}},
   joinVolume:0, send:()=>true
 };
 const root=createRoot(document.querySelector("main"));
 window.renderReport=(v)=>root.render(<IntlProvider timeZone="Europe/Berlin" locale={locale} messages={messages}>
 {area==="game" ?
   <ActiveMatchTopbar {...status} workspace={v===6?"game":"catalog"} activeMatchIsGame={v===6}
     canForfeit canOpenDeckGuide railMenu={<button data-testid="rail-menu">Panels</button>}
     chronicleWidth="wide" appName="NETGRID" appStatusLabel="1234"
     reportOptions={{csrf,privateDiagnostics:diagnostics,publicReporting:!privateOnly,match:{matchId:v===99?"other-match":"fixture-match",matchVersion:v,stateVersion:4,sessionToken:"private"},
       diagnosticSeat:{matchId:v===99?"other-match":"fixture-match",side:"corp",seatToken:"synthetic-seat-secret"}}}/>
   : <StartScreen {...status} accountActive={enabled} entryTab={v===6?(area==="lobby"?"play":area):"catalog"}
     lobbyProps={area==="lobby" || area==="decks" ? lobbyProps : null}
     reportCsrf={csrf} privateDiagnostics={diagnostics} publicReporting={!privateOnly} brand={{appName:"NETGRID"}} statusLabel="1234" panels={{}}
     topbarStickyEnabled topbarHeightPx={63} colorScheme="dark" />}

 <span data-testid="report-ready"/>
 </IntlProvider>);
 window.renderReport(6);
 `,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  plugins: [
    {
      name: "no-optional-card-image-catalog",
      setup(builder) {
        // Only shell/report UI is mounted. Real card-image assets are an optional
        // generated product input; this synthetic fixture uses an empty catalog.
        builder.onResolve(
          { filter: /\/card-assets\/browser-display-assets\.json$/ },
          () => ({
            path: "empty-browser-display-assets",
            namespace: "issue-report-fixture",
          }),
        );
        builder.onLoad(
          { filter: /.*/, namespace: "issue-report-fixture" },
          () => ({
            loader: "json",
            contents: JSON.stringify({
              schemaVersion: "browser-display-assets-v1",
              localizedDeCardSkinData: { cards: [] },
              fullCardImageCollections: [],
            }),
          }),
        );
      },
    },
  ],
  define: {
    "process.env": JSON.stringify({
      NODE_ENV: "production",
      NEXT_PUBLIC_NETGRID_BUILD_NUMBER: "1234",
    }),
  },
});
for (const [locale, messages, width, answer, area] of [
  ["de", de, 980, "published", "game"],
  ["de", de, 1024, "published", "lobby"],
  ["en", en, 1200, "published", "options"],
  ["fr", fr, 375, "duplicate", "decks"],
  ["en", en, 320, "guest", "play"],
  ["de", de, 350, "unknown", "play"],
] as const) {
  test(
    "issue report " + locale + " " + answer + " " + area,
    async ({ page }, info) => {
      await page.setViewportSize({ width, height: 800 });
      const t = messages.IssueReport;
      const enabled = answer !== "guest";
      const events: string[] = [];
      const submissions: unknown[] = [];
      await page.route("**/*", (route) => {
        const req = route.request();
        if (req.url() === "https://netgrid.test/")
          return route.fulfill({
            contentType: "text/html",
            body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><main class="app" data-theme="black"></main></body></html>',
          });
        if (
          req.url() === "https://netgrid.test/api/account/issues" &&
          req.method() === "POST" &&
          req.headers()["x-netgrid-csrf"] === "test"
        ) {
          submissions.push(req.postDataJSON());
          return route.fulfill(
            answer === "unknown"
              ? { status: 502, json: { error: { code: "issue_unconfirmed" } } }
              : { json: { number: 23, status: answer } },
          );
        }
        if (req.url() === "https://netgrid.test/api/account/issues/preview") {
          const metadata = req.postDataJSON();
          expect(metadata).toEqual({
            area,
            webBuild: "1234",
            ...(area === "game"
              ? { matchId: "fixture-match", matchVersion: 6, stateVersion: 4 }
              : {}),
          });
          return route.fulfill({
            json: {
              lines: [
                "Web build 1234 (vom Client gemeldet)",
                "Katalogstand (Server): fnv1a:12345678",
                ...(area === "game"
                  ? [
                      "Partie: fixture-match",
                      "match version 6 · state version 4",
                    ]
                  : []),
              ],
            },
          });
        }
        if (req.url() === "https://netgrid.test/api/account/issues/diagnostics")
          return route.fulfill({
            status: 404,
            json: { error: { code: "unavailable" } },
          });
        if (new URL(req.url()).pathname === "/health")
          return route.fulfill({ status: 403, body: "admin only" });
        if (req.url().includes("github")) events.push(req.url());
        return route.abort();
      });
      await page.goto("https://netgrid.test/");
      await page.addStyleTag({ content: css });
      await page.addScriptTag({
        content:
          "window.fixture=" +
          JSON.stringify({
            locale,
            messages,
            enabled,
            area,
            diagnostics: area === "game",
          }) +
          ";" +
          (await client).outputFiles[0]!.text,
      });
      await expect(page.getByTestId("report-ready")).toBeAttached();
      await expect(page.getByText("1234", { exact: true })).toBeVisible();
      const betaBadge = page.getByText(messages.AppShell.runtimeStatus.releaseChannel.beta, {
        exact: true,
      });
      if (enabled) await expect(betaBadge).toBeVisible();
      else await expect(betaBadge).toHaveCount(0);
      const trigger = page.getByRole("button", { name: t.title });
      if (!enabled) {
        await expect(trigger).toHaveCount(0);
        await expect(page.locator('dialog, a[href*="/NETGRID/issues"]')).toHaveCount(0);
        expect(submissions).toEqual([]);
        expect(events).toEqual([]);
        return;
      }
      await expect(
        page.locator("header.topbar .connection + button"),
      ).toHaveAccessibleName(t.title);
      const statusBox = await page.locator(".connection").boundingBox();
      const buttonBox = await trigger.boundingBox();
      expect(buttonBox!.x).toBeGreaterThan(statusBox!.x + statusBox!.width);
      expect(buttonBox!.x + buttonBox!.width).toBeLessThanOrEqual(width);
      if (area === "game") {
        await page.setViewportSize({ width: 2000, height: 800 });
        const header = page.locator("#match-topbar");
        const nav = (await header.locator(".activeWorkspaceNav").boundingBox())!;
        const report = (await trigger.boundingBox())!;
        const menu = (await page.getByTestId("rail-menu").boundingBox())!;
        const toggle = (await header.locator(".rightRailHeaderToggle").boundingBox())!;
        const right = await header.evaluate((el) =>
          el.getBoundingClientRect().right - parseFloat(getComputedStyle(el).paddingRight),
        );
        expect(nav.x).toBeGreaterThan(right / 2);
        expect(report.x + report.width).toBeLessThan(menu.x);
        expect(menu.x + menu.width).toBeLessThan(toggle.x);
        expect(toggle.x + toggle.width).toBeCloseTo(right, 0);
        expect(report.y + report.height / 2).toBeCloseTo(toggle.y + toggle.height / 2, 0);
        await expect(header.getByRole("button", { name: "KI für mein Deck fragen" })).toHaveCount(0);
        await page.setViewportSize({ width, height: 800 });
      }
      await trigger.click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      if (area === "game") {
        await expect(page.locator("dialog:modal")).toHaveCount(0);
        await page.evaluate(() => {
          document.body.style.height = "3000px";
          const button = document.createElement("button");
          button.textContent = "Play card";
          button.style.cssText = "position:fixed;left:12px;top:200px";
          button.onclick = () => { button.textContent = "Played"; };
          document.body.append(button);
        });
        const handle = (await dialog.locator("h2").boundingBox())!;
        const before = (await dialog.boundingBox())!;
        await page.mouse.move(handle.x + 12, handle.y + 10);
        await page.mouse.down();
        await page.mouse.move(handle.x + 175, handle.y + 10);
        await page.mouse.up();
        const moved = (await dialog.boundingBox())!;
        expect(moved.x).toBeGreaterThan(before.x + 100);
        await page.getByText("Play card", {exact: true}).click();
        await expect(page.getByText("Played", {exact: true})).toHaveCount(0);
        await page.mouse.move(50, 320);
        await page.mouse.wheel(0, 360);
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
        expect((await dialog.boundingBox())!.y).toBeCloseTo(moved.y, 0);
      }
      const publicMetadata = dialog.getByTestId("issue-public-metadata");
      await expect(publicMetadata).toContainText("Web build 1234");
      await expect(publicMetadata).toContainText("fnv1a:12345678");
      if (area === "game") {
        await expect(publicMetadata).toContainText("Partie: fixture-match");
        await expect(publicMetadata).toContainText(
          "match version 6 · state version 4",
        );
      } else
        await expect(publicMetadata).not.toContainText(/Partie:|match version/);

      const text = "Beim Ziehen einer Karte bleibt der Zähler unverändert.";
      await dialog.getByRole("textbox").fill(text);
      expect(submissions).toEqual([]);
      expect(events).toEqual([]);
      const link = dialog.getByRole("link");
      await expect(link).toHaveAttribute("referrerpolicy", "no-referrer");
      await page.evaluate("window.renderReport(12)");
      await expect(dialog).toContainText(t.areas[area]);
      await expect(dialog).not.toContainText(t.areas.catalog);
      if (area !== "game") await expect(dialog).not.toContainText(t.clock);
      if (area === "game")
        await expect(dialog.getByText(t.diagnostics.unavailable)).toBeVisible();
      const submit = dialog.getByRole("button", { name: t.publish });
      await expect(submit).toBeDisabled();
      const category = dialog.getByRole("combobox", { name: t.kind });
      const consent = dialog.getByRole("checkbox");
      await expect(category).toHaveValue("bug");
      await consent.check();
      await category.selectOption("feedback");
      await expect(consent).not.toBeChecked();
      await expect(submit).toBeDisabled();
      await expect(dialog.getByRole("textbox")).toHaveAccessibleName(
        t.feedbackDescription,
      );
      await consent.check();
      await dialog.getByRole("textbox").fill(text + " ");
      await expect(consent).not.toBeChecked();
      await expect(submit).toBeDisabled();
      expect(submissions).toEqual([]);
      expect(events).toEqual([]);
      await consent.check();
      await dialog.screenshot({ path: info.outputPath("dialog.png") });
      await submit.click();
      await expect(dialog.getByRole("status")).toHaveText(t[answer]);
      expect(submissions).toEqual([
        {
          kind: "feedback",
          text,
          webBuild: "1234",
          confirmed: true,
          area,
          ...(area === "game"
            ? { matchId: "fixture-match", matchVersion: 6, stateVersion: 4 }
            : {}),
        },
      ]);
      await expect(submit).toHaveCount(0);
      await expect(link).toHaveAttribute(
        "href",
        "https://github.com/LevelX2/NETGRID/issues" +
          (answer === "unknown" ? "" : "/23"),
      );

      expect(
        await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      expect(events).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(dialog).not.toBeVisible();
    },
  );
}

for (const [locale, messages] of [
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const) {
  test(
    "private diagnostics are separate and do not render hidden data " + locale,
    async ({ page }) => {
      const t = messages.IssueReport;
      const d = t.diagnostics;
      const requests: { body: unknown; seat?: string }[] = [];
      const submissions: unknown[] = [];
      const hiddenMarker = "UNRENDERED_SYNTHETIC_HIDDEN_MARKER";
      let versions = 1;
      let diagnosticAttempts = 0;
      const diagnosticOffer = (
        full = "not_requested",
        ownFullPending = false,
      ) => ({
        reference: "opaque-diagnostic-" + versions,
        policy: {
          recipientId: "private-" + versions,
          recipientLabel: "Private " + versions,
          retentionDays: 14,
          policyVersion: "policy-" + versions,
        },
        available: { technical: true, full: true },
        fullRequiresBoth: true,
        scopeStatuses: { technical: "not_requested", full },
        ownFullPending,
        status: full,
        unexpected: hiddenMarker,
      });
      await page.route("**/*", (route) => {
        const req = route.request();
        switch (req.url()) {
          case "https://netgrid.test/":
            return route.fulfill({
              contentType: "text/html",
              body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><main class="app" data-theme="black"></main></body></html>',
            });
          case "https://netgrid.test/api/account/issues/diagnostics": {
            const body = req.postDataJSON() as { action: string };
            const seat = req.headers()["x-netgrid-diagnostic-seat"];
            requests.push({ body, ...(seat ? { seat } : {}) });
            if (body.action === "open") {
              return route.fulfill({
                json: diagnosticOffer(),
              });
            }
            if (body.action === "withdraw")
              return route.fulfill({
                json: { ...diagnosticOffer(), withdrawnScopes: ["full"] },
              });
            diagnosticAttempts++;
            if (diagnosticAttempts === 1) {
              versions++;
              return route.fulfill({
                status: 409,
                json: { error: { code: "stale", message: hiddenMarker } },
              });
            }
            if (diagnosticAttempts === 2)
              return route.fulfill({
                json: diagnosticOffer("transport_failed", true),
              });
            return route.fulfill({
              json: diagnosticOffer("awaiting_consent", true),
            });
          }
          case "https://netgrid.test/api/account/issues":
            submissions.push(req.postDataJSON());
            expect(req.headers()["x-netgrid-diagnostic-seat"]).toBeUndefined();
            return route.fulfill({ json: { number: 23, status: "published" } });
          default:
            return route.abort();
        }
      });
      await page.goto("https://netgrid.test/");
      await page.addStyleTag({ content: css });
      await page.addScriptTag({
        content:
          "window.fixture=" +
          JSON.stringify({
            locale,
            messages,
            enabled: true,
            area: "game",
            diagnostics: true,
          }) +
          ";" +
          (await client).outputFiles[0]!.text,
      });
      await page.getByRole("button", { name: t.title }).click();
      const dialog = page.getByRole("dialog", { name: t.title });
      const panel = dialog.getByRole("group", { name: d.title });
      const technical = panel.getByRole("checkbox", {
        name: new RegExp(d.technical),
      });
      const full = panel.getByRole("checkbox", { name: new RegExp(d.full) });
      const send = panel.getByRole("button", { name: d.send });
      const publicConsent = dialog.getByRole("checkbox", { name: t.confirm });
      await expect(technical).not.toBeChecked();
      await expect(full).not.toBeChecked();
      await expect(send).toBeDisabled();
      await expect(panel).toContainText("Private 1");
      await expect(panel).toContainText("14");
      await expect(panel).toContainText(d.hidden);
      await expect(panel).toContainText(d.both);
      await expect(dialog).not.toContainText(hiddenMarker);
      expect(requests[0]).toMatchObject({
        body: {
          action: "open",
          matchId: "fixture-match",
          side: "corp",
          area: "game",
          matchVersion: 6,
          stateVersion: 4,
          webBuild: "1234",
        },
        seat: "synthetic-seat-secret",
      });
      expect(requests[0]?.body).not.toHaveProperty("seatToken");
      expect(requests[0]?.body).not.toHaveProperty("sessionToken");
      await technical.check();
      await technical.uncheck();
      await expect(send).toBeDisabled();
      expect(requests).toHaveLength(1);
      await technical.check();
      await send.click();
      await expect(dialog.getByText(d.stale)).toBeVisible();
      await expect(dialog).not.toContainText(hiddenMarker);
      await dialog.getByRole("button", { name: d.refresh }).click();
      await expect(panel).toContainText("Private 2");
      await expect(technical).not.toBeChecked();
      await expect(full).not.toBeChecked();
      await expect(send).toBeDisabled();
      await full.check();
      await send.click();
      await expect(panel.getByText(d.retry)).toBeVisible();
      await panel.getByRole("button", { name: d.retryButton }).click();
      await expect(panel.getByText(d.ownPending)).toBeVisible();
      expect(requests.slice(3, 5)).toEqual([
        {
          body: {
            action: "submit",
            reference: "opaque-diagnostic-2",
            recipientId: "private-2",
            policyVersion: "policy-2",
            scopes: ["full"],
          },
          seat: "synthetic-seat-secret",
        },
        {
          body: {
            action: "submit",
            reference: "opaque-diagnostic-2",
            recipientId: "private-2",
            policyVersion: "policy-2",
            scopes: ["full"],
          },
          seat: "synthetic-seat-secret",
        },
      ]);
      await expect(dialog).not.toContainText(hiddenMarker);
      expect(submissions).toEqual([]);
      await panel.getByRole("button", { name: d.withdraw }).click();
      await expect(
        panel.getByText(d.scopeWithdrawn.replace("{scope}", d.fullScope)),
      ).toBeVisible();
      await expect(full).not.toBeChecked();
      await dialog.getByRole("textbox").fill("Synthetic public issue content.");
      await expect(publicConsent).not.toBeChecked();
      await expect(
        dialog.getByRole("button", { name: t.publish }),
      ).toBeDisabled();
      await publicConsent.check();
      await dialog.getByRole("button", { name: t.publish }).click();
      await expect(dialog.getByRole("status")).toHaveText(t.published);
      expect(submissions).toEqual([
        {
          kind: "bug",
          text: "Synthetic public issue content.",
          webBuild: "1234",
          confirmed: true,
          area: "game",
          matchId: "fixture-match",
          matchVersion: 6,
          stateVersion: 4,
          diagnosticReference: "opaque-diagnostic-2",
        },
      ]);
    },
  );
}

test("private-only reporting works with public issue publishing disabled", async ({
  page,
}) => {
  const d = en.IssueReport.diagnostics;
  const overviewRequests: { url: URL; headers: Record<string, string> }[] = [];
  let privateCalls = 0;
  let publicCalls = 0;
  const diagnosticOffer = (technical = "not_requested") => ({
    reference: "opaque-diagnostic",
    policy: {
      recipientId: "operator",
      recipientLabel: "Local operator",
      retentionDays: 7,
      policyVersion: "local-policy",
    },
    available: { technical: true, full: false },
    fullRequiresBoth: false,
    scopeStatuses: { technical, full: "not_requested" },
    ownFullPending: false,
    status: technical,
  });
  await page.route("**/*", (route) => {
    const req = route.request();
    if (req.url() === "https://netgrid.test/")
      return route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><main class="app"></main></body></html>',
      });
    const requestUrl = new URL(req.url());
    if (
      requestUrl.origin === "https://netgrid.test" &&
      requestUrl.pathname === "/api/server/overview" &&
      req.method() === "POST"
    ) {
      overviewRequests.push({ url: requestUrl, headers: req.headers() });
      return route.fulfill({ status: 404 });
    }
    if (req.url() === "https://netgrid.test/api/account/issues") publicCalls++;
    if (req.url() !== "https://netgrid.test/api/account/issues/diagnostics")
      return route.abort();
    privateCalls++;
    if (req.postDataJSON().action === "open")
      return route.fulfill({
        json: diagnosticOffer(),
      });
    expect(req.postDataJSON().scopes).toEqual(["technical"]);
    return route.fulfill({ json: diagnosticOffer("queued") });
  });
  await page.goto("https://netgrid.test/");
  await page.addScriptTag({
    content:
      "window.fixture=" +
      JSON.stringify({
        locale: "en",
        messages: en,
        enabled: true,
        area: "game",
        diagnostics: true,
        privateOnly: true,
        internetBeta: false, // LAN: the overview sends its own summary heartbeat.
      }) +
      ";" +
      (await client).outputFiles[0]!.text,
  });
  await page.getByRole("button", { name: d.title }).click();
  const dialog = page.getByRole("dialog", { name: d.title });
  await expect(dialog.getByRole("textbox")).toHaveCount(0);
  await expect(
    dialog.getByRole("button", { name: en.IssueReport.publish }),
  ).toHaveCount(0);
  await expect(dialog.getByRole("link")).toHaveCount(0);
  await expect(
    dialog.getByRole("checkbox", { name: new RegExp(d.full) }),
  ).toBeDisabled();
  const technical = dialog.getByRole("checkbox", {
    name: new RegExp(d.technical),
  });
  const send = dialog.getByRole("button", { name: d.send });
  await technical.check();
  await page.evaluate("window.renderReport(99)");
  await expect(dialog.getByText(d.stale)).toBeVisible();
  await expect(send).toBeDisabled();
  await expect(technical).not.toBeChecked();
  await page.evaluate("window.renderReport(6)");
  await expect(technical).toBeEnabled();
  await expect(technical).not.toBeChecked();
  await expect(send).toBeDisabled();
  await technical.check();
  await send.click();
  await expect(
    dialog.getByText(d.scopeQueued.replace("{scope}", d.technicalScope)),
  ).toBeVisible();
  await expect
    .poll(() =>
      overviewRequests.some(
        ({ url }) => url.searchParams.get("view") === "summary",
      ),
    )
    .toBe(true);
  for (const { headers } of overviewRequests) {
    expect(headers["x-netgrid-csrf"]).toBeUndefined();
    expect(headers["x-netgrid-diagnostic-seat"]).toBeUndefined();
  }
  expect(privateCalls).toBe(2);
  expect(publicCalls).toBe(0);
});

for (const [locale, messages] of [
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const) {
  test(
    "reopened own consent, technical replacement and late withdrawal " + locale,
    async ({ page }) => {
      const t = messages.IssueReport;
      const d = t.diagnostics;
      const statuses = { technical: "not_requested", full: "awaiting_consent" };
      const actions: {
        action: string;
        scopes?: string[];
        revokePendingFull?: boolean;
      }[] = [];
      let ownFullPending = false;
      await page.route("**/*", (route) => {
        const req = route.request();
        if (req.url() === "https://netgrid.test/")
          return route.fulfill({
            contentType: "text/html",
            body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><main class="app"></main></body></html>',
          });
        if (req.url() !== "https://netgrid.test/api/account/issues/diagnostics")
          return route.abort();
        const request = req.postDataJSON() as (typeof actions)[number];
        actions.push(request);
        const withdrawnScopes: string[] = [];
        if (
          request.action === "submit" &&
          request.scopes?.[0] === "technical"
        ) {
          expect(ownFullPending).toBe(true);
          ownFullPending = false;
          withdrawnScopes.push("full");
          statuses.technical = "stored";
          statuses.full = "not_requested";
        } else if (
          request.action === "submit" &&
          request.scopes?.[0] === "full"
        ) {
          ownFullPending = true;
          statuses.full = "awaiting_consent";
        }
        return route.fulfill({
          json: {
            reference: "opaque-diagnostic-r3",
            policy: {
              recipientId: "operator",
              recipientLabel: "Local operator",
              retentionDays: 7,
              policyVersion: "local-policy",
            },
            available: { technical: true, full: true },
            fullRequiresBoth: true,
            status: statuses.full,
            ownFullPending,
            scopeStatuses: statuses,
            withdrawnScopes,
          },
        });
      });
      await page.goto("https://netgrid.test/");
      await page.addStyleTag({ content: css });
      await page.addScriptTag({
        content:
          "window.fixture=" +
          JSON.stringify({
            locale,
            messages,
            enabled: true,
            area: "game",
            diagnostics: true,
            privateOnly: true,
          }) +
          ";" +
          (await client).outputFiles[0]!.text,
      });
      const opener = page.getByRole("button", { name: d.title });
      const dialog = page.getByRole("dialog", { name: d.title });
      const panel = dialog.getByRole("group", { name: d.title });
      const technical = panel.getByRole("checkbox", {
        name: new RegExp(d.technical),
      });
      const full = panel.getByRole("checkbox", { name: new RegExp(d.full) });
      const send = panel.getByRole("button", { name: d.send });
      const withdraw = panel.getByRole("button", { name: d.withdraw });
      const close = dialog.getByRole("button", { name: t.close });
      await opener.click();
      // Global awaiting without an actor-bound approval must not appear as ours.
      await expect(full).not.toBeChecked();
      await expect(panel.getByText(d.ownPending)).toHaveCount(0);
      await expect(withdraw).toHaveCount(0);
      await full.check();
      await send.click();
      await expect(panel.getByText(d.ownPending)).toBeVisible();
      await close.click();
      await opener.click();
      await expect(panel.getByText(d.ownPending)).toBeVisible();
      await expect(withdraw).toBeVisible();
      await expect(full).not.toBeChecked();
      await expect(technical).not.toBeChecked();

      await technical.check();
      const acknowledge = panel.getByRole("checkbox", {
        name: d.revokeOnTechnical,
      });
      await expect(acknowledge).not.toBeChecked();
      await expect(send).toBeDisabled();
      await acknowledge.check();
      await send.click();
      expect(actions.at(-1)).toMatchObject({
        action: "submit",
        scopes: ["technical"],
        revokePendingFull: true,
      });
      const withdrawnFull = d.scopeWithdrawn.replace("{scope}", d.fullScope);
      const storedTechnical = d.scopeStored.replace(
        "{scope}",
        d.technicalScope,
      );
      await expect(panel.getByText(withdrawnFull)).toBeVisible();
      await expect(panel.getByText(storedTechnical)).toBeVisible();
      await expect(panel.getByText(d.ownPending)).toHaveCount(0);
      await expect(withdraw).toHaveCount(0);
      await expect(full).not.toBeChecked();

      await full.check();
      await send.click();
      await expect(panel.getByText(d.ownPending)).toBeVisible();
      // Other seat grants and the transfer completes while this dialog remains open.
      statuses.full = "stored";
      ownFullPending = false;
      await withdraw.click();
      await expect(
        panel.getByText(d.scopeStored.replace("{scope}", d.fullScope)),
      ).toBeVisible();
      await expect(panel.getByText(storedTechnical)).toBeVisible();
      await expect(panel.getByText(d.nothingWithdrawn)).toBeVisible();
      await expect(panel.getByText(withdrawnFull)).toHaveCount(0);
      await expect(withdraw).toHaveCount(0);
    },
  );
}
