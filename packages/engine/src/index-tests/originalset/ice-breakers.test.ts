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
  setCorpRunBudgetForTest,
} from "../../test-fixtures/index-test-helpers";

describe("Originalset Spotcheck 2026-05-15 Tagged/Wall/Breaker hardening", () => {
  const privatePayloadMarkers =
    /"cardInstances"|"privatePayload"|"grip"|"stack"|"hq"|"rd"/;

  it("keeps Codecracker zero-cost Filter breaks encounter-bound and hidden until rez", () => {
    const runnerDeck: DeckDefinition = {
      ...ONR_V1_RUNNER_DECK,
      id: "spotcheck_codecracker_runner",
      name: "Spotcheck Codecracker Runner",
      cards: [
        { id: 226, quantity: 1 },
        { id: 233, quantity: 1 },
        ...ONR_V1_RUNNER_DECK.cards.filter(
          (card) =>
            card.id !== 226 &&
            card.id !== 233,
        ),
      ],
    };
    const corpDeck: DeckDefinition = {
      ...ONR_V1_CORP_DECK,
      id: "spotcheck_filter_corp",
      name: "Spotcheck Filter Corp",
      cards: [
        { id: 456, quantity: 1 },
        { id: 449, quantity: 1 },
        ...ONR_V1_CORP_DECK.cards.filter(
          (card) =>
            card.id !== 456 &&
            card.id !== 449,
        ),
      ],
    };
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "spotcheck-codecracker-filter",
        runnerDeck,
        corpDeck,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 10;
    state.corp.credits = 10;
    const breaker = installRunnerProgramForTest(state, 226);
    const ice = putCorpIceOnServer(state, "rd", 456);
    putCorpIceOnServer(state, "hq", 449);
    expect(
      JSON.stringify(getPlayerView(state, "runner").servers),
    ).not.toContain("Filter");

    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    const corpCreditsBeforeRez = state.corp.credits;
    const rez = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "rez_ice" &&
        action.source === ice,
    );
    expect(rez.costs[0]?.credits ?? 0).toBe(0);
    state = apply(state, "corp", (action) => action.actionId === rez.actionId);
    expect(state.corp.credits).toBe(corpCreditsBeforeRez);
    expect(JSON.stringify(getPlayerView(state, "runner"))).toContain("Filter");
    const creditsBeforeBreak = state.runner.credits;
    const breakAction = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        action.payload?.breakerId === breaker &&
        action.payload?.iceId === ice &&
        action.payload?.subroutineIndex === 0,
    );
    expect(breakAction.costs[0]?.credits ?? 0).toBe(0);
    state = apply(
      state,
      "runner",
      (action) => action.actionId === breakAction.actionId,
    );
    expect(state.runner.credits).toBe(creditsBeforeBreak);
    expect(state.run?.encounteredIceId).toBe(ice);
    expect(state.run?.brokenSubroutineIndexes).toEqual([0]);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "break_subroutine",
      cardDefinitionId: 226,
      subroutineIndex: 0,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      privatePayloadMarkers,
    );
    if (
      getLegalActions(state, "runner").some(
        (action) => action.type === "continue_run",
      )
    )
      state = apply(
        state,
        "runner",
        (action) => action.type === "continue_run",
      );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));

    let wallState = toRunnerTurn(
      createGameAfterSetup({
        seed: "spotcheck-codecracker-wall-negative",
        runnerDeck,
        corpDeck,
        agendaPointsToWin: 7,
      }),
    );
    wallState.runner.credits = 10;
    wallState.corp.credits = 10;
    installRunnerProgramForTest(wallState, 226);
    putCorpIceOnServer(wallState, "rd", 449);
    wallState = encounterIce(wallState, "rd", 449);
    expect(
      getLegalActions(wallState, "runner").some(
        (action) =>
          action.type === "break_subroutine" &&
          sourceDefinition(wallState, action) === 226,
      ),
    ).toBe(false);
  });

  it("revalidates tagged operations and keeps meat-damage payloads redacted", () => {
    const corpDeck: DeckDefinition = {
      ...ONR_V1_1_2K_CORP_DECK,
      id: "spotcheck_tagged_operations_corp",
      name: "Spotcheck Tagged Operations Corp",
      cards: [
        { id: 505, quantity: 1 },
        { id: 514, quantity: 1 },
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (card) =>
            card.id !== 505 &&
            card.id !== 514,
        ),
      ],
    };
    let state = apply(
      createGameAfterSetup({
        seed: "spotcheck-tagged-operations",
        runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
        corpDeck,
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 20;
    state.corp.clicks = 10;
    state.runner.tags = 0;
    const voucherId = moveCorpCardToHq(
      state,
      505,
    );
    moveCorpCardToHq(state, 514);
    expect(
      getLegalActions(state, "corp").some(
        (action) =>
          action.type === "play_operation" &&
          String(action.payload?.cardId) === voucherId,
      ),
    ).toBe(false);

    state.runner.tags = 1;
    const voucherAction = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        String(action.payload?.cardId) === voucherId,
    );
    const tagDrift = structuredClone(state);
    tagDrift.runner.tags = 0;
    const tagDriftResult = applyAction(tagDrift, {
      matchId: tagDrift.matchId,
      side: "corp",
      actionId: voucherAction.actionId,
      clientKnownStateVersion: tagDrift.stateVersion,
      idempotencyKey: "spotcheck-voucher-tag-drift",
    });
    expect(tagDriftResult.ok).toBe(false);
    const creditsBeforeVoucher = state.corp.credits;
    const tagsBeforeVoucher = state.runner.tags;
    state = apply(
      state,
      "corp",
      (action) => action.actionId === voucherAction.actionId,
    );
    expect(state.runner.tags).toBe(tagsBeforeVoucher + 1);
    expect(state.corp.credits).toBe(creditsBeforeVoucher + 1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "play_operation",
      cardDefinitionId: 505,
    });

    state.runner.tags = 1;
    drawRunnerCardsForTest(state, 4);
    const scorched = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 514,
    );
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(
      state,
      "corp",
      (action) => action.actionId === scorched.actionId,
    );
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "play_operation",
      cardDefinitionId: 514,
      damageResolved: true,
      damageType: "meat",
      damageAmount: 4,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      privatePayloadMarkers,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("keeps Data Wall pair values, Rock Is Strong rez cost and Wall of Ice damage ordering stable", () => {
    for (const [definitionId, rezCost, strength] of [
      [449, 1, 0],
      [450, 2, 1],
      [477, 6, 5],
    ] as const) {
      const corpDeck: DeckDefinition = {
        ...ONR_V1_1_2K_CORP_DECK,
        id: `spotcheck_${definitionId}_corp`,
        name: `Spotcheck ${definitionId} Corp`,
        cards: [
          { id: definitionId, quantity: 1 },
          ...ONR_V1_1_2K_CORP_DECK.cards.filter(
            (card) => card.id !== definitionId,
          ),
        ],
      };
      let state = toRunnerTurn(
        createGameAfterSetup({
          seed: `spotcheck-${definitionId}`,
          runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
          corpDeck,
          agendaPointsToWin: 7,
        }),
      );
      state.corp.credits = rezCost - 1;
      putCorpIceOnServer(state, "rd", definitionId);
      expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
        CARD_DEFINITIONS_BY_ID[definitionId]?.title,
      );
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "rd",
      );
      expect(
        getLegalActions(state, "corp").some(
          (action) =>
            action.type === "rez_ice" &&
            sourceDefinition(state, action) === definitionId,
        ),
      ).toBe(false);
      state.corp.credits = rezCost;
      const rez = mustAction(
        state,
        "corp",
        (action) =>
          action.type === "rez_ice" &&
          sourceDefinition(state, action) === definitionId,
      );
      expect(rez.costs[0]?.credits ?? 0).toBe(rezCost);
      state = apply(
        state,
        "corp",
        (action) => action.actionId === rez.actionId,
      );
      expect(state.corp.credits).toBe(0);
      expect(
        getPlayerView(state, "runner")
          .servers.find((server) => server.id === "rd")
          ?.ice.find((ice) => ice.definitionId === definitionId)?.strength,
      ).toBe(strength);
    }

    let wallState = toRunnerTurn(onrV1Game("spotcheck-wall-of-ice-order"));
    wallState.corp.credits = 20;
    const gripBefore = wallState.runner.grip.length;
    putCorpIceOnServer(wallState, "rd", 490);
    const initial = structuredClone(wallState);
    const replayStart = wallState.eventLog.length;
    wallState = encounterIce(wallState, "rd", 490);
    wallState = apply(
      wallState,
      "runner",
      (action) => action.type === "continue_run",
    );
    expect(wallState.run).toBeUndefined();
    expect(wallState.runner.grip.length).toBe(gripBefore - 4);
    expect(wallState.eventLog.at(-1)?.publicPayload).toMatchObject({
      damageResolved: true,
      damageType: "net",
      damageAmount: 4,
      cardsTrashed: 4,
      encounterWillEndRun: true,
    });
    expect(
      JSON.stringify(wallState.eventLog.at(-1)?.publicPayload),
    ).not.toMatch(privatePayloadMarkers);
    const replay = replayEvents(initial, wallState.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(wallState));
  });

  it("trashes the last of three grip cards on the second Wall of Ice hit before flatline", () => {
    let state = toRunnerTurn(onrV1Game("wall-of-ice-three-grip"));
    emptyRunnerGripForTest(state);
    drawRunnerCardsForTest(state, 3);
    state.corp.credits = 20;
    putCorpIceOnServer(state, "rd", 490);
    const encounter = encounterIce(state, "rd", 490);

    state = apply(
      encounter,
      "runner",
      (action) => action.type === "continue_run",
    );

    expect(state.gameEndReason).toBe("flatline");
    expect(state.winner).toBe("corp");
    expect(state.runner.grip).toHaveLength(0);
    expect(state.runner.heap.slice(encounter.runner.heap.length).sort()).toEqual(
      [...encounter.runner.grip].sort(),
    );
    expect(state.randomCounter - encounter.randomCounter).toBe(3);
    const events = state.eventLog.slice(encounter.eventLog.length);
    const payload = events.at(-1)?.publicPayload;
    expect(payload).toMatchObject({
      damageResolved: true,
      damageType: "net",
      damageAmount: 4,
      cardsTrashed: 3,
      runnerGripBefore: 3,
      runnerGripAfter: 0,
      flatline: true,
      resolvedEffects: [
        { subroutineIndex: 0, amount: 2, cardsTrashed: 2 },
        { subroutineIndex: 1, amount: 2, cardsTrashed: 1 },
      ],
    });
    for (const id of encounter.runner.grip)
      expect(JSON.stringify(payload)).not.toContain(id);
    const replay = replayEvents(encounter, events);
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });
});

