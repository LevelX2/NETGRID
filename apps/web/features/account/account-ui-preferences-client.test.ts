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
    await expect(loadAccountUiPreferences(fetcher)).resolves.toEqual({
      chronicleWidth: "off",
    });
    await expect(
      saveAccountUiPreferences({ chronicleWidth: "off" }, "csrf", fetcher),
    ).resolves.toEqual({ chronicleWidth: "off" });
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({
      method: "GET",
      credentials: "include",
    });
    const [url, request] = fetcher.mock.calls[1]!;
    expect(url).toContain("/api/account/ui-preferences");
    expect(request).toMatchObject({
      method: "PUT",
      credentials: "include",
      body: '{"chronicleWidth":"off"}',
    });
    expect(new Headers(request?.headers).get("x-netgrid-csrf")).toBe("csrf");
  });

  it.each([{}, { chronicleWidth: "invalid" }, null, { chronicleWidth: 300 }])(
    "rejects an invalid successful response %j",
    async (payload) => {
      const fetcher: AccountFetch = async () =>
        new Response(JSON.stringify(payload));
      await expect(loadAccountUiPreferences(fetcher)).rejects.toMatchObject({
        code: "account_ui_preferences_invalid",
      });
      await expect(
        saveAccountUiPreferences({ chronicleWidth: "wide" }, "csrf", fetcher),
      ).rejects.toMatchObject({ code: "account_ui_preferences_invalid" });
    },
  );
});
