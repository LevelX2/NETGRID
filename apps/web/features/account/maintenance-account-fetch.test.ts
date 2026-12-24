import { describe, expect, it, vi } from "vitest";
import { maintenanceAccountFetch } from "./maintenance-account-fetch";

describe("authenticated maintenance account requests", () => {
  it("uses only the configured maintenance transport and preserves query and cancellation", async () => {
    const response = new Response("{}");
    const request = vi.fn(async (_path: string, _init?: RequestInit) => response);
    const signal = new AbortController().signal;
    expect(
      await maintenanceAccountFetch(request)(
        "https://game-config.invalid/api/account/admin/web-update/catalog?channel=beta",
        { method: "GET", signal },
      ),
    ).toBe(response);
    expect(request).toHaveBeenCalledTimes(1);
    const [path, init] = request.mock.calls[0]!;
    expect(path.startsWith("/api/account/")).toBe(true);
    const destination = new URL(path, "https://maintenance.invalid");
    expect(destination.origin).toBe("https://maintenance.invalid");
    expect(destination.pathname).toBe("/api/account/admin/web-update/catalog");
    expect(destination.searchParams.get("channel")).toBe("beta");
    expect(init?.method).toBe("GET");
    expect(init?.signal).toBe(signal);

    const denied = new Response("synthetic denied", { status: 403 });
    request.mockResolvedValueOnce(denied);
    expect(await maintenanceAccountFetch(request)(
      "https://game-config.invalid/api/account/admin/web-update/catalog?channel=beta",
      { method: "GET", signal },
    )).toBe(denied);
  });

  it("does not forward a request outside the permitted account API", () => {
    const request = vi.fn();
    const fetcher = maintenanceAccountFetch(request);
    expect(() =>
      fetcher("https://game-config.invalid/_netgrid_update/private"),
    ).toThrow("maintenance_account_request_invalid");
    expect(() =>
      fetcher(
        new Request("https://game-config.invalid/api/account/beta/admin"),
      ),
    ).toThrow("maintenance_account_request_invalid");
    expect(request).not.toHaveBeenCalled();
  });
});
