import { describe, expect, it } from "vitest";
import { chooseRigLayout, type RigStage } from "./rig-fit";

const fitting =
  (limits: Partial<Record<RigStage["name"], number>>) =>
  (stage: RigStage, percent: number) =>
    percent <= (limits[stage.name] ?? 0);

describe("chooseRigLayout", () => {
  it("uses the largest whole cards before saving space", () => {
    const { stage, percent } = chooseRigLayout(
      25,
      120,
      fitting({ full: 100, heads: 120 }),
    );
    expect(stage.name).toBe("full");
    expect(percent).toBe(100);
  });

  it("overlaps cards instead of shrinking them below a readable size", () => {
    expect(
      chooseRigLayout(25, 100, fitting({ full: 60, stagger: 80, heads: 100 })),
    ).toMatchObject({ stage: { name: "stagger" }, percent: 80 });
  });

  it("falls back to name plates when nothing else fits", () => {
    expect(chooseRigLayout(25, 100, fitting({})).stage.name).toBe("chips");
  });

  it("respects a fixed or smaller configured size", () => {
    expect(chooseRigLayout(170, 170, fitting({ full: 170 })).percent).toBe(170);
    expect(chooseRigLayout(25, 40, fitting({ full: 40 })).percent).toBe(40);
  });
});
