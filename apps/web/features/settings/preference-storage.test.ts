import { describe, expect, it, vi } from "vitest";
import {
  createPreferenceStorage,
  parsePreferenceObject,
} from "./preference-storage";

const defaults = { automatic: true, volume: 0.45 };
const config = {
  key: "preferences",
  defaultValue: defaults,
  parse: (raw: string) => {
    const parsed = parsePreferenceObject(raw);
    if (
      typeof parsed.automatic !== "boolean" ||
      typeof parsed.volume !== "number"
    )
      throw new TypeError("invalid_preferences");
    return { automatic: parsed.automatic, volume: parsed.volume };
  },
  serialize: JSON.stringify,
};

function fixture(raw: string | null = null) {
  let stored = raw;
  const storage = {
    getItem: vi.fn((key?: string) =>
      key === undefined || key === config.key
        ? stored
        : JSON.stringify({ automatic: true, volume: 0.99 }),
    ),
    setItem: vi.fn((key: string, value: string) => {
      if (key === config.key) stored = value;
    }),
  };
  return {
    storage,
    preference: createPreferenceStorage(config, () => storage),
  };
}

describe("transactional local preferences", () => {
  it("loads an absent preference without writing defaults on mount", () => {
    const { storage, preference } = fixture();
    expect(preference.load()).toBe(true);
    expect(storage.getItem).toHaveBeenCalledWith(config.key);
    expect(preference.getSnapshot()).toMatchObject({
      value: defaults,
      loaded: true,
      issue: null,
    });
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("loads saved values without rewriting them", () => {
    const saved = { automatic: false, volume: 0.8 };
    const { storage, preference } = fixture(JSON.stringify(saved));
    preference.load();
    expect(preference.getSnapshot().value).toEqual(saved);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it.each(["QuotaExceededError", "SecurityError"])(
    "keeps the previous effective setting after %s and applies the exact change only on successful retry",
    (name) => {
      const { storage, preference } = fixture();
      preference.load();
      storage.setItem.mockImplementationOnce(() => {
        throw new DOMException("denied", name);
      });
      expect(
        preference.update((value) => ({ ...value, automatic: false })),
      ).toBe(false);
      expect(preference.getSnapshot().value.automatic).toBe(true);
      expect(preference.getSnapshot().issue).toMatchObject({
        key: "preferences",
        operation: "write",
        name,
      });
      expect(preference.retry()).toBe(true);
      expect(preference.getSnapshot()).toMatchObject({
        value: { automatic: false, volume: 0.45 },
        loaded: true,
        issue: null,
      });
      expect(storage.setItem).toHaveBeenLastCalledWith(
        config.key,
        expect.any(String),
      );
      expect(JSON.parse(storage.getItem(config.key)!)).toMatchObject({
        automatic: false,
        volume: 0.45,
      });
    },
  );

  it("never overwrites unread values after a storage-access failure", () => {
    let permitted = false;
    const { storage } = fixture(
      JSON.stringify({ automatic: false, volume: 0.8 }),
    );
    const preference = createPreferenceStorage(config, () => {
      if (!permitted) throw new DOMException("blocked", "SecurityError");
      return storage;
    });
    expect(preference.load()).toBe(false);
    expect(preference.getSnapshot()).toMatchObject({
      loaded: false,
      issue: { operation: "read" },
    });
    expect(preference.update({ automatic: true, volume: 1 })).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
    permitted = true;
    expect(preference.retry()).toBe(true);
    expect(preference.getSnapshot().value).toEqual({
      automatic: false,
      volume: 0.8,
    });
  });

  it.each(["{broken", "null", "[]", '{"automatic":"maybe"}'])(
    "reports invalid stored data and leaves it intact: %s",
    (raw) => {
      const { storage, preference } = fixture(raw);
      expect(preference.load()).toBe(false);
      expect(preference.getSnapshot()).toMatchObject({
        loaded: false,
        issue: { operation: "parse" },
      });
      expect(storage.getItem()).toBe(raw);
      expect(storage.setItem).not.toHaveBeenCalled();
      expect(preference.update(defaults)).toBe(false);
      storage.getItem.mockReturnValue(
        JSON.stringify({ automatic: false, volume: 0.2 }),
      );
      expect(preference.retry()).toBe(true);
      expect(preference.getSnapshot().value).toEqual({
        automatic: false,
        volume: 0.2,
      });
    },
  );

  it("bases consecutive field updates on the last committed record", () => {
    const { storage, preference } = fixture();
    preference.load();
    preference.update((value) => ({ ...value, automatic: false }));
    preference.update((value) => ({ ...value, volume: 0.1 }));
    expect(preference.getSnapshot().value).toEqual({
      automatic: false,
      volume: 0.1,
    });
    expect(JSON.parse(storage.getItem(config.key)!)).toMatchObject({
      automatic: false,
      volume: 0.1,
    });
  });

  it("replaces corrupt data only after an explicit reset succeeds", () => {
    const { storage, preference } = fixture("{broken");
    preference.load();
    expect(storage.setItem).not.toHaveBeenCalled();
    storage.setItem.mockImplementationOnce(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    expect(preference.reset()).toBe(false);
    expect(storage.getItem()).toBe("{broken");
    expect(preference.getSnapshot()).toMatchObject({
      loaded: false,
      issue: { operation: "write", name: "QuotaExceededError" },
    });
    expect(preference.retry()).toBe(true);
    expect(JSON.parse(storage.getItem()!)).toEqual(defaults);
    expect(preference.getSnapshot()).toMatchObject({
      value: defaults,
      loaded: true,
      issue: null,
    });
  });

  it("offers no reset for a normal loaded preference or a denied read", () => {
    const { storage, preference } = fixture();
    expect(preference.reset()).toBe(false);
    storage.getItem.mockImplementationOnce(() => {
      throw new DOMException("denied", "SecurityError");
    });
    preference.load();
    expect(preference.reset()).toBe(false);
    preference.retry();
    expect(preference.reset()).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("retries only the most recent attempted change", () => {
    const { storage, preference } = fixture();
    preference.load();
    storage.setItem.mockImplementationOnce(() => {
      throw new Error("full");
    });
    preference.update((value) => ({ ...value, volume: 0.2 }));
    storage.setItem.mockImplementationOnce(() => {
      throw new Error("full");
    });
    preference.update((value) => ({ ...value, volume: 0.7 }));
    preference.retry();
    expect(preference.getSnapshot().value.volume).toBe(0.7);
  });

  it("clears a failed attempt when a later explicit change succeeds", () => {
    const { storage, preference } = fixture();
    preference.load();
    storage.setItem.mockImplementationOnce(() => {
      throw new Error("full");
    });
    preference.update((value) => ({ ...value, automatic: false }));
    preference.update((value) => ({ ...value, volume: 0.2 }));
    preference.retry();
    expect(preference.getSnapshot()).toMatchObject({
      value: { automatic: true, volume: 0.2 },
      issue: null,
    });
  });

  it("reports serialization failures without changing the effective value", () => {
    const { storage } = fixture();
    const preference = createPreferenceStorage(
      {
        ...config,
        serialize: () => {
          throw new TypeError("invalid");
        },
      },
      () => storage,
    );
    preference.load();
    expect(preference.update({ automatic: false, volume: 0 })).toBe(false);
    expect(preference.getSnapshot()).toMatchObject({
      value: defaults,
      issue: { operation: "write", name: "TypeError" },
    });
  });
});
