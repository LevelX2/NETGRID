import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };

test.use({ timezoneId: "Europe/Berlin" });
const client = build({
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(new URL("../../apps/web/", import.meta.url)),
    contents: `
import {createRoot} from "react-dom/client";
import {IntlProvider} from "use-intl/react";
import {MaintenanceServerView} from "./app/maintenance/server-view";
import {MaintenanceSessionContext} from "./app/maintenance-auth-ui";
const {locale,messages}=window.fixture;
const auth = {
  status:"authenticated", accountAdmin:true, internet:true, csrfToken:"synthetic-csrf",
  request(path, init) {
    return fetch(path, { ...init, credentials:"include" });
  },
};
createRoot(document.querySelector("#root")).render(
  <IntlProvider timeZone="Europe/Berlin" locale={locale} messages={messages}>
    <MaintenanceSessionContext.Provider value={auth}>
      <MaintenanceServerView area="updates" />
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
        // The unmounted locale control imports Next routing. The fixture
        // itself uses actual document navigation between fixed test routes.
        builder.onResolve({ filter: /^next\/navigation$/ }, () => ({
          path: "navigation",
          namespace: "maintenance-server-fixture",
        }));
        builder.onLoad(
          { filter: /.*/, namespace: "maintenance-server-fixture" },
          () => ({
            contents: "export const useRouter = () => ({refresh() {}});",
          }),
        );
      },
    },
  ],
});

const admin = "/api/account/admin/web-update";
const publishedAt = Date.parse("2026-12-19T13:00:00Z");
const base = {
  phase: "idle",
  revision: 1,
  current: "12505",
  minutes: 15,
  matches: [],
  history: [],
  confirmable: false,
};
function release(id: string, build: number, compatible = true) {
  return {
    id,
    build,
    compatible,
    version: build === 12508 ? "1.0.12508" : "2.0.0",
    commit: "a".repeat(40),
    publishedAt,
    notes: "Synthetic release note <b>safe text</b>",
    ...(compatible ? {} : { reason: "incompatible" }),
  };
}

for (const [locale, messages] of [
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const) {
  const ui = messages.Account.panel.update;
  const t = ui.github;
  test(
    "selects and binds an exact update build in " + locale,
    async ({ page }) => {
      await page.clock.install();
      let plan: Record<string, unknown> = base;
      let stableStatus = "ready";
      let stableReason = "update_source_forbidden";
      let signedIn = true;
      let restarting = false;
      const progressId = "00000000-0000-4000-8000-000000000001";
      const updates: Record<string, unknown>[] = [];
      const releaseGets: string[] = [];
      let previews = 0;
      let finishRequest!: () => void;
      const holdRequest = new Promise<void>((resolve) => {
        finishRequest = resolve;
      });
      const script = (
        "window.fixture=" +
        JSON.stringify({ locale, messages }) +
        ";" +
        (await client).outputFiles[0]!.text
      ).replace(/<\/script/gi, "<\\/script");
      await page.route("https://netgrid.test/**", async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.pathname === "/maintenance/updates") {
          return route.fulfill({
            contentType: "text/html; charset=utf-8",
            body: `<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><nav><a href="/maintenance/status">Status</a></nav><div id="root"></div><script>${script}</script></body></html>`,
          });
        }
        if (url.pathname === "/maintenance/status") {
          return route.fulfill({
            contentType: "text/html; charset=utf-8",
            body: '<!doctype html><html><body><a href="/maintenance/updates">Updates</a><main>Fixture status</main></body></html>',
          });
        }
        if (url.pathname === admin + "/catalog") {
          const channel =
            request.method() === "GET"
              ? url.searchParams.get("channel")
              : request.postDataJSON().channel;
          if (request.method() === "POST") {
            expect(request.headers()["x-netgrid-csrf"]).toBe("synthetic-csrf");
            expect(request.postDataJSON()).toEqual({ channel: "stable" });
            stableStatus = "failed";
          } else releaseGets.push(channel);
          return route.fulfill({
            json: {
              channel,
              status: channel === "stable" ? stableStatus : "ready",
              reason:
                channel === "stable" && stableStatus === "failed"
                  ? stableReason
                  : undefined,
              checkedAt: publishedAt,
              releases:
                channel === "stable" && stableStatus === "failed"
                  ? []
                  : channel === "stable"
                    ? [
                        release("pkg-new", 12508),
                        release("pkg-old", 12506),
                        release("windows", 12509, false),
                      ]
                    : [release("pre-release", 12510)],
            },
          });
        }
        if (url.pathname === admin && request.method() === "GET") {
          previews++;
          if (restarting) return route.fulfill({ status: 502 });
          return signedIn
            ? route.fulfill({ json: plan })
            : route.fulfill({
                status: 403,
                json: { error: { code: "forbidden" } },
              });
        }
        if (url.pathname === "/_netgrid_update/" + progressId)
          return route.fulfill({ json: { phase: "verifying" } });
        if (url.pathname === admin && request.method() === "POST") {
          expect(request.headers()["x-netgrid-csrf"]).toBe("synthetic-csrf");
          const action = request.postDataJSON();
          updates.push(action);
          if (action.action === "prepare") await holdRequest;
          plan = {
            ...base,
            revision: Number(plan.revision) + 1,
            download:
              action.action === "prepare"
                ? {
                    phase: "downloading",
                    packageId: action.packageId,
                    receivedBytes: 40,
                    totalBytes: 100,
                  }
                : { phase: "ready", packageId: action.packageId },
          };
          return route.fulfill({ json: plan });
        }
        return route.abort();
      });
      await page.goto("https://netgrid.test/maintenance/updates");
      await expect(page.getByRole("heading", { name: ui.title })).toBeVisible();
      await expect(page.getByLabel(t.channel)).toHaveValue("stable");
      const picker = page.getByRole("combobox", {
        name: t.release,
        exact: true,
      });
      await expect(picker.locator("option")).toHaveCount(4);
      expect(releaseGets[0]).toBe("stable");
      const prepare = page.getByRole("button", {
        name: t.prepare,
        exact: true,
      });
      const schedule = page.getByRole("button", {
        name: t.prepareAndSchedule,
        exact: true,
      });

      await picker.selectOption("windows");
      await expect(prepare).toBeDisabled();
      await expect(schedule).toBeDisabled();
      await expect(
        page.getByText(t.incompatible, { exact: true }),
      ).toBeVisible();
      const latest = page.getByRole("button", { name: /12508/ });
      expect((await latest.innerText()).match(/12508/g)).toHaveLength(1);
      await latest.click();
      await expect(picker).toHaveValue("pkg-new");

      await picker.selectOption("pkg-old");
      await expect(
        page.getByText("Synthetic release note <b>safe text</b>", {
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.locator("b").filter({ hasText: "safe text" }),
      ).toHaveCount(0);
      await prepare.click();
      try {
        await expect(
          page.getByRole("status").filter({ hasText: t.sending }),
        ).toBeVisible();
        await expect(prepare).toBeDisabled();
        await expect(schedule).toBeDisabled();
      } finally {
        finishRequest();
      }
      await expect(
        page.getByRole("progressbar", { name: t.downloadProgress }),
      ).toHaveAttribute("value", "40");
      expect(updates).toEqual([
        {
          action: "prepare",
          revision: 1,
          packageId: "pkg-old",
          channel: "stable",
        },
      ]);

      await expect(prepare).toBeDisabled();
      await page.getByRole("link", { name: "Status" }).click();
      await expect(page.getByText("Fixture status")).toBeVisible();
      const inactivePreviews = previews;
      await page.clock.fastForward(3300);
      expect(previews).toBe(inactivePreviews);
      await page.getByRole("link", { name: "Updates" }).click();
      await expect(
        page.getByRole("progressbar", { name: t.downloadProgress }),
      ).toHaveAttribute("value", "40");
      expect(updates).toHaveLength(1);
      // The next polling response confirms preparation, not installation.
      plan = {
        ...base,
        phase: "prepared",
        target: "12506",
        commit: "aaaaaaaaa",
        history: [
          {
            phase: "failed",
            build: "12507",
            at: publishedAt,
            count: 0,
            failure: "update_archive_insufficient_space",
          },
        ],
        revision: 3,
        download: { phase: "ready", packageId: "pkg-old" },
      };
      await expect(
        page.getByText(t.noDate.replace("{build}", "12506"), { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("combobox", { name: ui.when, exact: true }),
      ).toBeVisible();
      await expect(page.getByLabel(ui.lead)).toBeHidden();
      await expect(schedule).toBeHidden();
      expect(updates).toHaveLength(1);
      await expect(page.getByText(ui.prepared, { exact: true })).toBeVisible();
      await page.getByText(ui.history, { exact: true }).click();
      await expect(page.getByText(t.space, { exact: false })).toBeVisible();
      await page
        .getByRole("button", { name: ui.schedule, exact: true })
        .click();
      await expect.poll(() => updates.length).toBe(2);
      expect(updates[1]).toEqual({
        action: "schedule",
        revision: 3,
        commit: "aaaaaaaaa",
        cancelConflicts: false,
      });

      await page.getByLabel(t.channel).selectOption("beta");
      await expect(picker.locator("option")).toHaveCount(2);
      await expect(picker).toHaveValue("");
      await page.getByLabel(t.channel).selectOption("stable");
      await expect(picker.locator("option")).toHaveCount(4);
      await picker.selectOption("pkg-old");
      await page
        .getByRole("combobox", { name: t.when, exact: true })
        .selectOption("date");
      await page.locator("input[type=datetime-local]").fill("2035-07-14T22:00");
      await expect(
        page.getByText("Europe/Berlin", { exact: false }),
      ).toBeVisible();

      page.once("dialog", async (dialog) => {
        expect(dialog.message()).toContain("12506");
        expect(dialog.message()).toContain("+02:00");
        await dialog.dismiss();
      });
      await schedule.click();
      expect(updates).toHaveLength(2);
      page.once("dialog", (dialog) => dialog.accept());
      await schedule.click();
      await expect.poll(() => updates.length).toBe(3);
      expect(updates[2]).toEqual({
        action: "prepareAndSchedule",
        revision: 4,
        packageId: "pkg-old",
        channel: "stable",
        at: "2035-07-14T22:00:00+02:00",
      });

      await page.getByRole("button", { name: t.refresh }).click();
      await expect(
        page.getByRole("alert").filter({ hasText: t.checkFailed }),
      ).toBeVisible();
      await expect(prepare).toBeDisabled();
      await expect(schedule).toBeDisabled();

      stableReason = "update_no_verified_packages";
      await page.getByRole("button", { name: t.refresh }).click();
      await expect(
        page.getByText(t.noVerifiedPackages.replace("{channel}", t.stable)),
      ).toBeVisible();
      await expect(page.getByRole("alert")).toHaveCount(0);
      await expect(prepare).toBeDisabled();

      await page.getByLabel(t.channel).selectOption("development");
      await expect(picker.locator("option")).toHaveCount(2);
      const beforeSwitch = [...releaseGets];
      plan = {
        ...base,
        progress: progressId,
        revision: 6,
        phase: "scheduled",
        target: "12506",
        at: publishedAt,
        commit: "aaaaaaaaa",
        download: { phase: "ready", packageId: "pkg-old" },
      };
      await expect(
        page.getByRole("status").filter({ hasText: ui.scheduled }),
      ).toBeVisible();
      await expect(page.getByLabel(ui.lead)).toBeHidden();
      await expect(
        page.getByRole("combobox", { name: ui.when, exact: true }),
      ).toBeHidden();
      await expect(prepare).toBeHidden();
      await page.getByText(ui.move, { exact: true }).click();
      await expect(
        page.getByRole("combobox", { name: ui.when, exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: ui.applyTime }),
      ).toBeEnabled();
      expect(updates).toHaveLength(3);

      // While the game service restarts, the separate progress endpoint
      // must not bring back the previous failed Stable catalogue check.
      restarting = true;
      await page.clock.fastForward(3100);
      await expect(
        page.getByText(ui.verifying, { exact: false }),
      ).toBeVisible();
      await expect(page.getByLabel(t.channel)).toHaveCount(0);
      await expect(page.getByLabel(ui.when, { exact: true })).toHaveCount(0);
      await expect(page.getByRole("alert")).toHaveCount(0);
      expect(releaseGets).toEqual(beforeSwitch);

      restarting = false;
      plan = { ...base, revision: 7, phase: "done", current: "12506" };
      await page.clock.fastForward(3100);
      await expect(page.getByText(ui.done, { exact: true })).toBeVisible();
      await expect(page.getByLabel(t.channel)).toHaveValue("development");
      await expect(picker.locator("option")).toHaveCount(2);
      expect(releaseGets.slice(beforeSwitch.length)).toEqual(["development"]);

      // A revoked admin session must not retain the last successful plan/catalog.
      signedIn = false;
      await expect(
        page.getByRole("alert").filter({ hasText: t.forbidden }),
      ).toBeVisible();
      await expect(picker).toHaveCount(0);
      await expect(prepare).toHaveCount(0);
    },
  );
}

const updateStyles = [
  "styles/tokens.css",
  "styles/base.css",
  "styles/shell.css",
  "styles/theme.css",
  "styles/account.css",
  "maintenance/maintenance.css",
]
  .map((file) =>
    readFileSync(
      new URL("../../apps/web/app/" + file, import.meta.url),
      "utf8",
    ),
  )
  .join("\n");

for (const [locale, width, messages] of [
  ["de", 1440, de],
  ["fr", 390, fr],
] as const) {
  test(`BE-07 update layout ${locale} ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.install();
    const ui = messages.Account.panel.update;
    const t = ui.github;
    let plan: Record<string, unknown> = { ...base };
    const orders: Record<string, unknown>[] = [];
    const fakeRestart = Date.parse("2027-01-03T11:30:00Z");
    let catalog: "loading" | "ready" | "failed" | "empty" = "ready";
    let resolveCatalog!: () => void;
    const catalogGate = new Promise<void>((resolve) => {
      resolveCatalog = resolve;
    });
    let resolvePrepare!: () => void;
    const prepareGate = new Promise<void>((resolve) => {
      resolvePrepare = resolve;
    });
    await page.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.origin !== "https://netgrid.test") return route.abort();
      if (url.pathname === "/maintenance/updates")
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><html data-theme="black" data-netgrid-server-origin="https://netgrid.test"><meta name="viewport" content="width=device-width, initial-scale=1"><body><div class="maintenanceShell"><div id="root" class="maintenanceContent"></div></div></body></html>',
        });
      if (url.pathname === admin + "/catalog") {
        if (catalog === "loading") await catalogGate;
        return route.fulfill({
          json: {
            channel: "stable",
            status: catalog === "failed" ? "failed" : "ready",
            checkedAt: publishedAt,
            releases:
              catalog === "empty"
                ? []
                : [release("pkg-old", 12506), release("windows", 12509, false)],
          },
        });
      }
      if (url.pathname !== admin) return route.abort();
      if (req.method() === "GET") return route.fulfill({ json: plan });
      const order = req.postDataJSON() as Record<string, unknown>;
      orders.push(order);
      expect(req.headers()["x-netgrid-csrf"]).toBe("synthetic-csrf");
      if (order.action === "prepare") {
        await prepareGate;
        plan = {
          ...base,
          revision: 2,
          download: { phase: "downloading", packageId: "pkg-old" },
        };
      }
      if (order.action === "schedule")
        plan = {
          ...plan,
          revision: Number(plan.revision) + 1,
          phase: "scheduled",
          at: fakeRestart,
        };
      if (order.action === "cancel")
        plan = {
          ...plan,
          revision: Number(plan.revision) + 1,
          phase: "cancelled",
          at: null,
        };
      return route.fulfill({ json: plan });
    });
    await page.goto("https://netgrid.test/maintenance/updates");
    await page.addStyleTag({ content: updateStyles });
    await page.addScriptTag({
      content:
        "window.fixture=" +
        JSON.stringify({ messages, locale }) +
        ";" +
        (await client).outputFiles[0]!.text,
    });
    await expect(
      page.getByRole("heading", { name: ui.title, exact: true }),
    ).toBeVisible();
    const picker = page.getByRole("combobox", { name: t.release, exact: true });
    await picker.selectOption("pkg-old");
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
    const installed = page.getByRole("region", {
      name: ui.workflow.installed,
      exact: true,
    });
    await expect(installed).toContainText(
      ui.workflow.installedBuild.replace("{build}", "12505"),
    );
    const prepare = page.getByRole("button", { name: t.prepare, exact: true });
    const refresh = page.getByRole("button", { name: t.refresh, exact: true });
    const progress = page.getByRole("progressbar", {
      name: t.downloadProgress,
    });
    await picker.selectOption("windows");
    await expect(prepare).toBeDisabled();
    await expect(
      page.getByText(ui.workflow.unsupported, { exact: true }),
    ).toBeVisible();

    catalog = "failed";
    await refresh.click();
    await expect(page.getByRole("alert")).toContainText(t.checkFailed);
    catalog = "loading";
    await refresh.click();
    await expect(page.getByText(t.loading, { exact: true })).toBeVisible();
    await expect(prepare).toBeDisabled();
    await expect(page.getByRole("alert")).toHaveCount(0);
    catalog = "empty";
    resolveCatalog();
    await expect(page.getByText(t.noCompatible, { exact: true })).toBeVisible();
    await expect(picker).toHaveCount(0);
    catalog = "ready";
    await refresh.click();
    await picker.selectOption("pkg-old");

    await prepare.click();
    await expect(
      page.getByText(ui.workflow.prepareRequest, { exact: true }),
    ).toBeVisible();
    await expect(progress).toHaveCount(0);
    resolvePrepare();
    await expect(progress).toBeVisible();
    expect(await progress.getAttribute("value")).toBeNull();
    await expect(page.getByText(t.downloading, { exact: true })).toBeVisible();
    plan = {
      ...plan,
      revision: 3,
      download: { phase: "checking", packageId: "pkg-old" },
    };
    await page.clock.fastForward(3100);
    await expect(page.getByText(t.checking, { exact: true })).toBeVisible();
    await expect(progress).toHaveCount(0);
    plan = {
      ...base,
      revision: 4,
      phase: "prepared",
      target: "12506",
      commit: "synthetic-commit",
      download: { phase: "ready", packageId: "pkg-old" },
    };
    await page.clock.fastForward(3100);
    const prepared = page.getByRole("region", {
      name: ui.workflow.preparedPackage,
    });
    await expect(prepared).toContainText(t.noDate.replace("{build}", "12506"));
    await expect(installed).toContainText("12505");
    await expect(
      page.getByRole("spinbutton", { name: ui.lead, exact: true }),
    ).not.toBeVisible();
    await page.getByText(ui.workflow.defaults, { exact: true }).click();
    await expect(
      page.getByRole("spinbutton", { name: ui.lead, exact: true }),
    ).toHaveValue("15");
    await page.getByRole("button", { name: ui.schedule, exact: true }).click();
    const planned = page.getByRole("region", {
      name: ui.workflow.confirmedSchedule,
    });
    await expect(planned.locator("time")).toHaveAttribute(
      "datetime",
      "2027-01-03T11:30:00.000Z",
    );
    await expect(planned.getByText(/Europe\/Berlin/)).toBeVisible();
    await expect(
      planned.getByRole("button", { name: ui.applyTime, exact: true }),
    ).toHaveCount(0);
    for (const w of [390, 768, 1280, 1440, 1920, 720]) {
      await page.setViewportSize({ width: w, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
    await planned.getByRole("button", { name: ui.move, exact: true }).click();
    await expect(
      planned.getByRole("button", { name: ui.applyTime, exact: true }),
    ).toBeVisible();
    expect(orders.map((order) => order.action)).toEqual([
      "prepare",
      "schedule",
    ]);
    expect(orders[0]).toMatchObject({
      packageId: "pkg-old",
      channel: "stable",
    });
    expect(orders[1]).toMatchObject({
      commit: "synthetic-commit",
      revision: 4,
    });
    await planned.getByRole("button", { name: ui.cancel, exact: true }).click();
    await expect(planned).toHaveCount(0);
    await expect(installed).toContainText("12505");
  });
}
