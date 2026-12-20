import { describe, expect, it } from "vitest";

import {
  formatPerformanceDifference as difference,
  formatPerformanceReading as reading,
  performanceScale,
} from "./deck-performance-presentation";

describe("shared deck performance bar scale", () => {
  it("keeps the same baseline and ratio for both sides of each comparison", () => {
    const flow = performanceScale("flow", 68, 81);
    expect(flow.position(68)).toEqual({ left: "0%", width: "68%" });
    expect(flow.position(81)).toEqual({ left: "0%", width: "81%" });
    const tempo = performanceScale("tempo", 12, 3);
    expect(tempo.position(12).width).toBe("100%");
    expect(tempo.position(3).width).toBe("25%");
    expect(performanceScale("effectiveness", null, 70).position(70).width).toBe(
      "100%",
    );
  });

  it("plots negative income to the left of the common zero", () => {
    const scale = performanceScale("economy", -1, 3);
    expect(scale.zero).toBe(25);
    expect(scale.position(-1)).toEqual({ left: "0%", width: "25%" });
    expect(scale.position(3)).toEqual({ left: "25%", width: "75%" });
    expect(performanceScale("economy", -2, -1).position(-1)).toEqual({
      left: "50%",
      width: "50%",
    });
    expect(performanceScale("economy", null, 0).position(0).width).toBe("0%");
  });
});

describe("end-of-game deck performance presentation", () => {
  it("subtracts unrounded values, not the visibly identical rounded readings", () => {
    expect(reading("de", "economy", 1.235)).toBe("1,24");
    expect(reading("de", "economy", 1.244)).toBe("1,24");
    expect(difference("de", "economy", 1.235, 1.244)).toEqual({
      kind: "number",
      value: "+0,01",
    });
  });
  it.each([
    ["economy", 1.12, 1.125, "0,01"],
    ["throughput", 1.12, 1.125, "0,01"],
    ["flow", 56.2, 56.25, "0,1"],
    ["effectiveness", 4.37, 4.375, "0,01"],
    ["economy", 1.125, 1.14, "0,02"],
    ["economy", -0.002, 0.003, "0,01"],
    ["flow", 56.2, 56.25000000000001, "0,1"],
    ["economy", 1.12, 1.1250000000000002, "0,01"],
  ] as const)(
    "rounds %s differences between %s and %s in both directions",
    (key, a, b, delta) => {
      expect(difference("de", key, a, b)).toEqual({
        kind: "number",
        value: "+" + delta,
      });
      expect(difference("de", key, b, a)).toEqual({
        kind: "number",
        value: "-" + delta,
      });
    },
  );
  it("keeps values just below the half step on the lower side", () => {
    for (const [key, a, b] of [
      ["economy", 1.12, 1.1249999999999998],
      ["flow", 56.2, 56.24999999999999],
      ["economy", 1e-7, 0.005],
    ] as const) {
      expect(difference("en", key, a, b)).toEqual({ kind: "equal" });
      expect(difference("en", key, b, a)).toEqual({ kind: "equal" });
    }
    expect(difference("en", "economy", 1.125, 1.1399999999999997)).toEqual({
      kind: "number",
      value: "+0.01",
    });
  });
  it("reports flow as the signed difference in percentage points", () => {
    expect(difference("en", "flow", 68, 81)).toEqual({
      kind: "number",
      value: "+13",
    });
  });
  it("preserves the direction and half-turn precision of a median", () => {
    expect(difference("de", "tempo", 4, 3)).toEqual({
      kind: "earlier",
      value: "1",
      count: 1,
    });
    expect(difference("de", "tempo", 2, 4)).toMatchObject({
      kind: "later",
      value: "2",
    });
    expect(difference("de", "tempo", 2.5, 2)).toMatchObject({
      kind: "earlier",
      value: "0,5",
    });
  });
  it("never presents missing values or negative rounding residue as changes", () => {
    expect(difference("en", "tempo", 2, null)).toEqual({ kind: "unavailable" });
    expect(difference("en", "flow", null, 33)).toEqual({ kind: "unavailable" });
    expect(difference("en", "economy", 0.001, 0)).toEqual({ kind: "equal" });
    expect(reading("de", "economy", -0.001)).toBe("0,00");
  });
});
