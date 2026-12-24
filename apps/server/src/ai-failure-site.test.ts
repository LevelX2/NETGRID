import { describe, expect, it } from "vitest";
import { aiFailureSite } from "./ai-failure-site";

describe("AI failure stack normalization", () => {
  it("identifies the same code position across installation paths and platforms", () => {
    const site = (stack: string) => aiFailureSite({ name: "Error", stack });
    const expected = site(
      "Error: hidden message\n    at choose (worker.ts:12:34)\n    at run (main.ts:56:78)",
    );
    expect(
      site(
        "Error: different message\n    at choose (/private/install/worker.ts:12:34)\n    at run (file:///private/install/main.ts:56:78)",
      ),
    ).toBe(expected);
    expect(
      site(
        "Error: different message\n    at choose (C:\\private\\install\\worker.ts:12:34)\n    at run (C:\\private\\install\\main.ts:56:78)",
      ),
    ).toBe(expected);
    expect(
      site(
        "Error\n    at choose (/private/install/worker.ts:13:34)\n    at run (/private/install/main.ts:56:78)",
      ),
    ).not.toBe(expected);
  });

  it("processes long delimiter-free stack tokens without repeated suffix searches", () => {
    const token = "!".repeat(100_000);
    const site = (frame: string) =>
      aiFailureSite({ name: "Error", stack: `Error\n    at ${frame}` });
    expect(site(token)).toBe(site(`/private/install/${token}`));
  });
});
