import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { expect, it } from "vitest";
import terminal from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-installed-score-funding-terminal.json";
import nonterminal from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-installed-score-funding-nonterminal.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import { residentPlanPortfolioSnapshot, resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

function restore(checkpoint: unknown) {
  const { input, runtime } = structuredClone(checkpoint) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  return input;
}
it.each([
  { name: "terminal", checkpoint: terminal as unknown },
  { name: "nonterminal", checkpoint: nonterminal as unknown },
])(
  "funds the installed $name score with two remaining clicks",
  ({ name, checkpoint }) => {
    const input = restore(checkpoint);
    expect(input.playerView.own.credits).toBe(0);
    expect(input.legalActions.some((a) => a.type === "advance_card")).toBe(
      false,
    );
    expect(input.playerView.own.clicks).toBe(2);
    const agenda = installedAgenda(input);
    expect(agenda.definitionId).toBe(421);
    expect(agenda.scoreContinuationQuote).toMatchObject({
      complete: true,
      agendaCardId: agenda.instanceId,
      serverId: "r1",
      terminalScore: name === "terminal",
      expiresAtStateVersion: input.playerView.stateVersion,
      remainingAdvancementCounters: 1,
      advancementCreditCostPerCounter: 1,
      advancementClickCostPerCounter: 1,
    });
    const { root, executor, plan, action } = expectCurrentPlanBinding(input, chooseAiAction(input), {
      root: "corp.score_agenda",
      executor: "corp.economy",
      target: { kind: "card", id: agenda.instanceId },
    });
    const project = (root.moduleState as ScoreState).signal;
    expect(project).toMatchObject({
      agendaInstanceId: agenda.instanceId,
      serverId: "r1",
      phase: "advance_agenda",
      sameTurnCloseout: true,
      fundingGap: 1,
    });
    expect(executor.parentNeedId).toBeDefined();
    expect(plan.selectedStep).toMatchObject({
      parentInstanceId: root.instanceId,
      needId: executor.parentNeedId,
      stepId: `${executor.instanceId}:fund`,
    });
    expect(plan.route?.capabilityId).toBe("develop_or_convert_corp_economy");
    if (action.type === "gain_credit") {
      expect(action).toMatchObject({
        source: "basic_action", costs: [{ clicks: 1 }], payload: { gainCreditsAmount: 1 },
      });
    } else {
      expect(action).toMatchObject({
        type: "play_operation", costs: [{ clicks: 1, credits: 0 }], payload: { gainCreditsAmount: 3 },
      });
      expect(input.playerView.own.gripOrHq).toContainEqual(
        expect.objectContaining({ instanceId: action.source, definitionId: 502 }),
      );
    }
  },
);

function installedAgenda(input: AiDecisionInputWithDeckCapabilities) {
  return input.playerView.servers.find((s) => s.id === "r1")!
    .root.find((card) => card.scoreContinuationQuote)!;
}

function expectNoInstalledCloseout(input: AiDecisionInputWithDeckCapabilities) {
  const agenda = installedAgenda(input);
  const result = chooseAiAction(input);
  const plan = result.decisionDebug!.planFirstDecision!;
  const root = residentPlanPortfolioSnapshot(input)!.instances.find(
    (p) => p.instanceId === plan.rootPlanInstanceId,
  )!;
  expect(root).toBeDefined();
  expect(root.target).not.toEqual({ kind: "card", id: agenda.instanceId });
  if (root.moduleId === "corp.score_agenda") {
    const signal = (root.moduleState as ScoreState).signal;
    expect(signal.agendaInstanceId).not.toBe(agenda.instanceId);
    expect(signal.sameTurnCloseout).toBe(false);
  }
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(input.legalActions).toContainEqual(expect.objectContaining({
    actionId: result.actionId, expiresAtStateVersion: input.playerView.stateVersion,
  }));
}

it("does not claim a terminal current-turn line when funding consumes the last click", () => {
  const input = restore(terminal);
  input.playerView.own.clicks = 1;
  expectNoInstalledCloseout(input);
});
it("does not fund an installed score from an expired Engine continuation quote", () => {
  const input = restore(terminal);
  const agenda = installedAgenda(input);
  agenda.scoreContinuationQuote!.expiresAtStateVersion--;
  expectNoInstalledCloseout(input);
});