describe("Originalset Spotcheck 2026-05-16 Breaker/Ice Subtype Mix hardening", () => {
  it("installs and uses the selected breaker mix only in matching run encounters", () => {
    const specs = [
      [264, 590],
      [266, 601],
      [272, 601],
      [278, 601],
      [282, 590],
      [284, 601],
      [285, 590],
      [286, 449],
    ] as const;

    for (const [breakerDefinitionId, iceDefinitionId] of specs) {
      let state = toRunnerTurn(
        createGameAfterSetup({
          seed: `spotcheck-breaker-mix-${breakerDefinitionId}`,
          baseline: CURRENT_RULES_BASELINE,
          runnerDeck: {
            ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
            id: `spotcheck_breaker_mix_runner_${breakerDefinitionId}`,
            name: `Spotcheck Breaker Mix ${breakerDefinitionId}`,
            cards: [
              { id: breakerDefinitionId, quantity: 1 },
              ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards.filter(
                (card) => card.id !== breakerDefinitionId,
              ),
            ],
          },
          corpDeck: {
            ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
            id: `spotcheck_breaker_mix_corp_${breakerDefinitionId}`,
            name: `Spotcheck Breaker Mix Corp ${breakerDefinitionId}`,
            cards: [
              { id: iceDefinitionId, quantity: 1 },
              ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards.filter(
                (card) => card.id !== iceDefinitionId,
              ),
            ],
          },
          agendaPointsToWin: 7,
        }),
      );
      state.runner.credits = 30;
      state.runner.memoryLimit = 12;
      state.corp.credits = 30;
      const breakerId = moveRunnerCardToGrip(state, breakerDefinitionId);
      const install = mustAction(
        state,
        "runner",
        (action) =>
          action.type === "install_card" &&
          String(action.payload?.cardId) === breakerId,
      );
      expect(
        applyAction(state, {
          matchId: state.matchId,
          side: "corp",
          actionId: install.actionId,
          clientKnownStateVersion: state.stateVersion,
        }).ok,
      ).toBe(false);
      expect(
        applyAction(state, {
          matchId: state.matchId,
          side: "runner",
          actionId: install.actionId,
          clientKnownStateVersion: state.stateVersion - 1,
        }).ok,
      ).toBe(false);
      state = apply(
        state,
        "runner",
        (action) => action.actionId === install.actionId,
      );
      const installedId = state.runner.rig.programs.find(
        (cardId) =>
          state.cardInstances[cardId]?.definitionId === breakerDefinitionId,
      );
      expect(installedId).toBeDefined();
      if (!installedId)
        throw new Error(`Missing installed ${breakerDefinitionId}`);
      putCorpIceOnServer(state, "rd", iceDefinitionId);
      const initial = structuredClone(state);
      const replayStart = state.eventLog.length;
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
          action.type === "rez_ice" &&
          sourceDefinition(state, action) === iceDefinitionId,
      );
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const breakAction = getLegalActions(state, "runner").find(
          (action) =>
            action.type === "break_subroutine" &&
            String(action.payload?.breakerId) === installedId &&
            action.payload?.subroutineIndex === 0,
        );
        if (breakAction) {
          state = apply(
            state,
            "runner",
            (action) => action.actionId === breakAction.actionId,
          );
          break;
        }
        const pumpAction = getLegalActions(state, "runner").find(
          (action) =>
            action.type === "pump_breaker" &&
            String(action.payload?.breakerId) === installedId,
        );
        expect(pumpAction, String(breakerDefinitionId)).toBeDefined();
        if (!pumpAction) break;
        state = apply(
          state,
          "runner",
          (action) => action.actionId === pumpAction.actionId,
        );
      }
      expect(state.run?.brokenSubroutineIndexes).toContain(0);
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        actionType: "break_subroutine",
        cardDefinitionId: breakerDefinitionId,
      });
      expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
        /"privatePayload"|"cardInstances"|"grip"|"stack"/,
      );
      const replay = replayEvents(initial, state.eventLog.slice(replayStart));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
    }
  });

  it("keeps SeeYa and Smarteye hidden-zone reveals side-safe and source-bound", () => {
    let seeya = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.hiddenZone("spotcheck-seeya"),
    );
    seeya.runner.credits = 10;
    installRunnerProgramForTest(seeya, 270);
    const upgradeId = putCorpRootInRemote(seeya, 606);
    const expose = mustAction(
      seeya,
      "runner",
      (action) =>
        action.type === "activated_card_ability" &&
        sourceDefinition(seeya, action) === 270,
    );
    expect(expose.label).toBe("Expose an installed Corp card");
    expect(expose.payload).not.toHaveProperty("targetDefinitionId");
    expect(expose.payload).not.toHaveProperty(
      "cardImplementationExposeTargetId",
    );
    expect(JSON.stringify(expose.payload)).not.toMatch(/simple_upgrade/);
    const movedTarget = structuredClone(seeya);
    removeEverywhere(movedTarget, upgradeId);
    movedTarget.corp.archives.push(upgradeId);
    movedTarget.cardInstances[upgradeId] = {
      ...movedTarget.cardInstances[upgradeId]!,
      zone: { side: "corp", zone: "archives" },
      faceup: true,
      rezzed: true,
    };
    expect(
      applyAction(movedTarget, {
        matchId: movedTarget.matchId,
        side: "runner",
        actionId: expose.actionId,
        clientKnownStateVersion: movedTarget.stateVersion,
      }).ok,
    ).toBe(false);
    seeya = apply(
      seeya,
      "runner",
      (action) => action.actionId === expose.actionId,
    );
    expect(seeya.pendingChoice).toMatchObject({
      side: "runner",
      source: expect.stringContaining("p3_36.expose_installed_card:"),
      prompt: "Installierte Korp-Karte exposen",
      kind: "select_cards",
      minSelections: 1,
      maxSelections: 1,
      visibility: "hidden_info_barrier",
    });
    expect(seeya.pendingChoice?.options).toContainEqual({
      id: "card_hr1.r0",
      label: "Remote 1 Root 1",
      value: upgradeId,
    });
    const upgradeOptionId = seeya.pendingChoice?.options.find(
      (option) => option.value === upgradeId,
    )?.id;
    expect(upgradeOptionId).toBe("card_hr1.r0");
    const runnerExposeChoice = getPlayerView(seeya, "runner").pendingChoice;
    expect(runnerExposeChoice?.options).toContainEqual({
      id: upgradeOptionId,
      label: "Remote 1 Root 1",
    });
    expect(JSON.stringify(runnerExposeChoice)).not.toMatch(
      /"card":|"definitionId"|"value"|Simple Upgrade|simple_upgrade/,
    );
    expect(seeya.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneAction: "expose_installed_card_choice",
      sourceDefinitionId: 270,
    });
    expect(JSON.stringify(seeya.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"targetDefinitionId"|"cardImplementationExposeTargetId"|simple_upgrade/,
    );
    seeya = applyChoice(seeya, "runner", upgradeOptionId ?? "");
    expect(seeya.pendingChoice).toMatchObject({
      side: "runner",
      source: expect.stringContaining("p3_36.expose_installed_card_review:"),
      prompt: "Karte ansehen",
      kind: "select_option",
      options: [{ id: "done", label: "Ansehen beenden", value: "done" }],
      minSelections: 1,
      maxSelections: 1,
      visibility: "hidden_info_barrier",
    });
    expect(seeya.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneAction: "expose_installed_card_review",
      cardDefinitionId: 606,
      exposedServerId: "r1",
      exposedServerLabel: "Remote 1",
      exposedArea: "root",
      exposedIndex: 0,
    });
    expect(JSON.stringify(seeya.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"privatePayload"|"cardInstances"|"hq"|"rd"|"exposedCardInstanceId"/,
    );
    expect(JSON.stringify(seeya.eventLog.at(-1)?.publicPayload)).not.toContain(
      upgradeId,
    );
    expect(getPlayerView(seeya, "corp").pendingChoice).toBeUndefined();
    expect(
      getPlayerView(seeya, "runner")
        .servers.flatMap((server) => server.root)
        .some((card) => card.known && card.definitionId === 606),
    ).toBe(true);
    seeya = applyChoice(seeya, "runner", "done");
    expect(seeya.pendingChoice).toBeUndefined();
    expect(seeya.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneAction: "expose_installed_card_finish",
      sourceDefinitionId: 270,
    });
    expect(
      JSON.stringify(
        getPlayerView(seeya, "runner").servers.flatMap((server) => server.root),
      ),
    ).not.toMatch(/simple_upgrade|Simple Upgrade/);

    let smarteye = toRunnerTurn(
      createGameAfterSetup({
        seed: "spotcheck-smarteye-source-bound",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.runAccess.runner,
          cards: [
            { id: 277, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.runAccess.runner.cards.filter(
              (card) => card.id !== 277,
            ),
          ],
        },
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
          cards: [
            { id: 589, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards.filter(
              (card) => card.id !== 589,
            ),
          ],
        },
        agendaPointsToWin: 7,
      }),
    );
    smarteye.runner.credits = 10;
    installRunnerProgramForTest(smarteye, 277);
    putCorpIceOnServer(smarteye, "rd", 589);
    smarteye = apply(
      smarteye,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    const trigger = mustAction(
      smarteye,
      "runner",
      (action) =>
        action.type === "trigger_ability" &&
        sourceDefinition(smarteye, action) === 277,
    );
    smarteye = apply(
      smarteye,
      "runner",
      (action) => action.actionId === trigger.actionId,
    );
    expect(smarteye.eventLog.at(-1)?.publicPayload).toMatchObject({
      publicRevealDefinitionId: 589,
    });
    expect(JSON.stringify(smarteye.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"privatePayload"|"cardInstances"|"rd"/,
    );
  });
});

