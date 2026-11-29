import { describe, expect, it, vi } from "vitest";
import type { ApiAccountUiPreferences, ChronicleWidth } from "@netgrid/shared";
import { ChronicleWidthPreference } from "./chronicle-width-preference";

function storage() {
  let guestWidth: ChronicleWidth = "narrow";
  return {
    readGuest: vi.fn(() => guestWidth),
    writeGuest: vi.fn((width: ChronicleWidth) => {
      guestWidth = width;
    }),
    loadAccount: vi.fn(
      async (): Promise<ApiAccountUiPreferences> => ({
        chronicleWidth: "medium",
      }),
    ),
    saveAccount: vi.fn(
      async (preferences: ApiAccountUiPreferences, _csrf: string) =>
        preferences,
    ),
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const alpha = {
  kind: "account",
  accountId: "alpha",
  csrfToken: "csrf-alpha",
} as const;
const beta = {
  kind: "account",
  accountId: "beta",
  csrfToken: "csrf-beta",
} as const;

describe("chronicle width preference ownership", () => {
  it("restores and changes a guest preference without account requests or an initial write", async () => {
    const backend = storage();
    const preference = new ChronicleWidthPreference(backend);
    await preference.open({ kind: "guest" });
    expect(preference.getSnapshot()).toMatchObject({
      width: "narrow",
      phase: "ready",
    });
    expect(backend.writeGuest).not.toHaveBeenCalled();
    await preference.cycle();
    expect(backend.writeGuest).toHaveBeenCalledWith("off");
    expect(backend.loadAccount).not.toHaveBeenCalled();
    expect(backend.saveAccount).not.toHaveBeenCalled();
    expect(preference.getSnapshot().width).toBe("off");
    await preference.open({ kind: "guest" });
    expect(preference.getSnapshot().width).toBe("off");
  });

  it("loads the account instead of the guest value and writes only an explicit change", async () => {
    const backend = storage();
    const preference = new ChronicleWidthPreference(backend);
    await preference.open(alpha);
    expect(preference.getSnapshot().width).toBe("medium");
    expect(backend.saveAccount).not.toHaveBeenCalled();
    await preference.cycle();
    expect(backend.saveAccount).toHaveBeenCalledWith(
      { chronicleWidth: "narrow" },
      "csrf-alpha",
    );
    expect(backend.readGuest).not.toHaveBeenCalled();
    expect(backend.writeGuest).not.toHaveBeenCalled();
    await preference.open({ kind: "guest" });
    expect(preference.getSnapshot()).toMatchObject({
      ownerKey: "guest",
      width: "narrow",
    });
  });

  it("waits for account resolution and ignores a previous profile's delayed load", async () => {
    const backend = storage();
    const delayed = deferred<ApiAccountUiPreferences>();
    backend.loadAccount.mockImplementationOnce(() => delayed.promise);
    const preference = new ChronicleWidthPreference(backend);
    await preference.open({ kind: "loading" });
    await preference.cycle();
    expect(backend.readGuest).not.toHaveBeenCalled();
    expect(backend.saveAccount).not.toHaveBeenCalled();
    const loadingAlpha = preference.open(alpha);
    await preference.cycle();
    expect(backend.saveAccount).not.toHaveBeenCalled();
    await preference.open(beta);
    delayed.resolve({ chronicleWidth: "off" });
    await loadingAlpha;
    expect(preference.getSnapshot()).toMatchObject({
      ownerKey: "account:beta",
      width: "medium",
      phase: "ready",
    });
  });

  it("serializes changes and ignores a previous profile's delayed save after logout", async () => {
    const backend = storage();
    const delayed = deferred<ApiAccountUiPreferences>();
    backend.saveAccount.mockImplementationOnce(() => delayed.promise);
    const preference = new ChronicleWidthPreference(backend);
    await preference.open(alpha);
    const saving = preference.cycle();
    await preference.cycle();
    expect(backend.saveAccount).toHaveBeenCalledTimes(1);
    expect(preference.getSnapshot()).toMatchObject({
      phase: "saving",
      width: "medium",
    });
    await preference.open({ kind: "guest" });
    delayed.resolve({ chronicleWidth: "off" });
    await saving;
    expect(preference.getSnapshot()).toMatchObject({
      ownerKey: "guest",
      width: "narrow",
      phase: "ready",
    });
    expect(backend.writeGuest).not.toHaveBeenCalled();
  });

  it("keeps a failed account load visible and never substitutes or saves a guest setting", async () => {
    const backend = storage();
    const failure = new Error("account_preferences_unavailable");
    backend.loadAccount.mockRejectedValue(failure);
    const preference = new ChronicleWidthPreference(backend);
    await preference.open(alpha);
    await preference.cycle();
    expect(preference.getSnapshot()).toMatchObject({
      phase: "load-error",
      error: { operation: "load", cause: failure },
    });
    expect(backend.readGuest).not.toHaveBeenCalled();
    expect(backend.writeGuest).not.toHaveBeenCalled();
    expect(backend.saveAccount).not.toHaveBeenCalled();
  });

  it("retains the confirmed width on save failure and allows an explicit retry", async () => {
    const backend = storage();
    backend.saveAccount.mockRejectedValueOnce(new Error("write_failed"));
    const preference = new ChronicleWidthPreference(backend);
    await preference.open(alpha);
    await preference.cycle();
    expect(preference.getSnapshot()).toMatchObject({
      width: "medium",
      phase: "ready",
      error: { operation: "save" },
    });
    expect(backend.writeGuest).not.toHaveBeenCalled();
    await preference.cycle();
    expect(preference.getSnapshot()).toMatchObject({
      width: "narrow",
      phase: "ready",
      error: null,
    });
  });

  it("ignores in-flight results and disables writes after its scope is closed", async () => {
    const backend = storage();
    const delayed = deferred<ApiAccountUiPreferences>();
    backend.loadAccount.mockImplementationOnce(() => delayed.promise);
    const preference = new ChronicleWidthPreference(backend);
    const loading = preference.open(alpha);
    preference.closeScope();
    delayed.resolve({ chronicleWidth: "off" });
    await loading;
    await preference.cycle();
    expect(preference.getSnapshot().phase).toBe("loading");
    expect(backend.saveAccount).not.toHaveBeenCalled();
  });
});
