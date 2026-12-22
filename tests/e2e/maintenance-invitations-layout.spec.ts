import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import maintenanceFr from "../../apps/web/messages/maintenance/fr.json" with { type: "json" };
import maintenance from "../../apps/web/messages/maintenance/en.json" with { type: "json" };

const client = build({
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(new URL("../../apps/web/", import.meta.url)),
    contents: `
      import {createRoot} from "react-dom/client";
      import {IntlProvider} from "use-intl/react";
      import {MaintenanceSessionContext} from "./app/maintenance-auth-ui";
      import Accounts from "./app/maintenance/accounts/page";
      import Invitations from "./app/maintenance/invitations/page";
      const {messages, locale, internet, beta, mail, route, accountAdmin, mode} = window.fixture;
      const request = (path, init = {}) => {
        const headers = new Headers(init.headers);
        if (init.method === "POST") headers.set("x-netgrid-csrf","synthetic-csrf");
        return fetch(path,{...init,headers,credentials:"include"});
      };
      createRoot(document.querySelector("#root")).render(
        <IntlProvider locale={locale || "en"} messages={messages} timeZone="Europe/Berlin">
          <MaintenanceSessionContext.Provider value={{
            internet, accountAdmin, status:"authenticated", csrfToken:"synthetic-csrf",
            capabilities:{betaAdmissionEnabled:beta, invitationMailEnabled:mail, mode},
            request,
            reauthenticate: (password) => request("/api/storage/maintenance/auth/reauthenticate", {
              method:"POST", body:JSON.stringify({password}),
            }),
          }}>
            {route === "accounts" ? <Accounts/> : <Invitations/>}
          </MaintenanceSessionContext.Provider>
        </IntlProvider>
      );
    `,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: { "process.env": JSON.stringify({ NODE_ENV: "production" }) },
  plugins: [
    {
      name: "unmounted-language-navigation",
      setup(builder) {
        // LocaleSelect is present in imported auth UI, but is not mounted here.
        builder.onResolve({ filter: /^next\/navigation$/ }, () => ({
          path: "navigation",
          namespace: "player-tabs-fixture",
        }));
        builder.onLoad(
          { filter: /.*/, namespace: "player-tabs-fixture" },
          () => ({
            contents: "export const useRouter = () => ({refresh() {}});",
          }),
        );
      },
    },
  ],
});

type RequestFixture = {
  method: string;
  path: string;
  csrf?: string;
  body: any;
};
async function mount(
  page: Page,
  settings: {
    route: "accounts" | "invitations";
    internet: boolean;
    beta?: boolean;
    mail?: boolean;
    mode?: string;
    accountAdmin?: boolean;
    locale?: "en" | "fr";
    styled?: boolean;
  },
  handler: (request: RequestFixture) => { status?: number; json: object },
  requests: RequestFixture[],
) {
  await page.route("**/*", (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== "https://netgrid.test") return route.abort();
    if (url.pathname === "/")
      return route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><html data-theme="black" data-netgrid-server-origin="https://netgrid.test"><meta name="viewport" content="width=device-width, initial-scale=1"><body><div class="maintenanceShell"><div id="root" class="maintenanceContent"></div></div></body></html>',
      });
    const csrf = req.headers()["x-netgrid-csrf"];
    const input = {
      method: req.method(),
      path: url.pathname,
      ...(csrf ? { csrf } : {}),
      body: req.postDataJSON(),
    };
    requests.push(input);
    return route.fulfill(handler(input));
  });
  await page.goto("https://netgrid.test/");
  if (settings.styled) {
    const css = [
      "app/styles/tokens.css",
      "app/styles/base.css",
      "app/styles/theme.css",
      "app/styles/account.css",
      "app/styles/portraits.css",
      "app/maintenance/maintenance.css",
    ]
      .map((file) =>
        readFileSync(
          new URL("../../apps/web/" + file, import.meta.url),
          "utf8",
        ),
      )
      .join("\n");
    await page.addStyleTag({ content: css });
  }
  await page.addScriptTag({
    content:
      "window.fixture=" +
      JSON.stringify({
        accountAdmin: settings.internet,
        ...settings,
        messages:
          settings.locale === "fr"
            ? { ...fr, Maintenance: { ...fr.Maintenance, ...maintenanceFr } }
            : { ...en, Maintenance: { ...en.Maintenance, ...maintenance } },
      }) +
      ";" +
      (await client).outputFiles[0]!.text,
  });
}

const inviteStates = [
  "open",
  "blocked",
  "registered",
  "suspended",
  "expired",
  "historical",
] as const;

