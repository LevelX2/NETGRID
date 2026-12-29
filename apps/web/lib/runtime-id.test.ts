import { afterEach, expect, it, vi } from "vitest";
import { runtimeRandomId } from "./runtime-id";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("uses the native UUID API when available", () => {
  const randomUUID = vi.fn(() => "a0b1c2d3-e4f5-4a6b-8c7d-e8f901234567");
  const getRandomValues = vi.fn();
  vi.stubGlobal("crypto", { randomUUID, getRandomValues });
  expect(runtimeRandomId()).toBe("a0b1c2d3-e4f5-4a6b-8c7d-e8f901234567");
  expect(randomUUID).toHaveBeenCalledOnce();
  expect(getRandomValues).not.toHaveBeenCalled();
});

it("puts random bytes first even on LAN pages without randomUUID", () => {
  const supplied = [
    0, 1, 254, 255, 16, 32, 48, 64, 80, 96, 112, 128, 144, 160, 176, 192,
  ];
  const getRandomValues = vi.fn((bytes: Uint8Array) => {
    expect(bytes.byteLength).toBe(16);
    bytes.set(supplied);
    return bytes;
  });
  vi.stubGlobal("crypto", { getRandomValues });
  expect(runtimeRandomId()).toBe("0001feff102030405060708090a0b0c0");
  supplied[15] = 193;
  expect(runtimeRandomId()).toBe("0001feff102030405060708090a0b0c1");
  expect(getRandomValues).toHaveBeenCalledTimes(2);
});

it("fails explicitly without web crypto", () => {
  vi.stubGlobal("crypto", undefined);
  expect(runtimeRandomId).toThrow("runtime_secure_random_unavailable");
});
