import { afterEach, describe, expect, it } from "vitest";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import setAsideProgramTrashChoiceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-128-01-set-aside-program-trash-choice-d121.json";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { programTrashPosition } from "./program-trash-position.test-support";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { programTrashCoverageLosses } from "../../corp/defense/program-trash-coverage";
import {
  scoreCheckpointDecision,
  applyScoreCheckpointDecision,
  expectScoreCheckpointReplay,
} from "../../corp/score/score-checkpoint.native.test-support";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

afterEach(resetResidentPlanPortfolioMemory);
describe("selfplay cycle 128 decision checkpoints", () => {
  function quotedChoice() {
    const position = programTrashPosition(
      currentStoredAiInputs(
        setAsideProgramTrashChoiceJson.input,
      ) as unknown as AiDecisionInputWithDeckCapabilities,
    );
    const choice = position.input.playerView.pendingChoice!;
    const targets = choice.options
      .filter((o) => o.selectable !== false)
      .map(
        (o) =>
          position.input.playerView.opponent.rig!.find(
            (c) => c.instanceId === o.value,
          )!,
      );
    expect(targets.length).toBeGreaterThanOrEqual(2);
    expect(
      targets.every(
        (c) => c.type === "program" && c.subtypes?.includes("icebreaker"),
      ),
    ).toBe(true);
    for (const option of choice.options)
      expect(option.runnerProgramTrashQuote).toMatchObject({
        status: "complete",
        stateVersion: position.state.stateVersion,
      });
    const losses = [
      ...programTrashCoverageLosses(position.input, targets).values(),
    ];
    for (const loss of losses) expect(loss).toEqual(losses[0]);
    const ranked = targets
      .slice()
      .sort((a, b) => b.installCost! - a.installCost!);
    expect(ranked[0]!.installCost).toBeGreaterThan(ranked[1]!.installCost!);
    const target = ranked[0]!;
    return { ...position, choice, targets, target };
  }
  it("binds a set-aside ICE program-trash choice to the exact encounter quote", () => {
    const p = quotedChoice();
    const result = scoreCheckpointDecision(p.input);
    expect(result.action.type).toBe("resolve_choice");
    expect(result.root.moduleId).toBe("corp.defend_servers");
    expect(result.executor.moduleId).toBe("corp.defend_servers");
    expect(result.plan.selectedPlan?.evidenceCodes).toContain(
      "corp_program_trash_ranked_by_visible_coverage_loss",
    );
    const selected = result.decision.selectedChoices!;
    expect(selected.choiceId).toBe(p.choice.choiceId);
    expect(selected.selectedOptionIds).toEqual([
      p.choice.options.find((o) => o.value === p.target.instanceId)!.id,
    ]);
    const nativeTargets = new Map(p.targets.map(card => {
      const ids = p.state.runner.rig.programs.filter(id =>
        publicInstallationOf(p.state, id) === card.instanceId,
      );
      expect(ids).toHaveLength(1);
      const id = ids[0]!;
      expect(p.state.cardInstances[id]!.definitionId).toBe(card.definitionId);
      return [card.instanceId, id] as const;
    }));
    const targetId = nativeTargets.get(p.target.instanceId)!;
    const after = applyScoreCheckpointDecision(p.state, result.decision);
    expect(after.runner.heap).toContain(targetId);
    expect(after.runner.rig.programs).not.toContain(targetId);
    for (const other of p.targets.filter(
      (c) => c.instanceId !== p.target.instanceId,
    ))
      expect(after.runner.rig.programs).toContain(nativeTargets.get(other.instanceId)!);
    expectScoreCheckpointReplay(p.state, after);
  });
  it("rejects a missing target projection after the same native choice has been proven", () => {
    const p = quotedChoice();
    scoreCheckpointDecision(p.input);
    const broken = structuredClone(p.input);
    delete broken.playerView.pendingChoice!.options.find(
      (o) => o.value === p.target.instanceId,
    )!.runnerProgramTrashQuote;
    resetResidentPlanPortfolioMemory();
    expect(() => chooseAiAction(broken)).toThrow(/missing_action_semantics/);
  });
});