for (const [locale, width, internet] of [
  ["en", 1440, false],
  ["fr", 390, true],
] as const) {
  test(`BE-06 invitations ${locale} ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const messages = locale === "fr" ? fr : en;
    const t = messages.Account.panel;
    const trace: RequestFixture[] = [];
    const history = Array.from({ length: internet ? 36 : 0 }, (_, i) => ({
      inviteId: "synthetic-entry-" + i,
      note:
        i === 0 ? "Longue-note-synthétique-".repeat(7) : "Synthetic note " + i,
      status: inviteStates[i % inviteStates.length]!,
      createdAt: "2026-12-20T10:00:00Z",
      usedAt: i % 6 === 2 || i % 6 === 3 ? "2026-12-20T10:05:00Z" : null,
      loginName: i % 6 === 2 || i % 6 === 3 ? "synthetic-player-" + i : null,
    }));
    const token = "test-only-code-not-a-credential";
    let created = false;
    let loadError = false;
    await mount(
      page,
      {
        route: "invitations",
        internet,
        mail: internet,
        accountAdmin: true,
        mode: "invite_only",
        locale,
        styled: true,
      },
      (r) => {
        if (r.path !== "/api/account/admin/invites")
          return { status: 404, json: {} };
        if (r.method === "POST") {
          created = true;
          return {
            status: 201,
            json: { inviteId: "synthetic-new", inviteToken: token },
          };
        }
        if (loadError) return { status: 503, json: {} };
        return {
          json: {
            invitations: created
              ? [
                  {
                    inviteId: "synthetic-new",
                    note: "Nouveau lot",
                    status: "open",
                    createdAt: "2026-12-21T20:45:00Z",
                    usedAt: null,
                    loginName: null,
                  },
                  ...history,
                ]
              : history,
          },
        };
      },
      trace,
    );
    await expect(
      page.getByRole("button", { name: t.createInviteLink, exact: true }),
    ).toBeVisible();
    if (internet)
      await expect(
        page.getByText(history[0]!.note, { exact: true }),
      ).toBeVisible();
    else
      await expect(
        page.getByText(t.inviteEmpty, { exact: true }),
      ).toBeVisible();
    const dir = process.env.NETGRID_BE_CAPTURE,
      phase = process.env.NETGRID_BE_STAGE ?? "after";
    if (dir) {
      await mkdir(dir, { recursive: true });
      await page.screenshot({
        path: `${dir}/${phase}-${width}.png`,
        animations: "disabled",
      });
    }
    if (phase === "before") return;
    const historyPanel = page.getByRole("region", {
      name: t.inviteHistory,
      exact: true,
    });
    const compose = page.getByRole("region", { name: t.inviteTitle });
    await expect(historyPanel.getByRole("listitem")).toHaveCount(
      history.length,
    );
    if (internet) {
      for (const state of inviteStates)
        await expect(
          historyPanel
            .getByText(t.inviteStatus[state], { exact: true })
            .first(),
        ).toBeVisible();
      await expect(compose.getByLabel(t.inviteEmail)).toBeVisible();
    } else await expect(compose.getByLabel(t.inviteEmail)).toHaveCount(0);
    await expect(
      page.getByRole("region", { name: t.inviteMaintenance.issuedTitle }),
    ).toHaveCount(0);
    await compose.getByLabel(t.inviteNote).fill("Nouveau lot");
    await compose
      .getByRole("button", { name: t.createInviteLink, exact: true })
      .click();
    const issued = page.getByRole("region", {
      name: t.inviteMaintenance.issuedTitle,
    });
    await expect(issued.getByLabel(t.inviteCode, { exact: true })).toHaveValue(
      token,
    );
    const expectedUrl =
      "https://netgrid.test/#invite=" + encodeURIComponent(token);
    await expect(issued.getByLabel(t.oneTimeLink, { exact: true })).toHaveValue(
      expectedUrl,
    );
    await expect(historyPanel.getByText(token, { exact: false })).toHaveCount(
      0,
    );
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (value: string) => {
            document.body.dataset.testCopied = value;
            if (value.startsWith("https://"))
              throw new Error("synthetic blocked copy");
          },
        },
      });
    });
    const copyCode = issued.getByRole("button", {
      name: t.copyInviteCode,
      exact: true,
    });
    const input = issued.getByLabel(t.inviteCode, { exact: true });
    await input.focus();
    await page.keyboard.press("Tab");
    await expect(copyCode).toBeFocused();
    expect(
      await copyCode.evaluate(
        (button) => getComputedStyle(button).outlineStyle,
      ),
    ).not.toBe("none");
    await page.keyboard.press("Enter");
    await expect(issued.getByRole("status")).toContainText(
      t.inviteMaintenance.codeCopied,
    );
    await expect(page.locator("body")).toHaveAttribute(
      "data-test-copied",
      token,
    );
    await issued
      .getByRole("button", { name: t.copyInvitation, exact: true })
      .click();
    await expect(issued.getByRole("alert")).toContainText(t.inviteCopyError);
    await expect(page.locator("body")).toHaveAttribute(
      "data-test-copied",
      expectedUrl,
    );
    expect(trace.filter((r) => r.method === "POST")).toHaveLength(1);
    expect(trace.find((r) => r.method === "POST")).toMatchObject({
      csrf: "synthetic-csrf",
      body: { note: "Nouveau lot" },
    });
    if (dir)
      await page.screenshot({
        path: `${dir}/result-${width}.png`,
        animations: "disabled",
      });
    for (const w of [390, 768, 1280, 1440, 1920, 720]) {
      await page.setViewportSize({ width: w, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
    loadError = true;
    await historyPanel
      .getByRole("button", { name: t.inviteRefresh, exact: true })
      .click();
    await expect(historyPanel.getByRole("alert")).toContainText(
      t.inviteLoadFailed,
    );
    loadError = false;
    await historyPanel
      .getByRole("button", { name: t.inviteRefresh, exact: true })
      .click();
    await expect(historyPanel.getByRole("listitem")).toHaveCount(
      history.length + 1,
    );
  });
}