describe("Originalset Spotcheck 2026-05-16 Corp ICE/Operation Economy hardening", () => {
  const privatePayloadMarkers =
    /"cardInstances"|"privatePayload"|"grip"|"stack"|"hq"|"rd"/;

  it("keeps Sentinels Prime, Sleeper and Wall of Static rez/encounter paths replay-safe", () => {
    for (const definitionId of [
      479,
      482,
      491,
    ] as const) {
      const runnerDeck: DeckDefinition = {
        ...MECHANIC_SMOKE_DECKS.programSubtypeHosting.runner,
        id: `spotcheck_${definitionId}_runner`,
        name: `Spotcheck ${definitionId} Runner`,
        cards: [
          { id: 591, quantity: 1 },
          ...MECHANIC_SMOKE_DECKS.programSubtypeHosting.runner.cards.filter(
            (card) => card.id !== 591,
          ),
        ],
      };
      const corpDeck: DeckDefinition = {
        ...MECHANIC_SMOKE_DECKS.traceTags.corp,
        id: `spotcheck_${definitionId}_corp`,
        name: `Spotcheck ${definitionId} Corp`,
        cards: [
          { id: definitionId, quantity: 1 },
          ...MECHANIC_SMOKE_DECKS.traceTags.corp.cards.filter(
            (card) => card.id !== definitionId,
          ),
        ],
      };
      let state = toRunnerTurn(
        createGameAfterSetup({
          seed: `spotcheck-${definitionId}`,
          baseline: CURRENT_RULES_BASELINE,
          runnerDeck,
          corpDeck,
          agendaPointsToWin: 7,
        }),
      );
      state.runner.credits = 20;
      state.corp.credits = 30;
      const programId =
        definitionId === 479
          ? installRunnerProgramForTest(state, 591)
          : undefined;
      putCorpIceOnServer(state, "rd", definitionId);
      expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
        CARD_DEFINITIONS_BY_ID[definitionId]?.title,
      );

      const initial = structuredClone(state);
      const replayStart = state.eventLog.length;
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "rd",
      );
      const rez = mustAction(
        state,
        "corp",
        (action) =>
          action.type === "rez_ice" &&
          sourceDefinition(state, action) === definitionId,
      );
      const wrongSide = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: rez.actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: `spotcheck-${definitionId}-wrong-side`,
      });
      expect(wrongSide.ok).toBe(false);
      if (!wrongSide.ok) expect(wrongSide.error.code).toBe("ERR_WRONG_SIDE");
      const stale = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: rez.actionId,
        clientKnownStateVersion: state.stateVersion - 1,
        idempotencyKey: `spotcheck-${definitionId}-stale`,
      });
      expect(stale.ok).toBe(false);
      if (!stale.ok) expect(stale.error.code).toBe("ERR_STALE_STATE");

      state = apply(
        state,
        "corp",
        (action) => action.actionId === rez.actionId,
      );
      expect(JSON.stringify(getPlayerView(state, "runner"))).toContain(
        CARD_DEFINITIONS_BY_ID[definitionId]?.title,
      );
      state = apply(
        state,
        "runner",
        (action) => action.type === "continue_run",
      );
      if (programId) {
        state = applyChoice(state, "corp", `card_${programId}`);
        state = apply(
          state,
          "runner",
          (action) => action.type === "continue_run",
        );
      }
      expect(state.run).toBeUndefined();
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        actionType: "continue_run",
        result: "ended",
      });
      if (programId) {
        expect(state.runner.heap).toContain(programId);
        expect(
          state.eventLog.flatMap((event) =>
            Array.isArray(event.publicPayload.resolvedEffects)
              ? event.publicPayload.resolvedEffects
              : [],
          ),
        ).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              kind: "resolve_subroutine",
              subroutineType: "trash_installed_program",
              cardDefinitionId: 591,
              cardTitle: "Simple Decoder",
              cardsTrashed: 1,
            }),
          ]),
        );
      }
      expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
        privatePayloadMarkers,
      );
      const replay = replayEvents(initial, state.eventLog.slice(replayStart));
      expect(replay.errors, String(definitionId)).toEqual([]);
      expect(hashState(replay.state), String(definitionId)).toBe(hashState(state));
    }
  });

  it("publishes safe results for Accounts Receivable, Annual Reviews and Day Shift", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "spotcheck-operation-economy-results",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: ONR_V1_0_6K_RUNNER_DECK,
        corpDeck: ONR_V1_0_6K_CORP_DECK,
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 20;
    state.corp.clicks = 10;
    state.corp.maxHandSize = 100;
    moveCorpCardToHq(state, 493);
    moveCorpCardToHq(state, 494);
    moveCorpCardToHq(state, 500);

    const accounts = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 493,
    );
    const wrongSide = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: accounts.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "spotcheck-accounts-wrong-side",
    });
    expect(wrongSide.ok).toBe(false);
    if (!wrongSide.ok) expect(wrongSide.error.code).toBe("ERR_WRONG_SIDE");
    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: accounts.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
      idempotencyKey: "spotcheck-accounts-stale",
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe("ERR_STALE_STATE");

    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const creditsBeforeAccounts = state.corp.credits;
    state = apply(
      state,
      "corp",
      (action) => action.actionId === accounts.actionId,
    );
    expect(state.corp.credits).toBe(creditsBeforeAccounts + 4);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "play_operation",
      cardDefinitionId: 493,
      gainedCredits: 9,
      corpCreditsAfter: state.corp.credits,
      resolvedEffects: [
        expect.objectContaining({
          kind: "gain_credits",
          side: "corp",
          amount: 9,
          reason: "card_resolver",
          sourceDefinitionId: 493,
        }),
      ],
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      privatePayloadMarkers,
    );

    const hqBeforeAnnual = state.corp.hq.length;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 494,
    );
    expect(state.corp.hq.length).toBe(hqBeforeAnnual + 2);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      cardDefinitionId: 494,
      drawnCards: 3,
      resolvedEffects: [
        expect.objectContaining({
          kind: "draw_cards",
          side: "corp",
          amount: 3,
          reason: "card_resolver",
          sourceDefinitionId: 494,
          sourceTitle: "Annual Reviews",
        }),
      ],
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      privatePayloadMarkers,
    );

    const hqBeforeDayShift = state.corp.hq.length;
    const creditsBeforeDayShift = state.corp.credits;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 500,
    );
    expect(state.corp.hq.length).toBe(hqBeforeDayShift + 1);
    expect(state.corp.credits).toBe(creditsBeforeDayShift + 1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      cardDefinitionId: 500,
      drawnCards: 2,
      gainedCredits: 1,
      corpCreditsAfter: state.corp.credits,
      resolvedEffects: [
        expect.objectContaining({
          kind: "draw_cards",
          side: "corp",
          amount: 2,
          reason: "card_resolver",
          sourceDefinitionId: 500,
          sourceTitle: "Day Shift",
        }),
        expect.objectContaining({
          kind: "gain_credits",
          side: "corp",
          amount: 1,
          reason: "card_resolver",
          sourceDefinitionId: 500,
          sourceTitle: "Day Shift",
        }),
      ],
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      privatePayloadMarkers,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("keeps trace and targeted Corp operations gated, redacted and replayable", () => {
    let traceState = toRunnerTurn(
      v172CardReleaseGame("spotcheck-operation-traces"),
    );
    traceState.runner.credits = 30;
    traceState.corp.credits = 30;
    moveCorpCardToHq(traceState, 495);
    moveCorpCardToHq(traceState, 496);
    putCorpIceOnServer(traceState, "rd", 444);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      traceState = apply(
        traceState,
        "runner",
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "rd",
      );
      if (attempt === 0) {
        traceState = apply(
          traceState,
          "corp",
          (action) =>
            action.type === "rez_ice" &&
            sourceDefinition(traceState, action) === 444,
        );
      }
      traceState = apply(
        traceState,
        "runner",
        (action) => action.type === "continue_run",
      );
    }
    traceState = apply(
      traceState,
      "runner",
      (action) => action.type === "end_turn",
    );
    traceState = apply(
      traceState,
      "corp",
      (action) => action.type === "mandatory_draw",
    );

    const traceInitial = structuredClone(traceState);
    const traceReplayStart = traceState.eventLog.length;
    for (const definitionId of [
      495,
      496,
    ] as const) {
      traceState = apply(
        traceState,
        "corp",
        (action) =>
          action.type === "play_operation" &&
          sourceDefinition(traceState, action) === definitionId,
      );
      expect(traceState.trace).toMatchObject({
        traceLimit: 5,
        sourceDefinitionId: definitionId,
      });
      expect(traceState.eventLog.at(-1)?.publicPayload).toMatchObject({
        actionType: "play_operation",
        cardDefinitionId: definitionId,
        traceStarted: true,
        traceLimit: 5,
      });
      expect(
        JSON.stringify(traceState.eventLog.at(-1)?.publicPayload),
      ).not.toMatch(privatePayloadMarkers);
      traceState = applyChoice(traceState, "corp", "bid_0");
      traceState = applyChoice(traceState, "runner", "bid_5");
    }
    const traceReplay = replayEvents(
      traceInitial,
      traceState.eventLog.slice(traceReplayStart),
    );
    expect(traceReplay.ok).toBe(true);
    expect(hashState(traceReplay.state)).toBe(hashState(traceState));

    let detectiveState = toRunnerTurn(
      v172CardReleaseGame("spotcheck-detective-redaction"),
    );
    detectiveState.runner.credits = 30;
    detectiveState.corp.credits = 30;
    for (const definitionId of [
      370,
      391,
      375,
    ] as const) {
      moveRunnerCardToGrip(detectiveState, definitionId);
      detectiveState = apply(
        detectiveState,
        "runner",
        (action) =>
          action.type === "install_card" &&
          sourceDefinition(detectiveState, action) === definitionId,
      );
    }
    detectiveState.runner.tags = 1;
    detectiveState = apply(
      detectiveState,
      "runner",
      (action) => action.type === "end_turn",
    );
    detectiveState = apply(
      detectiveState,
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    moveCorpCardToHq(detectiveState, 498);
    const detectiveInitial = structuredClone(detectiveState);
    const detectiveReplayStart = detectiveState.eventLog.length;
    detectiveState = apply(
      detectiveState,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(detectiveState, action) ===
          498,
    );
    expect(detectiveState.pendingChoice).toMatchObject({
      side: "corp",
      minSelections: 0,
      maxSelections: 2,
    });
    const detectiveResourceOptions =
      detectiveState.pendingChoice?.options.slice(0, 2);
    if (!detectiveResourceOptions || detectiveResourceOptions.length !== 2)
      throw new Error("Missing Corporate Detective Agency resource options");
    detectiveState = applyChoices(
      detectiveState,
      "corp",
      detectiveResourceOptions.map((option) => option.id),
    );
    expect(detectiveState.runner.rig.resources).toHaveLength(1);
    expect(detectiveState.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 498,
      trashedResourceCount: 2,
    });
    expect(
      String(
        detectiveState.eventLog.at(-1)?.publicPayload
          .trashedResourceDefinitionIds,
      ),
    ).toContain(370);
    expect(
      JSON.stringify(detectiveState.eventLog.at(-1)?.publicPayload),
    ).not.toMatch(privatePayloadMarkers);
    const detectiveReplay = replayEvents(
      detectiveInitial,
      detectiveState.eventLog.slice(detectiveReplayStart),
    );
    expect(detectiveReplay.ok).toBe(true);
    expect(hashState(detectiveReplay.state)).toBe(hashState(detectiveState));

    let counterState = apply(
      MECHANIC_SMOKE_GAMES.agendaScoring("spotcheck-falsified-counter"),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    counterState.corp.credits = 20;
    const agendaId = putCorpRootInRemote(counterState, 588);
    const targetAgendaId = putCorpRootInRemote(
      counterState,
      414,
    );
    counterState.cardInstances[agendaId] = {
      ...counterState.cardInstances[agendaId]!,
      advancementCounters: 2,
    };
    moveCorpCardToHq(counterState, 503);
    const counterInitial = structuredClone(counterState);
    const counterReplayStart = counterState.eventLog.length;
    counterState = apply(
      counterState,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(counterState, action) ===
          503,
    );
    const moveOption = counterState.pendingChoice?.options.find(
      (option) => String(option.value) === `${agendaId}|${targetAgendaId}|2`,
    );
    expect(moveOption).toBeDefined();
    counterState = applyChoices(counterState, "corp", [moveOption?.id ?? ""]);
    expect(counterState.cardInstances[agendaId]?.advancementCounters).toBe(0);
    expect(
      counterState.cardInstances[targetAgendaId]?.advancementCounters,
    ).toBe(2);
    const movePayload = counterState.eventLog.at(-1)?.publicPayload;
    expect(movePayload).toMatchObject({
      sourceDefinitionId: 503,
      abilityId: "move_advancement_counters",
      advancementCountersMoved: 2,
      advancementCounterSourceVisibility: "hidden_installed_card",
      advancementCounterTargetVisibility: "hidden_installed_card",
    });
    expect(movePayload).not.toHaveProperty(
      "advancementCounterSourceDefinitionId",
    );
    expect(movePayload).not.toHaveProperty(
      "advancementCounterTargetDefinitionId",
    );
    expect(JSON.stringify(movePayload)).not.toMatch(privatePayloadMarkers);
    expect(JSON.stringify(movePayload)).not.toMatch(
      /simple_agenda|onr_v1_202_genetics-visionary-acquisition/,
    );
    expect(JSON.stringify(movePayload)).not.toContain(agendaId);
    expect(JSON.stringify(movePayload)).not.toContain(targetAgendaId);
    const counterReplay = replayEvents(
      counterInitial,
      counterState.eventLog.slice(counterReplayStart),
    );
    expect(counterReplay.ok).toBe(true);
    expect(hashState(counterReplay.state)).toBe(hashState(counterState));
  });
});

