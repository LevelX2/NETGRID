import { createGameAfterSetup, hashState, replayEvents } from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type DeckDefinition,
} from "@netgrid/shared";
import {
  apply,
  putCorpRootInRemote,
  scoreCorpAgendaForTest,
  toRunnerTurn,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { quoteRunnerRunTarget } from "../runner-run-target-evaluation";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { currentRunRemainingIce } from "../runtime/current-encounter";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { describe, expect, it } from "vitest";

import type { AiCardHint } from "../ai-hints";
import {
  assessRandomBreakOrDamageRiskForVisibleRunPath,
  randomBreakOrDamageRiskProfileForHint,
} from "./risk-action-projection";

describe("random break-or-damage risk profile", () => {
  it("projects an unseen card from functional hint semantics without an id registry", () => {
    const hint = {
      cardId: syntheticCardDefinitionId("future-random-breaker"),
      side: "runner",
      aiSupportStatus: "ai_supported",
      breakerProfile: {
        coverage: ["universal"],
        randomOutcome: {
          kind: "random_break_or_damage",
          successProbabilityPerAttempt: 0.75,
          failureDamageType: "net",
          maxSingleFailureDamage: 2,
        },
      },
    } as AiCardHint;

    expect(randomBreakOrDamageRiskProfileForHint(hint)).toMatchObject({
      kind: "random_break_or_damage",
      profileId: "random_break_or_damage:net:0.75:2",
      successProbabilityPerAttempt: 0.75,
      failureDamageType: "net",
      maxSingleFailureDamage: 2,
    });
  });

  it("fails closed when the functional random outcome is missing", () => {
    expect(
      randomBreakOrDamageRiskProfileForHint({
        cardId: syntheticCardDefinitionId("ordinary-breaker"),
        side: "runner",
        aiSupportStatus: "ai_supported",
        breakerProfile: { coverage: ["wall"] },
      } as AiCardHint),
    ).toBeUndefined();
  });
});

const BLINK = 219;
const INSIDE_JOB = 306;
const SHOCK = 480;
const WALL_OF_ICE = 490;
const HAUNTING_INQUISITION = 459;

function deckWith(
  deck: DeckDefinition,
  cardIds: readonly number[],
): DeckDefinition {
  return {
    ...deck,
    cards: [
      ...deck.cards.filter((card) => !cardIds.includes(card.id)),
      ...cardIds.map((id) => ({ id, quantity: 1 })),
    ],
  };
}

function runAtKnownLock(handAfterRunStart: number, corpCredits: number) {
  const runnerDeck = deckWith(ORIGINALSET_DEFAULT_DECKS.runner, [
    BLINK,
    INSIDE_JOB,
  ]);
  const corpDeck = deckWith(ORIGINALSET_DEFAULT_DECKS.corp, [
    SHOCK,
    WALL_OF_ICE,
    HAUNTING_INQUISITION,
  ]);
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "conditional-break-into-unrezzed-ice",
      traceRulesProfile: "modern_open",
      runnerDeck,
      corpDeck,
    }),
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(25)
    .withCorpCredits(corpCredits)
    .withRunnerProgramInstalled(BLINK)
    .withRunnerCardInGrip(INSIDE_JOB)
    .withCorpIceOnServer("rd", WALL_OF_ICE)
    .withRezzedCorpIceOnServer("rd", SHOCK)
    .withRezzedCorpIceOnServer("rd", HAUNTING_INQUISITION);
  while (state.runner.grip.length < handAfterRunStart + 1) {
    state = apply(state, "runner", (action) => action.type === "draw_card");
  }
  RealEngineFixtureBuilder.forState(state).withRunnerGripSize(
    handAfterRunStart + 1,
  );
  state = apply(
    state,
    "runner",
    (action) =>
      action.type === "play_event" &&
      action.payload?.serverId === "rd" &&
      state.cardInstances[action.source ?? ""]?.definitionId === INSIDE_JOB,
  );
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  expect(input.playerView.timingPoint).toBe("run.jack_out_window");
  expect(input.playerView.own.gripOrHq).toHaveLength(handAfterRunStart);
  const remainingIce = currentRunRemainingIce(input);
  expect(remainingIce).toMatchObject([
    { known: false, rezzed: false },
    {
      known: true,
      rezzed: true,
      effectiveRunQuote: {
        subroutines: [
          {
            unbrokenRunEffect: {
              preventsFutureBreaking: true,
              preventsJackOut: true,
            },
          },
        ],
      },
    },
  ]);
  return { state, input, remainingIce };
}

