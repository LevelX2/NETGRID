import { describe, expect, it, vi } from "vitest";
import {
  loadAccountUiPreferences,
  saveAccountUiPreferences,
} from "./account-ui-preferences-client";
import type { AccountFetch } from "./account-client";

describe("account UI preferences client", () => {
  it("loads and saves with the account session and CSRF token, without a client-supplied account ID", async () => {
    const fetcher = vi.fn<AccountFetch>(
      async () => new Response(JSON.stringify({ chronicleWidth: "off" })),
    );
    await expect(loadAccountUiPreferences(fetcher)).resolves.toMatchObject({
      chronicleWidth: "off",
    });
    await expect(
      saveAccountUiPreferences({ chronicleWidth: "off" }, "csrf", fetcher),
    ).resolves.toMatchObject({ chronicleWidth: "off" });
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({
      method: "GET",
      credentials: "include",
    });
    const [url, request] = fetcher.mock.calls[1]!;
    expect(new URL(String(url)).pathname).toBe("/api/account/ui-preferences");
    expect(new URL(String(url)).searchParams.has("accountId")).toBe(false);
    expect(request).toMatchObject({
      method: "PUT",
      credentials: "include",

    });
    const body = JSON.parse(String(request?.body));
    expect(body).toMatchObject({ chronicleWidth: "off" });
    expect(body).not.toHaveProperty("accountId");
    expect(new Headers(request?.headers).get("x-netgrid-csrf")).toBe("csrf");
    expect(new Headers(fetcher.mock.calls[0]?.[1]?.headers).has("x-netgrid-csrf")).toBe(false);
  });

  it("sends a single group without overwriting the width and reads the confirmed profile", async () => {
    const data = {
      chronicleWidth: "medium",
      options: { theme: "white", pacing: "paced" },
    };
    const fetcher = vi.fn<AccountFetch>(async () => Response.json(data));
    expect(
      await saveAccountUiPreferences(
        { options: { theme: "white" } },
        "csrf",
        fetcher,
      ),
    ).toMatchObject(data);
    const sent = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
    expect(sent.options.theme).toBe("white");
    expect(sent).not.toHaveProperty("chronicleWidth");
    expect(sent.options).not.toHaveProperty("pacing");
    expect(sent).not.toHaveProperty("accountId");
    expect(await loadAccountUiPreferences(fetcher)).toMatchObject(data);
  });
  it("does not report success for a denied update even carrying a plausible profile", async () => {
    const fetcher: AccountFetch = async () => Response.json(
      { chronicleWidth: "wide", error: { code: "synthetic_denied", message: "Denied" } },
      { status: 403 },
    );
    await expect(saveAccountUiPreferences({ chronicleWidth: "wide" }, "csrf", fetcher))
      .rejects.toMatchObject({ status: 403, code: "synthetic_denied" });
  });
  it.each([
    { chronicleWidth: "wide", options: { theme: "bad" } },
    {},
    { chronicleWidth: "invalid" },
    null,
    { chronicleWidth: 300 },
  ])("rejects an invalid successful response %j", async (payload) => {
    const fetcher: AccountFetch = async () =>
      new Response(JSON.stringify(payload));
    await expect(loadAccountUiPreferences(fetcher)).rejects.toMatchObject({
      code: "account_ui_preferences_invalid",
    });
    await expect(
      saveAccountUiPreferences({ chronicleWidth: "wide" }, "csrf", fetcher),
    ).rejects.toMatchObject({ code: "account_ui_preferences_invalid" });
  });
});