describe("Originalset Spotcheck 2026-05-16 Corp ICE Trace/Barriers hardening", () => {
  const privatePayloadMarkers =
    /"cardInstances"|"privatePayload"|"grip"|"stack"|"hq"|"rd"/;

  it("keeps trace, trash, damage and barrier ICE source-bound and replay-safe", () => {
    const cases = [
      { definitionId: 433, kind: "trace" },
      { definitionId: 435, kind: "trash_program" },
      { definitionId: 443, kind: "core_damage" },
      { definitionId: 444, kind: "etr" },
      { definitionId: 457, kind: "etr" },
      { definitionId: 461, kind: "trace" },
      { definitionId: 464, kind: "etr" },
      { definitionId: 468, kind: "etr" },
      { definitionId: 473, kind: "etr" },
      { definitionId: 478, kind: "etr" },
    ] as const;

    for (const { definitionId, kind } of cases) {
      const runnerDeck: DeckDefinition = {
        ...MECHANIC_SMOKE_DECKS.programSubtypeHosting.runner,
        id: `spotcheck_${definitionId}_runner`,
        name: `Spotcheck ${definitionId} Runner`,
        cards: [
          { id: 591, quantity: 1 },
          ...MECHANIC_SMOKE_DECKS.programSubtypeHosting.runner.cards.filter(
            (card) => card.id !== 591,
          ),
        ],
      };
      const corpDeck: DeckDefinition = {
        ...MECHANIC_SMOKE_DECKS.traceTags.corp,
        id: `spotcheck_${definitionId}_corp`,
        name: `Spotcheck ${definitionId} Corp`,
        cards: [
          { id: definitionId, quantity: 1 },
          ...MECHANIC_SMOKE_DECKS.traceTags.corp.cards.filter(
            (card) => card.id !== definitionId,
          ),
        ],
      };
      let state = toRunnerTurn(
        createGameAfterSetup({
          seed: `spotcheck-${definitionId}-trace-barrier`,
          baseline: CURRENT_RULES_BASELINE,
          runnerDeck,
          corpDeck,
          agendaPointsToWin: 7,
        }),
      );
      state.runner.credits = 20;
      state.corp.credits = 30;
      const programId =
        kind === "trash_program"
          ? installRunnerProgramForTest(state, 591)
          : undefined;
      putCorpIceOnServer(state, "rd", definitionId);
      expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
        CARD_DEFINITIONS_BY_ID[definitionId]?.title,
      );

      const initial = structuredClone(state);
      const replayStart = state.eventLog.length;
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "rd",
      );
      const rez = mustAction(
        state,
        "corp",
        (action) =>
          action.type === "rez_ice" &&
          sourceDefinition(state, action) === definitionId,
      );
      const wrongSide = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: rez.actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: `spotcheck-${definitionId}-wrong-side`,
      });
      expect(wrongSide.ok, String(definitionId)).toBe(false);
      if (!wrongSide.ok) expect(wrongSide.error.code).toBe("ERR_WRONG_SIDE");
      const stale = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: rez.actionId,
        clientKnownStateVersion: state.stateVersion - 1,
        idempotencyKey: `spotcheck-${definitionId}-stale`,
      });
      expect(stale.ok, String(definitionId)).toBe(false);
      if (!stale.ok) expect(stale.error.code).toBe("ERR_STALE_STATE");

      state = apply(
        state,
        "corp",
        (action) => action.actionId === rez.actionId,
      );
      expect(JSON.stringify(getPlayerView(state, "runner"))).toContain(
        CARD_DEFINITIONS_BY_ID[definitionId]?.title,
      );
      state = apply(
        state,
        "runner",
        (action) => action.type === "continue_run",
      );

      if (kind === "trash_program" && programId) {
        state = applyChoice(state, "corp", `card_${programId}`);
        if (
          getLegalActions(state, "runner").some(
            (action) => action.type === "continue_run",
          )
        )
          state = apply(
            state,
            "runner",
            (action) => action.type === "continue_run",
          );
      }

      if (kind === "trace") {
        expect(state.trace).toMatchObject({
          sourceDefinitionId: definitionId,
          traceLimit: 5,
        });
        expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
          actionType: "continue_run",
          traceStarted: true,
          sourceDefinitionId: definitionId,
          traceLimit: 5,
        });
        state = applyChoice(state, "corp", "bid_5");
        state = applyChoice(state, "runner", "bid_0");
        if (definitionId === 433) {
          expect(state.runner.tags, String(definitionId)).toBe(0);
          expect(state.run, String(definitionId)).toBeUndefined();
          expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
            runnerRunEnded: true,
            runnerRunLockCreditCost: 1,
          });
        } else {
          expect(state.runner.tags, String(definitionId)).toBe(1);
        }
      } else {
        expect(state.run, String(definitionId)).toBeUndefined();
      }

      if (kind === "trash_program") {
        expect(programId && state.runner.heap.includes(programId)).toBe(true);
        expect(
          state.eventLog.some(
            (event) =>
              event.publicPayload.trashedCardDefinitionId ===
                591 &&
              event.publicPayload.trashedCardType === "program" &&
              event.publicPayload.trashedCount === 1,
          ),
        ).toBe(true);
      }
      if (kind === "core_damage") {
        expect(state.runner.coreDamage).toBe(1);
        expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
          damageResolved: true,
          damageType: "core",
          damageAmount: 1,
        });
      }
      expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
        privatePayloadMarkers,
      );
      const replay = replayEvents(initial, state.eventLog.slice(replayStart));
      expect(replay.ok, String(definitionId)).toBe(true);
      expect(hashState(replay.state), String(definitionId)).toBe(hashState(state));
    }
  });
});