describe("random break before a forced unrezzed encounter", () => {
  it.each([
    { hand: 4, corpCredits: 14, blocked: true, actionType: "jack_out" },
    { hand: 6, corpCredits: 14, blocked: false, actionType: "continue_run" },
    { hand: 4, corpCredits: 0, blocked: false, actionType: "continue_run" },
  ])(
    "projects the failed branch with grip $hand and Corp credits $corpCredits",
    ({ hand, corpCredits, blocked, actionType }) => {
      const { state, input, remainingIce } = runAtKnownLock(hand, corpCredits);
      try {
        const quote = assessRandomBreakOrDamageRiskForVisibleRunPath(input, {
          targetServerId: "rd",
          visibleIce: remainingIce,
        });
        expect(quote).toMatchObject({
          pathDependsOnRandomBreakOrDamage: true,
          maxSingleFailureDamage: 3,
          blockedByHandBuffer: blocked,
        });
        const decision = chooseAiAction(input);
        const action = input.legalActions.find(
          (candidate) => candidate.actionId === decision.actionId,
        );
        expect(action?.type).toBe(actionType);
        expect(action?.expiresAtStateVersion).toBe(
          input.playerView.stateVersion,
        );
        expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId)
          .toBe("runner.convert_run_window");
        expect(decision.decisionDebug?.planFirstDecision?.route?.actionId).toBe(action?.actionId);
        expect(decision.fallbackUsed).toBe(false);
        const before = structuredClone(state);
        const after = apply(state, "runner", a => a.actionId === decision.actionId);
        expect(after.stateVersion).toBe(before.stateVersion + 1);
        const replay = replayEvents(before, after.eventLog.slice(before.eventLog.length));
        expect(replay.ok).toBe(true);
        if (replay.ok) expect(hashState(replay.state)).toBe(hashState(after));
      } finally {
        releaseAiMatchRuntime(input.matchId!);
      }
    },
  );
});

function newlyRevealedLock(
  hand: number,
  corpCreditsAfterRez: number,
) {
  const runnerDeck = deckWith(ORIGINALSET_DEFAULT_DECKS.runner, [BLINK]);
  const corpDeck = deckWith(ORIGINALSET_DEFAULT_DECKS.corp, [
    SHOCK,
    WALL_OF_ICE,
    416,
  ]);
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "random-break-after-new-lock-rez",
      traceRulesProfile: "modern_open",
      runnerDeck,
      corpDeck,
    }),
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(15)
    .withCorpCredits(corpCreditsAfterRez + 1)
    .withRunnerProgramInstalled(BLINK)
    .withCorpRemoteRoot("r1", 416, 1)
    .withCorpIceOnServer("r1", WALL_OF_ICE)
    .withCorpIceOnServer("r1", SHOCK);
  while (state.runner.grip.length < hand) {
    state = apply(state, "runner", (action) => action.type === "draw_card");
  }
  RealEngineFixtureBuilder.forState(state).withRunnerGripSize(hand);
  state = apply(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "r1",
  );
  state = apply(state, "corp", (action) => action.type === "rez_ice");
  if (state.run?.phase !== "encounter_ice") {
    state = apply(state, "corp", (action) => action.type === "decline_rez");
  }
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  expect(input.playerView.timingPoint).toBe("run.encounter_ice");
  expect(input.playerView.opponent.credits).toBe(corpCreditsAfterRez);
  expect(input.playerView.own.gripOrHq).toHaveLength(hand);
  expect(currentRunRemainingIce(input)).toMatchObject([
    { known: false, rezzed: false },
  ]);
  return {state, input};
}

describe("random break after the outer lock is rezzed", () => {
  it.each([
    { hand: 5, corpCredits: 16, selected: "continue_run" },
    { hand: 6, corpCredits: 16, selected: "break_subroutine" },
    { hand: 5, corpCredits: 0, selected: "break_subroutine" },
  ])(
    "keeps the failure reserve with grip $hand and Corp credits $corpCredits",
    ({ hand, corpCredits, selected }) => {
      const {state, input} = newlyRevealedLock(hand, corpCredits);
      try {
        expect(input.legalActions.map((action) => action.type)).toEqual(
          expect.arrayContaining(["continue_run", "break_subroutine"]),
        );
        expect(input.legalActions.some((a) => a.type === "jack_out")).toBe(
          false,
        );
        const decision = chooseAiAction(input);
        const action = input.legalActions.find(
          (candidate) => candidate.actionId === decision.actionId,
        );
        expect(action?.type).toBe(selected);
        expect(action?.expiresAtStateVersion).toBe(
          input.playerView.stateVersion,
        );
        expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId)
          .toBe("runner.convert_run_window");
        expect(decision.decisionDebug?.planFirstDecision?.route?.actionId).toBe(action?.actionId);
        expect(decision.fallbackUsed).toBe(false);
        const before = structuredClone(state);
        const after = apply(state, "runner", a => a.actionId === decision.actionId);
        expect(after.stateVersion).toBe(before.stateVersion + 1);
        const replay = replayEvents(before, after.eventLog.slice(before.eventLog.length));
        expect(replay.ok).toBe(true);
        if (replay.ok) expect(hashState(replay.state)).toBe(hashState(after));
      } finally {
        releaseAiMatchRuntime(input.matchId!);
      }
    },
  );
});

