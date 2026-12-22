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

const baseAccounts = [
  {
    accountId: "first",
    loginName: "synthetic-operator",
    displayName: "Operator Test",
    role: "admin",
    status: "active",
    createdAt: "2026-12-19T10:00:00Z",
  },
  {
    accountId: "second",
    loginName: "synthetic-player",
    displayName: "Player Test",
    role: "user",
    status: "active",
    createdAt: "2026-12-20T10:00:00Z",
  },
] as const;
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

test("LAN player accounts appear once and preserve reauthenticated policy and password mutations", async ({
  page,
}) => {
  const requests: RequestFixture[] = [];
  let mode = "simple";
  await mount(
    page,
    { route: "accounts", internet: false },
    (r) => {
      if (r.path.endsWith("/access-policy")) {
        if (r.method === "POST") mode = r.body.mode;
        return {
          json: {
            policy: { mode, source: "persisted" },
            accounts: baseAccounts,
          },
        };
      }
      if (r.path.endsWith("/reauthenticate") || r.path.endsWith("/password"))
        return { json: { ok: true } };
      return { status: 404, json: {} };
    },
    requests,
  );
  const a = maintenance.accounts;
  await expect(
    page.getByRole("rowheader", { name: /Player Test/ }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("rowheader", { name: /Operator Test/ }),
  ).toContainText(en.Account.panel.admin);
  await expect(page.getByRole("table")).toHaveCount(1);
  await page
    .getByLabel(a.initialPassword.replace("{name}", "Player Test"))
    .fill("synthetic sufficiently long player password");
  await page.getByRole("button", { name: a.enableProtected }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(requests.filter((r) => r.method === "POST")).toHaveLength(0);
  await page
    .getByLabel(a.initialPassword.replace("{name}", "Operator Test"))
    .fill("synthetic sufficiently long operator password");
  await page.getByRole("button", { name: a.enableProtected }).click();
  const confirm = async () => {
    const dialog = page.getByRole("dialog");
    await dialog
      .getByLabel(en.Maintenance.auth.confirmPassword)
      .fill("synthetic maintenance password only");
    await dialog
      .getByRole("button", { name: en.Maintenance.auth.confirm, exact: true })
      .click();
  };
  await confirm();
  await expect(page.getByText(a.mode.protected, { exact: true })).toBeVisible();
  expect(
    requests.find(
      (r) => r.method === "POST" && r.path.endsWith("/access-policy"),
    ),
  ).toMatchObject({
    csrf: "synthetic-csrf",
    body: {
      mode: "protected",
      credentials: [{ accountId: "first" }, { accountId: "second" }],
    },
  });
  const row = page
    .getByRole("row")
    .filter({ has: page.getByRole("rowheader", { name: /Player Test/ }) });
  await row
    .getByLabel(a.newPasswordFor.replace("{name}", "Player Test"))
    .fill("synthetic replacement only for tests");
  await row.getByRole("button", { name: a.reset, exact: true }).click();
  await confirm();
  await expect(page.getByRole("status")).toContainText(
    a.passwordReset.replace("{name}", "Player Test"),
  );
  expect(
    requests.some(
      (r) => r.path.endsWith("/second/password") && r.csrf === "synthetic-csrf",
    ),
  ).toBe(true);
  expect(
    requests.some(
      (r) => r.path === "/api/account/beta/admin" || r.path.includes("invites"),
    ),
  ).toBe(false);
});

test("VPS player table merges by ID, preserves unsaved filters and confirms or reports account changes", async ({
  page,
}) => {
  const requests: RequestFixture[] = [];
  let note = "initial fixture note";
  let reject = true;
  await mount(
    page,
    { route: "accounts", internet: true, beta: true },
    (r) => {
      if (r.path.endsWith("/access-policy"))
        return {
          json: { policy: { mode: "invite_only" }, accounts: baseAccounts },
        };
      if (r.path === "/api/account/beta/admin") {
        if (r.method === "POST") {
          if (reject)
            return {
              status: 409,
              json: { error: { code: "synthetic_reject" } },
            };
          note = r.body.note;
          return { json: { ok: true } };
        }
        return {
          json: {
            accounts: [
              {
                ...baseAccounts[0],
                state: "seated",
                createdAt: baseAccounts[0].createdAt,
                lastLoginAt: "2026-12-21T10:00:00Z",
                priority: false,
                note,
              },
            ],
          },
        };
      }
      return { status: 404, json: {} };
    },
    requests,
  );
  const b = en.BetaAdministration;
  await expect(page.getByRole("table")).toHaveCount(1);
  await expect(
    page.getByRole("rowheader", { name: /Operator Test/ }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("rowheader", { name: /Player Test/ }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("columnheader", { name: b.columns.activity }),
  ).toBeVisible();
  await page.getByText(b.manage, { exact: true }).click();
  await expect(
    page.getByText(b.columns.lastLogin, { exact: true }),
  ).toBeVisible();
  await page.getByLabel(b.accountNote).fill("preserve this synthetic draft");
  await page.getByRole("searchbox").fill("Player Test");
  await expect(
    page.getByRole("rowheader", { name: /Operator Test/ }),
  ).toHaveCount(0);
  await page.getByRole("searchbox").clear();
  await page.getByText(b.manage, { exact: true }).click();
  await expect(page.getByLabel(b.accountNote)).toHaveValue(
    "preserve this synthetic draft",
  );
  await page.getByRole("button", { name: b.saveAccount, exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(b.messages.rejected);
  await expect(page.getByLabel(b.accountNote)).toHaveValue(
    "preserve this synthetic draft",
  );
  reject = false;
  await page.getByRole("button", { name: b.saveAccount, exact: true }).click();
  await expect(page.getByText(b.messages.saved, { exact: true })).toBeVisible();
  expect(requests.find((r) => r.method === "POST")).toMatchObject({
    csrf: "synthetic-csrf",
    body: { action: "updateAccount", accountId: "first" },
  });
  expect(requests.some((r) => r.path.includes("invites"))).toBe(false);
});

test("VPS without Beta does not fetch Beta management or lose basic account identity", async ({
  page,
}) => {
  const requests: RequestFixture[] = [];
  await mount(
    page,
    { route: "accounts", internet: true, beta: false },
    (r) => {
      if (r.path.endsWith("/access-policy"))
        return {
          json: { policy: { mode: "invite_only" }, accounts: baseAccounts },
        };
      return { status: 404, json: {} };
    },
    requests,
  );
  await expect(
    page.getByRole("rowheader", { name: /Operator Test/ }),
  ).toContainText(en.Account.panel.admin);
  await expect(
    page.getByRole("rowheader", { name: /Player Test/ }),
  ).toHaveCount(1);
  expect(requests.map((r) => r.path)).toEqual([
    "/api/storage/maintenance/accounts/access-policy",
  ]);
});

test("invitations on VPS retry one synthetic mail with the same link, without account data reads", async ({
  page,
}) => {
  const t = en.Account.panel;
  const requests: RequestFixture[] = [];
  let inviteCreated = false;
  let mailTries = 0;
  await mount(
    page,
    { route: "invitations", internet: true, mail: true },
    (r) => {
      if (r.path === "/api/account/admin/invites" && r.method === "GET")
        return {
          json: {
            invitations: inviteCreated
              ? [
                  {
                    inviteId: "example",
                    status: "open",
                    note: "synthetic invitation",
                    createdAt: "2026-12-20T10:00:00Z",
                    usedAt: null,
                    loginName: null,
                  },
                ]
              : [],
          },
        };
      if (r.path === "/api/account/admin/invites" && r.method === "POST") {
        inviteCreated = true;
        return {
          status: 201,
          json: { inviteId: "example", inviteToken: "synthetic-token" },
        };
      }
      if (r.path === "/api/account/admin/invites/email")
        return ++mailTries === 1
          ? { status: 503, json: {} }
          : { json: { accepted: true } };
      return { status: 404, json: {} };
    },
    requests,
  );
  await expect(page.getByText(t.inviteEmpty)).toBeVisible();
  await page.getByLabel(t.inviteNote).fill("synthetic invitation");
  await page.getByLabel(t.inviteEmail).fill("test@example.invalid");
  await page.getByRole("button", { name: t.inviteEmailSend }).click();
  await expect(page.getByRole("alert")).toContainText(t.inviteEmailFailed);
  await page.getByRole("button", { name: t.inviteEmailRetry }).click();
  await expect(page.getByRole("status")).toContainText(t.inviteEmailAccepted);
  expect(
    requests.filter(
      (r) => r.path === "/api/account/admin/invites" && r.method === "POST",
    ),
  ).toHaveLength(1);
  expect(
    requests
      .filter((r) => r.path.endsWith("/email"))
      .map((r) => [r.csrf, r.body.inviteToken]),
  ).toEqual([
    ["synthetic-csrf", "synthetic-token"],
    ["synthetic-csrf", "synthetic-token"],
  ]);
  expect(
    requests.every((r) => r.path.startsWith("/api/account/admin/invites")),
  ).toBe(true);
});

test("mail-disabled and unauthorized invitation views do not send or fetch hidden features", async ({
  page,
}) => {
  const requests: RequestFixture[] = [];
  await mount(
    page,
    { route: "invitations", internet: false, mail: false },
    () => ({ status: 404, json: {} }),
    requests,
  );
  await expect(page.getByRole("alert")).toContainText(
    en.Maintenance.auth.errors.unavailable,
  );
  await expect(page.getByLabel(en.Account.panel.inviteEmail)).toHaveCount(0);
  expect(requests).toEqual([]);
});

test("LAN invite-only account admins may still create links without mail", async ({
  page,
}) => {
  const requests: RequestFixture[] = [];
  await mount(
    page,
    {
      route: "invitations",
      internet: false,
      accountAdmin: true,
      mode: "invite_only",
      mail: false,
    },
    () => ({ json: { invitations: [] } }),
    requests,
  );
  await expect(
    page.getByRole("button", { name: en.Account.panel.createInviteLink }),
  ).toBeVisible();
  await expect(page.getByLabel(en.Account.panel.inviteEmail)).toHaveCount(0);
  await expect(page.getByText(en.Account.panel.inviteEmpty)).toBeVisible();
  expect(requests).toHaveLength(1);
});

for (const [locale, width, count] of [
  ["en", 1440, 20],
  ["fr", 390, 100],
] as const) {
  test(`BE-01 responsive accounts ${locale} ${width}px`, async ({
    page,
    browserName,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const trace: RequestFixture[] = [];
    const site = locale === "fr" ? fr : en;
    const b = site.BetaAdministration;
    const identifier = "match-very-long-" + "7a2c6de".repeat(12);
    const longNote = "Synthetic account note. ".repeat(12);
    let note = longNote,
      priority = false;
    const names = ["Anaïs Test", "Émile Test"];
    const people = Array.from({ length: count }, (_, n) => ({
      accountId: "be01-synthetic-" + n,
      displayName: names[n] ?? "Jeu " + n,
      loginName: "synthetic-player-" + String(n).padStart(3, "0"),
      createdAt: "2026-12-19T10:00:00Z",
      role: n === 0 ? "admin" : "user",
      status: n % 17 === 2 ? "disabled" : "active",
      state:
        n === 0
          ? "seated"
          : n % 4 === 1
            ? "waiting"
            : n % 4 === 2
              ? "offered"
              : "outside",
      area: n === 0 ? "human" : n % 4 === 1 ? "deck_editor" : null,
      lastLoginAt: n % 3 ? null : "2026-12-21T19:11:12Z",
      lastActivityAt: n % 3 ? null : "2026-12-21T19:15:12Z",
      sessionStartedAt: n % 3 ? null : "2026-12-21T19:10:12Z",
      seatedAt: n === 0 ? "2026-12-21T19:11:12Z" : null,
      matchId: n === 0 ? identifier : null,
      queuePosition: n % 4 === 1 ? n : null,
      queuedAt: n % 4 === 1 ? "2026-12-21T19:16:00Z" : null,
      note: n === 0 ? longNote : null,
      priority: n % 7 === 0 && n !== 0,
    }));
    await mount(
      page,
      { route: "accounts", internet: true, beta: true, styled: true, locale },
      (r) => {
        if (r.path.endsWith("/access-policy"))
          return {
            json: {
              policy: { mode: "invite_only" },
              accounts: people,
            },
          };
        if (r.path !== "/api/account/beta/admin")
          return { status: 404, json: {} };
        if (r.method === "POST") {
          if (r.body.action === "updateAccount") ({ note, priority } = r.body);
          return { json: { ok: true } };
        }
        return {
          json: {
            now: Date.parse("2026-12-21T19:30:00Z"),
            accounts: [{ ...people[0]!, note, priority }, ...people.slice(1)],
          },
        };
      },
      trace,
    );
    const table = page.getByRole("table");
    await expect(table.getByRole("rowheader")).toHaveCount(count);
    const take = process.env.NETGRID_BE_CAPTURE;
    const stage = process.env.NETGRID_BE_STAGE ?? "after";
    if (take) {
      await mkdir(take, { recursive: true });
      await page.screenshot({
        path: take + `/${stage}-${width}.png`,
        animations: "disabled",
      });
    }
    if (stage === "before") return;
    const noPageOverflow = async () => {
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    };
    for (const w of [390, 768, 1280, 1440, 1920]) {
      await page.setViewportSize({ width: w, height: 900 });
      await noPageOverflow();
      if (w >= 1280) {
        expect(
          await page
            .getByRole("region", { name: b.players })
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        ).toBe(true);
      }
    }
    if (locale === "fr") {
      // Same CSS layout viewport and physical pixel ratio as a 1440px display at 200%.
      await page.setViewportSize({ width: 720, height: 450 });
      if (browserName === "chromium") {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Emulation.setDeviceMetricsOverride", {
          width: 720,
          height: 450,
          deviceScaleFactor: 2,
          mobile: false,
        });
      }
      await noPageOverflow();
    }
    await page.getByRole("searchbox").fill(names[0]!);
    await expect(table.getByRole("rowheader")).toHaveCount(1);
    const details = table.getByRole("button", { name: new RegExp(names[0]!) });
    await details.focus();
    await expect(details).toBeFocused();
    expect(
      await details.evaluate((button) => getComputedStyle(button).outlineStyle),
    ).not.toBe("none");
    await page.keyboard.press("Enter");
    await expect(page.getByText(identifier, { exact: true })).toBeVisible();
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (value: string) => {
            document.body.dataset.copiedForTest = value;
          },
        },
      });
    });
    await page.getByRole("button", { name: b.copyMatchId }).click();
    await expect(page.getByText(b.copied, { exact: true })).toBeVisible();
    await expect(page.locator("body")).toHaveAttribute(
      "data-copied-for-test",
      identifier,
    );
    await expect(page.getByLabel(b.accountNote)).toHaveValue(longNote);
    if (locale === "fr") {
      const dark = await page
        .locator("body")
        .evaluate((body) => getComputedStyle(body).color);
      await page
        .locator("html")
        .evaluate((root) => root.setAttribute("data-theme", "white"));
      expect(
        await page
          .locator("body")
          .evaluate((body) => getComputedStyle(body).color),
      ).not.toBe(dark);
      await noPageOverflow();
    }
    if (take)
      await page.screenshot({
        path: take + `/details-${width}.png`,
        animations: "disabled",
      });
    await noPageOverflow();
    await page.getByLabel(b.accountNote).fill("New note");
    await page.getByRole("checkbox", { name: b.priority }).check();
    await page
      .getByRole("button", { name: b.saveAccount, exact: true })
      .click();
    await expect(
      page.getByText(b.messages.saved, { exact: true }),
    ).toBeVisible();
    expect(trace.find((r) => r.body?.action === "updateAccount")).toMatchObject(
      {
        csrf: "synthetic-csrf",
        body: {
          accountId: "be01-synthetic-0",
          note: "New note",
          priority: true,
        },
      },
    );
    let confirmation = false;
    page.once("dialog", (dialog) => {
      confirmation = true;
      return dialog.accept();
    });
    await page
      .getByRole("button", { name: b.actions.release, exact: true })
      .click();
    await expect
      .poll(() => trace.some((r) => r.body?.action === "release"))
      .toBe(true);
    expect(confirmation).toBe(true);
    await details.click();
    await expect(page.getByText(identifier, { exact: true })).not.toBeVisible();
    await page.getByRole("searchbox").clear();
    await page.getByLabel(b.filter).selectOption("waiting");
    await expect(table.getByRole("rowheader")).toHaveCount(
      people.filter((p) => p.state === "waiting").length,
    );
    await page.getByLabel(b.sort).selectOption("queue");
    await expect(table.getByRole("rowheader").first()).toContainText(names[1]!);
  });
}
