import { describe, expect, it } from "vitest";
import {
  applyAction,
  checkWinConditions,
  createGame,
  createGameAfterSetup,
  CARD_DEFINITIONS_BY_ID,
  DEMO_DECKS,
  eventVisibilityForAction,
  getLegalActions,
  getPlayerView,
  hashState,
  isHiddenInfoBarrierEvent,
  quoteCorpRezCost,
  replayEvents,
  validateGameState,
} from "../../index";
import { executeCardImplementationEffects } from "../../ability-engine/effect-interpreter";
import { cardImplementationCoverageForDefinitionId } from "../../card-implementations/coverage";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { buildPublicAbilitySchemaContext } from "../../mechanics/public-payload-schema";
import { publicContextForAction } from "../../public-context";
import {
  MECHANIC_SMOKE_CARD_IDS,
  MECHANIC_SMOKE_DECKS,
  MECHANIC_SMOKE_GAMES,
  ONR_V1_0_5K_FINAL_CARD_IDS,
  ONR_V1_0_6K_FINAL_CARD_IDS,
  ONR_V1_1_2K_FINAL_CARD_IDS,
  ONR_V1_2_3_FINAL_CARD_IDS,
  ONR_V1_6_1_FINAL_CARD_IDS,
  ONR_V1_6_2_FINAL_CARD_IDS,
  ONR_V1_6_3_FINAL_CARD_IDS,
  ONR_V1_7_0_FINAL_CARD_IDS,
  ONR_V1_7_1_FINAL_CARD_IDS,
  ONR_V1_7_2_FINAL_CARD_IDS,
  ONR_V1_8_0_FINAL_CARD_IDS,
  ONR_V1_8_1_FINAL_CARD_IDS,
  ONR_V1_9_0_FINAL_CARD_IDS,
  ONR_V1_9_1_FINAL_CARD_IDS,
  ONR_V1_9_2_FINAL_CARD_IDS,
  ONR_V1_9_3_FINAL_CARD_IDS,
  ONR_V1_9_4_FINAL_CARD_IDS,
  ONR_V1_9_5_FINAL_CARD_IDS,
  ONR_V1_9_6_FINAL_CARD_IDS,
  ONR_V1_9_7_FINAL_CARD_IDS,
  ONR_V1_9_8_FINAL_CARD_IDS,
  ONR_V1_9_9_FINAL_CARD_IDS,
  ONR_V1_0_5K_RUNNER_DECK,
  ONR_V1_0_5K_CORP_DECK,
  ONR_V1_0_6K_RUNNER_DECK,
  ONR_V1_0_6K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_2_3_RUNNER_DECK,
  ONR_V1_2_3_CORP_DECK,
  ONR_V1_6_1_RUNNER_DECK,
  ONR_V1_6_1_CORP_DECK,
  ONR_V1_6_2_RUNNER_DECK,
  ONR_V1_6_2_CORP_DECK,
  ONR_V1_6_3_RUNNER_DECK,
  ONR_V1_6_3_CORP_DECK,
  ONR_V1_7_0_RUNNER_DECK,
  ONR_V1_7_0_CORP_DECK,
  ONR_V1_7_1_RUNNER_DECK,
  ONR_V1_7_1_CORP_DECK,
  ONR_V1_7_2_RUNNER_DECK,
  ONR_V1_7_2_CORP_DECK,
  ONR_V1_8_0_RUNNER_DECK,
  ONR_V1_8_0_CORP_DECK,
  ONR_V1_8_1_RUNNER_DECK,
  ONR_V1_8_1_CORP_DECK,
  ONR_V1_9_0_RUNNER_DECK,
  ONR_V1_9_0_CORP_DECK,
  ONR_V1_9_1_RUNNER_DECK,
  ONR_V1_9_1_CORP_DECK,
  ONR_V1_9_2_RUNNER_DECK,
  ONR_V1_9_2_CORP_DECK,
  ONR_V1_9_3_RUNNER_DECK,
  ONR_V1_9_3_CORP_DECK,
  ONR_V1_9_4_RUNNER_DECK,
  ONR_V1_9_4_CORP_DECK,
  ONR_V1_9_5_RUNNER_DECK,
  ONR_V1_9_5_CORP_DECK,
  ONR_V1_9_6_RUNNER_DECK,
  ONR_V1_9_6_CORP_DECK,
  ONR_V1_9_7_RUNNER_DECK,
  ONR_V1_9_7_CORP_DECK,
  ONR_V1_9_8_RUNNER_DECK,
  ONR_V1_9_8_CORP_DECK,
  ONR_V1_9_9_RUNNER_DECK,
  ONR_V1_9_9_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  ONR_V1_CORP_DECK,
  onrV1Game,
  v105kCardReleaseGame,
  v106kCardReleaseGame,
  v112kCardReleaseGame,
  v123CardReleaseGame,
  v161CardReleaseGame,
  v162CardReleaseGame,
  v163CardReleaseGame,
  v170CardReleaseGame,
  v171CardReleaseGame,
  v172CardReleaseGame,
  v180CardReleaseGame,
  v181CardReleaseGame,
  v190CardReleaseGame,
  v191CardReleaseGame,
  v192CardReleaseGame,
  v193CardReleaseGame,
  v194CardReleaseGame,
  v195CardReleaseGame,
  v196CardReleaseGame,
  v197CardReleaseGame,
  v198CardReleaseGame,
  v199CardReleaseGame,
  originalsetReorderCounterRunlockGame,
  encounterIce,
  breakCurrentSubroutine,
  apply,
  applyChoice,
  applyChoices,
  mustAction,
  toRunnerTurn,
  toRunnerTurnFromCorpMain,
  sourceDefinition,
  agendaPoints,
  cardCounterAmount,
  setCardCounterForTest,
  choiceRequest,
  moveRunnerCardToGrip,
  scoreRunnerAgendaForTest,
  scoreCorpAgendaForTest,
  moveRunnerCardCopyToGrip,
  putRunnerCardOnTopOfStack,
  drawRunnerCardsForTest,
  moveCorpCardToHq,
  moveCorpCardCopyToHq,
  moveCorpCardToArchives,
  keepOnlyCorpHqCard,
  keepOnlyCorpHqCards,
  keepOnlyCorpArchivesCards,
  putCorpCardOnTopOfRd,
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
  putCorpRootInRemote,
  installRunnerProgramForTest,
  installRunnerHardwareForTest,
  installRunnerResourceForTest,
  installRunnerProgramCopyForTest,
  emptyRunnerGripForTest,
  scoreTwoAgendasForTest,
  findCard,
  removeEverywhere,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  CURRENT_RULES_BASELINE,
  type CardDefinitionId,
  type CardInstanceId,
  type ChoiceRequest,
  type CounterType,
  type DeckDefinition,
  type GameState,
  type LegalAction,
  type ServerId,
  type Side,
} from "@netgrid/shared";

