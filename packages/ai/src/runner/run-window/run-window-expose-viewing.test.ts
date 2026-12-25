import { withApproachedInstallations } from "../../test-fixtures/recorded-approach-window.test-support";
import { describe, expect, it } from "vitest";
import recorded from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta926-g3-exposed-trash.json";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActiveRunnerRunRoot } from "../../plans/runner-run-origin-contract";
import { runnerExposedIceSafetyAssessment } from "./run-window-expose-viewing";

const capture = withApproachedInstallations(recorded);

function checkpoint() {
  const input = structuredClone(capture.input) as unknown as AiDecisionInput;
  const root = structuredClone(
    capture.runRoot,
  ) as unknown as ActiveRunnerRunRoot;
  input.playerView.legalActions = input.legalActions;
  return { input, root };
}

describe("exposed ICE at a bounded remote trash probe", () => {
  it("prefers the current free exit when exact encounter payments exhaust the bound trash reserve", () => {
    const { input, root } = checkpoint();
    expect(capture.stateHash).toBe("fnv1a:6fe9c229");
    expect(root.accessCommitment?.trashBudget).toBe(4);
    expect(input.playerView.own.credits).toBe(9);
    expect(input.legalActions.map((action) => action.type).sort()).toEqual([
      "jack_out",
      "trigger_ability",
    ]);
    expect(runnerExposedIceSafetyAssessment(input, root)?.evidenceCode).toBe(
      "runner_exposed_ice_trash_budget_unfunded:r1:2:4",
    );
  });

  it("keeps the viewing continuation when the same payments leave the exact reserve", () => {
    const { input, root } = checkpoint();
    input.playerView.own.credits = 11;
    expect(runnerExposedIceSafetyAssessment(input, root)).toBeUndefined();
  });

  it("keeps a full-path commitment out of the probe-only reserve check", () => {
    const { input, root } = checkpoint();
    root.runRiskContract!.runCommitment = "full_path";
    expect(runnerExposedIceSafetyAssessment(input, root)).toBeUndefined();
  });
});
