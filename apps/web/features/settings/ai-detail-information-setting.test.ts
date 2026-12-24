import { describe, expect, it } from "vitest";
import {
  AI_DETAIL_INFORMATION_STORAGE_KEY,
  createAiDetailSetting,
} from "./ai-detail-information-setting";

describe("local AI analysis display", () => {
  it("starts hidden and restores both explicit values", () => {
    const values = new Map<string, string>();
    const storage = () => ({
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    });
    const store = createAiDetailSetting(storage);
    store.load();
    expect(store.getSnapshot().value).toBe(false);
    for (const enabled of [true, false]) {
      expect(store.update(enabled)).toBe(true);
      expect(values.get(AI_DETAIL_INFORMATION_STORAGE_KEY)).toBe(
        String(enabled),
      );
      const fresh = createAiDetailSetting(storage);
      fresh.load();
      expect(fresh.getSnapshot().value).toBe(enabled);
    }
  });
  it("keeps diagnostic information hidden for invalid persisted values", () => {
    const values = new Map<string, string>([[AI_DETAIL_INFORMATION_STORAGE_KEY, "enabled"]]);
    const store = createAiDetailSetting(() => ({
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => { values.set(key, value); },
    }));
    expect(store.load()).toBe(false);
    expect(store.getSnapshot()).toMatchObject({ value: false, issue: { operation: "parse" } });
    expect(store.reset()).toBe(true);
    expect(store.getSnapshot().value).toBe(false);
  });
  it("keeps the previous value until a failed write succeeds", () => {
    let blocked = true;
    const store = createAiDetailSetting(() => ({
      getItem: () => null,
      setItem: () => {
        if (blocked) throw Error("blocked");
      },
    }));
    store.load();
    expect(store.update(true)).toBe(false);
    expect(store.getSnapshot()).toMatchObject({
      value: false,
      issue: { operation: "write" },
    });
    blocked = false;
    expect(store.retry()).toBe(true);
    expect(store.getSnapshot()).toMatchObject({ value: true, issue: null });
  });
  it("keeps diagnostics hidden and reports blocked reads", () => {
    const store = createAiDetailSetting(() => {
      throw Error("blocked");
    });
    expect(store.load()).toBe(false);
    expect(store.getSnapshot()).toMatchObject({
      value: false,
      issue: { operation: "read" },
    });
    expect(store.update(true)).toBe(false);
  });
});