import {
  expectCurrentRulesBaseline,
  continueRunAction,
  continueRunThroughMovement,
  continueRunThroughMovementWindow,
  enterEncounterFromMovementWindow,
  traceChoiceOptionIdForDefinition,
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
  addRezzedCorpIceForTest,
  addInstalledRunnerProgramForTest,
} from "../../test-fixtures/index-test-helpers";

describe("Proteus Public Fort Pass Windows", () => {
  const LESLEY = 120;
  const RASMIN = 128;
  const AGENDA = 415;
  const ICE = 589;
  const hiddenPayloadMarkers =
    /"cardInstances"|"privatePayload"|"grip"|"stack"|"hq"\s*:|"rd"\s*:/;

  function proteusFortPassGame(seed: string, rasmin = false): GameState {
    const corpOverrideIds = new Set([LESLEY, RASMIN, AGENDA, ICE, ...(rasmin ? [583] : [])]);
    return createGameAfterSetup({
      seed,
      runnerDeck: rasmin ? {
        ...ONR_V1_6_2_RUNNER_DECK,
        cards: [{ id: 35, quantity: 1 }, { id: 250, quantity: 1 },
          ...ONR_V1_6_2_RUNNER_DECK.cards.filter(card => card.id !== 35 && card.id !== 250)],
      } : ONR_V1_6_2_RUNNER_DECK,
      corpDeck: {
        ...ONR_V1_6_2_CORP_DECK,
        id: `${seed}_corp`,
        cards: [
          { id: LESLEY, quantity: 1 },
          { id: RASMIN, quantity: 1 },
          { id: AGENDA, quantity: 1 },
          { id: ICE, quantity: 1 },
          ...(rasmin ? [{ id: 583, quantity: 1 }] : []),
          ...ONR_V1_6_2_CORP_DECK.cards.filter(
            (card) => !corpOverrideIds.has(card.id),
          ),
        ],
      },
      agendaPointsToWin: 7,
    });
  }

  function setRezzed(state: GameState, cardId: CardInstanceId): void {
    state.cardInstances[cardId] = {
      ...state.cardInstances[cardId]!,
      faceup: true,
      rezzed: true,
    };
  }

  function startRunAndPassUnrezzedIce(state: GameState): GameState {
    state = apply(
      toRunnerTurnFromCorpMain(state),
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    return apply(state, "corp", (action) => action.type === "decline_rez");
  }

  it("lets Lesley Major add counters after the last ICE is passed once per run", () => {
    let state = proteusFortPassGame("proteus-phase-1d-lesley");
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state.corp.credits = 10;
    const lesleyId = putCorpRootInRemote(state, LESLEY);
    const agendaId = putCorpRootInRemote(state, AGENDA);
    putCorpIceOnServer(state, "r1", ICE);
    setRezzed(state, lesleyId);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;

    state = startRunAndPassUnrezzedIce(state);
    const lesleyAction = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "trigger_ability" &&
        action.source === lesleyId &&
        action.payload?.targetCardId === agendaId,
    );
    expect(lesleyAction.costs).toEqual([{ credits: 5 }]);
    expect(lesleyAction.payload).toMatchObject({
      fortRunWindowAbility:
        "add_advancement_counters_after_passing_last_ice_on_this_fort",
      serverId: "r1",
      targetCardDefinitionId: AGENDA,
    });
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: lesleyAction.actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "proteus-lesley-wrong-side",
      }).ok,
    ).toBe(false);
    const noCredits = structuredClone(state);
    noCredits.corp.credits = 4;
    expect(
      applyAction(noCredits, {
        matchId: noCredits.matchId,
        side: "corp",
        actionId: lesleyAction.actionId,
        clientKnownStateVersion: noCredits.stateVersion,
        idempotencyKey: "proteus-lesley-cost",
      }).ok,
    ).toBe(false);

    state = apply(
      state,
      "corp",
      (action) => action.actionId === lesleyAction.actionId,
    );
    expect(state.cardInstances[agendaId]?.advancementCounters).toBe(2);
    expect(state.corp.credits).toBe(5);
    expect(
      getLegalActions(state, "corp").some(
        (action) => action.source === lesleyId,
      ),
    ).toBe(false);
    const lesleyPayload = state.eventLog.at(-1)?.publicPayload;
    expect(lesleyPayload).toMatchObject({
      actionType: "trigger_ability",
      sourceDefinitionId: LESLEY,
      publicTargetCount: 0,
      hiddenTargetCount: 1,
      targetVisibility: "hidden_installed_card",
      targets: {
        publicTargetCount: 0,
        hiddenTargetCount: 1,
        targetVisibility: "hidden_installed_card",
      },
      amounts: { addedCounterAmount: 2 },
    });
    expect(lesleyPayload).not.toHaveProperty("targetCardDefinitionId");
    expect(lesleyPayload?.targets).not.toHaveProperty("targetCardDefinitionId");
    expect(JSON.stringify(lesleyPayload)).not.toContain(AGENDA);
    expect(JSON.stringify(lesleyPayload)).not.toContain(agendaId);
    expect(JSON.stringify(lesleyPayload)).not.toContain("Hostile Takeover");
    expect(JSON.stringify(lesleyPayload)).not.toMatch(hiddenPayloadMarkers);
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("forces Rasmin Bridger pay-or-end-run after each passed ICE", () => {
    let state = proteusFortPassGame("proteus-phase-1d-rasmin", true);
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state.runner.credits = 2;
    state.corp.credits = 10;
    const rasminId = putCorpRootInRemote(state, RASMIN);
    const ice = putCorpIceOnServer(state, "r1", ICE);
    setRezzed(state, rasminId);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;

    // Controlled hidden twins: same physical position, another ICE definition.
    const twin = structuredClone(initial);
    const alternate = Object.values(twin.cardInstances).find(card =>
      card.definitionId !== ICE && CARD_DEFINITIONS_BY_ID[card.definitionId]?.type === "ice")!;
    expect(alternate).toBeDefined();
    twin.cardInstances[ice]!.definitionId = alternate.definitionId;
    const twinPending = startRunAndPassUnrezzedIce(twin);
    state = startRunAndPassUnrezzedIce(state);
    const currentOffers = (value: GameState) => getPlayerView(value, "runner").legalActions
      .filter(action => action.payload?.fortRunWindowAbility === "runner_pay_or_end_run_after_passing_ice_on_this_fort");
    expect(currentOffers(state)).toEqual(currentOffers(twinPending));
    expect(currentOffers(state).every(action => action.payload?.passedIceDefinitionId === undefined)).toBe(true);
    const paymentRunId = state.run!.runId;
    expect(getLegalActions(state, "corp")).toEqual([]);
    const payAction = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "continue_run" &&
        action.payload?.fortRunWindowAbility ===
          "runner_pay_or_end_run_after_passing_ice_on_this_fort" &&
        action.payload?.decision === "pay",
    );
    expect(payAction.costs).toEqual([{ credits: 1 }]);
    expect(payAction.payload).toMatchObject({
      sourceDefinitionIds: String(RASMIN),
      serverId: "r1",
      paymentAmount: 1,
    });
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: payAction.actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "proteus-rasmin-wrong-side",
      }).ok,
    ).toBe(false);

    const broke = structuredClone(state);
    broke.runner.credits = 0;
    expect(
      getLegalActions(broke, "runner").some(
        (action) => action.payload?.decision === "pay",
      ),
    ).toBe(false);
    const endAction = mustAction(
      broke,
      "runner",
      (action) => action.payload?.decision === "end_run",
    );
    const endResult = applyAction(broke, {
      matchId: broke.matchId,
      side: "runner",
      actionId: endAction.actionId,
      clientKnownStateVersion: broke.stateVersion,
      idempotencyKey: "proteus-rasmin-end",
    });
    expect(endResult.ok).toBe(true);
    expect(endResult.state.run).toBeUndefined();
    expect(endResult.state.eventLog.at(-1)?.publicPayload.runCreditPayments).toBeUndefined();
    expect(endResult.state.eventLog.at(-1)?.publicPayload.postPassPaymentDecision).toMatchObject({
      kind: "postPassFortTax", runId: paymentRunId, serverId: "r1", causeDefinitionIds: [RASMIN],
      outcome: "ended", paidCredits: 0,
    });
    // Controlled prior usage of a temporary breaker; the refusal and the
    // prevention decision below are real legal actions.
    const cleanup = structuredClone(broke);
    const rent = installRunnerProgramForTest(cleanup, 35);
    const joan = installRunnerProgramForTest(cleanup, 250);
    cleanup.runner.memoryUsed += 1; // Rent-I-Con uses two MU.
    cleanup.run!.runEndTrashUsedBreakerIdsThisRun = [rent];
    const closing = apply(cleanup, "runner", action => action.payload?.decision === "end_run");
    expect(closing.run?.runId).toBe(paymentRunId);
    expect(closing.pendingRunEndTrashContinuation?.activeSourceCardId).toBe(rent);
    expect(closing.eventLog.at(-1)?.publicPayload).toMatchObject({
      postPassPaymentDecision: { kind: "postPassFortTax", outcome: "ending", paidCredits: 0 },
      eventModificationWindowOpened: true,
    });
    const closingPayload = closing.eventLog.at(-1)!.publicPayload;
    expect(closingPayload.runCreditPayments).toBeUndefined();
    expect(closingPayload.runDestination).toBeUndefined();
    expect(closingPayload.runDestinationIcePosition).toBeUndefined();
    expect(closingPayload.passedIceDefinitionId).toBeUndefined();
    expect(closingPayload.passedIceId).toBeUndefined();
    expect(JSON.stringify(closingPayload)).not.toContain(ice);
    expect(getLegalActions(closing, "runner").every(action => action.type === "resolve_choice")).toBe(true);
    const prevent = closing.pendingChoice!.options.find(option => option.metadata?.sourceCardInstanceId === joan);
    expect(prevent).toBeDefined();
    let closed = applyChoice(closing, "runner", prevent!.id);
    if (closed.pendingChoice) closed = applyChoice(closed, "runner", rent);
    expect(closed.run).toBeUndefined();
    expect(closed.pendingRunEndTrashContinuation).toBeUndefined();
    expect(closed.runner.rig.programs).toContain(rent);
    const noPrevention = applyChoice(closing, "runner", "pass");
    expect(noPrevention.run).toBeUndefined();
    expect(noPrevention.runner.rig.programs).not.toContain(rent);
    const declineReplay = replayEvents(cleanup, noPrevention.eventLog.slice(cleanup.eventLog.length));
    expect(declineReplay.ok).toBe(true);
    expect(hashState(declineReplay.state)).toBe(hashState(noPrevention));
    const cleanupTwin = structuredClone(cleanup);
    cleanupTwin.cardInstances[ice]!.definitionId = alternate.definitionId;
    const twinClosing = apply(cleanupTwin, "runner", action => action.payload?.decision === "end_run");
    expect(twinClosing.eventLog.at(-1)?.publicPayload).toEqual(closingPayload);
    const twinClosed = applyChoice(twinClosing, "runner", "pass");
    const cleanupTwinReplay = replayEvents(cleanupTwin, twinClosed.eventLog.slice(cleanupTwin.eventLog.length));
    expect(cleanupTwinReplay.ok).toBe(true);
    expect(hashState(cleanupTwinReplay.state)).toBe(hashState(twinClosed));
    const cleanupReplay = replayEvents(cleanup, closed.eventLog.slice(cleanup.eventLog.length));
    expect(cleanupReplay.ok).toBe(true);
    expect(hashState(cleanupReplay.state)).toBe(hashState(closed));

    const reward = structuredClone(broke);
    const tokyo = putCorpRootInRemote(reward, 583);
    setRezzed(reward, tokyo);
    const rewarded = apply(reward, "runner", action => action.payload?.decision === "end_run");
    expect(rewarded.run).toBeUndefined();
    expect(rewarded.corp.credits).toBe(reward.corp.credits + 2);
    expect(rewarded.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 583, corpCreditsGained: 2,
      postPassPaymentDecision: { kind: "postPassFortTax", causeDefinitionIds: [RASMIN], outcome: "ended", paidCredits: 0 },
      resolvedEffects: expect.arrayContaining([expect.objectContaining({kind: "gain_credits", side: "corp", sourceDefinitionId: 583, amount: 2, reason: "unsuccessful_run"})]),
    });
    const rewardedPayload = rewarded.eventLog.at(-1)!.publicPayload;
    expect(rewardedPayload.runCreditPayments).toBeUndefined();
    expect(rewardedPayload.passedIceDefinitionId).toBeUndefined();
    expect(rewardedPayload.passedIceId).toBeUndefined();
    expect(JSON.stringify(rewardedPayload)).not.toContain(ice);
    const rewardTwin = structuredClone(reward);
    rewardTwin.cardInstances[ice]!.definitionId = alternate.definitionId;
    const twinRewarded = apply(rewardTwin, "runner", action => action.payload?.decision === "end_run");
    expect(twinRewarded.eventLog.at(-1)?.publicPayload).toEqual(rewardedPayload);
    for (const side of ["runner", "corp"] as const) {
      expect(getPlayerView(twinClosing, side, {publicTable: true}).publicEvents.at(-1))
        .toEqual(getPlayerView(closing, side, {publicTable: true}).publicEvents.at(-1));
      expect(getPlayerView(twinRewarded, side, {publicTable: true}).publicEvents.at(-1))
        .toEqual(getPlayerView(rewarded, side, {publicTable: true}).publicEvents.at(-1));
    }
    const rewardTwinReplay = replayEvents(rewardTwin, twinRewarded.eventLog.slice(rewardTwin.eventLog.length));
    expect(rewardTwinReplay.ok).toBe(true);
    expect(hashState(rewardTwinReplay.state)).toBe(hashState(twinRewarded));
    const rewardReplay = replayEvents(reward, rewarded.eventLog.slice(reward.eventLog.length));
    expect(rewardReplay.ok).toBe(true);
    expect(hashState(rewardReplay.state)).toBe(hashState(rewarded));

    // Two independent consequences of the same real refusal (controlled setup).
    const combined = structuredClone(cleanup);
    setRezzed(combined, putCorpRootInRemote(combined, 583));
    const combinedClosing = apply(combined, "runner", action => action.payload?.decision === "end_run");
    expect(combinedClosing.run?.runId).toBe(paymentRunId);
    expect(combinedClosing.corp.credits).toBe(combined.corp.credits + 2);
    expect(combinedClosing.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 583, corpCreditsGained: 2,
      eventModificationWindowOpened: true,
      postPassPaymentDecision: { kind: "postPassFortTax", causeDefinitionIds: [RASMIN], outcome: "ending", paidCredits: 0 },
      resolvedEffects: expect.arrayContaining([expect.objectContaining({kind: "gain_credits", side: "corp", sourceDefinitionId: 583, amount: 2, reason: "unsuccessful_run"})]),
    });
    const combinedClosed = applyChoice(combinedClosing, "runner", "pass");
    expect(combinedClosed.run).toBeUndefined();
    const combinedReplay = replayEvents(combined, combinedClosed.eventLog.slice(combined.eventLog.length));
    expect(combinedReplay.ok).toBe(true);
    expect(hashState(combinedReplay.state)).toBe(hashState(combinedClosed));

    const debt = structuredClone(combined);
    debt.actionEconomy = { ...debt.actionEconomy, corpCreditForfeitDebt: { remaining: 2 } };
    const debtClosing = apply(debt, "runner", action => action.payload?.decision === "end_run");
    expect(debtClosing.corp.credits).toBe(debt.corp.credits);
    expect(debtClosing.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 583, corpCreditsGained: 0,
      resolvedEffects: expect.arrayContaining([expect.objectContaining({kind: "gain_credits", side: "corp", sourceDefinitionId: 583, amount: 0, reason: "unsuccessful_run"})]),
    });
    const debtClosed = applyChoice(debtClosing, "runner", "pass");
    expect(debtClosed.run).toBeUndefined();
    const debtReplay = replayEvents(debt, debtClosed.eventLog.slice(debt.eventLog.length));
    expect(debtReplay.ok).toBe(true);
    expect(hashState(debtReplay.state)).toBe(hashState(debtClosed));

    const allocation = structuredClone(combined);
    addRezzedCorpRootForTest(allocation, 541, "r2", "rasmin_investment");
    const allocatedOpening = apply(allocation, "runner", action => action.payload?.decision === "end_run");
    expect(allocatedOpening.run?.runId).toBe(paymentRunId);
    expect(allocatedOpening.corp.credits).toBe(allocation.corp.credits);
    expect(allocatedOpening.pendingRunEndCreditRewards?.suspendedChoice?.side).toBe("runner");
    expect(allocatedOpening.pendingChoice?.side).toBe("corp");
    expect(allocatedOpening.eventLog.at(-1)?.publicPayload).toMatchObject({
      postPassPaymentDecision: { kind: "postPassFortTax", causeDefinitionIds: [RASMIN], outcome: "ending", paidCredits: 0 },
      creditGainReplacement: { opened: { sourceDefinitionId: 583, requestedCredits: 2, reason: "unsuccessful_run", serverId: "r1" } },
      eventModificationWindowOpened: true,
    });
    expect(allocatedOpening.eventLog.at(-1)?.publicPayload.runCreditPayments).toBeUndefined();
    expect(allocatedOpening.eventLog.at(-1)?.publicPayload.resolvedEffects?.some(effect => effect.kind === "gain_credits")).not.toBe(true);
    expect(getLegalActions(allocatedOpening, "corp").some(action => action.type === "resolve_choice")).toBe(true);
    expect(getLegalActions(allocatedOpening, "runner")).toEqual([]);
    const allocated = applyChoice(allocatedOpening, "corp", "redirect_0");
    expect(allocated.corp.credits).toBe(allocation.corp.credits + 2);
    expect(allocated.run?.runId).toBe(paymentRunId);
    expect(allocated.pendingChoice?.side).toBe("runner");
    expect(getLegalActions(allocated, "runner").some(action => action.type === "resolve_choice")).toBe(true);
    const allocatedClosed = applyChoice(allocated, "runner", "pass");
    expect(allocatedClosed.run).toBeUndefined();
    expect(allocatedClosed.corp.credits).toBe(allocation.corp.credits + 2);
    const allocationReplay = replayEvents(allocation, allocatedClosed.eventLog.slice(allocation.eventLog.length));
    expect(allocationReplay.ok).toBe(true);
    expect(hashState(allocationReplay.state)).toBe(hashState(allocatedClosed));
    // All three new combinations preserve the concealed passed ICE and no
    // Runner credit debit (including each actual later allocation/answer).
    for (const [before, opening, terminal, allocate] of [
      [combined, combinedClosing, combinedClosed, false],
      [debt, debtClosing, debtClosed, false],
      [allocation, allocatedOpening, allocatedClosed, true],
    ] as const) {
      const publicResult = opening.eventLog.at(-1)!.publicPayload;
      expect(publicResult.runCreditPayments).toBeUndefined();
      expect(publicResult.passedIceDefinitionId).toBeUndefined();
      expect(publicResult.passedIceId).toBeUndefined();
      expect(JSON.stringify(publicResult)).not.toContain(ice);
      const alternateBefore = structuredClone(before);
      alternateBefore.cardInstances[ice]!.definitionId = alternate.definitionId;
      const alternateOpening = apply(alternateBefore, "runner", action => action.payload?.decision === "end_run");
      expect(alternateOpening.eventLog.at(-1)?.publicPayload).toEqual(publicResult);
      for (const side of ["runner", "corp"] as const)
        expect(getPlayerView(alternateOpening, side, {publicTable: true}).publicEvents.at(-1))
          .toEqual(getPlayerView(opening, side, {publicTable: true}).publicEvents.at(-1));
      const alternatePrevention = allocate ? applyChoice(alternateOpening, "corp", "redirect_0") : alternateOpening;
      const alternateTerminal = applyChoice(alternatePrevention, "runner", "pass");
      expect(alternateTerminal.eventLog.slice(alternateBefore.eventLog.length).map(event => event.publicPayload))
        .toEqual(terminal.eventLog.slice(before.eventLog.length).map(event => event.publicPayload));
      expect(terminal.eventLog.slice(before.eventLog.length).every(event => !event.publicPayload.runCreditPayments)).toBe(true);
      const alternateReplay = replayEvents(alternateBefore, alternateTerminal.eventLog.slice(alternateBefore.eventLog.length));
      expect(alternateReplay.ok).toBe(true);
      expect(hashState(alternateReplay.state)).toBe(hashState(alternateTerminal));
    }

    const refusedReplay = replayEvents(broke, endResult.state.eventLog.slice(broke.eventLog.length));
    expect(refusedReplay.ok).toBe(true);
    expect(hashState(refusedReplay.state)).toBe(hashState(endResult.state));
    const twinBroke = structuredClone(twinPending);
    twinBroke.runner.credits = 0;
    const twinEnded = apply(twinBroke, "runner", action => action.payload?.decision === "end_run");
    expect(twinEnded.eventLog.at(-1)?.publicPayload).toEqual(endResult.state.eventLog.at(-1)?.publicPayload);
    const twinEndReplay = replayEvents(twinBroke, twinEnded.eventLog.slice(twinBroke.eventLog.length));
    expect(twinEndReplay.ok).toBe(true);
    expect(hashState(twinEndReplay.state)).toBe(hashState(twinEnded));

    state = apply(
      state,
      "runner",
      (action) => action.actionId === payAction.actionId,
    );
    expect(state.runner.credits).toBe(1);
    expect(state.run).toBeDefined();
    expect(state.run?.postPassPayOrEndRun).toBeUndefined();
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "continue_run",
      sourceDefinitionId: RASMIN,
      amounts: { paidCredits: 1 },
    });
    expect(state.eventLog.at(-1)?.publicPayload.runCreditPayments).toEqual([{
      purpose: "postPassFortTax", runId: paymentRunId, amount: 1, poolCredits: 1,
      temporaryCredits: 0, hiddenHostedCredits: 0, badPublicityCredits: 0, reserves: [],
    }]);
    expect(state.eventLog.at(-1)?.publicPayload.postPassPaymentDecision).toMatchObject({
      kind: "postPassFortTax", runId: paymentRunId, serverId: "r1", causeDefinitionIds: [RASMIN],
      outcome: "continued", paidCredits: 1,
    });
    const twinPaid = apply(twinPending, "runner", action => action.payload?.decision === "pay");
    expect(twinPaid.eventLog.slice(replayStart).map(event => event.publicPayload))
      .toEqual(state.eventLog.slice(replayStart).map(event => event.publicPayload));
    const twinReplay = replayEvents(twin, twinPaid.eventLog.slice(replayStart));
    expect(twinReplay.ok).toBe(true);
    expect(hashState(twinReplay.state)).toBe(hashState(twinPaid));
    for (const side of ["runner", "corp"] as const) {
      expect(getPlayerView(twinPaid, side, {publicTable: true}).publicEvents.at(-1))
        .toEqual(getPlayerView(state, side, {publicTable: true}).publicEvents.at(-1));
    }
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      hiddenPayloadMarkers,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });
});

