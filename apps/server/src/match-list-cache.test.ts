import { describe, expect, it, vi } from "vitest";
import { MatchListCache } from "./match-list-cache";

describe("versioned match lists", () => {
  it("builds a shared revision once per change for 20 readers", async () => {
    const cache = new MatchListCache<string>();
    const load = vi.fn(async () => ["open"]);
    const twenty = () =>
      Promise.all(Array.from({ length: 20 }, () => cache.read("", load)));
    const first = await twenty();
    const cached = await twenty();
    for (const entry of [...first, ...cached]) {
      expect(entry.matches).toEqual(["open"]);
      expect(entry.version).toBe(first[0]!.version);
    }
    expect(load).toHaveBeenCalledTimes(1);
    expect(new Set(first.map((entry) => entry.version)).size).toBe(1);
    cache.invalidate();
    const unchanged = await twenty();
    for (const entry of unchanged) {
      expect(entry.matches).toEqual(["open"]);
      expect(entry.version).toBe(first[0]!.version);
    }
    load.mockResolvedValue(["new"]);
    cache.invalidate();
    const changed = await twenty();
    expect(load).toHaveBeenCalledTimes(3);
    expect(changed[0]!.version).not.toBe(first[0]!.version);
    for (const entry of changed) {
      expect(entry.matches).toEqual(["new"]);
      expect(entry.version).toBe(changed[0]!.version);
    }
  });

  it("discards a public build that overlaps visibility revocation", async () => {
    const cache = new MatchListCache<string>();
    let finish!: (value: string[]) => void;
    const load = vi
      .fn<() => Promise<string[]>>()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      )
      .mockResolvedValue([]);
    const read = cache.read("", load);
    cache.invalidate();
    finish(["revoked"]);
    expect((await read).matches).toEqual([]);
  });
});
