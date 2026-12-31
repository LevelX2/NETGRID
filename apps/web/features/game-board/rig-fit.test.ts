import { describe, expect, it } from "vitest";
import { chooseRigLayout, type RigStage } from "./rig-fit";

const fitting =
  (limits: Partial<Record<RigStage["name"], number>>) =>
  (stage: RigStage, percent: number) =>
    percent <= (limits[stage.name] ?? 0);

describe("chooseRigLayout", () => {
  it("uses the largest whole cards before saving space", () => {
    const { stage, percent } = chooseRigLayout(
      65,
      120,
      fitting({ full: 100, heads: 120 }),
    );
    expect(stage.name).toBe("full");
    expect(percent).toBe(100);
  });

  it("overlaps cards instead of shrinking them below a readable size", () => {
    expect(
      chooseRigLayout(65, 100, fitting({ full: 60, stagger: 80, heads: 100 })),
    ).toMatchObject({ stage: { name: "stagger" }, percent: 80 });
  });

  it("falls back to name plates when nothing else fits", () => {
    expect(chooseRigLayout(65, 100, fitting({})).stage.name).toBe("chips");
  });

  it("respects a fixed size", () => {
    expect(chooseRigLayout(170, 170, fitting({ full: 170 })).percent).toBe(170);
    expect(chooseRigLayout(65, 65, fitting({ full: 65 })).percent).toBe(65);
  });
});