describe("Originalset Spotcheck 2026-05-16 Runner Breaker/Prevention Resolvers", () => {
  const privatePayloadMarkers =
    /"cardInstances"|"privatePayload"|"grip"|"stack"|"hq"|"rd"/;

  it("models Pile Driver as Noisy but not as a Stealth credit source", () => {
    const pileDriver = CARD_DEFINITIONS_BY_ID[259];

    expect(pileDriver?.subtypes).toContain("noisy");
    expect(pileDriver?.subtypes).not.toContain("stealth");
    expect(pileDriver?.recurringCredits).toBeUndefined();
    expect(pileDriver?.mechanics).not.toContain("recurring_credit");
  });

  it("uses Pile Driver as a source-bound multi-wall breaker with exact Stealth loss", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "spotcheck-pile-driver-multi-break",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          id: "spotcheck_pile_driver_runner",
          name: "Spotcheck Pile Driver Runner",
          side: "runner",
          identity: 587,
          cards: [
            { id: 259, quantity: 1 },
            { id: 223, quantity: 1 },
            { id: 595, quantity: 10 },
          ],
        },
        corpDeck: {
          id: "spotcheck_pile_driver_corp",
          name: "Spotcheck Pile Driver Corp",
          side: "corp",
          identity: 3,
          cards: [
            { id: 490, quantity: 1 },
            { id: 588, quantity: 6 },
            { id: 596, quantity: 6 },
          ],
        },
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 20;
    state.corp.credits = 20;
    const pileDriverId = installRunnerProgramForTest(
      state,
      259,
    );
    const cloakId = installRunnerProgramForTest(state, 223);
    setCardCounterForTest(state, cloakId, "bit", 3);
    const iceId = putCorpIceOnServer(state, "rd", 490);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    state = apply(
      state,
      "corp",
      (action) => action.type === "rez_ice" && action.source === iceId,
    );
    const breakAction = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        String(action.payload?.breakerId) === pileDriverId &&
        action.subroutineIndexes?.join(",") === "0,1,2,3",
    );
    expect(breakAction.costs).toEqual([{ credits: 3 }]);
    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: breakAction.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
      idempotencyKey: "spotcheck-pile-driver-stale",
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe("ERR_STALE_STATE");
    const wrongSide = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: breakAction.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "spotcheck-pile-driver-wrong-side",
    });
    expect(wrongSide.ok).toBe(false);
    if (!wrongSide.ok) expect(wrongSide.error.code).toBe("ERR_WRONG_SIDE");

    const removedSource = structuredClone(state);
    removeEverywhere(removedSource, pileDriverId);
    const beforeHash = hashState(removedSource);
    const removedResult = applyAction(removedSource, {
      matchId: removedSource.matchId,
      side: "runner",
      actionId: breakAction.actionId,
      clientKnownStateVersion: removedSource.stateVersion,
      idempotencyKey: "spotcheck-pile-driver-removed-source",
    });
    expect(removedResult.ok).toBe(false);
    expect(hashState(removedSource)).toBe(beforeHash);

    state = apply(
      state,
      "runner",
      (action) => action.actionId === breakAction.actionId,
    );
    expect(state.run?.brokenSubroutineIndexes).toEqual([0, 1, 2, 3]);
    expect(cardCounterAmount(state, cloakId, "bit")).toBe(0);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "break_subroutine",
      cardDefinitionId: 259,
      breakSubroutineCount: 4,
      multiBreakSubroutines: true,
      postBreakStealthLoss: 3,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      privatePayloadMarkers,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("lets Pile Driver break a wall when fewer than 3 Stealth bits are available", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "spotcheck-pile-driver-stealth-penalty-not-cost",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          id: "spotcheck_pile_driver_penalty_runner",
          name: "Spotcheck Pile Driver Penalty Runner",
          side: "runner",
          identity: 587,
          cards: [
            { id: 259, quantity: 1 },
            { id: 595, quantity: 10 },
          ],
        },
        corpDeck: {
          id: "spotcheck_pile_driver_penalty_corp",
          name: "Spotcheck Pile Driver Penalty Corp",
          side: "corp",
          identity: 3,
          cards: [
            { id: 449, quantity: 1 },
            { id: 588, quantity: 6 },
            { id: 596, quantity: 6 },
          ],
        },
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 5;
    state.corp.credits = 5;
    const pileDriverId = installRunnerProgramForTest(
      state,
      259,
    );
    const iceId = putCorpIceOnServer(state, "rd", 449);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    state = apply(
      state,
      "corp",
      (action) => action.type === "rez_ice" && action.source === iceId,
    );
    const breakAction = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        String(action.payload?.breakerId) === pileDriverId &&
        action.subroutineIndexes?.join(",") === "0",
    );
    expect(breakAction.costs).toEqual([{ credits: 3 }]);
    expect(breakAction.payload).toMatchObject({
      breakSubroutineCount: 1,
      multiBreakSubroutines: true,
      targetIceDefinitionId: 449,
    });

    state = apply(
      state,
      "runner",
      (action) => action.actionId === breakAction.actionId,
    );
    expect(state.run?.brokenSubroutineIndexes).toEqual([0]);
    expect(cardCounterAmount(state, pileDriverId, "recurring_credit")).toBe(0);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "break_subroutine",
      cardDefinitionId: 259,
      breakSubroutineCount: 1,
      multiBreakSubroutines: true,
    });
    expect(state.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
      "postBreakStealthLoss",
    );
  });

  it("applies Wrecking Ball as a Proteus wall breaker with public Stealth loss", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "spotcheck-proteus-wrecking-ball-break",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          id: "spotcheck_proteus_wrecking_ball_runner",
          name: "Spotcheck Proteus Wrecking Ball Runner",
          side: "runner",
          identity: 587,
          cards: [
            { id: 158, quantity: 1 },
            { id: 223, quantity: 1 },
            { id: 595, quantity: 10 },
          ],
        },
        corpDeck: {
          id: "spotcheck_proteus_wrecking_ball_corp",
          name: "Spotcheck Proteus Wrecking Ball Corp",
          side: "corp",
          identity: 3,
          cards: [
            { id: 490, quantity: 1 },
            { id: 588, quantity: 6 },
            { id: 596, quantity: 6 },
          ],
        },
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 20;
    state.corp.credits = 20;
    const wreckingBallId = installRunnerProgramForTest(
      state,
      158,
    );
    state.cardInstances[wreckingBallId]!.strengthModifier = 20;
    const cloakId = installRunnerProgramForTest(state, 223);
    setCardCounterForTest(state, cloakId, "bit", 1);
    const iceId = putCorpIceOnServer(state, "rd", 490);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    state = apply(
      state,
      "corp",
      (action) => action.type === "rez_ice" && action.source === iceId,
    );
    const breakAction = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        String(action.payload?.breakerId) === wreckingBallId &&
        action.payload?.subroutineIndex === 0,
    );
    expect(breakAction.costs).toEqual([{ credits: 0 }]);

    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: breakAction.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
      idempotencyKey: "spotcheck-wrecking-ball-stale",
    });
    expect(stale.ok).toBe(false);
    const wrongSide = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: breakAction.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "spotcheck-wrecking-ball-wrong-side",
    });
    expect(wrongSide.ok).toBe(false);

    state = apply(
      state,
      "runner",
      (action) => action.actionId === breakAction.actionId,
    );
    expect(state.run?.brokenSubroutineIndexes).toEqual([0]);
    expect(cardCounterAmount(state, cloakId, "bit")).toBe(0);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "break_subroutine",
      cardDefinitionId: 158,
      postBreakStealthLoss: 1,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      privatePayloadMarkers,
    );
  });

  it("plays Proteus PRO005 runner economy/draw events through LegalActions", () => {
    const cases = [
      {
        definitionId: 161,
        gainedCredits: 1,
        drawnCount: 2,
        expectedGripDelta: 1,
      },
      {
        definitionId: 182,
        gainedCredits: 2,
        drawnCount: 1,
        expectedGripDelta: 0,
      },
    ] as const;

    for (const testCase of cases) {
      let state = toRunnerTurn(
        createGameAfterSetup({
          seed: `spotcheck-${testCase.definitionId}`,
          baseline: CURRENT_RULES_BASELINE,
          runnerDeck: {
            id: `spotcheck_${testCase.definitionId}_runner`,
            name: `Spotcheck ${testCase.definitionId} Runner`,
            side: "runner",
            identity: 587,
            cards: [
              { id: testCase.definitionId, quantity: 1 },
              { id: 595, quantity: 10 },
            ],
          },
          corpDeck: {
            id: `spotcheck_${testCase.definitionId}_corp`,
            name: `Spotcheck ${testCase.definitionId} Corp`,
            side: "corp",
            identity: 3,
            cards: [
              { id: 588, quantity: 6 },
              { id: 596, quantity: 6 },
            ],
          },
          agendaPointsToWin: 7,
        }),
      );
      state.runner.credits = 5;
      state.runner.clicks = 4;

      const eventId = moveRunnerCardToGrip(state, testCase.definitionId);
      const legal = mustAction(
        state,
        "runner",
        (action) =>
          action.type === "play_event" && action.payload?.cardId === eventId,
      );
      expect(legal.costs).toEqual([{ clicks: 1, credits: 0 }]);

      const stale = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: legal.actionId,
        clientKnownStateVersion: state.stateVersion - 1,
        idempotencyKey: `${testCase.definitionId}-stale`,
      });
      expect(stale.ok, String(testCase.definitionId)).toBe(false);
      if (!stale.ok) expect(stale.error.code).toBe("ERR_STALE_STATE");

      const wrongSide = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: legal.actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: `${testCase.definitionId}-wrong-side`,
      });
      expect(wrongSide.ok, String(testCase.definitionId)).toBe(false);
      if (!wrongSide.ok) expect(wrongSide.error.code).toBe("ERR_WRONG_SIDE");

      const wrongActionId = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: `${legal.actionId}-missing`,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: `${testCase.definitionId}-wrong-action-id`,
      });
      expect(wrongActionId.ok, String(testCase.definitionId)).toBe(false);

      const noClicks = structuredClone(state);
      noClicks.runner.clicks = 0;
      expect(
        applyAction(noClicks, {
          matchId: noClicks.matchId,
          side: "runner",
          actionId: legal.actionId,
          clientKnownStateVersion: noClicks.stateVersion,
          idempotencyKey: `${testCase.definitionId}-no-clicks`,
        }).ok,
        String(testCase.definitionId),
      ).toBe(false);

      const removedSource = structuredClone(state);
      removeEverywhere(removedSource, eventId);
      const removedHash = hashState(removedSource);
      expect(
        applyAction(removedSource, {
          matchId: removedSource.matchId,
          side: "runner",
          actionId: legal.actionId,
          clientKnownStateVersion: removedSource.stateVersion,
          idempotencyKey: `${testCase.definitionId}-removed-source`,
        }).ok,
        String(testCase.definitionId),
      ).toBe(false);
      expect(hashState(removedSource), String(testCase.definitionId)).toBe(removedHash);

      const initial = structuredClone(state);
      const replayStart = state.eventLog.length;
      const creditsBefore = state.runner.credits;
      const gripBefore = state.runner.grip.length;
      const stackBefore = state.runner.stack.length;

      state = apply(
        state,
        "runner",
        (action) => action.actionId === legal.actionId,
      );

      expect(state.runner.credits, String(testCase.definitionId)).toBe(
        creditsBefore + testCase.gainedCredits,
      );
      expect(state.runner.grip.length, String(testCase.definitionId)).toBe(
        gripBefore + testCase.expectedGripDelta,
      );
      expect(state.runner.stack.length, String(testCase.definitionId)).toBe(
        stackBefore - testCase.drawnCount,
      );
      expect(state.runner.heap, String(testCase.definitionId)).toContain(eventId);
      expect(state.cardInstances[eventId]?.zone).toMatchObject({
        side: "runner",
        zone: "heap",
      });
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        actionType: "play_event",
        cardDefinitionId: testCase.definitionId,
        gainedCredits: testCase.gainedCredits,
        runnerCreditsAfter: state.runner.credits,
        drawnCount: testCase.drawnCount,
        runnerGripAfter: state.runner.grip.length,
        resolvedEffects: [
          expect.objectContaining({
            kind: "gain_credits",
            side: "runner",
            amount: testCase.gainedCredits,
            reason: "card_resolver",
            sourceDefinitionId: testCase.definitionId,
          }),
          expect.objectContaining({
            kind: "draw_cards",
            side: "runner",
            amount: testCase.drawnCount,
            reason: "card_resolver",
            sourceDefinitionId: testCase.definitionId,
          }),
        ],
      });
      expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
        privatePayloadMarkers,
      );
      const replay = replayEvents(initial, state.eventLog.slice(replayStart));
      expect(replay.ok, String(testCase.definitionId)).toBe(true);
      expect(hashState(replay.state), String(testCase.definitionId)).toBe(
        hashState(state),
      );
    }
  });

  it("routes Full Body Conversion through a Corp bypass-payment prevention window", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "spotcheck-full-body-conversion",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          id: "spotcheck_full_body_runner",
          name: "Spotcheck Full Body Runner",
          side: "runner",
          identity: 587,
          cards: [
            { id: 339, quantity: 1 },
            { id: 595, quantity: 10 },
          ],
        },
        corpDeck: {
          id: "spotcheck_full_body_corp",
          name: "Spotcheck Full Body Corp",
          side: "corp",
          identity: 3,
          cards: [
            { id: 513, quantity: 2 },
            { id: 588, quantity: 6 },
            { id: 596, quantity: 6 },
          ],
        },
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.runner.tags = 1;
    state.runner.credits = 10;
    state.corp.credits = 2;
    installRunnerHardwareForTest(state, 339);
    moveCorpCardToHq(state, 513);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const gripBefore = state.runner.grip.length;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 513,
    );
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      source: "v120.event_modification.prevent",
      prompt: "Damage Prevention",
    });
    expect(state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "damage_prevention_bypass_pay_0",
      "damage_prevention_bypass_pay_1",
      "damage_prevention_bypass_pay_2",
    ]);
    expect(state.pendingChoice?.options.map((option) => option.label)).toEqual([
      "0 Credits zahlen: 0 Meat Damage durchlassen",
      "1 Credits zahlen: 1 Meat Damage durchlassen",
      "2 Credits zahlen: 2 Meat Damage durchlassen",
    ]);
    const wrongSide = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: mustAction(
        state,
        "corp",
        (action) => action.type === "resolve_choice",
      ).actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice?.choiceId,
        selectedOptionIds: ["damage_prevention_bypass_pay_1"],
      },
      idempotencyKey: "spotcheck-full-body-wrong-side",
    });
    expect(wrongSide.ok).toBe(false);
    state = applyChoice(state, "corp", "damage_prevention_bypass_pay_1");
    expect(state.corp.credits).toBe(1);
    expect(state.runner.grip.length).toBe(gripBefore - 1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      eventModificationDecision: "apply",
      eventModificationOutcome: "partially_prevented",
      sourceDefinitionId: 339,
      originalAmount: 2,
      preventedAmount: 1,
      finalAmount: 1,
      damagePreventionBypassPaid: 1,
      damagePreventionBypassCostPerDamage: 1,
      damageType: "meat",
      damageAmount: 1,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      privatePayloadMarkers,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));

    let preventAll = apply(
      createGameAfterSetup({
        seed: "spotcheck-full-body-conversion-prevent-all",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          id: "spotcheck_full_body_runner_all",
          name: "Spotcheck Full Body Runner All",
          side: "runner",
          identity: 587,
          cards: [
            { id: 339, quantity: 1 },
            { id: 595, quantity: 10 },
          ],
        },
        corpDeck: {
          id: "spotcheck_full_body_corp_all",
          name: "Spotcheck Full Body Corp All",
          side: "corp",
          identity: 3,
          cards: [
            { id: 513, quantity: 1 },
            { id: 588, quantity: 6 },
            { id: 596, quantity: 6 },
          ],
        },
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    preventAll.runner.tags = 1;
    preventAll.corp.credits = 0;
    installRunnerHardwareForTest(preventAll, 339);
    moveCorpCardToHq(preventAll, 513);
    const reserved = structuredClone(preventAll);
    setCorpRunBudgetForTest(reserved, "install_rez", 3);
    reserved.corp.credits += 1;
    const restricted = apply(
      reserved,
      "corp",
      (a) =>
        a.type === "play_operation" && sourceDefinition(reserved, a) === 513,
    );
    expect(restricted.pendingChoice?.options.map((o) => o.id)).toEqual([
      "damage_prevention_bypass_pay_0",
      "damage_prevention_bypass_pay_1",
    ]);
    const partial = applyChoice(
      restricted,
      "corp",
      "damage_prevention_bypass_pay_1",
    );
    expect(partial.corp.credits).toBe(3);
    expect(partial.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    expect(partial.runner.grip).toHaveLength(reserved.runner.grip.length - 1);

    const preventAllGrip = preventAll.runner.grip.length;
    preventAll = apply(
      preventAll,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(preventAll, action) ===
          513,
    );
    expect(
      preventAll.pendingChoice?.options.map((option) => option.id),
    ).toEqual(["damage_prevention_bypass_pay_0"]);
    expect(
      preventAll.pendingChoice?.options.map((option) => option.label),
    ).toEqual(["0 Credits zahlen: 0 Meat Damage durchlassen"]);
    preventAll = applyChoice(
      preventAll,
      "corp",
      "damage_prevention_bypass_pay_0",
    );
    expect(preventAll.runner.grip.length).toBe(preventAllGrip);
    expect(preventAll.eventLog.at(-1)?.publicPayload).toMatchObject({
      eventModificationOutcome: "prevented",
      preventedAmount: 2,
      finalAmount: 0,
      damageAmount: 0,
    });
  });

  it("requires the Corp to pay each Full Body Conversion to let meat damage through", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "spotcheck-full-body-conversion-stacked",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          id: "spotcheck_full_body_runner_stacked",
          name: "Spotcheck Full Body Runner Stacked",
          side: "runner",
          identity: 587,
          cards: [
            { id: 339, quantity: 2 },
            { id: 595, quantity: 10 },
          ],
        },
        corpDeck: {
          id: "spotcheck_full_body_corp_stacked",
          name: "Spotcheck Full Body Corp Stacked",
          side: "corp",
          identity: 3,
          cards: [
            { id: 513, quantity: 1 },
            { id: 588, quantity: 6 },
            { id: 596, quantity: 6 },
          ],
        },
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.runner.tags = 1;
    state.corp.credits = 3;
    const firstFullBodyConversionId = installRunnerHardwareForTest(
      state,
      339,
    );
    const secondFullBodyConversionId = Object.entries(state.cardInstances).find(
      ([id, card]) =>
        id !== firstFullBodyConversionId &&
        card.definitionId === 339,
    )?.[0] as CardInstanceId | undefined;
    expect(secondFullBodyConversionId).toBeDefined();
    removeEverywhere(state, String(secondFullBodyConversionId));
    state.runner.rig.hardware.push(String(secondFullBodyConversionId));
    state.cardInstances[String(secondFullBodyConversionId)] = {
      ...state.cardInstances[String(secondFullBodyConversionId)]!,
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    };
    moveCorpCardToHq(state, 513);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const gripBefore = state.runner.grip.length;

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 513,
    );

    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      source: "v120.event_modification.prevent",
      prompt: "Damage Prevention",
    });
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      candidateCount: 2,
    });
    expect(state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "damage_prevention_bypass_pay_0",
      "damage_prevention_bypass_pay_1",
    ]);
    expect(state.pendingChoice?.options.map((option) => option.label)).toEqual([
      "0 Credits zahlen: 0 Meat Damage durchlassen",
      "2 Credits zahlen: 1 Meat Damage durchlassen",
    ]);

    state = applyChoice(state, "corp", "damage_prevention_bypass_pay_1");

    expect(state.corp.credits).toBe(1);
    expect(state.runner.grip.length).toBe(gripBefore - 1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      eventModificationDecision: "apply",
      eventModificationOutcome: "partially_prevented",
      sourceDefinitionId: 339,
      originalAmount: 2,
      preventedAmount: 1,
      finalAmount: 1,
      damagePreventionBypassPaid: 2,
      damagePreventionBypassCostPerDamage: 2,
      damageType: "meat",
      damageAmount: 1,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      privatePayloadMarkers,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("continues to later meat-prevention sources after an earlier source is passed", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "spotcheck-stacked-meat-prevention-chain",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          id: "spotcheck_stacked_meat_prevention_runner",
          name: "Spotcheck Stacked Meat Prevention Runner",
          side: "runner",
          identity: 587,
          cards: [
            { id: 337, quantity: 1 },
            { id: 339, quantity: 2 },
            { id: 355, quantity: 1 },
            { id: 372, quantity: 1 },
            { id: 595, quantity: 10 },
          ],
        },
        corpDeck: {
          id: "spotcheck_stacked_meat_prevention_corp",
          name: "Spotcheck Stacked Meat Prevention Corp",
          side: "corp",
          identity: 3,
          cards: [
            { id: 513, quantity: 1 },
            { id: 588, quantity: 6 },
            { id: 596, quantity: 6 },
          ],
        },
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.runner.tags = 1;
    state.corp.credits = 3;
    installRunnerHardwareForTest(state, 337);
    const firstFullBodyConversionId = installRunnerHardwareForTest(
      state,
      339,
    );
    const secondFullBodyConversionId = Object.entries(state.cardInstances).find(
      ([id, card]) =>
        id !== firstFullBodyConversionId &&
        card.definitionId === 339,
    )?.[0] as CardInstanceId | undefined;
    expect(secondFullBodyConversionId).toBeDefined();
    removeEverywhere(state, String(secondFullBodyConversionId));
    state.runner.rig.hardware.push(String(secondFullBodyConversionId));
    state.cardInstances[String(secondFullBodyConversionId)] = {
      ...state.cardInstances[String(secondFullBodyConversionId)]!,
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    };
    installRunnerHardwareForTest(state, 355);
    installRunnerResourceForTest(state, 372);
    moveCorpCardToHq(state, 513);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const gripBefore = state.runner.grip.length;

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 513,
    );

    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      source: "v120.event_modification.prevent",
    });
    expect(state.pendingChoice?.options.map((option) => option.label)).toEqual([
      "Nicht verhindern",
      "Dermatech Bodyplating: 1 Schaden verhindern",
    ]);

    state = applyChoice(state, "runner", "pass");

    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      source: "v120.event_modification.prevent",
    });
    expect(state.pendingChoice?.options.map((option) => option.label)).toEqual([
      "0 Credits zahlen: 0 Meat Damage durchlassen",
      "2 Credits zahlen: 1 Meat Damage durchlassen",
    ]);

    state = applyChoice(state, "corp", "damage_prevention_bypass_pay_1");

    expect(state.corp.credits).toBe(1);
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      source: "v120.event_modification.prevent",
    });
    expect(state.pendingChoice?.options.map((option) => option.label)).toEqual([
      "Nicht verhindern",
      "Techtronica™ Utility Suit: 1 Schaden verhindern",
    ]);

    state = applyChoice(state, "runner", "pass");

    expect(state.pendingChoice?.options.map((option) => option.label)).toEqual([
      "Nicht verhindern",
      "Diplomatic Immunity: 1 Schaden verhindern",
    ]);

    const diplomaticOption = state.pendingChoice?.options.find(
      (option) => option.id !== "pass",
    )?.id;
    expect(diplomaticOption).toBeDefined();
    state = applyChoice(state, "runner", String(diplomaticOption));

    expect(state.runner.grip.length).toBe(gripBefore);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      eventModificationDecision: "apply",
      eventModificationOutcome: "prevented",
      sourceDefinitionId: 372,
      originalAmount: 1,
      preventedAmount: 1,
      finalAmount: 0,
      damageAmount: 0,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      privatePayloadMarkers,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("gates Lifesaver Nanosurgeons draw on damage during the last three Runner actions", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p343-lifesaver-recent-damage",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          id: "spotcheck_lifesaver_runner",
          name: "Spotcheck Lifesaver Runner",
          side: "runner",
          identity: 587,
          cards: [
            { id: 342, quantity: 1 },
            { id: 595, quantity: 10 },
          ],
        },
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    const lifesaverId = installRunnerHardwareForTest(
      state,
      342,
    );
    state.runner.clicks = 4;
    const gripBefore = state.runner.grip.length;

    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "activated_card_ability" &&
          action.payload?.cardId === lifesaverId,
      ),
    ).toBe(false);

    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
        runAttemptsThisTurn: 0,
        runAttemptsLastTurn: 0,
        damagePreventionUsage: {},
      }),
      runnerActionOrdinal: 2,
      lastDamageRunnerActionOrdinal: 1,
    };
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "activated_card_ability" &&
        action.payload?.cardId === lifesaverId,
    );

    expect(state.runner.grip.length).toBe(gripBefore + 2);
    expect(state.runner.clicks).toBe(3);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "activated_card_ability",
      sourceDefinitionId: 342,
    });
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));

    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
        runAttemptsThisTurn: 0,
        runAttemptsLastTurn: 0,
        damagePreventionUsage: {},
      }),
      runnerActionOrdinal: 5,
      lastDamageRunnerActionOrdinal: 1,
    };
    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "activated_card_ability" &&
          action.payload?.cardId === lifesaverId,
      ),
    ).toBe(false);

    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
      }),
      runnerActionOrdinal: 8,
      lastDamageRunnerActionOrdinal: 7,
    };
    emptyRunnerGripForTest(state);
    state = apply(state, "runner", (action) => action.type === "end_turn");
    state = toRunnerTurn(state);
    expect(state.runnerTurnFlags?.runnerActionOrdinal).toBe(8);
    expect(state.runnerTurnFlags?.lastDamageRunnerActionOrdinal).toBe(7);
    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "activated_card_ability" &&
          action.payload?.cardId === lifesaverId,
      ),
    ).toBe(true);
  });
});
