import { RandomPurposeCode } from "@netgrid/shared";
import { serializedDefinitionReferences } from "../../test-fixtures/serialized-definition-references";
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
import { validateDeckDefinition } from "@netgrid/engine/test-fixtures/rules-scenarios";
import { collectActiveModifiers } from "../../test-fixtures/active-modifier-inspection";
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
  toCorpTurnFromRunnerMain,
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

describe("V1.2.3 Mechanic Unlock Card Release 1", () => {
  it("adds exactly eleven human-playable O:NR cards without opening deferred mechanics", () => {
    expect(ONR_V1_2_3_FINAL_CARD_IDS).toHaveLength(11);
    for (const definitionId of ONR_V1_2_3_FINAL_CARD_IDS) {
      const definition = CARD_DEFINITIONS_BY_ID[definitionId];
      expect(definition?.implementationStatus, String(definitionId)).toBe(
        "playable_mvp",
      );
      expect(definition?.mechanics.join(" ")).not.toMatch(
        /prevention|avoid|replacement|hosting|virus|recurring_credit|bad_publicity|format|deckbuilder|parser/,
      );
    }

    expect(CARD_DEFINITIONS_BY_ID[233]).toMatchObject({
      installCost: 6,
      memoryCost: 1,
      strength: 3,
    });
    expect(CARD_DEFINITIONS_BY_ID[251]).toMatchObject({
      installCost: 0,
      memoryCost: 1,
      strength: 0,
    });
    expect(CARD_DEFINITIONS_BY_ID[278]).toMatchObject({
      installCost: 10,
      memoryCost: 1,
      strength: 0,
    });
    expect(CARD_DEFINITIONS_BY_ID[286]).toMatchObject({
      installCost: 4,
      memoryCost: 1,
      strength: 2,
    });
    expect(
      CARD_DEFINITIONS_BY_ID[293],
    ).toMatchObject({
      cost: 2,
    });
    expect(
      CARD_DEFINITIONS_BY_ID[297],
    ).toMatchObject({
      cost: 2,
    });
    expect(CARD_DEFINITIONS_BY_ID[313]).toMatchObject({
      cost: 3,
    });
    expect(CARD_DEFINITIONS_BY_ID[455]).toMatchObject({
      rezCost: 0,
      strength: 3,
    });
    expect(CARD_DEFINITIONS_BY_ID[461]).toMatchObject({
      rezCost: 2,
      strength: 5,
    });
    expect(
      CARD_DEFINITIONS_BY_ID[509],
    ).toMatchObject({
      cost: 4,
    });
    expect(CARD_DEFINITIONS_BY_ID[518]).toMatchObject({
      cost: 2,
    });
  });

  it("validates V1.2.3 smoke decks after the V1.2.2 gate", () => {
    const runnerValidation = validateDeckDefinition(ONR_V1_2_3_RUNNER_DECK, {
      expectedSide: "runner",
    });
    const corpValidation = validateDeckDefinition(ONR_V1_2_3_CORP_DECK, {
      expectedSide: "corp",
      minimumAgendaPoints: 7,
    });
    const state = v123CardReleaseGame("v123-validation");

    expect(runnerValidation.errors).toEqual([]);
    expect(runnerValidation.ok).toBe(true);
    expect(corpValidation.errors).toEqual([]);
    expect(corpValidation.ok).toBe(true);
    expect(state.specialZones).toEqual({ setAside: [], removedFromGame: [] });
  });

  it("installs the four unlocked breakers and resolves wall, sentry and universal break rules", () => {
    let installState = toRunnerTurn(
      v123CardReleaseGame("v123-runner-breakers"),
    );
    installState.runner.credits = 50;
    installState.runner.clicks = 12;
    installState.runner.memoryLimit = 10;
    for (const definitionId of [
      233,
      251,
      278,
      286,
    ] as const) {
      moveRunnerCardToGrip(installState, definitionId);
      installState = apply(
        installState,
        "runner",
        (action) =>
          action.type === "install_card" &&
          sourceDefinition(installState, action) === definitionId,
      );
    }
    expect(installState.runner.memoryUsed).toBe(4);

    const breakCases = [
      {
        breaker: 233,
        ice: 449,
        seed: "dwarf-wall",
      },
      {
        breaker: 233,
        ice: 491,
        seed: "dwarf-wall-of-static",
      },
      {
        breaker: 286,
        ice: 449,
        seed: "worm-wall",
      },
      {
        breaker: 278,
        ice: 471,
        seed: "snowball-sentry",
      },
      {
        breaker: 251,
        ice: 473,
        seed: "krash-code-gate",
      },
    ] as const;

    for (const testCase of breakCases) {
      let state = toRunnerTurn(v123CardReleaseGame(`v123-${testCase.seed}`));
      state.runner.credits = 20;
      state.corp.credits = 20;
      installRunnerProgramForTest(state, testCase.breaker);
      putCorpIceOnServer(state, "rd", testCase.ice);
      putCorpCardOnTopOfRd(state, 596);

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
          sourceDefinition(state, action) === testCase.ice,
      );
      for (
        let pumpCount = 0;
        pumpCount < 5 &&
        !getLegalActions(state, "runner").some(
          (action) =>
            action.type === "break_subroutine" &&
            sourceDefinition(state, action) === testCase.breaker,
        );
        pumpCount += 1
      ) {
        state = apply(
          state,
          "runner",
          (action) =>
            action.type === "pump_breaker" &&
            sourceDefinition(state, action) === testCase.breaker,
        );
      }
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "break_subroutine" &&
          sourceDefinition(state, action) === testCase.breaker,
      );
      state = apply(
        state,
        "runner",
        (action) => action.type === "continue_run",
      );
      for (
        let continueCount = 0;
        continueCount < 3 &&
        !getLegalActions(state, "runner").some(
          (action) => action.type === "access_card",
        );
        continueCount += 1
      ) {
        state = apply(
          state,
          "runner",
          (action) => action.type === "continue_run",
        );
      }
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "access_card" ||
          action.type === "steal_agenda" ||
          action.type === "decline_trash",
      );
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        actionType: "access_card",
        cardDefinitionId: 596,
      });
    }
  });

  it("qualifies breaker encounter labels and keeps wall-breaker pump paths deterministic", () => {
    let state = toRunnerTurn(
      v123CardReleaseGame("v123-dwarf-krash-wall-of-static"),
    );
    state.runner.credits = 30;
    installRunnerProgramForTest(state, 233);
    installRunnerProgramForTest(state, 251);
    putCorpIceOnServer(state, "rd", 491);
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
        sourceDefinition(state, action) === 491,
    );

    const initialEncounterActions = getLegalActions(state, "runner");
    const initialPumpLabels = initialEncounterActions
      .filter((action) => action.type === "pump_breaker")
      .map((action) => action.label);
    expect(initialPumpLabels).toEqual(
      expect.arrayContaining(["Dwarf: Stärke +1", "Krash: Stärke +1"]),
    );
    expect(
      initialEncounterActions.some(
        (action) =>
          action.type === "break_subroutine" &&
          sourceDefinition(state, action) === 233,
      ),
    ).toBe(true);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "pump_breaker" &&
        sourceDefinition(state, action) === 233,
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "pump_breaker" &&
        sourceDefinition(state, action) === 233,
    );
    const dwarfBreak = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        sourceDefinition(state, action) === 233,
    );
    expect(dwarfBreak.label).toBe("Dwarf: Subroutine brechen");
  });

  it("resets Krash strength pumps between ICE encounters", () => {
    const runnerDeck: DeckDefinition = {
      ...ONR_V1_RUNNER_DECK,
      id: "v123_krash_encounter_pump_runner",
      name: "V1.2.3 Krash Encounter Pump Runner",
      cards: [
        { id: 251, quantity: 1 },
        ...ONR_V1_RUNNER_DECK.cards.filter(
          (card) => card.id !== 251,
        ),
      ],
    };
    const corpDeck: DeckDefinition = {
      ...ONR_V1_CORP_DECK,
      id: "v123_krash_encounter_pump_corp",
      name: "V1.2.3 Krash Encounter Pump Corp",
      cards: [
        { id: 589, quantity: 1 },
        { id: 590, quantity: 2 },
        { id: 596, quantity: 1 },
        ...ONR_V1_CORP_DECK.cards.filter(
          (card) =>
            card.id !== 589 &&
            card.id !== 590 &&
            card.id !== 596,
        ),
      ],
    };
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "v123-krash-encounter-pump-duration",
        runnerDeck,
        corpDeck,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 30;
    state.corp.credits = 20;
    installRunnerProgramForTest(state, 251);
    const krashId = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]?.definitionId === 251,
    );
    expect(krashId).toBeDefined();
    if (!krashId) return;

    putCorpIceOnServer(state, "rd", 590);
    putCorpIceOnServer(state, "rd", 589);
    putCorpCardOnTopOfRd(state, 596);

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
        sourceDefinition(state, action) === 589,
    );
    state = enterEncounterFromMovementWindow(state);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "pump_breaker" &&
        String(action.payload?.breakerId) === krashId,
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "pump_breaker" &&
        String(action.payload?.breakerId) === krashId,
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "pump_breaker" &&
        String(action.payload?.breakerId) === krashId,
    );
    expect(
      getPlayerView(state, "runner").own.rig?.find(
        (card) => card.instanceId === krashId,
      )?.strength,
    ).toBe(3);
    expect(
      collectActiveModifiers(state).some(
        (modifier) =>
          modifier.kind === "breaker_strength" &&
          modifier.target?.id === krashId,
      ),
    ).toBe(false);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        String(action.payload?.breakerId) === krashId &&
        action.payload?.subroutineIndex === 0,
    );
    state = continueRunThroughMovement(state);
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "rez_ice" &&
        sourceDefinition(state, action) === 590,
    );
    state = enterEncounterFromMovementWindow(state);

    expect(
      getPlayerView(state, "runner").own.rig?.find(
        (card) => card.instanceId === krashId,
      )?.strength,
    ).toBe(0);
    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "break_subroutine" &&
          String(action.payload?.breakerId) === krashId,
      ),
    ).toBe(false);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "pump_breaker" &&
        String(action.payload?.breakerId) === krashId,
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "pump_breaker" &&
        String(action.payload?.breakerId) === krashId,
    );
    expect(
      getPlayerView(state, "runner").own.rig?.find(
        (card) => card.instanceId === krashId,
      )?.strength,
    ).toBe(2);
    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "break_subroutine" &&
          String(action.payload?.breakerId) === krashId,
      ),
    ).toBe(true);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        String(action.payload?.breakerId) === krashId &&
        action.payload?.subroutineIndex === 0,
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        String(action.payload?.breakerId) === krashId &&
        action.payload?.subroutineIndex === 1,
    );
    state = continueRunThroughMovement(state);
    state = apply(state, "runner", (action) => action.type === "access_card");
    expect(
      getPlayerView(state, "runner").own.rig?.find(
        (card) => card.instanceId === krashId,
      )?.strength,
    ).toBe(0);
    expect(
      collectActiveModifiers(state).some(
        (modifier) =>
          modifier.kind === "breaker_strength" &&
          modifier.target?.id === krashId,
      ),
    ).toBe(false);
  });

  function p344MoveRunnerCardToGrip(
    state: GameState,
    definitionId: CardDefinitionId,
  ): CardInstanceId {
    if (
      Object.values(state.cardInstances).some(
        (card) => card.definitionId === definitionId,
      )
    )
      return moveRunnerCardToGrip(state, definitionId);
    const instanceId =
      `p344_${definitionId}_${Object.keys(state.cardInstances).length}` as CardInstanceId;
    state.cardInstances[instanceId] = {
      instanceId,
      definitionId,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "grip" },
      faceup: true,
      rezzed: true,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    state.runner.grip.unshift(instanceId);
    return instanceId;
  }

  function p344PutCorpIceOnServer(
    state: GameState,
    serverId: "hq" | "rd" | "archives" | `r${number}`,
    definitionId: CardDefinitionId,
  ): CardInstanceId {
    if (
      Object.values(state.cardInstances).some(
        (card) => card.definitionId === definitionId,
      )
    )
      return putCorpIceOnServer(state, serverId, definitionId);
    const server = state.corp.servers.find(
      (candidate) => candidate.id === serverId,
    );
    if (!server) throw new Error("Missing server");
    const instanceId =
      `p344_${definitionId}_${Object.keys(state.cardInstances).length}` as CardInstanceId;
    server.ice.push(instanceId);
    state.cardInstances[instanceId] = {
      instanceId,
      definitionId,
      owner: "corp",
      controller: "corp",
      zone: { side: "corp", zone: "serverIce", serverId },
      faceup: false,
      rezzed: false,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    return instanceId;
  }

  function p344EncounterState(
    seed: string,
    breakerDefinitionId: CardDefinitionId,
    iceDefinitionId: CardDefinitionId,
  ): { state: GameState; breakerId: CardInstanceId } {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed,
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 80;
    state.runner.clicks = 20;
    state.runner.memoryLimit = 20;
    state.corp.credits = 80;
    p344MoveRunnerCardToGrip(state, breakerDefinitionId);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === breakerDefinitionId,
    );
    const breakerId = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]?.definitionId === breakerDefinitionId,
    );
    if (!breakerId) throw new Error(`Missing breaker ${breakerDefinitionId}`);
    p344PutCorpIceOnServer(state, "rd", iceDefinitionId);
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
    return { state, breakerId };
  }

  function p344PumpUntilBreak(
    state: GameState,
    breakerId: CardInstanceId,
  ): GameState {
    let current = state;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const breakAction = getLegalActions(current, "runner").find(
        (action) =>
          action.type === "break_subroutine" &&
          String(action.payload?.breakerId) === breakerId &&
          action.payload?.subroutineIndex === 0,
      );
      if (breakAction) return current;
      const pumpAction = getLegalActions(current, "runner").find(
        (action) =>
          action.type === "pump_breaker" &&
          String(action.payload?.breakerId) === breakerId,
      );
      if (!pumpAction) return current;
      current = apply(
        current,
        "runner",
        (action) => action.actionId === pumpAction.actionId,
      );
    }
    return current;
  }

  it("runs P3.44 simple icebreaker break and pump matchers without duplicate actions", () => {
    const specs = [
      ["Krash", 251, 590, 2, true],
      [
        "Codecracker",
        226,
        590,
        0,
        true,
      ],
      [
        "Cyfermaster",
        228,
        590,
        2,
        true,
      ],
      ["Raffles", 264, 590, 1, true],
      ["Tinweasel", 282, 590, 0, false],
      [
        "Wizard's Book",
        285,
        590,
        0,
        true,
      ],
      ["Dwarf", 233, 449, 1, true],
      ["Worm", 286, 449, 0, true],
      ["Black Dahlia", 218, 601, 2, true],
      ["Codeslinger", 227, 601, 1, false],
      ["Loony Goon", 252, 601, 1, true],
      ["Raptor", 266, 601, 2, true],
      ["Shaka", 272, 601, 1, true],
      ["Wild Card", 284, 601, 0, true],
      ["Flak", 239, 436, 1, true],
      [
        "Dogcatcher",
        230,
        455,
        1,
        true,
      ],
      ["Reflector", 267, 483, 0, false],
      ["Replicator", 268, 433, 0, true],
    ] as const;

    for (const [
      label,
      breakerDefinitionId,
      iceDefinitionId,
      expectedCost,
      hasPump,
    ] of specs) {
      const { state: initialEncounter, breakerId } = p344EncounterState(
        `p344-${label}`,
        breakerDefinitionId,
        iceDefinitionId,
      );
      let state = p344PumpUntilBreak(initialEncounter, breakerId);
      expect(
        getLegalActions(initialEncounter, "runner").some(
          (action) =>
            action.type === "pump_breaker" &&
            String(action.payload?.breakerId) === breakerId,
        ),
        label,
      ).toBe(hasPump);
      const breakActions = getLegalActions(state, "runner").filter(
        (action) =>
          action.type === "break_subroutine" &&
          String(action.payload?.breakerId) === breakerId &&
          action.payload?.subroutineIndex === 0,
      );
      expect(breakActions, label).toHaveLength(1);
      expect(breakActions[0]?.costs[0]?.credits, label).toBe(expectedCost);
      const beforeBreak = structuredClone(state);
      const replayStart = state.eventLog.length;
      state = apply(
        state,
        "runner",
        (action) => action.actionId === breakActions[0]?.actionId,
      );
      expect(state.run?.brokenSubroutineIndexes, label).toContain(0);
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        actionType: "break_subroutine",
        cardDefinitionId: breakerDefinitionId,
      });
      expect(
        JSON.stringify(state.eventLog.at(-1)?.publicPayload),
        label,
      ).not.toMatch(/"privatePayload"|"cardInstances"|"grip"|"hq"|"rd"/);
      const replay = replayEvents(
        beforeBreak,
        state.eventLog.slice(replayStart),
      );
      expect(replay.ok, label).toBe(true);
      expect(hashState(replay.state), label).toBe(hashState(state));
    }
  });

  it("keeps P3.44 negative matchers and killer restricted credits scoped", () => {
    let dogcatcher = p344EncounterState(
      "p344-dogcatcher-negative",
      230,
      601,
    ).state;
    dogcatcher = p344PumpUntilBreak(
      dogcatcher,
      dogcatcher.runner.rig.programs.find(
        (id) =>
          dogcatcher.cardInstances[id]?.definitionId ===
          230,
      )!,
    );
    expect(
      getLegalActions(dogcatcher, "runner").some(
        (action) =>
          action.type === "break_subroutine" &&
          sourceDefinition(dogcatcher, action) === 230,
      ),
    ).toBe(false);

    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p344-killer-restricted-credits",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 40;
    state.runner.clicks = 10;
    state.runner.memoryLimit = 10;
    state.corp.credits = 20;
    p344MoveRunnerCardToGrip(state, 359);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 359,
    );
    const zz22Id = state.runner.rig.hardware.find(
      (id) =>
        state.cardInstances[id]?.definitionId === 359,
    );
    expect(zz22Id).toBeDefined();
    p344MoveRunnerCardToGrip(state, 218);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 218,
    );
    state.runner.credits = 0;
    p344PutCorpIceOnServer(state, "rd", 601);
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
        sourceDefinition(state, action) === 601,
    );
    const breakAction = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        sourceDefinition(state, action) === 218,
    );
    expect(breakAction.costs[0]?.credits).toBe(2);
    state = apply(
      state,
      "runner",
      (action) => action.actionId === breakAction.actionId,
    );
    expect(zz22Id && cardCounterAmount(state, zz22Id, "bit")).toBe(0);
    expect(state.runner.credits).toBe(0);
  });

  it("runs P3.45 Dropp, Japanese Water Torture and Snowball specials from CardImplementation", () => {
    let droppPump = p344EncounterState(
      "p345-dropp-pump",
      231,
      590,
    ).state;
    const droppPumpAction = mustAction(
      droppPump,
      "runner",
      (action) =>
        action.type === "pump_breaker" &&
        sourceDefinition(droppPump, action) === 231,
    );
    droppPump = apply(
      droppPump,
      "runner",
      (action) => action.actionId === droppPumpAction.actionId,
    );
    expect(droppPump.run?.phase).toBe("encounter_ice");
    expect(droppPump.timingPoint).toBe("run.encounter_ice");

    let japanese = p344EncounterState(
      "p345-japanese-variable-pump",
      249,
      449,
    ).state;
    japanese.runner.credits = 3;
    const japanesePump = mustAction(
      japanese,
      "runner",
      (action) =>
        action.type === "pump_breaker" &&
        sourceDefinition(japanese, action) ===
          249 &&
        action.costs[0]?.credits === 3,
    );
    const japaneseId = String(japanesePump.payload?.breakerId);
    japanese = apply(
      japanese,
      "runner",
      (action) => action.actionId === japanesePump.actionId,
    );
    expect(japanese.cardInstances[japaneseId]?.strengthModifier).toBe(3);
    expect(japanese.runnerTurnFlags?.forgoNextActionsPending).toBe(3);

    let snowball = p344EncounterState(
      "p345-snowball-run-strength",
      278,
      601,
    ).state;
    const snowballId = snowball.runner.rig.programs.find(
      (id) =>
        snowball.cardInstances[id]?.definitionId === 278,
    );
    expect(snowballId).toBeDefined();
    snowball = p344PumpUntilBreak(snowball, snowballId!);
    const snowballBreak = mustAction(
      snowball,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        String(action.payload?.breakerId) === snowballId,
    );
    snowball = apply(
      snowball,
      "runner",
      (action) => action.actionId === snowballBreak.actionId,
    );
    expect(
      snowball.run?.breakerState?.brokenSubroutineCountByBreakerInstanceId[
        snowballId!
      ],
    ).toBe(1);
    expect(
      snowball.run?.breakerState?.strengthModifiersByBreakerInstanceId[
        snowballId!
      ],
    ).toEqual([
      { amount: 1, duration: "current_run", source: "successful_break" },
    ]);
  });

  it("applies Crash Everett draw replacement with private trash or stack-top choice", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p361-crash-draw",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          id: "p361_crash_runner",
          name: "P3.61 Crash Runner",
          side: "runner",
          identity: 587,
          cards: [
            { id: 369, quantity: 1 },
            { id: 595, quantity: 10 },
            { id: 588, quantity: 6 },
          ],
        },
        corpDeck: MECHANIC_SMOKE_DECKS.traceTags.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 10;
    state.runner.clicks = 4;
    const crashId = moveRunnerCardToGrip(
      state,
      369,
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" && action.payload?.cardId === crashId,
    );
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const drawActionId = mustAction(
      state,
      "runner",
      (action) => action.type === "draw_card",
    ).actionId;

    state = apply(state, "runner", (action) => action.type === "draw_card");
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "draw_card",
      drawnCount: 2,
      crashEverettChoiceOpened: true,
      drawReplacementExtraDrawn: 1,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"grip"|"stack"|"cardInstances"|"privatePayload"|simple_/,
    );
    expect(state.pendingChoice?.side).toBe("runner");
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    expect(state.pendingChoice?.options).toHaveLength(4);
    expect(state.pendingChoice?.continuation).toMatchObject({
      family: "runner_hidden_draw_keep_or_top_replacement",
      originActionId: drawActionId,
      sourceCardInstanceId: crashId,
      sourceCardDefinitionId: 369,
      createdAtStateVersion: state.stateVersion,
    });
    const privateChoice = getPlayerView(state, "runner").pendingChoice;
    expect(privateChoice?.options).toHaveLength(4);
    expect(
      privateChoice?.options.every(
        (option) => option.card?.known && option.card.definitionId,
      ),
    ).toBe(true);

    const topOption = state.pendingChoice?.options.find((option) =>
      option.id.startsWith("top_"),
    );
    const topCardId = String(topOption?.value ?? "").split(":")[0];
    state = applyChoice(state, "runner", topOption?.id ?? "");
    expect(state.runner.stack[0]).toBe(topCardId);
    expect(state.runner.grip).not.toContain(topCardId);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      crashEverettDisposition: "top",
      returnedToStackTop: true,
    });
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));

    let trashState = structuredClone(initial);
    trashState = apply(
      trashState,
      "runner",
      (action) => action.type === "draw_card",
    );
    const trashOption = trashState.pendingChoice?.options.find((option) =>
      option.id.startsWith("trash_"),
    );
    const trashCardId = String(trashOption?.value ?? "").split(":")[0];
    trashState = applyChoice(trashState, "runner", trashOption?.id ?? "");
    expect(trashState.runner.heap).toContain(trashCardId);
    expect(trashState.runner.grip).not.toContain(trashCardId);
  });

  it("grants Wilson's run-only action and marks the resulting run spending cap", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p361-wilson-run-action",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          id: "p361_wilson_runner",
          name: "P3.61 Wilson Runner",
          side: "runner",
          identity: 587,
          cards: [
            { id: 399, quantity: 1 },
            { id: 595, quantity: 10 },
            { id: 588, quantity: 6 },
          ],
        },
        corpDeck: MECHANIC_SMOKE_DECKS.traceTags.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 10;
    state.runner.clicks = 1;
    const wilsonId = moveRunnerCardToGrip(
      state,
      399,
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" && action.payload?.cardId === wilsonId,
    );
    expect(state.runner.clicks).toBe(0);
    const actionsAfterInstall = getLegalActions(state, "runner");
    expect(
      actionsAfterInstall.some(
        (action) =>
          action.type === "trigger_ability" &&
          action.payload?.runnerAbility === "gain_run_only_action",
      ),
    ).toBe(false);
    expect(
      actionsAfterInstall.some((action) => action.type === "end_turn"),
    ).toBe(true);
    const rdRunOnlyAction = actionsAfterInstall.find(
      (action) =>
        action.type === "start_run" &&
        action.payload?.runOnlyAction === true &&
        action.payload?.serverId === "rd",
    );
    expect(rdRunOnlyAction?.label).toBe(
      "Wilson, Weeflerunner Apprentice: Run auf R&D",
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" &&
        action.payload?.runOnlyAction === true &&
        action.payload?.serverId === "rd",
    );
    expect(state.runner.clicks).toBe(0);
    expect(state.runnerTurnFlags?.runOnlyActionUsedSourceIdsThisTurn).toContain(
      wilsonId,
    );
    expect(state.run?.runActionSpendingCap).toMatchObject({
      limit: 3,
      spent: 0,
    });
  });

  it("offers Wilson after all normal Runner actions have been spent with Wilson unused", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p361-wilson-after-fourth-normal-action",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          id: "p361_wilson_saved_action_runner",
          name: "P3.61 Wilson Saved Action Runner",
          side: "runner",
          identity: 587,
          cards: [
            { id: 399, quantity: 1 },
            { id: 595, quantity: 10 },
            { id: 588, quantity: 6 },
          ],
        },
        corpDeck: MECHANIC_SMOKE_DECKS.traceTags.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 10;
    installRunnerResourceForTest(
      state,
      399,
    );
    state.runner.clicks = 4;

    for (let spentClick = 0; spentClick < 4; spentClick += 1) {
      state = apply(state, "runner", (action) => action.type === "gain_credit");
    }

    expect(state.runner.clicks).toBe(0);
    const actionsAfterNormalClicks = getLegalActions(state, "runner");
    expect(
      actionsAfterNormalClicks.some(
        (action) =>
          action.type === "trigger_ability" &&
          action.payload?.runnerAbility === "gain_run_only_action",
      ),
    ).toBe(false);
    expect(
      actionsAfterNormalClicks.some((action) => action.type === "gain_credit"),
    ).toBe(false);
    expect(
      actionsAfterNormalClicks.some((action) => action.type === "end_turn"),
    ).toBe(true);
    expect(
      actionsAfterNormalClicks.some(
        (action) =>
          action.type === "start_run" &&
          action.payload?.runOnlyAction === true &&
          action.payload?.serverId === "hq",
      ),
    ).toBe(true);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" &&
        action.payload?.runOnlyAction === true &&
        action.payload?.serverId === "hq",
    );
    expect(state.runner.clicks).toBe(0);
    expect(state.run?.runActionSpendingCap).toMatchObject({
      limit: 3,
      spent: 0,
    });
  });

  it("starts Wilson's chosen run immediately without spending a normal Runner action", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p361-wilson-immediate-run",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          id: "p361_wilson_immediate_runner",
          name: "P3.61 Wilson Immediate Runner",
          side: "runner",
          identity: 587,
          cards: [
            { id: 399, quantity: 1 },
            { id: 595, quantity: 10 },
            { id: 588, quantity: 6 },
          ],
        },
        corpDeck: MECHANIC_SMOKE_DECKS.traceTags.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 10;
    const wilsonId = installRunnerResourceForTest(
      state,
      399,
    );
    state.runner.clicks = 4;

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" &&
        action.payload?.runOnlyAction === true &&
        action.payload?.serverId === "hq",
    );

    expect(state.runner.clicks).toBe(4);
    expect(state.runnerTurnFlags?.runOnlyActionUsedSourceIdsThisTurn).toContain(
      wilsonId,
    );
    expect(state.run?.runActionSpendingCap).toMatchObject({
      limit: 3,
      spent: 0,
    });
  });

  it("resolves P3.60 Karl de Veres successful-run credits and Nevinyrral start-turn actions from CardImplementation", () => {
    let karlState = toRunnerTurn(
      createGameAfterSetup({
        seed: "p360-karl-run-credit",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
          id: "p360_karl_runner",
          name: "P3.60 Karl Runner",
          cards: [
            { id: 378, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards.filter(
              (card) => card.id !== 378,
            ),
          ],
        },
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    karlState.runner.credits = 10;
    installRunnerResourceForTest(
      karlState,
      378,
    );
    const creditsBeforeRun = karlState.runner.credits;
    karlState = apply(
      karlState,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    expect(karlState.runner.credits).toBe(creditsBeforeRun);
    karlState = apply(
      karlState,
      "runner",
      (action) => action.type === "access_card",
    );
    if (
      getLegalActions(karlState, "runner").some(
        (action) => action.type === "decline_trash",
      )
    )
      karlState = apply(
        karlState,
        "runner",
        (action) => action.type === "decline_trash",
      );
    while (
      karlState.run &&
      getLegalActions(karlState, "runner").some(
        (action) => action.type === "continue_run",
      )
    )
      karlState = apply(
        karlState,
        "runner",
        (action) => action.type === "continue_run",
      );
    expect(karlState.run).toBeUndefined();
    expect(karlState.runner.credits).toBe(creditsBeforeRun + 1);
    expect(karlState.eventLog.at(-1)?.publicPayload).toMatchObject({
      runnerCreditsAfter: karlState.runner.credits,
      resolvedEffects: expect.arrayContaining([
        expect.objectContaining({
          kind: "gain_credits",
          reason: "successful_run_end_credit_resource",
          visibility: "public",
          side: "runner",
          sourceDefinitionId: 378,
          amount: 1,
        }),
      ]),
    });

    let nevinyrralState = apply(
      createGameAfterSetup({
        seed: "p360-nevinyrral-start-action",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    const nevinyrralId = putCorpRootInRemote(
      nevinyrralState,
      543,
    );
    nevinyrralState.cardInstances[nevinyrralId] = {
      ...nevinyrralState.cardInstances[nevinyrralId]!,
      faceup: true,
      rezzed: true,
    };
    nevinyrralState = toRunnerTurnFromCorpMain(nevinyrralState);
    nevinyrralState = apply(
      nevinyrralState,
      "runner",
      (action) => action.type === "end_turn",
    );
    expect(nevinyrralState.corp.clicks).toBe(4);
  });

  it("resolves P3.59 Field Reporter and Preying Mantis runner-turn windows", () => {
    const p359FieldPreyingRunnerCards =
      MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards.filter(
        (card) =>
          card.id !== 374 &&
          card.id !== 383,
      );
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p359-field-preying",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
          id: "p359_field_preying_runner",
          name: "P3.59 Field/Preying Runner",
          cards: [
            { id: 374, quantity: 1 },
            { id: 383, quantity: 2 },
            ...p359FieldPreyingRunnerCards,
          ],
        },
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.runAccess.corp,
          id: "p359_i_spy_corp",
          name: "P3.59 I Spy Corp",
          cards: [
            { id: 589, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.runAccess.corp.cards,
          ],
        },
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 10;
    state.corp.credits = 10;
    installRunnerResourceForTest(
      state,
      374,
    );
    const mantisId = installRunnerResourceForTest(
      state,
      383,
    );
    const secondMantisId = Object.entries(state.cardInstances).find(
      ([id, card]) =>
        id !== mantisId && card.definitionId === 383,
    )?.[0] as CardInstanceId | undefined;
    if (!secondMantisId) throw new Error("Second Preying Mantis missing");
    removeEverywhere(state, secondMantisId);
    state.runner.rig.resources.push(secondMantisId);
    state.cardInstances[secondMantisId] = {
      ...state.cardInstances[secondMantisId]!,
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    };
    putCorpIceOnServer(state, "rd", 589);

    const clicksBefore = state.runner.clicks;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "trigger_ability" &&
        action.payload?.runnerUtilityAbility ===
          "optional_extra_action_with_delayed_damage" &&
        action.payload?.cardId === mantisId,
    );
    expect(state.runner.clicks).toBe(clicksBefore + 1);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "trigger_ability" &&
        action.payload?.runnerUtilityAbility ===
          "optional_extra_action_with_delayed_damage" &&
        action.payload?.cardId === secondMantisId,
    );
    expect(state.runner.clicks).toBe(clicksBefore + 2);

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
        sourceDefinition(state, action) === 589,
    );
    state = apply(state, "runner", (action) => action.type === "continue_run");
    expect(state.timingPoint).toBe("runner_action.main");

    const creditsBeforeEnd = state.runner.credits;
    const coreBeforeEnd = state.runner.coreDamage;
    state = apply(state, "runner", (action) => action.type === "end_turn");
    expect(state.runner.credits).toBe(creditsBeforeEnd + 1);
    expect(state.runner.coreDamage).toBe(coreBeforeEnd + 2);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      gainedCredits: 1,
      corpRezzedIceThisTurnCount: 1,
      damageType: "core",
      damageAmount: 2,
      resolvedEffects: [
        { kind: "gain_credits", side: "runner", amount: 1, sourceDefinitionId: 374,
          rezzedIcePayout: { sourceCount: 1, iceCount: 1 } },
        { kind: "damage", sourceDefinitionId: 383 },
        { kind: "damage", sourceDefinitionId: 383 },
      ],
    });
    expect(
      state.eventLog
        .at(-1)
        ?.publicPayload.resolvedEffects?.filter(
          (effect) =>
            effect.kind === "damage" && effect.reason === "end_of_turn",
        ),
    ).toHaveLength(2);
  });

  it("resolves P3.59 I Spy fort counters and Corp removal", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p359-i-spy",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.runAccess.runner,
          id: "p359_i_spy_runner",
          name: "P3.59 I Spy Runner",
          cards: [
            { id: 244, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.runAccess.runner.cards.filter(
              (card) => card.id !== 244,
            ),
          ],
        },
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.runAccess.corp,
          id: "p359_i_spy_corp",
          name: "P3.59 I Spy Corp",
          cards: [
            { id: 589, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.runAccess.corp.cards.filter(
              (card) => card.id !== 589,
            ),
          ],
        },
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 10;
    state.corp.credits = 10;
    const iSpyId = installRunnerProgramForTest(state, 244);
    const rootId = putCorpRootInRemote(state, 594);
    const iceId = putCorpIceOnServer(state, "r1", 589);

    state.phase = "run";
    state.timingPoint = "access.resolve_card";
    state.activeSide = "runner";
    state.run = {
      runId: 811657,
      attackedServerId: "r1",
      phase: "access",
      position: { kind: "server", serverId: "r1" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
    };
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "trigger_ability" &&
        action.payload?.runnerUtilityAbility ===
          "successful_run_fort_counter_expose" &&
        action.payload?.cardId === iSpyId,
    );
    expect(state.spyCountersByServer?.r1).toBe(1);
    expect(state.runner.heap).toContain(iSpyId);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      addedCounterAmount: 1,
      counterType: "spy",
      exposureThreshold: 1,
      exposureActive: true,
      counterMutations: [
        expect.objectContaining({
          operation: "add",
          scope: { kind: "server", serverId: "r1" },
          before: 0,
          amount: 1,
          after: 1,
        }),
      ],
    });
    const iceRef = state.cardInstances[iceId]?.publicInstallation;
    const rootRef = state.cardInstances[rootId]?.publicInstallation;
    expect(iceRef).toMatch(/^installed-position-v2:\d+$/);
    expect(rootRef).toMatch(/^installed-position-v2:\d+$/);
    expect(iceRef).not.toBe(rootRef);
    const runnerSpyView = getPlayerView(state, "runner");
    expect(JSON.stringify(runnerSpyView)).not.toContain(`"${iceId}"`);
    expect(JSON.stringify(runnerSpyView)).not.toContain(`"${rootId}"`);
    const ownerServer = getPlayerView(state, "corp").servers.find(
      (server) => server.id === "r1",
    );
    expect(ownerServer?.ice[0]?.instanceId).toBe(iceId);
    expect(ownerServer?.root[0]?.instanceId).toBe(rootId);
    const runnerSpyServerView = runnerSpyView.servers.find(
      (server) => server.id === "r1",
    );
    expect(runnerSpyServerView?.counterDisplays).toContainEqual({
      id: "spy",
      amount: 1,
      displayKind: "generic_counter",
      label: "Spy-Counter",
      ariaLabel: "1 Spy-Counter auf diesem Server",
      counterType: "spy",
      usageHint: "status_marker",
    });
    expect(
      runnerSpyServerView?.ice.find((card) => card.instanceId === iceRef),
    ).toMatchObject({
      known: true,
      rezzed: false,
      title: "Simple Barrier ICE",
      definitionId: 589,
    });
    expect(
      runnerSpyServerView?.root.find((card) => card.instanceId === rootRef),
    ).toMatchObject({
      known: true,
      rezzed: false,
      title: "Simple Economy Asset",
      definitionId: 594,
    });

    state = apply(state, "runner", (action) => action.type === "access_card");
    state = apply(state, "runner", (action) => action.type === "decline_trash");
    state = toCorpTurnFromRunnerMain(state);
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "trigger_ability" &&
        action.payload?.corpAbility === "remove_spy_counter" &&
        action.payload?.serverId === "r1",
    );
    expect(state.spyCountersByServer?.r1).toBe(0);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      counterMutations: [
        expect.objectContaining({
          operation: "remove",
          counterType: "spy",
          scope: { kind: "server", serverId: "r1" },
          before: 1,
          amount: 1,
          after: 0,
        }),
      ],
      publicVisibilityTransitions: [
        {
          kind: "counter_threshold_identity_visibility_ended",
          counterType: "spy",
          scope: { kind: "server", serverId: "r1" },
          activeAtOrAbove: 1,
          before: 1,
          after: 0,
          cards: [
            {
              definitionId: 589,
              serverId: "r1",
              area: "ice",
              positionKey: "ice:0",
            },
            {
              definitionId: 594,
              serverId: "r1",
              area: "root",
              positionKey: "root:0",
            },
          ],
        },
      ],
    });
    const runnerAfterRemovalServerView = getPlayerView(
      state,
      "runner",
    ).servers.find((server) => server.id === "r1");
    expect(runnerAfterRemovalServerView?.counterDisplays).toBeUndefined();
    const fortAfter = state.corp.servers.find((server) => server.id === "r1");
    expect(fortAfter?.ice[0]).toBe(iceId);
    expect(fortAfter?.root[0]).toBe(rootId);
    expect(state.cardInstances[iceId]?.publicInstallation).toBe(iceRef);
    expect(state.cardInstances[rootId]?.publicInstallation).toBe(rootRef);
    const hiddenIce = runnerAfterRemovalServerView?.ice.find((card) => card.instanceId === "hr1.i0");
    const hiddenRoot = runnerAfterRemovalServerView?.root.find((card) => card.instanceId === "hr1.r0");
    expect(hiddenIce?.definitionId).toBeUndefined();
    expect(hiddenRoot?.definitionId).toBeUndefined();
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(`"${iceId}"`);
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(`"${rootId}"`);
    expect(
      runnerAfterRemovalServerView?.ice.find(
        (card) => card.instanceId === "hr1.i0",
      ),
    ).toMatchObject({
      known: false,
      rezzed: false,
    });
    expect(
      runnerAfterRemovalServerView?.root.find(
        (card) => card.instanceId === "hr1.r0",
      ),
    ).toMatchObject({
      known: false,
      rezzed: false,
    });
  });

  it("rolls Quest for Cattekin at Runner start through replay-safe random", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p359-quest-start-turn",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
          id: "p359_quest_runner",
          name: "P3.59 Quest Runner",
          cards: [
            { id: 384, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards.filter(
              (card) => card.id !== 384,
            ),
          ],
        },
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    installRunnerResourceForTest(state, 384);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const randomBefore = state.randomDrawRecords.length;

    state = apply(state, "runner", (action) => action.type === "end_turn");
    state = toRunnerTurn(state);

    expect(state.randomDrawRecords.length).toBeGreaterThan(randomBefore);
    expect(
      state.randomDrawRecords.some((record) =>
        record.purpose[0] === RandomPurposeCode.RunnerStartEffectDie &&
        record.purpose[1] === 384,
      ),
    ).toBe(true);
    expect(
      state.eventLog
        .slice(replayStart)
        .flatMap((event) => event.publicPayload.resolvedEffects ?? [])
        .some(
          (effect) =>
            (effect as { sourceDefinitionId?: number }).sourceDefinitionId ===
            384,
        ),
    ).toBe(true);
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });

  it("records Quest for Cattekin start-turn outcomes for no-op, damage and permanent action rolls", () => {
    function resolveQuestStartForRoll(targetRoll: number | number[]): {
      state: GameState;
      effect: Record<string, unknown>;
      questId: CardInstanceId;
      randomBefore: number;
    } {
      const targetRolls = Array.isArray(targetRoll) ? targetRoll : [targetRoll];
      for (let seedIndex = 0; seedIndex < 120; seedIndex += 1) {
        let state = toRunnerTurn(
          createGameAfterSetup({
            seed: `p359-quest-outcome-${targetRoll}-${seedIndex}`,
            baseline: CURRENT_RULES_BASELINE,
            runnerDeck: {
              ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
              id: `p359_quest_runner_${targetRoll}_${seedIndex}`,
              name: "P3.59 Quest Runner",
              cards: [
                { id: 384, quantity: 1 },
                ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards.filter(
                  (card) => card.id !== 384,
                ),
              ],
            },
            corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
            agendaPointsToWin: 7,
          }),
        );
        const questId = installRunnerResourceForTest(
          state,
          384,
        );
        const randomBefore = state.randomDrawRecords.length;
        const replayStart = state.eventLog.length;
        state = apply(state, "runner", (action) => action.type === "end_turn");
        state = toRunnerTurn(state);
        const effect = state.eventLog
          .slice(replayStart)
          .flatMap((event) => event.publicPayload.resolvedEffects ?? [])
          .find(
            (candidate) =>
              candidate.sourceDefinitionId === 384 &&
              candidate.reason === "start_of_turn" &&
              candidate.randomEffectOutcome !== undefined,
          ) as Record<string, unknown> | undefined;
        if (effect && targetRolls.includes(Number(effect.dieRoll)))
          return { state, effect, questId, randomBefore };
      }
      throw new Error(
        `No Quest for Cattekin seed produced roll ${targetRolls.join(", ")}`,
      );
    }

    const noOp = resolveQuestStartForRoll([3, 4, 5]);
    expect(noOp.state.randomDrawRecords.length).toBe(noOp.randomBefore + 1);
    expect(noOp.effect.randomEffectOutcome).toBe("no_effect");
    expect(noOp.state.runner.rig.resources).toContain(noOp.questId);
    expect(noOp.state.runner.clicks).toBe(4);

    const coreDamage = resolveQuestStartForRoll(1);
    expect(coreDamage.effect.randomEffectOutcome).toBe("core_damage");
    expect(coreDamage.effect.damageCannotBePrevented).toBe(true);
    expect(coreDamage.effect.damageType).toBe("core");
    expect(coreDamage.effect.coreDamageAfter).toBeGreaterThanOrEqual(1);

    const netDamage = resolveQuestStartForRoll(2);
    expect(netDamage.effect.randomEffectOutcome).toBe("net_damage");
    expect(netDamage.effect.damageCannotBePrevented).toBe(true);
    expect(netDamage.effect.damageType).toBe("net");
    expect(netDamage.effect.cardsTrashed).toBeGreaterThanOrEqual(1);

    const permanentAction = resolveQuestStartForRoll(6);
    expect(permanentAction.effect.randomEffectOutcome).toBe("permanent_action");
    expect(permanentAction.effect.sourceTrashed).toBe(true);
    expect(permanentAction.state.runner.rig.resources).not.toContain(
      permanentAction.questId,
    );
    expect(permanentAction.state.runner.heap).toContain(
      permanentAction.questId,
    );
    expect(permanentAction.state.runner.clicks).toBe(5);
    expect(
      permanentAction.state.runnerTurnFlags?.persistentModifiers,
    ).toContainEqual({
      sourceCardInstanceId: permanentAction.questId,
      sourceDefinitionId: 384,
      kind: "runner_extra_actions_per_turn",
      amount: 1,
    });
    const randomAfterFirstQuest =
      permanentAction.state.randomDrawRecords.length;
    let nextTurn = apply(
      permanentAction.state,
      "runner",
      (action) => action.type === "end_turn",
    );
    nextTurn = toRunnerTurn(nextTurn);
    expect(nextTurn.runner.clicks).toBe(5);
    expect(nextTurn.randomDrawRecords.length).toBe(randomAfterFirstQuest);
  });

  it.each([{ runLockActionsPending: 3 }, { runnerRunLockCreditCost: 2 }])(
    "withholds Social Engineering while a run-start lock remains: %j",
    (lock) => {
      const state = toRunnerTurn(
        createGameAfterSetup({
          seed: "pairing-422-social-run-lock",
          runnerDeck: MECHANIC_SMOKE_DECKS.runAccess.runner,
          corpDeck: MECHANIC_SMOKE_DECKS.runAccess.corp,
          agendaPointsToWin: 7,
        }),
      );
      state.runner.credits = 12;
      const eventId = moveRunnerCardToGrip(
        state,
        323,
      );
      const unlockedAction = getLegalActions(state, "runner").find(
        (action) =>
          action.type === "play_event" && action.payload?.cardId === eventId,
      )!;
      expect(unlockedAction).toBeDefined();
      expect(state.runnerTurnFlags).toBeDefined();
      Object.assign(state.runnerTurnFlags!, lock);
      expect(
        getLegalActions(state, "runner").some(
          (action) =>
            action.type === "play_event" && action.payload?.cardId === eventId,
        ),
      ).toBe(false);
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: unlockedAction.actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "pairing-422-locked-social",
      });
      expect(result.ok).toBe(false);
      expect(state.runner.grip).toContain(eventId);
      expect(state.runner.credits).toBe(12);
      expect(state.pendingChoice).toBeUndefined();
    },
  );

  it("resolves Social Engineering secret guess, rez window and one encounter auto-pass", () => {
    const socialRunnerDeck = MECHANIC_SMOKE_DECKS.runAccess.runner;
    const socialCorpDeck = {
      ...MECHANIC_SMOKE_DECKS.runAccess.corp,
      id: "p358_social_engineering_corp",
      name: "P3.58 Social Engineering Corp",
      cards: [
        { id: 589, quantity: 2 },
        ...MECHANIC_SMOKE_DECKS.runAccess.corp.cards.filter(
          (card) => card.id !== 589,
        ),
      ],
    };
    let correct = toRunnerTurn(
      createGameAfterSetup({
        seed: "p358-social-correct",
        runnerDeck: socialRunnerDeck,
        corpDeck: socialCorpDeck,
        agendaPointsToWin: 7,
      }),
    );
    correct.runner.credits = 5;
    const correctEventId = moveRunnerCardToGrip(
      correct,
      323,
    );
    correct.runner.credits = 2;
    expect(
      getLegalActions(correct, "runner").some(
        (action) =>
          action.type === "play_event" &&
          action.payload?.cardId === correctEventId,
      ),
    ).toBe(false);
    correct.runner.credits = 3;
    const exactThresholdAction = getLegalActions(correct, "runner").find(
      (action) =>
        action.type === "play_event" &&
        action.payload?.cardId === correctEventId,
    );
    expect(exactThresholdAction).toBeDefined();
    const exactThresholdResult = applyAction(structuredClone(correct), {
      matchId: correct.matchId,
      side: "runner",
      actionId: exactThresholdAction?.actionId ?? "",
      clientKnownStateVersion: correct.stateVersion,
      idempotencyKey: "p358-social-exact-threshold",
    });
    expect(exactThresholdResult.ok).toBe(true);
    if (exactThresholdResult.ok) {
      expect(exactThresholdResult.state.runner.credits).toBe(2);
      expect(exactThresholdResult.state.pendingChoice?.source).toContain(
        "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide",
      );
    }
    correct.runner.credits = 5;
    correct = apply(
      correct,
      "runner",
      (action) =>
        action.type === "play_event" &&
        action.payload?.cardId === correctEventId,
    );
    expect(correct.pendingChoice?.source).toContain(
      "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide",
    );
    expect(getPlayerView(correct, "corp").pendingChoice).toBeUndefined();
    correct = applyChoice(correct, "runner", "hide_3");
    expect(correct.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 323,
      hiddenZoneBarrier: true,
    });
    expect(correct.pendingChoice?.source).toContain(
      "hidden_zone.secret_spend_guess_then_targeted_bypass_run.guess",
    );
    correct = applyChoice(correct, "corp", "guess_3");
    expect(correct.runner.credits).toBe(1);
    expect(correct.pendingChoice).toBeUndefined();
    expect(correct.activeSide).toBe("runner");
    expect(
      getLegalActions(correct, "runner").some(
        (action) => action.type === "end_turn",
      ),
    ).toBe(true);
    expect(getLegalActions(correct, "corp")).toHaveLength(0);
    expect(correct.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 323,
      hiddenZoneBarrier: true,
      amounts: expect.objectContaining({
        secretHiddenAmountRevealed: 3,
        secretGuessAmount: 3,
      }),
      targets: expect.objectContaining({
        secretSpendGuessRunGuessCorrect: true,
      }),
    });

    let wrong = toRunnerTurn(
      createGameAfterSetup({
        seed: "p358-social-wrong",
        runnerDeck: socialRunnerDeck,
        corpDeck: socialCorpDeck,
        agendaPointsToWin: 7,
      }),
    );
    wrong.runner.credits = 5;
    const wrongEventId = moveRunnerCardToGrip(
      wrong,
      323,
    );
    const iceId = putCorpIceOnServer(wrong, "rd", 589);
    wrong.cardInstances[iceId] = {
      ...wrong.cardInstances[iceId]!,
      faceup: false,
      rezzed: false,
    };
    wrong = apply(
      wrong,
      "runner",
      (action) =>
        action.type === "play_event" && action.payload?.cardId === wrongEventId,
    );
    wrong = applyChoice(wrong, "runner", "hide_3");
    wrong = applyChoice(wrong, "corp", "guess_2");
    expect(wrong.pendingChoice?.source).toContain(
      "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target",
    );
    const corpBeforeTarget = getPlayerView(wrong, "corp");
    expect(corpBeforeTarget.pendingChoice).toBeUndefined();
    expect(corpBeforeTarget.run?.pendingAutoPassIceId).toBeUndefined();
    wrong = applyChoice(wrong, "runner", "ice_rd.0");
    expect(wrong.timingPoint).toBe("run.approach_ice");
    expect(wrong.activeSide).toBe("corp");
    expect(wrong.run).toMatchObject({
      phase: "approach_ice",
      approachedIceId: iceId,
      secretSpendGuessRunAutoPassIceId: iceId,
    });
    expect(getPlayerView(wrong, "runner").run?.pendingAutoPassIceId).toBe(
      "hrd.i0",
    );
    expect(getPlayerView(wrong, "corp").run?.pendingAutoPassIceId).toBe(iceId);
    expect(
      getLegalActions(wrong, "corp").some(
        (action) => action.type === "rez_ice" && action.source === iceId,
      ),
    ).toBe(true);
    expect(wrong.run?.position).toMatchObject({
      kind: "ice",
      serverId: "rd",
    });
    expect(wrong.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 323,
      secretSpendGuessRun: true,
      hiddenZoneBarrier: true,
      targets: expect.objectContaining({
        secretSpendGuessRunGuessCorrect: false,
        autoPassChosenIce: true,
      }),
    });
    expect(serializedDefinitionReferences(JSON.stringify(wrong.eventLog.at(-1)?.publicPayload))).not.toContain(
      589,
    );
    wrong = apply(
      wrong,
      "corp",
      (action) => action.type === "rez_ice" && action.source === iceId,
    );
    expect(wrong.cardInstances[iceId]?.rezzed).toBe(true);
    expect(wrong.run?.secretSpendGuessRunAutoPassIceId).toBeUndefined();
    expect(wrong.run?.position).toMatchObject({
      kind: "server",
      serverId: "rd",
    });
    expect(wrong.eventLog.at(-1)?.publicPayload).toMatchObject({
      targetCardDefinitionId: 589,
    });
  });

  it("loads Pocket Virtual Reality temporary encounter trace credits for its printed traces", () => {
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.traceTags("p356-pocket-vr-temp-credits"),
    );
    state.runner.credits = 0;
    state.corp.credits = 7;
    putCorpIceOnServer(state, "rd", 472);

    state = encounterIce(state, "rd", 472);
    state.corp.credits = 0;
    const pocketVirtualReality = getPlayerView(state, "runner")
      .servers.find((server) => server.id === "rd")
      ?.ice.find(
        (card) => card.definitionId === 472,
      );
    expect(pocketVirtualReality?.effectiveRunQuote).toMatchObject({
      encounterTemporaryTraceCredits: 4,
    });
    expect(state.run?.encounterTemporaryTraceCredits).toMatchObject({
      sourceDefinitionId: 472,
      remaining: 4,
    });

    state = apply(state, "runner", (action) => action.type === "continue_run");
    expect(state.trace?.corpBidMax).toBe(4);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      traceStarted: true,
      temporaryTraceCreditsAvailable: 4,
      temporaryTraceCreditsSourceDefinitionId:
        472,
    });

    state = applyChoice(state, "corp", "bid_4");
    expect(state.corp.credits).toBe(0);
    expect(state.run?.encounterTemporaryTraceCredits?.remaining).toBe(0);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      temporaryTraceCreditsSpent: 4,
      temporaryTraceCreditsRemaining: 0,
    });

    state = applyChoice(state, "runner", "bid_0");
    expect(state.runner.tags).toBe(1);

    state = apply(state, "runner", (action) => action.type === "continue_run");
    expect(state.trace?.corpBidMax).toBe(0);
  });

  it("uses P3.51 Silver Lining advancement history and Omniscience/Disinfectant hooks", () => {
    let silver = apply(
      createGameAfterSetup({
        seed: "p351-silver-lining-formula",
        runnerDeck: MECHANIC_SMOKE_DECKS.assetNodeEffects.runner,
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.assetNodeEffects.corp,
          id: "p351_silver_corp",
          name: "P3.51 Silver Corp",
          cards: [
            { id: 515, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.assetNodeEffects.corp.cards.filter(
              (card) =>
                card.id !== 515,
            ),
          ],
        },
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    silver.corp.credits = 5;
    moveCorpCardToHq(silver, 515);
    silver.runnerTurnFlags = {
      ...(silver.runnerTurnFlags ?? {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
      }),
      stoleAgendaThisTurn: false,
      stoleAgendaLastTurn: true,
      stolenAgendaAdvancementCountersLastTurn: 4,
    };
    silver = apply(
      silver,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(silver, action) ===
          515,
    );
    expect(silver.corp.credits).toBe(17);
    expect(silver.eventLog.at(-1)?.publicPayload).toMatchObject({
      gainedCredits: 12,
    });

    let omni = apply(
      createGameAfterSetup({
        seed: "p351-omniscience-extra-tag",
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.assetNodeEffects.runner,
          id: "p351_omni_fall_guy_runner",
          cards: [
            { id: 373, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.assetNodeEffects.runner.cards,
          ],
        },
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.assetNodeEffects.corp,
          id: "p351_omni_corp",
          name: "P3.51 Omni Corp",
          cards: [
            { id: 545, quantity: 1 },
            { id: 518, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.assetNodeEffects.corp.cards.filter(
              (card) =>
                card.id !== 545 &&
                card.id !== 518,
            ),
          ],
        },
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    omni.corp.credits = 10;
    omni.runner.tags = 0;
    const omniId = moveCorpCardToHq(omni, 545);
    omni = apply(
      omni,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.payload?.cardId === omniId &&
        action.payload?.serverId === "new_remote",
    );
    omni = apply(
      omni,
      "corp",
      (action) =>
        action.type === "rez_card" && action.payload?.cardId === omniId,
    );
    moveCorpCardToHq(omni, 518);
    omni.runnerTurnFlags = {
      ...(omni.runnerTurnFlags ?? {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
      }),
      stoleAgendaThisTurn: false,
      stoleAgendaLastTurn: true,
    };
    omni = apply(
      omni,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(omni, action) === 518,
    );
    expect(omni.runner.tags).toBe(1);
    const omniFallGuyId = installRunnerResourceForTest(
      omni,
      373,
    );
    const omniInitial = structuredClone(omni);
    const omniReplayStart = omni.eventLog.length;
    omni = apply(omni, "corp", (action) => action.type === "end_turn");
    expect(omni.runner.tags).toBe(1);
    expect(omni.pendingAddTagContinuation).toMatchObject({
      kind: "end_turn_tag",
      side: "corp",
    });

    const omniPassState = applyChoice(structuredClone(omni), "runner", "pass");
    expect(omniPassState.runner.tags).toBe(2);
    expect(omniPassState.runner.rig.resources).toContain(omniFallGuyId);
    expect(omniPassState.eventLog.at(-1)?.publicPayload).toMatchObject({
      runnerTagsAfter: 2,
      resolvedEffects: [{ kind: "add_tags", side: "runner", visibility: "public",
        sourceDefinitionId: 545, amount: 1, runnerTagsAfter: 2 }],
    });

    const omniFallGuyOption = omni.pendingChoice?.options.find((option) =>
      option.id.includes(String(omniFallGuyId)),
    )?.id;
    const omniAvoidState = applyChoice(
      omni,
      "runner",
      String(omniFallGuyOption),
    );
    expect(omniAvoidState.runner.tags).toBe(1);
    expect(omniAvoidState.runner.heap).toContain(omniFallGuyId);
    expect(omniAvoidState.pendingAddTagContinuation).toBeUndefined();
    for (const step of [omni, omniAvoidState]) {
      expect(step.eventLog.at(-1)?.publicPayload.resolvedEffects?.some(e => e.kind === "add_tags") ?? false).toBe(false);
    }

    for (const branch of [omniPassState, omniAvoidState]) {
      const replay = replayEvents(
        omniInitial,
        branch.eventLog.slice(omniReplayStart),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(branch));
    }

    let disinfectant = toRunnerTurn(
      createGameAfterSetup({
        seed: "p351-disinfectant-avoid-virus",
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.counterRecurring.runner,
          id: "p351_disinfectant_runner",
          name: "P3.51 Disinfectant Runner",
          cards: [
            { id: 221, quantity: 2 },
            ...MECHANIC_SMOKE_DECKS.counterRecurring.runner.cards.filter(
              (card) => card.id !== 221,
            ),
          ],
        },
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.counterRecurring.corp,
          id: "p351_disinfectant_corp",
          name: "P3.51 Disinfectant Corp",
          cards: [
            { id: 531, quantity: 2 },
            ...MECHANIC_SMOKE_DECKS.counterRecurring.corp.cards.filter(
              (card) => card.id !== 531,
            ),
          ],
        },
        agendaPointsToWin: 7,
      }),
    );
    disinfectant.corp.credits = 3;
    const disinfectantIds = [
      addRezzedCorpRootForTest(
        disinfectant,
        531,
        "r1",
        "disinfectant_first",
      ),
      addRezzedCorpRootForTest(
        disinfectant,
        531,
        "r2",
        "disinfectant_second",
      ),
    ];
    const butcherId = installRunnerProgramForTest(
      disinfectant,
      221,
    );
    const secondButcherId = installRunnerProgramCopyForTest(
      disinfectant,
      221,
    );
    for (const cardId of disinfectant.corp.hq.slice()) {
      removeEverywhere(disinfectant, cardId);
      disinfectant.corp.archives.push(cardId);
      disinfectant.cardInstances[cardId] = {
        ...disinfectant.cardInstances[cardId]!,
        zone: { side: "corp", zone: "archives" },
      };
    }
    moveCorpCardToHq(disinfectant, 596);

    let noCredit = structuredClone(disinfectant);
    noCredit.corp.credits = 0;
    noCredit = apply(
      noCredit,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    noCredit = apply(
      noCredit,
      "runner",
      (action) =>
        action.type === "access_card" ||
        action.type === "steal_agenda" ||
        action.type === "decline_trash",
    );
    expect(noCredit.pendingChoice).toBeUndefined();
    expect(
      noCredit.purgeableRunnerVirusCounters?.corp
        ?.successful_hq_run_pair_credit,
    ).toBe(2);

    disinfectant = apply(
      disinfectant,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    disinfectant = apply(
      disinfectant,
      "runner",
      (action) =>
        action.type === "access_card" ||
        action.type === "steal_agenda" ||
        action.type === "decline_trash",
    );
    expect(disinfectant.pendingChoice).toMatchObject({
      side: "corp",
      source: "card_implementation.counter_prevention_replacement",
    });
    expect(cardCounterAmount(disinfectant, butcherId, "virus")).toBe(0);
    expect(cardCounterAmount(disinfectant, secondButcherId, "virus")).toBe(0);
    expect(disinfectant.corp.credits).toBe(3);
    expect(
      disinfectant.pendingVirusCounterPrevention?.targets.map((target) =>
        target.kind === "corp_pool" ? target.counterType : target.kind,
      ),
    ).toEqual([
      "successful_hq_run_pair_credit",
      "successful_hq_run_pair_credit",
    ]);

    let declined = structuredClone(disinfectant);
    declined = applyChoice(declined, "corp", "pass");
    expect(declined.pendingChoice?.source).toBe(
      "card_implementation.counter_prevention_replacement",
    );
    declined = applyChoice(declined, "corp", "pass");
    expect(
      declined.purgeableRunnerVirusCounters?.corp
        ?.successful_hq_run_pair_credit,
    ).toBe(2);
    expect(declined.corp.credits).toBe(3);

    const firstPreventionOption = disinfectant.pendingChoice?.options.find(
      (option) => option.value === disinfectantIds[1],
    );
    expect(firstPreventionOption).toBeDefined();
    disinfectant = applyChoice(
      disinfectant,
      "corp",
      firstPreventionOption?.id ?? "",
    );
    expect(
      disinfectant.pendingChoice?.options.some(
        (option) => option.value === disinfectantIds[1],
      ),
    ).toBe(false);
    const secondPreventionOption = disinfectant.pendingChoice?.options.find(
      (option) => option.value === disinfectantIds[0],
    );
    disinfectant = applyChoice(
      disinfectant,
      "corp",
      secondPreventionOption?.id ?? "",
    );
    expect(cardCounterAmount(disinfectant, butcherId, "virus")).toBe(0);
    expect(cardCounterAmount(disinfectant, secondButcherId, "virus")).toBe(0);
    expect(
      disinfectant.purgeableRunnerVirusCounters?.corp
        ?.successful_hq_run_pair_credit ?? 0,
    ).toBe(0);
    expect(disinfectant.corp.credits).toBe(1);
    expect(disinfectant.pendingChoice).toBeUndefined();
  });

  it("starts Stumble through Wilderspace runs with a temporary trace-link bonus from CardImplementation", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p348-stumble-run-trace-link-bonus",
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
          id: "p348_stumble_runner",
          name: "P3.48 Stumble Runner",
          cards: [
            { id: 324, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards,
          ],
        },
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 10;
    moveRunnerCardToGrip(state, 324);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "play_event" &&
        sourceDefinition(state, action) ===
          324 &&
        action.payload?.serverId === "rd",
    );

    expect(state.run?.attackedServerId).toBe("rd");
    expect(state.run?.runTraceLinkBonus).toBe(9);
    expect(state.run?.runTraceLinkBonusSourceDefinitionId).toBe(
      324,
    );
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "play_event",
      cardDefinitionId: 324,
      serverId: "rd",
      resolvedEffects: expect.arrayContaining([
        expect.objectContaining({
          kind: "start_run",
          serverId: "rd",
          accessServerId: "rd",
        }),
      ]),
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"(?:privatePayload|cardInstances|grip|hq|rd)"\s*:/,
    );
  });

  it("hosts P3.46 programs on Daemons, applies hosted strength penalties and revalidates host capacity", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p346-daemon-hosting",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 80;
    state.runner.clicks = 20;
    state.runner.memoryLimit = 2;
    p344MoveRunnerCardToGrip(state, 213);
    p344MoveRunnerCardToGrip(state, 218);
    p344MoveRunnerCardToGrip(state, 227);
    p344MoveRunnerCardToGrip(state, 228);
    p344MoveRunnerCardToGrip(state, 226);
    p344MoveRunnerCardToGrip(state, 281);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 213,
    );
    const afreetId = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]?.definitionId === 213,
    );
    expect(afreetId).toBeDefined();
    if (!afreetId) throw new Error("Missing Afreet");
    expect(state.runner.memoryUsed).toBe(1);

    const staleHostedInstall = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 218 &&
        action.payload?.hostOnCardId === afreetId,
    );
    const staleHostState = structuredClone(state);
    removeEverywhere(staleHostState, afreetId);
    expect(
      applyAction(staleHostState, {
        matchId: staleHostState.matchId,
        side: "runner",
        actionId: staleHostedInstall.actionId,
        clientKnownStateVersion: staleHostState.stateVersion,
        idempotencyKey: "p346-stale-host-install",
      }).ok,
    ).toBe(false);

    const hostedDefinitionIds = [
      218,
      227,
      228,
    ] as const;
    const hostedIds: CardInstanceId[] = [];
    for (const definitionId of hostedDefinitionIds) {
      const install = mustAction(
        state,
        "runner",
        (action) =>
          action.type === "install_card" &&
          sourceDefinition(state, action) === definitionId &&
          action.payload?.hostOnCardId === afreetId,
      );
      hostedIds.push(String(install.payload?.cardId ?? "") as CardInstanceId);
      state = apply(
        state,
        "runner",
        (action) => action.actionId === install.actionId,
      );
    }
    expect(state.runner.memoryUsed).toBe(1);
    for (const hostedId of hostedIds)
      expect(state.cardInstances[hostedId]?.hostedOn).toBe(afreetId);
    expect(
      getPlayerView(state, "runner").own.rig?.find(
        (card) => card.instanceId === hostedIds[0],
      )?.strength,
    ).toBe(4);
    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "install_card" &&
          sourceDefinition(state, action) === 226 &&
          action.payload?.hostOnCardId === afreetId &&
          action.payload?.runnerProgramTrashBeforeInstall !== true,
      ),
    ).toBe(false);
    const replaceGuest = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 226 &&
        action.payload?.hostOnCardId === afreetId,
    );
    expect(replaceGuest.payload).toMatchObject({
      runnerProgramTrashBeforeInstall: true,
      runnerHostMemoryToFree: 1,
    });
    const replacing = apply(
      state,
      "runner",
      (action) => action.actionId === replaceGuest.actionId,
    );
    expect(replacing.pendingChoice?.continuation?.family).toBe(
      "runner_program_trash_before_install",
    );
    expect(replacing.runner.rig.programs).not.toContain(
      replaceGuest.payload?.cardId,
    );

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 281,
    );
    const succubusId = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]?.definitionId === 281,
    );
    expect(succubusId).toBeDefined();
    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "install_card" &&
          sourceDefinition(state, action) === 226 &&
          action.payload?.hostOnCardId === succubusId,
      ),
    ).toBe(true);
  });

  it("resolves P3.46 Chimera through CardImplementation and trashes hosted Daemon programs", () => {
    let state = toRunnerTurn(
      v199CardReleaseGame("p346-chimera-card-implementation"),
    );
    state.runner.credits = 60;
    state.runner.clicks = 20;
    state.runner.memoryLimit = 2;
    p344MoveRunnerCardToGrip(state, 213);
    p344MoveRunnerCardToGrip(state, 218);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 213,
    );
    const afreetId = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]?.definitionId === 213,
    );
    if (!afreetId) throw new Error("Missing Afreet");
    const hostedInstall = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 218 &&
        action.payload?.hostOnCardId === afreetId,
    );
    const hostedId = String(
      hostedInstall.payload?.cardId ?? "",
    ) as CardInstanceId;
    state = apply(
      state,
      "runner",
      (action) => action.actionId === hostedInstall.actionId,
    );
    const chimeraId = putCorpRootInRemote(state, 565);
    state.cardInstances[chimeraId] = {
      ...state.cardInstances[chimeraId]!,
      faceup: true,
      rezzed: true,
    };
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    state = apply(state, "runner", (action) => action.type === "access_card");
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.heap).toContain(afreetId);
    expect(state.runner.heap).toContain(hostedId);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "access_card",
      trashedCardDefinitionId: 213,
    });
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("plays the unlocked R&D and HQ multiaccess events with hidden queues", () => {
    let rdState = toRunnerTurn(v123CardReleaseGame("v123-custodial-position"));
    moveRunnerCardToGrip(rdState, 293);
    putCorpCardOnTopOfRd(rdState, 596);
    putCorpCardOnTopOfRd(rdState, 415);
    putCorpCardOnTopOfRd(rdState, 432);

    rdState = apply(
      rdState,
      "runner",
      (action) =>
        action.type === "play_event" &&
        sourceDefinition(rdState, action) === 293 &&
        action.payload?.serverId === "rd",
    );

    expect(rdState.timingPoint).toBe("access.resolve_card");
    expect(rdState.run?.breach).toMatchObject({
      serverId: "rd",
      accessMode: "multi",
      currentIndex: 0,
    });
    expect(rdState.run?.breach?.queue).toHaveLength(3);
    expect(
      JSON.stringify(rdState.eventLog.at(-1)?.publicPayload),
    ).not.toContain("Tycho Extension");

    let hqState = toRunnerTurn(v123CardReleaseGame("v123-executive-wiretaps"));
    moveRunnerCardToGrip(hqState, 297);
    const first = moveCorpCardToHq(hqState, 596);
    const second = moveCorpCardToHq(hqState, 415);
    const third = moveCorpCardToHq(hqState, 432);
    keepOnlyCorpHqCards(hqState, [first, second, third]);

    hqState = apply(
      hqState,
      "runner",
      (action) =>
        action.type === "play_event" &&
        sourceDefinition(hqState, action) === 297 &&
        action.payload?.serverId === "hq",
    );

    expect(hqState.run?.breach).toMatchObject({
      serverId: "hq",
      accessMode: "multi",
      currentIndex: 0,
    });
    expect(hqState.run?.breach?.queue).toHaveLength(3);
    expect(JSON.stringify(getPlayerView(hqState, "runner"))).not.toContain(
      "Tycho Extension",
    );
    expect(getPlayerView(hqState, "runner").run?.breach?.remainingCount).toBe(
      3,
    );
  });

  it("removes MIT West Tier from the game after a deterministic hidden shuffle and draw", () => {
    let state = toRunnerTurn(v123CardReleaseGame("v123-mit-west-tier"));
    emptyRunnerGripForTest(state);
    const eventId = moveRunnerCardToGrip(state, 313);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "play_event" &&
        sourceDefinition(state, action) === 313,
    );

    expect(state.runner.grip).toHaveLength(5);
    expect(state.runner.heap).not.toContain(eventId);
    expect(state.specialZones?.removedFromGame).toEqual([eventId]);
    expect(state.cardInstances[eventId]?.zone).toMatchObject({
      side: "special",
      zone: "removed_from_game",
      visibility: "public",
    });
    expect(
      getPlayerView(state, "runner").specialZones?.removedFromGame[0],
    ).toMatchObject({
      definitionId: 313,
      owner: "runner",
      controller: "runner",
    });
    expect(
      getPlayerView(state, "corp").specialZones?.removedFromGame[0],
    ).toMatchObject({ definitionId: 313 });
    expect(state.eventLog.at(-1)?.visibilityClass).toBe("hidden_info_barrier");
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toContain(
      "runner_",
    );

    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });

  it("plays Overtime Incentives as a LegalAction-only Corp action gain", () => {
    let state = v123CardReleaseGame("v123-overtime");
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state.corp.clicks = 3;
    state.corp.credits = 5;
    moveCorpCardToHq(state, 509);

    const before = state.corp.clicks;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 509,
    );

    expect(state.corp.clicks).toBe(before + 1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "play_operation",
      cardDefinitionId: 509,
      gainedActions: 2,
    });
    expect(
      JSON.stringify(
        getPlayerView(state, "runner").publicEvents.at(-1)?.publicPayload,
      ),
    ).not.toContain("corp_");
  });

  it("gates Trojan Horse on runner agenda theft in the last turn and gives 1 tag when legal", () => {
    let state = v123CardReleaseGame("v123-trojan-horse");
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    const trojanId = moveCorpCardToHq(state, 518);
    keepOnlyCorpHqCard(state, trojanId);
    state.corp.credits = 8;

    const beforeRunnerTurn = apply(
      state,
      "corp",
      (action) => action.type === "end_turn",
    );
    const beforeTheftInput = getLegalActions(beforeRunnerTurn, "corp").filter(
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(beforeRunnerTurn, action) ===
          518,
    );
    expect(beforeTheftInput).toHaveLength(0);
    moveCorpCardToArchives(beforeRunnerTurn, 432);

    let afterTheft = apply(
      beforeRunnerTurn,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "archives",
    );
    afterTheft = apply(
      afterTheft,
      "runner",
      (action) => action.type === "access_card",
    );
    afterTheft = apply(
      afterTheft,
      "runner",
      (action) => action.type === "steal_agenda",
    );
    afterTheft = apply(
      afterTheft,
      "runner",
      (action) => action.type === "end_turn",
    );
    afterTheft = apply(
      afterTheft,
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    const trojanAfterTheft = moveCorpCardToHq(
      afterTheft,
      518,
    );
    keepOnlyCorpHqCard(afterTheft, trojanAfterTheft);
    afterTheft.corp.credits = 8;
    const beforeTags = afterTheft.runner.tags;

    afterTheft = apply(
      afterTheft,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(afterTheft, action) === 518,
    );

    expect(afterTheft.runner.tags).toBe(beforeTags + 1);
    expect(afterTheft.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "play_operation",
      cardDefinitionId: 518,
    });
  });

  it("uses CardImplementation tag avoidance for Fall Guy and Total Genetic Retrofit", () => {
    let fallGuyState = toRunnerTurn(
      createGameAfterSetup({
        seed: "p342-fall-guy",
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
          id: "p342_fall_guy_runner",
          cards: [
            { id: 373, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards,
          ],
        },
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
          id: "p342_fall_guy_corp",
          cards: [
            { id: 518, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards,
          ],
        },
        agendaPointsToWin: 7,
      }),
    );
    fallGuyState.runner.credits = 8;
    fallGuyState.runner.clicks = 4;
    const fallGuyId = moveRunnerCardToGrip(fallGuyState, 373);
    fallGuyState = apply(
      fallGuyState,
      "runner",
      (action) =>
        action.type === "install_card" &&
        String(action.payload?.cardId) === fallGuyId,
    );
    fallGuyState.runnerTurnFlags = {
      ...(fallGuyState.runnerTurnFlags ?? {}),
      stoleAgendaThisTurn:
        fallGuyState.runnerTurnFlags?.stoleAgendaThisTurn ?? false,
      stoleAgendaLastTurn: true,
    };
    fallGuyState = apply(
      fallGuyState,
      "runner",
      (action) => action.type === "end_turn",
    );
    fallGuyState = apply(
      fallGuyState,
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    fallGuyState.runnerTurnFlags = {
      ...(fallGuyState.runnerTurnFlags ?? {}),
      stoleAgendaThisTurn:
        fallGuyState.runnerTurnFlags?.stoleAgendaThisTurn ?? false,
      stoleAgendaLastTurn: true,
    };
    const trojanId = moveCorpCardToHq(fallGuyState, 518);
    keepOnlyCorpHqCard(fallGuyState, trojanId);
    fallGuyState.corp.credits = 8;
    const fallGuyBefore = structuredClone(fallGuyState);
    const fallGuyReplayStart = fallGuyState.eventLog.length;
    fallGuyState = apply(
      fallGuyState,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(fallGuyState, action) === 518,
    );
    expect(fallGuyState.pendingChoice?.source).toContain("event_modification");
    expect(fallGuyState.runner.tags).toBe(0);
    const fallGuyOption = fallGuyState.pendingChoice?.options.find((option) =>
      option.id.includes("avoid_tag"),
    )?.id;
    expect(fallGuyOption).toBeDefined();
    if (!fallGuyOption) throw new Error("Missing Fall Guy tag-avoid option");
    const fallGuyPassState = applyChoice(
      structuredClone(fallGuyState),
      "runner",
      "pass",
    );
    expect(fallGuyPassState.runner.tags).toBe(1);
    expect(fallGuyPassState.runner.rig.resources).toContain(fallGuyId);
    const passReplay = replayEvents(
      fallGuyBefore,
      fallGuyPassState.eventLog.slice(fallGuyReplayStart),
    );
    expect(passReplay.ok).toBe(true);
    expect(hashState(passReplay.state)).toBe(hashState(fallGuyPassState));

    fallGuyState = applyChoice(fallGuyState, "runner", fallGuyOption);
    expect(fallGuyState.runner.tags).toBe(0);
    expect(fallGuyState.runner.heap).toContain(fallGuyId);
    expect(fallGuyState.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 373,
    });
    const avoidReplay = replayEvents(
      fallGuyBefore,
      fallGuyState.eventLog.slice(fallGuyReplayStart),
    );
    expect(avoidReplay.ok).toBe(true);
    expect(hashState(avoidReplay.state)).toBe(hashState(fallGuyState));

    let retrofitState = toRunnerTurn(
      createGameAfterSetup({
        seed: "p342-total-genetic-retrofit",
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
          id: "p342_total_genetic_retrofit_runner",
          cards: [
            { id: 328, quantity: 1 },
            { id: 1054, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards,
          ],
        },
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
          id: "p342_total_genetic_retrofit_corp",
          cards: [
            { id: 518, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards,
          ],
        },
        agendaPointsToWin: 7,
      }),
    );
    retrofitState.runner.credits = 8;
    retrofitState.runner.clicks = 4;
    retrofitState.runner.tags = 2;
    const retrofitId = moveRunnerCardToGrip(
      retrofitState,
      328,
    );
    retrofitState = apply(
      retrofitState,
      "runner",
      (action) =>
        action.type === "play_event" &&
        String(action.payload?.cardId) === retrofitId,
    );
    expect(retrofitState.runner.tags).toBe(0);
    expect(retrofitState.runnerTagAvoidance?.grants).toMatchObject([{sourceCardInstanceId:retrofitId,sourceDefinitionId:328,ordinal:1}]);
    const shieldSetup = structuredClone(retrofitState);
    shieldSetup.runner.credits = 12;
    const shieldId = moveRunnerCardToGrip(shieldSetup,1054);
    let shieldState = apply(shieldSetup,"runner",a=>a.type==="install_card" && a.source===shieldId);
    expect(shieldState.runner.rig.hardware).toContain(shieldId);
    shieldState.runnerTurnFlags = {
      ...shieldState.runnerTurnFlags!, stoleAgendaThisTurn: false, stoleAgendaLastTurn: true,
    };
    shieldState = apply(shieldState,"runner",a=>a.type==="end_turn");
    shieldState = apply(shieldState,"corp",a=>a.type==="mandatory_draw");
    shieldState.runnerTurnFlags = {
      ...shieldState.runnerTurnFlags!, stoleAgendaThisTurn:false, stoleAgendaLastTurn:true,
    };
    const shieldTrojanId=moveCorpCardToHq(shieldState,518);
    keepOnlyCorpHqCard(shieldState,shieldTrojanId);
    shieldState.corp.credits=8;
    const beforeShield=structuredClone(shieldState);
    const opened=apply(shieldState,"corp",a=>a.type==="play_operation"&&a.source===shieldTrojanId);
    expect(opened.pendingChoice?.side).toBe("corp");
    expect(opened.runnerTagAvoidance?.grants).toHaveLength(1);
    expect(opened.eventLog.at(-1)?.publicPayload.resolvedEffects?.some(e=>e.tagPrevention?.kind==="one_shot_consumed")).not.toBe(true);
    const paid=applyChoice(JSON.parse(JSON.stringify(opened)),"corp","buy_through_1");
    expect(paid.corp.credits).toBe(opened.corp.credits-1);
    expect(paid.runner.tags).toBe(0);
    expect(paid.runnerTagAvoidance?.grants).toEqual([]);
    expect(paid.pendingChoice).toBeFalsy();
    const publicConsumption=paid.eventLog.at(-1)?.publicPayload.resolvedEffects?.find(f=>f.tagPrevention?.kind==="one_shot_consumed");
    expect(publicConsumption).toMatchObject({kind:"tag_prevention",sourceDefinitionId:518,amount:1,tagPrevention:{kind:"one_shot_consumed",shieldDefinitionId:328,remaining:0}});
    expect(JSON.stringify(publicConsumption)).not.toContain(shieldTrojanId);
    const paidReplay=replayEvents(beforeShield,paid.eventLog.slice(beforeShield.eventLog.length));
    expect(paidReplay.ok).toBe(true);
    expect(hashState(paidReplay.state)).toBe(hashState(paid));
    retrofitState.runnerTurnFlags = {
      ...(retrofitState.runnerTurnFlags ?? {}),
      stoleAgendaThisTurn:
        retrofitState.runnerTurnFlags?.stoleAgendaThisTurn ?? false,
      stoleAgendaLastTurn: true,
    };
    retrofitState = apply(
      retrofitState,
      "runner",
      (action) => action.type === "end_turn",
    );
    retrofitState = apply(
      retrofitState,
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    retrofitState.runnerTurnFlags = {
      ...(retrofitState.runnerTurnFlags ?? {}),
      stoleAgendaThisTurn:
        retrofitState.runnerTurnFlags?.stoleAgendaThisTurn ?? false,
      stoleAgendaLastTurn: true,
    };
    const retrofitTrojanId = moveCorpCardToHq(
      retrofitState,
      518,
    );
    keepOnlyCorpHqCard(retrofitState, retrofitTrojanId);
    retrofitState.corp.credits = 8;
    retrofitState = apply(
      retrofitState,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(retrofitState, action) === 518,
    );
    expect(retrofitState.runner.tags).toBe(0);
    expect(retrofitState.runnerTagAvoidance?.grants).toEqual([]);
    expect(retrofitState.eventLog.at(-1)?.publicPayload.resolvedEffects).toContainEqual(
      expect.objectContaining({kind:"tag_prevention", sourceDefinitionId:518, amount:1,
        tagPrevention: expect.objectContaining({kind:"one_shot_consumed",shieldDefinitionId:328,remaining:0})}),
    );

    expect(retrofitState.eventLog.at(-1)?.publicPayload).toMatchObject({
      tagsAdded: 0,
      runnerTagsAfter: 0,
    });
  });
});
