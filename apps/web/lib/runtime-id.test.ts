import { afterEach, expect, it, vi } from "vitest";
import { runtimeRandomId } from "./runtime-id";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("uses the native UUID API when available", () => {
  vi.stubGlobal("crypto", { randomUUID: () => "native-uuid" });
  expect(runtimeRandomId()).toBe("native-uuid");
});

it("puts random bytes first even on LAN pages without randomUUID", () => {
  vi.stubGlobal("crypto", {
    getRandomValues(bytes: Uint8Array) {
      bytes.set([0, 1, 254, 255]);
      return bytes;
    },
  });
  expect(runtimeRandomId()).toBe("0001feff" + "0".repeat(24));
});

it("fails explicitly without web crypto", () => {
  vi.stubGlobal("crypto", undefined);
  expect(runtimeRandomId).toThrow("runtime_secure_random_unavailable");
});
