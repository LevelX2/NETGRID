import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  apply,
  putCorpRootInRemote,
  scoreCorpAgendaForTest,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { directScoreCreditGain } from "../../../engine/src/game/corp/scored-agenda/score-credit-gain";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { createAiHintsByCard } from "../ai-hints";
import { cardImplementationForDefinitionId } from "../../../engine/src/card-implementations/registry";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { currentCorpScoreCreditGain } from "../actions/corp-score-credit-gain";
import { corpScoreRestoresRezReserveBeforeRunnerTurn } from "../corp/score/score-reserve-restoration";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { releaseAiMatchRuntime } from "./match-runtime-memory";
import type { CorpScoreProjectSignal } from "../plans/corp-score-contracts";

const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards.filter((c) => ![688, 407].includes(c.id)),
    { id: 688, quantity: 3 },
    { id: 407, quantity: 1 },
    { id: 541, quantity: 1 },
  ],
};
function fixture(advancements = 3, previous = false, credits = 1) {
  let state = createGameAfterSetup({
    matchId: "score-credit-gain-native",
    seed: "score-credit-gain-native",
    corpDeck,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  if (previous) scoreCorpAgendaForTest(state, 407);
  const agendaId = putCorpRootInRemote(state, 688);
  state.cardInstances[agendaId]!.advancementCounters = advancements;
  for (const id of state.corp.hq) {
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  state.corp.hq = [];
  state.corp.credits = credits;
  return { state, agendaId };
}
function inputFor(state: ReturnType<typeof fixture>["state"]) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "score-credit-gain-native",
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  return input;
}
function projectFor(input: ReturnType<typeof inputFor>) {
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const project = residentPlanPortfolioSnapshot(input)!
    .instances.filter((i) => i.moduleId === "corp.score_agenda")
    .map((i) => (i.moduleState as { signal: CorpScoreProjectSignal }).signal)
    .find((s) => s.agendaDefinitionId === 688)!;
  expect(project).toBeDefined();
  return { project, decision };
}
afterEach(() => {
  resetResidentPlanPortfolioMemory();
  releaseAiMatchRuntime("score-credit-gain-native");
});

it("uses the native ready score to restore the missing reserve before the Runner turn", () => {
  const { state, agendaId } = fixture();
  state.corp.clicks = 0;
  const before = structuredClone(state);
  const input = inputFor(state);
  expect(
    currentCorpScoreCreditGain(input, {
      agendaDefinitionId: 688,
      agendaInstanceId: agendaId,
    }),
  ).toEqual({ status: "known", amount: 2 });
  const { project, decision } = projectFor(input);
  expect(corpScoreRestoresRezReserveBeforeRunnerTurn(input, [project], 3)).toBe(
    true,
  );
  const debug = decision.decisionDebug!.planFirstDecision!;
  expect(debug.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(debug.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: debug.selectedStep!.planInstanceId,
    stepId: debug.selectedStep!.stepId,
  });
  const after = apply(state, "corp", (a) => a.actionId === decision.actionId);
  expect(after.corp.credits).toBe(3);
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
  expect(getPlayerView(before, "runner")).not.toHaveProperty(
    "corpScoreCreditGainQuotes",
  );
});

it.each([0, 2])(
  "certifies the full remaining score cost from %i advancements, without prefinancing it",
  (advancements) => {
    const { state, agendaId } = fixture(advancements, true, 4);
    const input = inputFor(state),
      { project } = projectFor(input);
    expect(
      currentCorpScoreCreditGain(input, {
        agendaDefinitionId: 688,
        agendaInstanceId: agendaId,
      }),
    ).toEqual({ status: "known", amount: 8 });
    expect(project.sameTurnConversionResourceCost).toMatchObject({
      credits: 3 - advancements,
      clicks: 3 - advancements,
      stateVersion: state.stateVersion,
    });
    expect(
      corpScoreRestoresRezReserveBeforeRunnerTurn(input, [project], 5),
    ).toBe(true);
    expect(
      corpScoreRestoresRezReserveBeforeRunnerTurn(
        input,
        [
          {
            ...project,
            sameTurnConversionResourceCost: {
              stateVersion: state.stateVersion,
              credits: 5,
              clicks: 3,
            },
          },
        ],
        5,
      ),
    ).toBe(false);
  },
);

it.each([0, 1, 5])(
  "quotes and publishes the actual net payout with %i intercepted credits",
  (debt) => {
    const { state, agendaId } = fixture();
    if (debt)
      state.actionEconomy = {
        ...state.actionEconomy,
        corpCreditForfeitDebt: { remaining: debt },
      };
    const before = structuredClone(state),
      hash = hashState(state);
    const input = inputFor(state);
    expect(hashState(state)).toBe(hash);
    const amount = Math.max(0, 2 - debt);
    expect(
      currentCorpScoreCreditGain(input, {
        agendaDefinitionId: 688,
        agendaInstanceId: agendaId,
      }),
    ).toEqual({ status: "known", amount });
    const offer = getLegalActions(state, "corp").find(
      (a) => a.type === "score_agenda" && a.source === agendaId,
    )!;
    expect(offer.payload!.corpScoreCreditOutcomeQuoteNetCreditDelta).toBe(
      amount,
    );
    const after = apply(state, "corp", (a) => a.actionId === offer.actionId);
    expect(after.corp.credits).toBe(1 + amount);
    expect(after.eventLog.at(-1)!.publicPayload).toMatchObject({
      onScoreGainCredits: amount,
      gainedCredits: amount,
    });
    expect(
      replayEvents(before, after.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
  },
);

it.each([0, 1, 3])(
  "derives credit-per-point parameter %i from the shared score-point owner",
  (creditPerPoint) => {
    const { state, agendaId } = fixture(3, true);
    const scored = state.corp.scoreArea[0]!;
    state.cardInstances[scored]!.counters = { agenda: 2 };
    state.cardInstances[scored]!.agendaPointsSpent = 1;
    const rule = cardImplementationForDefinitionId(688)!.scoredAgenda!;
    if (rule.kind !== "gain_credits_per_scored_agenda_point_on_score")
      throw Error("wrong fixture");
    const variant = { ...rule, creditPerPoint };
    expect(directScoreCreditGain(state, agendaId, variant)).toBe(
      5 * creditPerPoint,
    );
    state.corp.scoreArea.push(agendaId);
    expect(directScoreCreditGain(state, agendaId, variant)).toBe(
      5 * creditPerPoint,
    );
  },
);

it("keeps variable score income structured without inventing a fixed amount", () => {
  expect(createAiHintsByCard().get(688)?.effects).toContainEqual(
    expect.objectContaining({
      kind: "economy",
      timing: "when_scored",
      target: "score.credit_gain_per_scored_agenda_point",
    }),
  );
  expect(
    createAiHintsByCard()
      .get(688)
      ?.effects?.find(
        (e) => e.target === "score.credit_gain_per_scored_agenda_point",
      ),
  ).not.toHaveProperty("amount");
});

it("keeps an unresolved gain replacement out of reserve and current-step liquidity", () => {
  const { state, agendaId } = fixture();
  const firm = putCorpRootInRemote(state, 541);
  Object.assign(state.cardInstances[firm]!, { rezzed: true, faceup: true });
  const before = structuredClone(state),
    input = inputFor(state);
  expect(
    currentCorpScoreCreditGain(input, {
      agendaDefinitionId: 688,
      agendaInstanceId: agendaId,
    }),
  ).toEqual({ status: "unknown", reason: "credit_gain_replacement" });
  const { project } = projectFor(input);
  expect(corpScoreRestoresRezReserveBeforeRunnerTurn(input, [project], 3)).toBe(
    false,
  );
  const score = input.legalActions.find(
    (a) => a.type === "score_agenda" && a.source === agendaId,
  )!;
  const [candidate] = buildActionSemanticCandidates({
    legalActions: [score],
    observerSide: "corp",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: { [agendaId]: 688 },
  });
  expect(candidate!.economyProjection).toMatchObject({
    timing: "unknown",
    reliability: "unknown",
  });
  expect(candidate!.economyProjection).not.toHaveProperty(
    "netLiquidCreditGain",
  );
  const after = apply(state, "corp", (a) => a.actionId === score.actionId);
  expect(after.pendingCorpCreditGainReplacement).toMatchObject({
    requestedAmount: 2,
  });
  // Other agenda quotes must remain safe to project during this open choice.
  expect(() => getPlayerView(after, "corp")).not.toThrow();
  expect(after.corp.credits).toBe(before.corp.credits);
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
});

it("rejects stale, foreign and missing income facts through the strict DTO and owner", () => {
  const { state, agendaId } = fixture(),
    input = inputFor(state);
  const agenda = { agendaDefinitionId: 688, agendaInstanceId: agendaId };
  for (const mutate of [
    (i: typeof input) => {
      i.playerView.corpScoreCreditGainQuotes = [];
    },
    (i: typeof input) => {
      i.playerView.corpScoreCreditGainQuotes![0]!.stateVersion -= 1;
    },
    (i: typeof input) => {
      i.playerView.corpScoreCreditGainQuotes![0]!.sourceDefinitionId = 407;
    },
  ]) {
    const changed = structuredClone(input);
    mutate(changed);
    expect(() => currentCorpScoreCreditGain(changed, agenda)).toThrow(
      "corp_score_credit_gain_quote_missing_or_invalid",
    );
  }
  const runner = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: DEMO_DECKS.demo_runner_001.id,
      cards: DEMO_DECKS.demo_runner_001.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  runner.playerView.corpScoreCreditGainQuotes =
    input.playerView.corpScoreCreditGainQuotes!;
  expect(() => buildAiDecisionInputDto(runner)).toThrow(
    "Invalid Engine Corp score credit gain quote.",
  );
});