describe("Proteus Phase 1g Post-Pass Derez Utility", () => {
  const DISINTEGRATOR = 143;
  const ICE = 589;
  const hiddenPayloadMarkers =
    /"cardInstances"|"privatePayload"|"grip"|"stack"|"hq"\s*:|"rd"\s*:/;

  function proteusDisintegratorGame(seed: string): GameState {
    const runnerOverrideIds = new Set([DISINTEGRATOR, 597]);
    const corpOverrideIds = new Set([ICE]);
    return toRunnerTurn(
      createGameAfterSetup({
        seed,
        runnerDeck: {
          ...ONR_V1_6_2_RUNNER_DECK,
          id: `${seed}_runner`,
          cards: [
            { id: DISINTEGRATOR, quantity: 1 },
            { id: 597, quantity: 1 },
            ...ONR_V1_6_2_RUNNER_DECK.cards.filter(
              (card) => !runnerOverrideIds.has(card.id),
            ),
          ],
        },
        corpDeck: {
          ...ONR_V1_6_2_CORP_DECK,
          id: `${seed}_corp`,
          cards: [
            { id: ICE, quantity: 1 },
            ...ONR_V1_6_2_CORP_DECK.cards.filter(
              (card) => !corpOverrideIds.has(card.id),
            ),
          ],
        },
        agendaPointsToWin: 7,
      }),
    );
  }

  function passFullyBrokenIce(state: GameState): {
    state: GameState;
    iceId: CardInstanceId;
  } {
    installRunnerProgramForTest(state, 597);
    installRunnerProgramForTest(state, DISINTEGRATOR);
    const iceId = putCorpIceOnServer(state, "rd", ICE);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "rez_ice" && sourceDefinition(state, action) === ICE,
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "pump_breaker" &&
        sourceDefinition(state, action) === 597,
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        sourceDefinition(state, action) === 597,
    );
    state = apply(state, "runner", (action) => action.type === "continue_run");
    return { state, iceId };
  }

  it("derezzes the just-passed fully-broken ICE and ends the run", () => {
    let state = proteusDisintegratorGame("proteus-phase-1g-disintegrator");
    state.runner.credits = 10;
    state.corp.credits = 10;

    const passed = passFullyBrokenIce(state);
    state = passed.state;
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const disintegratorAction = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "trigger_ability" &&
        action.payload?.runnerUtilityAbility ===
          "derez_fully_broken_passed_ice_and_end_run",
    );
    expect(disintegratorAction.payload?.targetIceId).toBe(passed.iceId);
    expect(disintegratorAction.costs).toEqual([{ credits: 2 }]);

    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: disintegratorAction.actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "proteus-disintegrator-wrong-side",
      }).ok,
    ).toBe(false);
    const broke = structuredClone(state);
    broke.runner.credits = 1;
    expect(
      applyAction(broke, {
        matchId: broke.matchId,
        side: "runner",
        actionId: disintegratorAction.actionId,
        clientKnownStateVersion: broke.stateVersion,
        idempotencyKey: "proteus-disintegrator-cost",
      }).ok,
    ).toBe(false);
    const staleTarget = structuredClone(state);
    staleTarget.cardInstances[passed.iceId] = {
      ...staleTarget.cardInstances[passed.iceId]!,
      rezzed: false,
    };
    expect(
      applyAction(staleTarget, {
        matchId: staleTarget.matchId,
        side: "runner",
        actionId: disintegratorAction.actionId,
        clientKnownStateVersion: staleTarget.stateVersion,
        idempotencyKey: "proteus-disintegrator-stale-target",
      }).ok,
    ).toBe(false);

    state = apply(
      state,
      "runner",
      (action) => action.actionId === disintegratorAction.actionId,
    );
    expect(state.run).toBeUndefined();
    expect(state.cardInstances[passed.iceId]?.rezzed).toBe(false);
    expect(state.runner.credits).toBe(6);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "trigger_ability",
      runnerUtilityAbility: "derez_fully_broken_passed_ice_and_end_run",
      sourceDefinitionId: DISINTEGRATOR,
      targetCardDefinitionId: ICE,
      derezzedCount: 1,
      endedRun: true,
      paidCredits: 2,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      hiddenPayloadMarkers,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.errors).toEqual([]);
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("does not offer Disintegrator outside the fully-broken post-pass window", () => {
    let state = proteusDisintegratorGame(
      "proteus-phase-1g-disintegrator-window",
    );
    state.runner.credits = 10;
    state.corp.credits = 10;
    installRunnerProgramForTest(state, 597);
    installRunnerProgramForTest(state, DISINTEGRATOR);
    putCorpIceOnServer(state, "rd", ICE);
    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.payload?.runnerUtilityAbility ===
          "derez_fully_broken_passed_ice_and_end_run",
      ),
    ).toBe(false);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "rez_ice" && sourceDefinition(state, action) === ICE,
    );
    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.payload?.runnerUtilityAbility ===
          "derez_fully_broken_passed_ice_and_end_run",
      ),
    ).toBe(false);
  });
});
