import { buildAiDecisionInputDto } from "../../input-dto";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  createGameAfterSetup,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { DeckDefinition, GameState } from "@netgrid/shared";
import catalog from "../../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

function deck(id: string, side: DeckDefinition["side"]): DeckDefinition {
  const entry = catalog.decks.find(
    (candidate) => candidate.standardDeckId === id,
  );
  if (!entry || entry.side !== side) throw new Error("Missing deck " + id);
  return {
    id,
    side,
    name: entry.name,
    identity: entry.identityCardId,
    cards: entry.cards.map(({ cardId, quantity }) => ({
      id: cardId,
      quantity,
    })),
  };
}

const runnerDeck = deck(
  "standard_runner_modellcup_drei_karten_tief_auf_vorschuss",
  "runner",
);
const corpDeck = deck("standard_corp_zoll_oder_zunder", "corp");
const ownDeckSnapshot = {
  deckSnapshotId: runnerDeck.id,
  side: "runner" as const,
  cards: runnerDeck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
};
const inputFor = (state: GameState) =>
  buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot,
  });
const decide = (state: GameState) =>
  chooseAiAction(inputFor(state), { persistTacticalPlanMemory: true });

afterEach(resetResidentPlanPortfolioMemory);

function position(breaker: boolean, clicks = 4, credits = 4) {
  const state = createGameAfterSetup({
    seed: "runner-income-contest",
    agendaPointsToWin: 7,
    runnerDeck,
    corpDeck,
  });
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(credits)
    .withRunnerClicks(clicks)
    .withCorpCredits(9)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(712)
    .withRunnerCardInGrip(711)
    .withRunnerCardInGrip(733)
    .withRunnerProgramInstalled(710)
    .withRunnerProgramInstalled(712)
    .withRunnerProgramInstalled(711)
    .withRunnerResourceInstalled(651)
    .withCorpRemoteRoot("r1", 638)
    .withCorpIceOnServer("r1", 729);
  if (!breaker) {
    // Public, worn inner wall and a live toll. The two outer ICE remain hidden.
    const remote = state.corp.servers.find((s) => s.id === "r1")!;
    RealEngineFixtureBuilder.forState(state)
      .withRezzedCorpIceOnServer("r1", 1218)
      .withCorpIceOnServer("r1", 703)
      .withCorpRemoteRoot("r1", 725, 0, { rezzed: true, faceup: true });
    const wall = remote.ice.splice(1, 1)[0]!;
    remote.ice.unshift(wall);
    state.cardInstances[wall]!.counters = { strain: 2 };
  }
  for (const id of [
    ...state.runner.rig.resources,
    ...state.runner.rig.programs,
  ]) {
    const c = state.cardInstances[id]!;
    if (c.definitionId === 651 || (breaker && c.definitionId === 710))
      c.maintenance = true;
  }
  for (const def of [724, 638]) {
    const id = [...state.corp.hq, ...state.corp.rd].find(
      (i) => state.cardInstances[i]!.definitionId === def,
    )!;
    state.corp.hq = state.corp.hq.filter((i) => i !== id);
    state.corp.rd = state.corp.rd.filter((i) => i !== id);
    state.corp.scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "scoreArea" },
    });
  }
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  return state;
}
function apply(
  state: GameState,
  decision: ReturnType<typeof decide>,
): GameState {
  if (!decision.actionId) throw new Error("Missing current legal action");
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    clientKnownStateVersion: state.stateVersion,
    actionId: decision.actionId,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(applied.ok).toBe(true);
  if (!applied.ok) throw new Error(JSON.stringify(applied.error));
  return applied.state;
}
it.each([false, true])(
  "reaches the same threatened fort after restoring the rig (%s)",
  (breaker) => {
    let state = position(breaker, 4, breaker ? 5 : 4);
    const initial = state;
    for (const side of ["runner", "corp"] as const)
      expect(
        JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, side))),
      ).not.toContain("runnerIncomeRunPreparation");
    const expected = breaker ? [3, 0, 2, 6] : [1, 3, 5, 9];
    for (let i = 0; i < 4; i++) {
      const input = inputFor(state);
      const chosen = decide(state);
      const plan = chosen.decisionDebug!.planFirstDecision!;
      const action = input.legalActions.find(
        (a) => a.actionId === chosen.actionId,
      )!;
      expect(action.type).toBe(
        i === 0 || (i === 1 && breaker)
          ? "repair_card"
          : "activated_card_ability",
      );
      expect(plan.selectedPlan?.moduleId).toBe("runner.contest_remote");
      expect(plan.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: state.stateVersion,
        stepId: plan.selectedStep!.stepId,
        planInstanceId: plan.leafExecutorInstanceId,
      });
      if (i < 3)
        expect(
          action.runnerIncomeRunPreparation?.routes.find(
            (r) => r.targetServerId === "r1",
          )?.remainingCredits,
        ).toBe(expected[3]);
      else expect(action.runnerPrepaidRunQuote?.targetServerId).toBe("r1");
      state = apply(state, chosen);
      expect(state.runner.credits).toBe(expected[i]);
      expect(state.runner.clicks).toBe(3 - i);
    }
    expect(state.run?.attackedServerId).toBe("r1");
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);
it("keeps the legal repair out of a two-action contest with no cash advantage", () => {
  const state = position(false, 2, 4);
  const input = inputFor(state);
  const repair = input.legalActions.find((a) => a.type === "repair_card")!;
  expect(
    repair.runnerIncomeRunPreparation?.routes.find(
      (r) => r.targetServerId === "r1",
    )?.remainingCredits,
  ).toBe(5);
  expect(decide(state).actionId).not.toBe(repair.actionId);
});
it("rejects stale budgets and extra private route fields at the DTO boundary", () => {
  const input = inputFor(position(false));
  const action = input.legalActions.find((a) => a.runnerIncomeRunPreparation)!;
  const q = action.runnerIncomeRunPreparation!;
  q.stateVersion++;
  expect(() => buildAiDecisionInputDto(input)).toThrow(
    "invalid_income_run_preparation",
  );
  q.stateVersion--;
  const route = q.routes[0]!;
  route.remainingCredits++;
  expect(() => buildAiDecisionInputDto(input)).toThrow(
    "invalid_income_run_route",
  );
  route.remainingCredits--;
  Object.assign(route, { futureActionId: "forbidden" });
  expect(() => buildAiDecisionInputDto(input)).toThrow(
    "invalid_income_run_route",
  );
});
