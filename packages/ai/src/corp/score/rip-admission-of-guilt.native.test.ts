import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  admissionPosition,
  corpDeck,
  installAdmission,
  pattern,
} from "../../../../../tests/cards/admission-of-guilt/fixture";
import { moveCorpCardToHq } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it("chooses a genuine winning score over the other score that triggers a Bad Publicity loss", () => {
  const { state: start, id } = admissionPosition();
  const installed = installAdmission(start, id);
  const safeId = moveCorpCardToHq(installed, pattern);
  const state = installAdmission(installed, safeId);
  state.cardInstances[id]!.advancementCounters = 3;
  state.cardInstances[safeId]!.advancementCounters = 4;
  state.corpBonusAgendaPoints = state.agendaPointsToWin - 2;
  state.corp.badPublicity = 6;
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "rip-admission-corp",
      side: "corp",
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const trace = decision.decisionDebug?.planFirstDecision;
  expect(trace?.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(trace?.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
  });
  const chosen = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const alternative = input.legalActions.find(
    (a) => a.type === "score_agenda" && a.source === id,
  )!;
  expect(chosen).toMatchObject({
    type: "score_agenda",
    source: safeId,
    costs: [],
  });
  expect(alternative).toMatchObject({
    costs: [],
    payload: {
      badPublicityBefore: 6,
      badPublicityDelta: 1,
      badPublicityAfter: 7,
      corpScoreLosesOnBadPublicity: true,
    },
  });
  // Scoring a developed agenda is free, but the final required advancement
  // counter may not be assumed. Synthetic negative position, fresh offers.
  const incomplete = structuredClone(state);
  incomplete.cardInstances[safeId]!.advancementCounters -= 1;
  expect(getLegalActions(incomplete, "corp").some(
    (a) => a.type === "score_agenda" && a.source === safeId,
  )).toBe(false);
  for (const [a, winner, reason] of [
    [chosen, "corp", "agenda_points"],
    [alternative, "runner", "bad_publicity_7"],
  ] as const) {
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: a.actionId,
    });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state).toMatchObject({ winner, gameEndReason: reason });
    expect(result.state.corp.scoreArea).toContain(a.source);
    expect(result.state.corp.badPublicity).toBe(winner === "corp" ? 6 : 7);
    expect(
      replayEvents(state, result.state.eventLog.slice(state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(result.state));
  }
});