it("draws to cover a failed random break and direct damage in the same terminal encounter", () => {
  const shotgunWire = 481;
  const dataWall = 449;
  const corporateRetreat = 407;
  const projectVenice = 65;
  const projectZurich = 66;
  const runnerDeck = deckWith(ORIGINALSET_DEFAULT_DECKS.runner, [BLINK]);
  const corpDeck = deckWith(ORIGINALSET_DEFAULT_DECKS.corp, [
    shotgunWire,
    dataWall,
    corporateRetreat,
    projectVenice,
    projectZurich,
  ]);
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "same-encounter-damage-before-terminal-contest",
      runnerDeck,
      corpDeck,
      traceRulesProfile: "modern_open",
    }),
  );
  scoreCorpAgendaForTest(state, projectVenice);
  scoreCorpAgendaForTest(state, projectZurich);
  const agenda = putCorpRootInRemote(state, corporateRetreat);
  state.cardInstances[agenda]!.advancementCounters = 3;
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(4)
    .withCorpCredits(1)
    .withRunnerProgramInstalled(BLINK)
    .withCorpIceOnServer("r1", dataWall)
    .withRezzedCorpIceOnServer("r1", shotgunWire)
    .withRunnerGripSize(4);
  state.runner.clicks = 2;
  const context = {
    difficulty: "hard" as const,
    ownDeckSnapshot: {
      deckSnapshotId: "same-encounter-damage-before-terminal-contest",
      side: "runner" as const,
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  };
  const input = buildAiDecisionInput(state, "runner", context);
  expect(input.playerView.own.gripOrHq.length).toBe(4);
  expect(
    input.playerView.servers.find((server) => server.id === "r1")?.ice.at(-1),
  ).toMatchObject({ definitionId: shotgunWire, rezzed: true });
  const run = input.legalActions.find(
    (action) => action.type === "start_run" && action.payload?.serverId === "r1",
  )!;
  const draw = input.legalActions.find((action) => action.type === "draw_card")!;
  const quote = quoteRunnerRunTarget({
    input,
    runActionId: run.actionId,
    targetServerId: "r1",
  })!;
  expect(quote.target.randomBreakOrDamageRiskAssessment).toMatchObject({
    unbrokenEncounterDamageLikely: 2,
    maxSingleFailureDamage: 3,
    blockedByHandBuffer: true,
  });
  expect(quote.target.prerunReserveQuote).toMatchObject({
    riskTolerance: "terminal_remote_last_chance",
    requiredHandBuffer: 5,
    handBufferGap: 1,
  });
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(draw.actionId);
  expect(decision.decisionDebug?.planKind).toBe("runner.defense_and_recovery");
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);

  const before = structuredClone(state);
  const drawn = apply(state, "runner", (action) => action.actionId === decision.actionId);
  expect(drawn.runner.grip.length).toBe(before.runner.grip.length + 1);
  expect(drawn.runner.clicks).toBe(before.runner.clicks - 1);
  const replay = replayEvents(before, drawn.eventLog.slice(before.eventLog.length));
  expect(replay.ok).toBe(true);
  if (replay.ok) expect(hashState(replay.state)).toBe(hashState(drawn));
  const prepared = buildAiDecisionInput(drawn, "runner", context);
  const preparedRun = prepared.legalActions.find(a => a.type === "start_run" && a.payload?.serverId === "r1")!;
  expect(preparedRun.expiresAtStateVersion).toBe(prepared.playerView.stateVersion);
  const preparedQuote = quoteRunnerRunTarget({
    input: prepared,
    runActionId: preparedRun.actionId,
    targetServerId: "r1",
  })!;
  expect(preparedQuote.target.prerunReserveQuote).toMatchObject({
    requiredHandBuffer: 5,
    handBufferGap: 0,
  });
  expect(preparedQuote.target.randomBreakOrDamageRiskAssessment).toMatchObject({
    survivesOneFailedUse: true,
    blockedByHandBuffer: false,
  });
  releaseAiMatchRuntime(input.matchId!);
});
