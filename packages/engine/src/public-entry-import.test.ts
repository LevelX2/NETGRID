import { describe, expect, it } from "vitest";
// Load the original entry in a fresh worker during collection. An ESM
// initialization cycle fails collection, independent of the test time budget.
import * as engine from "./index";

describe("engine public entry", () => {
  it("loads without an ESM runtime-delegate initialization cycle", () => {
    expect(typeof engine.applyAction).toBe("function");
    expect(typeof engine.getLegalActions).toBe("function");
  });
});
