import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import fundingCaptureJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-sp082-03-game36-cross-turn-score-funding.json";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { sp082KnownProtectionFundingCompanion } from "./sp082-score-campaign.test-support";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import type {
  CorpEconomyParentFundingSignal,
  EconomyState,
} from "../../corp/economy/economy-types";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import {
  scoreCheckpointDecision,
  applyScoreCheckpointDecision,
  expectScoreCheckpointReplay,
} from "../../corp/score/score-checkpoint.native.test-support";

afterEach(resetResidentPlanPortfolioMemory);
function native(credits: number, clicks = 3) {
  const fixture = sp082KnownProtectionFundingCompanion();
  const state = fixture.engine.testOnlyGameState;
  state.corp.credits = credits;
  state.corp.clicks = clicks;
  beginCorpDevelopmentTurn(state);
  expect(validateGameState(state).ok).toBe(true);
  const input = buildAiDecisionInput(state, "corp", {
    ownDeckSnapshot: fixture.deckSnapshot,
    difficulty: "hard",
  });
  return { state, input };
}
function funding(input: AiDecisionInputWithDeckCapabilities) {
  const result = scoreCheckpointDecision(input);
  const support = result.portfolio.instances
    .filter((p) => p.moduleId === "corp.economy")
    .map((p) => (p.moduleState as EconomyState).signal)
    .find(
      (s): s is CorpEconomyParentFundingSignal =>
        s.kind === "parent_funding" &&
        s.parentPlanModuleId === "corp.score_agenda" &&
        s.parentPlanInstanceId === result.root.instanceId,
    )!;
  expect(support).toBeDefined();
  expect(result.root.moduleId).toBe("corp.score_agenda");
  expect(result.executor.moduleId).toBe("corp.economy");
  expect(result.action.type).toBe("gain_credit");
  const project = (
    result.root.moduleState as { signal: CorpScoreProjectSignal }
  ).signal;
  expect(support.parentNeedId).toBe(support.needId);
  expect(support.scoreFundingMilestone).toMatchObject({
    observedCredits: input.playerView.own.credits,
    remainingGap: support.gap,
    targetCredits: input.playerView.own.credits + support.gap,
  });
  expect(project.fundingMilestone).toEqual(support.scoreFundingMilestone);
  return { ...result, support, project };
}
function step(
  state: GameState,
  side: "corp" | "runner",
  type: LegalAction["type"],
) {
  const action = getLegalActions(state, side).find((a) => a.type === type)!;
  expect(
    action,
    `Missing native ${side} ${type} at ${state.timingPoint}`,
  ).toBeDefined();
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
describe("SP-082 score campaign continuity checkpoints", () => {
  it("keeps the same agenda funding need bound through a real passive opponent turn", () => {
    const p = native(0, 1);
    const first = funding(p.input);
    let state = applyScoreCheckpointDecision(p.state, first.decision);
    expect(state.corp.credits).toBe(p.state.corp.credits + 1);
    expect(state.corp.credits).toBeLessThan(
      first.support.scoreFundingMilestone!.targetCredits,
    );
    state = step(state, "corp", "end_turn");
    const runnerClicks = state.runner.clicks;
    for (let n = 0; n < runnerClicks; n++)
      state = step(state, "runner", "gain_credit");
    state = step(state, "runner", "end_turn");
    state = step(state, "corp", "mandatory_draw");
    const nextInput = buildAiDecisionInput(state, "corp", {
      ownDeckSnapshot: p.input.ownDeckSnapshot!,
      difficulty: "hard",
    });
    const next = funding(nextInput);
    expect(state.turnSerial).toBeGreaterThan(p.state.turnSerial!);
    expect(next.project.agendaInstanceId).toBe(first.project.agendaInstanceId);
    expect(next.project.serverId).toBe(first.project.serverId);
    expect(next.root.instanceId).toBe(first.root.instanceId);
    expect(next.support.parentNeedId).toBe(first.support.parentNeedId);
    expect(next.support.scoreFundingMilestone!.targetCredits).toBe(
      first.support.scoreFundingMilestone!.targetCredits,
    );
    expect(next.support.gap).toBe(first.support.gap - 1);
    state = applyScoreCheckpointDecision(state, next.decision);
    expectScoreCheckpointReplay(p.state, state);
  });
  it("does not publish score funding for the same agenda when the current native fort is unprotectable", () => {
    const p = corpVisibleBoardCompanion(
      structuredClone(
        fundingCaptureJson.input,
      ) as unknown as AiDecisionInputWithDeckCapabilities,
    );
    const result = scoreCheckpointDecision(p.input);
    const agendas = new Set(
      p.input.playerView.own.gripOrHq
        .filter((c) => c.type === "agenda")
        .map((c) => c.instanceId),
    );
    const projects = result.portfolio.instances
      .filter((i) => i.moduleId === "corp.score_agenda")
      .map((i) => ({
        instanceId: i.instanceId,
        signal: (i.moduleState as { signal: CorpScoreProjectSignal }).signal,
      }))
      .filter((p) => agendas.has(p.signal.agendaInstanceId!));
    expect(projects.length).toBeGreaterThan(0);
    const unprotected = projects.filter(
      (p) => p.signal.routeAssessment === "corp_score_protection_required",
    );
    expect(unprotected.length).toBeGreaterThan(0);
    for (const project of unprotected) {
      expect(project.signal.feasible).toBe(false);
      expect(project.signal.fundingMilestone).toBeUndefined();
      expect(
        result.portfolio.instances.some(
          (i) =>
            i.moduleId === "corp.economy" &&
            (i.moduleState as EconomyState).signal.kind === "parent_funding" &&
            (
              (i.moduleState as EconomyState)
                .signal as CorpEconomyParentFundingSignal
            ).parentPlanInstanceId === project.instanceId,
        ),
      ).toBe(false);
    }
    const after = applyScoreCheckpointDecision(p.state, result.decision);
    expectScoreCheckpointReplay(p.state, after);
  });
  it("releases the exact score funding need after a native credit action closes its gap", () => {
    const p = native(3);
    const before = funding(p.input);
    expect(before.support.gap).toBe(1);
    const funded = applyScoreCheckpointDecision(p.state, before.decision);
    expect(funded.corp.credits).toBe(
      before.support.scoreFundingMilestone!.targetCredits,
    );
    const input = buildAiDecisionInput(funded, "corp", {
      ownDeckSnapshot: p.input.ownDeckSnapshot!,
      difficulty: "hard",
    });
    const after = scoreCheckpointDecision(input);
    expect(
      after.portfolio.instances.some(
        (i) =>
          i.moduleId === "corp.economy" &&
          (i.moduleState as EconomyState).signal.kind === "parent_funding" &&
          (
            (i.moduleState as EconomyState)
              .signal as CorpEconomyParentFundingSignal
          ).parentNeedId === before.support.parentNeedId,
      ),
    ).toBe(false);
    const final = applyScoreCheckpointDecision(funded, after.decision);
    expectScoreCheckpointReplay(p.state, final);
  });
});
