import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { build } from "esbuild";
import en from "../../apps/web/messages/en.json" with { type: "json" };

const client = build({
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(new URL("../../apps/web/", import.meta.url)),
    contents: `
      import {createRoot} from "react-dom/client";
      import {useState} from "react";
      import {IntlProvider} from "use-intl/react";
      import {BetaPlayerAccess,useBetaPlayerAccess} from "./features/account/BetaPlayerAccess";
      function Fixture(){
        const [draft,setDraft]=useState("");
        const access=useBetaPlayerAccess(window.fixture.enabled,"example-session","test-csrf","decks");
        return <><BetaPlayerAccess access={access} area="decks"/><label>Deck draft<input value={draft} onChange={(e)=>setDraft(e.target.value)}/></label></>;
      }
      createRoot(document.querySelector("main")).render(<IntlProvider timeZone="Europe/Berlin" locale="en" messages={window.fixture.messages}><Fixture /></IntlProvider>);
    `,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
});

for (const enabled of [false, true]) {
  test(`beta play access fixture enabled=${enabled}`, async ({ page }) => {
    await page.setViewportSize({ width: enabled ? 375 : 1000, height: 800 });
    const commands: Array<{
      action: string;
      connectionId: string;
      offerId?: string;
      confirmation?: boolean;
    }> = [];
    let state = "outside";
    let showWarning = false;
    await page.route("https://netgrid.test/**", async (route) => {
      const request = route.request();
      if (request.url() === "https://netgrid.test/")
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><main></main></body></html>',
        });
      if (new URL(request.url()).pathname !== "/api/account/beta")
        return route.abort();
      expect(request.headers()["x-netgrid-csrf"]).toBe("test-csrf");
      const body = request.postDataJSON();
      commands.push(body);
      if (body.action === "join") state = "waiting";
      if (
        body.action === "accept" &&
        state === "offered" &&
        body.offerId === "current"
      )
        state = "seated";
      if (body.action === "leave") state = "outside";
      if (body.confirmation) showWarning = false;
      const now = Date.now();
      return route.fulfill({
        json: {
          state,
          occupied: 20,
          limit: 20,
          position: state === "waiting" ? 1 : null,
          offerId: state === "offered" ? "current" : null,
          offerExpiresAt: state === "offered" ? now + 90_000 : null,
          warningAt:
            state === "seated" ? now + (showWarning ? -1 : 50_000) : null,
          expiresAt: state === "seated" ? now + 120_000 : null,
          serverTime: now,
          admissionOpen: true,
          newMatchesOpen: true,
          maintenance: "off",
        },
      });
    });

    await page.clock.install();
    await page.goto("https://netgrid.test/");
    await page.addScriptTag({
      content:
        "window.fixture=" +
        JSON.stringify({
          enabled,
          messages: { BetaPlayerAccess: en.BetaPlayerAccess },
        }) +
        ";" +
        (await client).outputFiles[0]!.text,
    });
    const draft = page.getByRole("textbox", { name: "Deck draft" });
    await expect(draft).toBeVisible();
    if (!enabled) {
      expect(commands).toEqual([]);
      await expect(page.getByRole("complementary")).toHaveCount(0);
      return;
    }
    await expect(
      page.getByRole("heading", { name: "Position 1" }),
    ).toBeVisible();
    expect(commands.slice(0, 2).map(({ action }) => action)).toEqual([
      "presence",
      "join",
    ]);
    state = "offered";
    await page.clock.fastForward(15050);
    await expect(
      page.getByText("A player slot is reserved for you."),
    ).toBeVisible();
    await page
      .getByRole("button", { name: en.BetaPlayerAccess.accept })
      .click();
    expect(commands).toContainEqual(
      expect.objectContaining({ action: "accept", offerId: "current" }),
    );
    await expect(page.getByRole("complementary")).toHaveCount(0);
    await draft.fill("Unsaved deck");
    showWarning = true;
    await page.clock.fastForward(4050);
    const confirm = page.getByRole("button", { name: "I’m still here" });
    await expect(confirm).toBeVisible();
    await confirm.click();
    await expect
      .poll(() => commands.some(({ confirmation }) => confirmation === true))
      .toBe(true);
    state = "outside";
    await page.clock.fastForward(4050);
    await expect(
      page.getByText("Your player slot was released. You are still signed in."),
    ).toBeVisible();
    await expect(draft).toHaveValue("Unsaved deck");
    expect(commands.filter(({ action }) => action === "join")).toHaveLength(1);
    expect(new Set(commands.map(({ connectionId }) => connectionId)).size).toBe(
      1,
    );
  });
}
