import { serializedDefinitionReferences } from "../../test-fixtures/serialized-definition-references";
import { describe, expect, it } from "vitest";
import { cardSpecRuntimeDefinitionIds } from "@netgrid/cards/engine";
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
import { applyEffectCommands } from "@netgrid/engine/test-fixtures/rules-scenarios";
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
  RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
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
  passCorpApproachRezWindowIfOpen,
  passRootRezWindowBeforeAccessIfOpen,
  traceChoiceOptionIdForDefinition,
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
  addRezzedCorpIceForTest,
  addInstalledRunnerProgramForTest,
} from "../../test-fixtures/index-test-helpers";

const CARD_SPEC_RUNTIME_DEFINITION_IDS = new Set(
  cardSpecRuntimeDefinitionIds(),
);

describe("V1.9.19 Agenda/Overadvance WIP", () => {
  it("adds all V1.9.19 WIP runtime definitions without release-promoting the next slice", () => {
    // Historical smoke slice is a closed set, not a growing card catalog.
    expect([...MECHANIC_SMOKE_CARD_IDS.agendaScoring].sort((a, b) => a - b)).toEqual([
      237, 290, 401, 414, 503, 504, 512, 515, 516, 517, 524, 527, 535, 540, 558,
      559, 560, 575, 580, 586,
    ]);
    for (const definitionId of MECHANIC_SMOKE_CARD_IDS.agendaScoring) {
      const definition = CARD_DEFINITIONS_BY_ID[definitionId];
      expect(definition?.implementationStatus, String(definitionId)).toBe(
        "playable_mvp",
      );
      if (CARD_SPEC_RUNTIME_DEFINITION_IDS.has(definitionId))
        expect(definition?.mechanics.length, String(definitionId)).toBeGreaterThan(0);
      else
        expect(definition?.mechanics.join(" "), String(definitionId)).toMatch(
          /scored_agenda|agenda_difficulty|overadvance|counter|generic_asset_node|generic_upgrade_root_server/,
        );
      expect(definition?.rulesText, String(definitionId)).not.toContain("WIP");
    }
    expect(
      CARD_DEFINITIONS_BY_ID[488]?.implementationStatus,
    ).toBe("playable_mvp");
  });

  it("scores V1.9.19 overadvanced agendas with replay-stable payloads", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "v1919-overadvance-score",
        runnerDeck: MECHANIC_SMOKE_DECKS.agendaScoring.runner,
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.agendaScoring.corp,
          id: "v1919_overadvance_score_corp",
          cards: [
            { id: 426, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.agendaScoring.corp.cards,
          ],
        },
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 80;
    state.corp.clicks = 30;
    state.corp.maxHandSize = 100;

    const agendaId = putCorpRootInRemote(state, 426);
    const initial = structuredClone(state);
    for (let index = 0; index < 7; index += 1) {
      state = apply(
        state,
        "corp",
        (action) =>
          action.type === "advance_card" &&
          String(action.payload?.cardId) === agendaId,
      );
    }
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "score_agenda" &&
        String(action.payload?.cardId) === agendaId,
    );

    expect(state.corp.scoreArea).toContain(agendaId);
    expect(cardCounterAmount(state, agendaId, "agenda")).toBe(2);
    const scoreEvent = state.eventLog.at(-1);
    expect(scoreEvent?.publicPayload).toMatchObject({
      actionType: "score_agenda",
      overadvanceBonusAgendaPointOveradvance: 4,
      overadvanceBonusAgendaPoints: 2,
      totalAgendaPoints: 3,
    });
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("does not invent a scored reveal action for a difficulty-modifier agenda", () => {
    let state = apply(
      MECHANIC_SMOKE_GAMES.agendaScoring("v1919-scored-reveal"),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 80;
    state.corp.clicks = 30;
    state.corp.maxHandSize = 100;

    const agendaId = putCorpRootInRemote(
      state,
      414,
    );
    for (let index = 0; index < 4; index += 1) {
      state = apply(
        state,
        "corp",
        (action) =>
          action.type === "advance_card" &&
          String(action.payload?.cardId) === agendaId,
      );
    }
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "score_agenda" &&
        String(action.payload?.cardId) === agendaId,
    );
    const hiddenId = putCorpCardOnTopOfRd(state, 588);
    const before = hashState(state);
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
      "Simple Agenda",
    );
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(hiddenId);

    expect(
      getLegalActions(state, "corp").some(
        (action) =>
          sourceDefinition(state, action) ===
          414,
      ),
    ).toBe(false);
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
      "Simple Agenda",
    );
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(hiddenId);
    expect(hashState(state)).toBe(before);
    expect(state.corp.rd[0]).toBe(hiddenId);
  });

  it("uses V1.9.19 asset counter, economy and access-ambush paths through explicit actions", () => {
    let corpState = apply(
      MECHANIC_SMOKE_GAMES.agendaScoring("v1919-asset-actions"),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    corpState.corp.credits = 80;
    corpState.corp.clicks = 30;
    const chicagoId = putCorpRootInRemote(
      corpState,
      524,
    );
    const informationId = putCorpRootInRemote(
      corpState,
      540,
    );
    corpState.cardInstances[chicagoId] = {
      ...corpState.cardInstances[chicagoId]!,
      faceup: true,
      rezzed: true,
    };
    corpState.cardInstances[informationId] = {
      ...corpState.cardInstances[informationId]!,
      faceup: true,
      rezzed: true,
      advancementCounters: 2,
    };
    const targetAgendaId = putCorpRootInRemote(corpState, 588);

    corpState = apply(
      corpState,
      "corp",
      (action) =>
        action.type === "activated_card_ability" &&
        action.payload?.cardImplementationAbility === "activated" &&
        action.payload?.cardId === chicagoId,
    );
    const chicagoPlacement = corpState.pendingChoice?.options.find(
      (option) => String(option.value) === `${targetAgendaId}:2`,
    );
    expect(chicagoPlacement).toBeDefined();
    corpState = applyChoices(corpState, "corp", [chicagoPlacement?.id ?? ""]);
    expect(corpState.cardInstances[targetAgendaId]?.advancementCounters).toBe(
      2,
    );
    const beforeCredits = corpState.corp.credits;
    corpState = apply(
      corpState,
      "corp",
      (action) =>
        action.type === "activated_card_ability" &&
        action.payload?.cardImplementationAbility === "activated" &&
        String(action.payload?.cardId) === informationId,
    );
    expect(corpState.corp.credits).toBe(beforeCredits + 8);
    expect(corpState.corp.archives).toContain(informationId);
    expect(corpState.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 540,
      advancementCounterCount: 2,
      gainedCredits: 8,
      sourceTrashed: true,
    });

    let accessState = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.agendaScoring("v1919-bug-out-bag-access-ambush"),
    );
    accessState.runner.credits = 20;
    const programId = installRunnerProgramForTest(
      accessState,
      591,
    );
    const programTrashByAdvancementAssetId = putCorpRootInRemote(
      accessState,
      535,
    );
    accessState.cardInstances[programTrashByAdvancementAssetId] = {
      ...accessState.cardInstances[programTrashByAdvancementAssetId]!,
      advancementCounters: 1,
    };
    accessState = apply(
      accessState,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    accessState = apply(
      accessState,
      "runner",
      (action) => action.type === "continue_run",
    );
    accessState = apply(
      accessState,
      "corp",
      (action) =>
        action.type === "rez_card" &&
        sourceDefinition(accessState, action) === 535,
    );
    accessState = passRootRezWindowBeforeAccessIfOpen(accessState);
    accessState = apply(
      accessState,
      "runner",
      (action) => action.type === "access_card",
    );
    expect(accessState.runner.heap).toContain(programId);
    expect(accessState.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "access_card",
      hiddenZoneAction: "v1919_access_ambush_trash_installed",
      ambushDefinitionId: 535,
      trashedCardDefinitionId: 591,
    });
    expect(accessState.eventLog.at(-1)?.visibilityClass).toBe(
      "hidden_info_barrier",
    );
    expect(accessState.run?.accessedCardId).toBe(
      programTrashByAdvancementAssetId,
    );
  });

  it("uses V1.9.19 operation advance, counter and forfeit-cost paths through play-operation actions", () => {
    let state = apply(
      MECHANIC_SMOKE_GAMES.agendaScoring("v1919-operation-paths"),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 80;
    state.corp.clicks = 30;
    state.corp.maxHandSize = 100;

    const agendaId = putCorpRootInRemote(
      state,
      414,
    );
    moveCorpCardToHq(state, 512);
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 512,
    );
    expect(state.pendingChoice?.source).toContain(
      "p3_34.distribute_advancement",
    );
    const projectOption = state.pendingChoice?.options.find(
      (option) => String(option.value) === `${agendaId}:4`,
    );
    expect(projectOption).toBeDefined();
    state = applyChoices(state, "corp", [projectOption?.id ?? ""]);
    expect(state.cardInstances[agendaId]?.advancementCounters).toBe(4);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      sourceDefinitionId: 512,
      addedAdvancementCounters: 4,
    });

    state.cardInstances[agendaId] = {
      ...state.cardInstances[agendaId]!,
      advancementCounters: 4,
    };
    const secondAgendaId = putCorpRootInRemote(state, 588);
    moveCorpCardToHq(state, 503);
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) ===
          503,
    );
    const falsifiedOption = state.pendingChoice?.options.find(
      (option) => String(option.value) === `${agendaId}|${secondAgendaId}|3`,
    );
    expect(falsifiedOption).toBeDefined();
    state = applyChoices(state, "corp", [falsifiedOption?.id ?? ""]);
    expect(state.cardInstances[agendaId]?.advancementCounters).toBe(1);
    expect(state.cardInstances[secondAgendaId]?.advancementCounters).toBe(3);

    moveCorpCardToHq(state, 516);
    const creditsBeforeLayoffs = state.corp.credits;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 516,
    );
    expect(state.pendingChoice?.source).toContain(
      "p3_34.distribute_advancement",
    );
    const singleTargetOption = state.pendingChoice?.options.find(
      (option) => option.value === `${agendaId}:2`,
    );
    expect(singleTargetOption).toBeDefined();
    state = applyChoices(state, "corp", [singleTargetOption?.id ?? ""]);
    expect(state.cardInstances[agendaId]?.advancementCounters).toBe(3);
    expect(state.corp.credits).toBe(creditsBeforeLayoffs - 5);
    const layoffsPayload = state.eventLog.at(-1)?.publicPayload;
    expect(layoffsPayload).toMatchObject({
      actionType: "resolve_choice",
      sourceDefinitionId: 516,
      addedAdvancementCounters: 2,
      targetCount: 1,
      publicTargetCount: 0,
      hiddenTargetCount: 1,
      targetVisibility: "hidden_installed_card",
      resolvedEffects: [
        {
          kind: "counter_change",
          counterMutation: {
            operation: "add",
            counterType: "advancement",
            before: 1,
            after: 3,
            amount: 2,
          },
        },
      ],
    });
    expect(layoffsPayload).not.toHaveProperty("targetCardId");
    expect(layoffsPayload).not.toHaveProperty("targetCardDefinitionId");
    expect(layoffsPayload).not.toHaveProperty("targetCardDefinitionIds");
    expect(JSON.stringify(layoffsPayload)).not.toContain(agendaId);
    expect(serializedDefinitionReferences(JSON.stringify(layoffsPayload))).not.toContain(
      414,
    );
    const runnerPublicPayload = getPlayerView(state, "runner").publicEvents.at(
      -1,
    )?.publicPayload;
    expect(runnerPublicPayload).toMatchObject({
      publicTargetCount: 0,
      hiddenTargetCount: 1,
      targetVisibility: "hidden_installed_card",
    });
    expect(JSON.stringify(runnerPublicPayload)).not.toContain(agendaId);
    expect(serializedDefinitionReferences(JSON.stringify(runnerPublicPayload))).not.toContain(
      414,
    );

    moveCorpCardToHq(state, 504);
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 504,
    );
    const managementOption = state.pendingChoice?.options.find(
      (option) => option.value === `${secondAgendaId}:3`,
    );
    expect(managementOption).toBeDefined();
    state = applyChoices(state, "corp", [managementOption?.id ?? ""]);
    expect(state.cardInstances[secondAgendaId]?.advancementCounters).toBe(6);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      sourceDefinitionId: 504,
      addedAdvancementCounters: 3,
      publicTargetCount: 0,
      hiddenTargetCount: 1,
      targetVisibility: "hidden_installed_card",
    });
  });

  it("offers Advancement-Placement advancement placements for installed advanceable cards", () => {
    let state = MECHANIC_SMOKE_GAMES.agendaScoring(
      "v1919-systematic-layoffs-choice",
    );
    state.corp.credits = 20;
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state.corp.clicks = 5;
    const firstAgendaId = putCorpRootInRemote(state, 588);
    const secondAgendaId = putCorpRootInRemote(
      state,
      414,
    );
    moveCorpCardToHq(state, 516);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const layoffActions = getLegalActions(state, "corp").filter(
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 516,
    );

    expect(layoffActions).toHaveLength(1);
    expect(layoffActions[0]?.payload?.targetCardId).toBeUndefined();
    expect(layoffActions[0]?.payload?.secondTargetCardId).toBeUndefined();
    expect(layoffActions[0]?.payload).toMatchObject({
      scoreConversionCapability: "place_advancement",
      scoreConversionAdvancementAmount: 2,
      scoreConversionAdvancementMode: "any_combination",
      scoreConversionTargetMode: "installed_advanceable_cards",
      scoreConversionTiming: "immediate",
    });
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 516,
    );
    const placementOptions = state.pendingChoice?.options ?? [];
    expect(placementOptions).toHaveLength(3);
    expect(
      placementOptions.some((option) => option.value === `${firstAgendaId}:2`),
    ).toBe(true);
    expect(
      placementOptions.some((option) => {
        const selectedIds = new Set(
          String(option.value)
            .split("|")
            .map((entry) => entry.split(":")[0]),
        );
        return (
          selectedIds.has(firstAgendaId) && selectedIds.has(secondAgendaId)
        );
      }),
    ).toBe(true);
    expect(
      placementOptions.some((option) => option.value === `${secondAgendaId}:2`),
    ).toBe(true);

    const splitOption = placementOptions.find((option) => {
      const selectedIds = new Set(
        String(option.value)
          .split("|")
          .map((entry) => entry.split(":")[0]),
      );
      return selectedIds.has(firstAgendaId) && selectedIds.has(secondAgendaId);
    });
    state = applyChoices(state, "corp", [splitOption?.id ?? ""]);

    expect(state.pendingChoice).toBeUndefined();
    expect(state.cardInstances[firstAgendaId]?.advancementCounters).toBe(1);
    expect(state.cardInstances[secondAgendaId]?.advancementCounters).toBe(1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      sourceDefinitionId: 516,
      addedAdvancementCounters: 2,
      targetCount: 2,
      publicTargetCount: 0,
      hiddenTargetCount: 2,
      targetVisibility: "hidden_installed_card",
    });
    expect(state.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
      "targetCardDefinitionIds",
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("opens one Advancement-Placement placement option for a single Corporate War", () => {
    const corpDeck: DeckDefinition = {
      ...MECHANIC_SMOKE_DECKS.agendaScoring.corp,
      id: "onr_v1_corp_systematic_layoffs_corporate_war",
      name: "O:NR V1.9.19 Advancement-Placement Corporate War",
      cards: [
        { id: 408, quantity: 1 },
        ...MECHANIC_SMOKE_DECKS.agendaScoring.corp.cards,
      ],
    };
    let state = createGameAfterSetup({
      seed: "v1919-systematic-layoffs-corporate-war",
      runnerDeck: MECHANIC_SMOKE_DECKS.agendaScoring.runner,
      corpDeck,
      agendaPointsToWin: 7,
    });
    state.corp.credits = 20;
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state.corp.clicks = 5;
    const corporateWarId = putCorpRootInRemote(
      state,
      408,
    );
    moveCorpCardToHq(state, 516);

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 516,
    );

    expect(state.pendingChoice?.options).toHaveLength(1);
    expect(state.pendingChoice?.options[0]).toMatchObject({
      value: `${corporateWarId}:2`,
    });
    state = applyChoices(state, "corp", [
      state.pendingChoice?.options[0]?.id ?? "",
    ]);

    expect(state.cardInstances[corporateWarId]?.advancementCounters).toBe(2);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      sourceDefinitionId: 516,
      addedAdvancementCounters: 2,
      targetCount: 1,
      publicTargetCount: 0,
      hiddenTargetCount: 1,
      targetVisibility: "hidden_installed_card",
    });
  });

  it("resolves remaining V1.9.19 access ambush damage and installed-hardware paths", () => {
    let hardwareState = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.agendaScoring("v1919-corprunner-ambush"),
    );
    hardwareState.runner.credits = 20;
    const hardwareId = installRunnerHardwareForTest(
      hardwareState,
      602,
    );
    putCorpRootInRemote(
      hardwareState,
      527,
    );
    const shatteredId = hardwareState.corp.servers
      .flatMap((server) => server.root)
      .find(
        (id) =>
          hardwareState.cardInstances[id]?.definitionId ===
          527,
      );
    expect(shatteredId).toBeDefined();
    if (shatteredId)
      hardwareState.cardInstances[shatteredId] = {
        ...hardwareState.cardInstances[shatteredId]!,
        advancementCounters: 1,
      };
    hardwareState = apply(
      hardwareState,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    hardwareState = apply(
      hardwareState,
      "runner",
      (action) => action.type === "continue_run",
    );
    hardwareState = apply(
      hardwareState,
      "corp",
      (action) =>
        action.type === "rez_card" &&
        sourceDefinition(hardwareState, action) ===
          527,
    );
    hardwareState = passRootRezWindowBeforeAccessIfOpen(hardwareState);
    hardwareState = apply(
      hardwareState,
      "runner",
      (action) => action.type === "access_card",
    );
    expect(hardwareState.runner.heap).toContain(hardwareId);
    expect(hardwareState.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneAction: "v1919_access_ambush_trash_installed",
      ambushDefinitionId: 527,
    });

    let coreDamageState = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.agendaScoring("v1919-vacant-soulkiller"),
    );
    coreDamageState.runner.credits = 20;
    const coreBefore = coreDamageState.runner.coreDamage;
    const advancementCoreDamageAssetId = putCorpRootInRemote(
      coreDamageState,
      558,
    );
    coreDamageState.cardInstances[advancementCoreDamageAssetId] = {
      ...coreDamageState.cardInstances[advancementCoreDamageAssetId]!,
      advancementCounters: 1,
    };
    coreDamageState = apply(
      coreDamageState,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    coreDamageState = apply(
      coreDamageState,
      "runner",
      (action) => action.type === "continue_run",
    );
    coreDamageState = apply(
      coreDamageState,
      "corp",
      (action) =>
        action.type === "rez_card" &&
        sourceDefinition(coreDamageState, action) ===
          558,
    );
    coreDamageState = passRootRezWindowBeforeAccessIfOpen(coreDamageState);
    coreDamageState = apply(
      coreDamageState,
      "runner",
      (action) => action.type === "access_card",
    );
    expect(coreDamageState.runner.coreDamage).toBe(coreBefore + 1);
    expect(coreDamageState.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneAction: "v1919_access_ambush_damage",
      ambushDefinitionId: 558,
      damageType: "core",
      damageAmount: 1,
    });

    let netDamageState = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.agendaScoring("v1919-virus-test-site"),
    );
    netDamageState.runner.credits = 20;
    const gripBefore = netDamageState.runner.grip.length;
    putCorpRootInRemote(netDamageState, 560);
    netDamageState = apply(
      netDamageState,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    netDamageState = passRootRezWindowBeforeAccessIfOpen(netDamageState);
    netDamageState = apply(
      netDamageState,
      "runner",
      (action) => action.type === "access_card",
    );
    expect(netDamageState.runner.grip.length).toBe(Math.max(0, gripBefore - 1));
    expect(netDamageState.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneAction: "v1919_access_ambush_damage",
      ambushDefinitionId: 560,
      damageType: "net",
      damageAmount: 1,
    });
  });

  it("does not invent a manual Fait action and keeps Arasaka's refresh distinct from drawing", () => {
    let faitState = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.agendaScoring("v1919-fait-accompli"),
    );
    faitState.runner.credits = 20;
    const faitId = installRunnerProgramForTest(
      faitState,
      237,
    );
    scoreRunnerAgendaForTest(faitState, 588);
    expect(
      getLegalActions(faitState, "runner").some(
        (action) =>
          action.type === "gain_credit" &&
          action.payload?.v1919RunnerProgramAbility === "add_power_counter",
      ),
    ).toBe(false);
    expect(cardCounterAmount(faitState, faitId, "power")).toBe(0);

    let arasakaState = toRunnerTurn(
      createGameAfterSetup({
        seed: "v1919-arasaka-owns-you",
        runnerDeck: MECHANIC_SMOKE_DECKS.agendaScoring.runner,
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.agendaScoring.corp,
          id: `${MECHANIC_SMOKE_DECKS.agendaScoring.corp.id}_with_city_surveillance`,
          cards: [
            ...MECHANIC_SMOKE_DECKS.agendaScoring.corp.cards,
            { id: 525, quantity: 1 },
          ],
        },
        agendaPointsToWin: 7,
      }),
    );
    arasakaState.runner.credits = 20;
    arasakaState.corp.credits = 20;
    arasakaState.runner.tags = 2;
    arasakaState.runner.coreDamage = 1;
    const arasakaId = moveRunnerCardToGrip(
      arasakaState,
      290,
    );
    const cityId = putCorpRootInRemote(
      arasakaState,
      525,
    );
    arasakaState.cardInstances[cityId] = {
      ...arasakaState.cardInstances[cityId]!,
      faceup: true,
      rezzed: true,
    };
    for (const cardId of arasakaState.runner.grip.slice()) {
      if (cardId === arasakaId) continue;
      removeEverywhere(arasakaState, cardId);
      arasakaState.runner.stack.push(cardId);
      arasakaState.cardInstances[cardId] = {
        ...arasakaState.cardInstances[cardId]!,
        zone: { side: "runner", zone: "stack" },
      };
    }
    moveCorpCardToHq(arasakaState, 514);
    arasakaState = apply(
      arasakaState,
      "runner",
      (action) => action.type === "end_turn",
    );
    arasakaState = apply(
      arasakaState,
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    arasakaState = apply(
      arasakaState,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(arasakaState, action) === 514,
    );
    expect(arasakaState.pendingChoice?.source).toContain("replacement");
    const arasakaOption = arasakaState.pendingChoice?.options.find(
      (option) => option.id !== "pass",
    )?.id;
    arasakaState = applyChoice(arasakaState, "runner", String(arasakaOption));
    expect(arasakaState.winner).toBeNull();
    expect(arasakaState.pendingChoice).toBeUndefined();
    expect(arasakaState.runner.tags).toBe(0);
    expect(arasakaState.runner.coreDamage).toBe(0);
    expect(arasakaState.runner.credits).toBe(30);
    expect(arasakaState.runnerAgendaPointsToForfeit).toBe(3);
    expect(arasakaState.runnerTurnFlags?.forgoNextActionsPending).toBe(4);
    expect(arasakaState.runner.heap).toContain(arasakaId);
    expect(arasakaState.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      replacementDecision: "apply",
      flatlineReplacementAbility: "flatline_tag_replacement_from_grip",
      preventedAmount: 4,
      removedTags: 2,
      coreDamageRemoved: 1,
      futureAgendaPointForfeitPending: 3,
    });
  });

  it("offers Olivia Salazar half-cost ICE rez actions and derezzes that ICE at run end", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "v1919-olivia-rez-cost",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: MECHANIC_SMOKE_DECKS.agendaScoring.runner,
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.agendaScoring.corp,
          id: "onr_v1_corp_v1919_olivia_rez_cost",
          cards: [
            ...MECHANIC_SMOKE_DECKS.agendaScoring.corp.cards,
            { id: 444, quantity: 1 },
          ],
        },
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 2;
    state.corp.maxHandSize = 100;
    const oliviaId = putCorpRootInRemote(state, 575);
    state.cardInstances[oliviaId] = {
      ...state.cardInstances[oliviaId]!,
      faceup: true,
      rezzed: true,
    };
    const iceId = putCorpIceOnServer(
      state,
      "r1",
      444,
    );
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;

    state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    const actions = getLegalActions(state, "corp").filter(
      (action) => action.type === "rez_ice",
    );
    expect(actions).toHaveLength(1);
    const oliviaRez = actions[0]!;
    expect(oliviaRez.label).toContain("Olivia Salazar");
    expect(oliviaRez.label).toContain("Crystal Wall");
    expect(oliviaRez.costs[0]?.credits).toBe(2);
    expect(oliviaRez.payload).toMatchObject({
      cardId: iceId,
      discountedRezSourceCardId: oliviaId,
      discountedRezSourceDefinitionId: 575,
      discountedRezCostBase: 4,
      temporaryDerezAfterRun: true,
      rezCostPaid: 2,
      rezCostReductionAmount: 2,
    });

    const beforeManipulation = structuredClone(state);
    const manipulatedSourceResult = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: oliviaRez.actionId.replace(oliviaId, "fake_olivia_source"),
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "olivia-manipulated-source",
    });
    expect(manipulatedSourceResult.ok).toBe(false);
    expect(manipulatedSourceResult.state).toEqual(beforeManipulation);
    expect(state).toEqual(beforeManipulation);

    const alreadyUsedThisRun = structuredClone(state);
    alreadyUsedThisRun.run = {
      ...alreadyUsedThisRun.run!,
      discountedRezUsedSourceIdsThisRun: [oliviaId],
    };
    expect(
      getLegalActions(alreadyUsedThisRun, "corp").some(
        (action) =>
          action.type === "rez_ice" &&
          action.payload?.discountedRezSourceCardId === oliviaId,
      ),
    ).toBe(false);

    const sourceDrift = structuredClone(state);
    sourceDrift.cardInstances[oliviaId] = {
      ...sourceDrift.cardInstances[oliviaId]!,
      rezzed: false,
    };
    const beforeDrift = structuredClone(sourceDrift);
    const driftResult = applyAction(sourceDrift, {
      matchId: sourceDrift.matchId,
      side: "corp",
      actionId: oliviaRez.actionId,
      clientKnownStateVersion: sourceDrift.stateVersion,
      idempotencyKey: "olivia-source-drift",
    });
    expect(driftResult.ok).toBe(false);
    expect(driftResult.state).toEqual(beforeDrift);
    expect(sourceDrift).toEqual(beforeDrift);
    const staleCredits = structuredClone(state);
    staleCredits.corp.credits = 1;
    const beforeStaleCredits = structuredClone(staleCredits);
    const staleCreditResult = applyAction(staleCredits, {
      matchId: staleCredits.matchId,
      side: "corp",
      actionId: oliviaRez.actionId,
      clientKnownStateVersion: staleCredits.stateVersion,
      idempotencyKey: "olivia-stale-cost",
    });
    expect(staleCreditResult.ok).toBe(false);
    expect(staleCreditResult.state).toEqual(beforeStaleCredits);
    expect(staleCredits).toEqual(beforeStaleCredits);

    state = apply(
      state,
      "corp",
      (action) => action.actionId === oliviaRez.actionId,
    );
    expect(state.corp.credits).toBe(0);
    expect(state.cardInstances[iceId]?.rezzed).toBe(true);
    expect(state.run?.discountedRezUsedSourceIdsThisRun).toEqual([oliviaId]);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "rez_ice",
      cardDefinitionId: 444,
      discountedRezSourceDefinitionId: 575,
      discountedRezCostBase: 4,
      temporaryDerezAfterRun: true,
      rezCostPaid: 2,
    });

    state = apply(state, "runner", (action) => action.type === "continue_run");
    expect(state.cardInstances[iceId]?.rezzed).toBe(false);
    expect(state.cardInstances[iceId]?.faceup).toBe(false);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "continue_run",
      temporaryDiscountedRunEndDerez: true,
      derezzedCount: 1,
    });
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("shows Black Ice Quality Assurance strength bonus on Olivia-rezzed Cinderella", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "v1919-olivia-black-ice-quality-cinderella-badge",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: MECHANIC_SMOKE_DECKS.agendaScoring.runner,
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.agendaScoring.corp,
          id: "onr_v1_corp_v1919_olivia_black_ice_quality_cinderella",
          cards: [
            ...MECHANIC_SMOKE_DECKS.agendaScoring.corp.cards,
            { id: 403, quantity: 1 },
            { id: 440, quantity: 1 },
          ],
        },
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 4;
    state.corp.maxHandSize = 100;
    scoreCorpAgendaForTest(state, 403);
    const oliviaId = putCorpRootInRemote(state, 575);
    state.cardInstances[oliviaId] = {
      ...state.cardInstances[oliviaId]!,
      faceup: true,
      rezzed: true,
    };
    const iceId = putCorpIceOnServer(
      state,
      "r1",
      440,
    );

    state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    const oliviaRez = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "rez_ice" &&
        action.payload?.cardId === iceId &&
        action.payload?.discountedRezSourceCardId === oliviaId,
    );

    state = apply(
      state,
      "corp",
      (action) => action.actionId === oliviaRez.actionId,
    );
    const iceRef = state.cardInstances[iceId]!.publicInstallation;
    expect(iceRef).toMatch(/^installed-position-v2:\d+$/);
    const runnerView = getPlayerView(state, "runner");
    const visibleIce = runnerView.servers
      .find((server) => server.id === "r1")
      ?.ice.find((ice) => ice.instanceId === iceRef);
    expect(visibleIce).toMatchObject({
      known: true, definitionId: 440, rezzed: true,
    });
    expect(runnerView.run?.encounteredIce?.instanceId).toBe(iceRef);
    expect(JSON.stringify(runnerView)).not.toContain(JSON.stringify(iceId));
    expect(visibleIce?.strength).toBe(8);
    expect(visibleIce?.strengthModifier).toBe(2);
  });

  it("keeps Olivia Salazar normal ICE rez actions when regular rez cost is payable", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "v1919-olivia-normal-rez-still-payable",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: MECHANIC_SMOKE_DECKS.agendaScoring.runner,
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.agendaScoring.corp,
          id: "onr_v1_corp_v1919_olivia_normal_rez",
          cards: [
            ...MECHANIC_SMOKE_DECKS.agendaScoring.corp.cards,
            { id: 444, quantity: 1 },
          ],
        },
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 20;
    state.corp.maxHandSize = 100;
    const oliviaId = putCorpRootInRemote(state, 575);
    state.cardInstances[oliviaId] = {
      ...state.cardInstances[oliviaId]!,
      faceup: true,
      rezzed: true,
    };
    const iceId = putCorpIceOnServer(
      state,
      "r1",
      444,
    );

    state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    const actions = getLegalActions(state, "corp").filter(
      (action) => action.type === "rez_ice" && action.payload?.cardId === iceId,
    );
    const normalRez = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "rez_ice" &&
        action.payload?.cardId === iceId &&
        !action.payload?.discountedRezSourceCardId,
    );
    const oliviaRez = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "rez_ice" &&
        action.payload?.cardId === iceId &&
        action.payload?.discountedRezSourceCardId === oliviaId,
    );
    expect(actions).toHaveLength(2);
    expect(normalRez.costs[0]?.credits).toBe(4);
    expect(normalRez.payload?.rezCostPaid).toBeUndefined();
    expect(oliviaRez.costs[0]?.credits).toBe(2);
    expect(oliviaRez.payload).toMatchObject({
      discountedRezSourceCardId: oliviaId,
      discountedRezCostBase: 4,
      rezCostPaid: 2,
    });
  });

  it("quotes Olivia Salazar ICE rez costs without mutating state", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "v1919-olivia-quote-no-mutation",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: MECHANIC_SMOKE_DECKS.agendaScoring.runner,
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.agendaScoring.corp,
          id: "onr_v1_corp_v1919_olivia_quote_no_mutation",
          cards: [
            ...MECHANIC_SMOKE_DECKS.agendaScoring.corp.cards,
            { id: 444, quantity: 1 },
          ],
        },
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 20;
    state.corp.maxHandSize = 100;
    const oliviaId = putCorpRootInRemote(state, 575);
    state.cardInstances[oliviaId] = {
      ...state.cardInstances[oliviaId]!,
      faceup: true,
      rezzed: true,
    };
    const iceId = putCorpIceOnServer(
      state,
      "r1",
      444,
    );
    state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );

    const beforeHash = hashState(state);
    const beforeState = structuredClone(state);
    const normalQuote = quoteCorpRezCost(state, iceId);
    const oliviaQuote = quoteCorpRezCost(state, iceId, {
      discountedRezSourceCardId: oliviaId,
    });

    expect(hashState(state)).toBe(beforeHash);
    expect(state).toEqual(beforeState);
    expect(normalQuote.finalCredits).toBe(4);
    expect(normalQuote.costs).toEqual([{ credits: 4 }]);
    expect(normalQuote.publicPayload).toEqual({ cardId: iceId });
    expect(oliviaQuote.finalCredits).toBe(2);
    expect(oliviaQuote.costs).toEqual([{ credits: 2 }]);
    expect(oliviaQuote.publicPayload).toMatchObject({
      cardId: iceId,
      discountedRezSourceCardId: oliviaId,
      discountedRezSourceDefinitionId: 575,
      discountedRezCostBase: 4,
      temporaryDerezAfterRun: true,
      rezCostPaid: 2,
      rezCostReductionAmount: 2,
    });
  });

  it("expires native Pox and Fait markers when the last card leaves a fort and its ID is reused", () => {
    // Controlled starting board; every counter and subsequent move is native.
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.agendaScoring("v1919-fait-remote-counter"),
    );
    state.runner.credits = 20;
    installRunnerProgramForTest(state, 237);
    addInstalledRunnerProgramForTest(state, 261, "u49_pox");
    state.runner.memoryUsed += 1;
    const oldRoot = putCorpRootInRemote(state, 575);
    const agendaId = moveCorpCardToHq(state, 588);
    expect(
      state.corp.servers.find((server) => server.id === "r1")?.root,
    ).toEqual([oldRoot]);
    expect(state.poxCountersByServer?.r1).toBeUndefined();
    expect(state.serverAgendaCostCountersByServer?.r1).toBeUndefined();
    expect(validateGameState(state).ok).toBe(true);
    const initial = structuredClone(state);
    function runThen(trash: boolean) {
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "r1",
      );
      state = passRootRezWindowBeforeAccessIfOpen(state);
      if (
        getLegalActions(state, "runner").some(
          (action) => action.type === "access_card",
        )
      )
        state = apply(
          state,
          "runner",
          (action) => action.type === "access_card",
        );
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === (trash ? "trash_accessed_card" : "decline_trash"),
      );
      expect(state.run).toBeUndefined();
    }
    runThen(false);
    expect(state.poxCountersByServer?.r1).toBe(1);
    expect(state.serverAgendaCostCountersByServer?.r1).toBe(1);
    for (const side of ["runner", "corp"] as const) {
      const counters = getPlayerView(state, side).servers.find(
        (server) => server.id === "r1",
      )?.counterDisplays;
      expect(counters).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: "pox", amount: 1 }),
          expect.objectContaining({ id: "agenda_cost_virus", amount: 1 }),
        ]),
      );
    }
    runThen(true);
    expect(state.corp.archives).toContain(oldRoot);
    expect(state.corp.servers.some((server) => server.id === "r1")).toBe(false);
    const afterCollapse = [
      state.poxCountersByServer?.r1,
      state.serverAgendaCostCountersByServer?.r1,
    ];
    state = apply(state, "runner", (action) => action.type === "end_turn");
    while (state.pendingChoice?.source === "discard_phase")
      state = applyChoice(
        state,
        state.pendingChoice.side,
        state.pendingChoice.options[0]!.id,
      );
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === agendaId &&
        action.payload?.serverId === "new_remote" &&
        action.payload?.placement === "root",
    );
    expect(
      state.corp.servers.find((server) => server.id === "r1")?.root,
    ).toEqual([agendaId]);
    expect(validateGameState(state).ok).toBe(true);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (!replay.ok) throw Error("Fort lifecycle replay failed");
    expect(hashState(replay.state)).toBe(hashState(state));
    // Replay intentionally retains the actual journal anchor and new events,
    // not the pre-anchor history. Compare the same explicit replay window.
    const matchingReplayFrame = {
      ...state,
      eventLog: state.eventLog.slice(initial.eventLog.length - 1),
    };
    expect(replay.state.eventLog).toEqual(matchingReplayFrame.eventLog);
    expect(replay.state.randomDrawRecords).toEqual(state.randomDrawRecords);
    for (const side of ["runner", "corp"] as const)
      expect(getPlayerView(replay.state, side)).toEqual(
        getPlayerView(matchingReplayFrame, side),
      );
    const knownAgenda = getPlayerView(state, "corp")
      .servers.find((server) => server.id === "r1")!
      .root.find((card) => card.instanceId === agendaId)!;
    const visibleCounters = (["runner", "corp"] as const).map(
      (side) =>
        getPlayerView(state, side)
          .servers.find((server) => server.id === "r1")
          ?.counterDisplays?.filter(
            (counter) =>
              counter.id === "pox" || counter.id === "agenda_cost_virus",
          ) ?? [],
    );
    // Compare the same legal install with an unburdened new fort. This
    // companion adds only a known HQ ICE if needed; not another played game.
    const quoteState = structuredClone(state);
    const iceId = addCorpCardToHqForTest(quoteState, 450, "u49_ice_quote");
    const offers = getLegalActions(quoteState, "corp");
    const reuseOffer = offers.find(
      (action) =>
        action.type === "install_card" &&
        action.source === iceId &&
        action.payload?.serverId === "r1" &&
        action.payload?.placement === "ice",
    );
    const newOffer = offers.find(
      (action) =>
        action.type === "install_card" &&
        action.source === iceId &&
        action.payload?.serverId === "new_remote" &&
        action.payload?.placement === "ice",
    );
    expect(reuseOffer).toBeDefined();
    expect(newOffer).toBeDefined();
    expect(afterCollapse).toEqual([undefined, undefined]);
    expect(state.poxCountersByServer?.r1).toBeUndefined();
    expect(state.serverAgendaCostCountersByServer?.r1).toBeUndefined();
    expect(visibleCounters).toEqual([[], []]);
    expect(knownAgenda.advancementRequirement).toBe(3);
    expect(knownAgenda.agendaDifficultyModifier ?? 0).toBe(0);
    expect(reuseOffer!.costs).toEqual(newOffer!.costs);
    const availableCredits = quoteState.corp.credits;
    const installed = apply(quoteState, "corp", (action) => action.actionId === reuseOffer!.actionId);
    expect(installed.corp.credits).toBe(availableCredits);
    expect(installed.corp.servers.find((server) => server.id === "r1")?.ice).toContain(iceId);
  });

  it("binds Fait Accompli counters to the successful remote fort and raises only that agenda difficulty", () => {
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.agendaScoring("v1919-fait-remote-counter"),
    );
    state.runner.credits = 20;
    installRunnerProgramForTest(state, 237);
    putCorpRootInRemote(state, 575);

    const makeSuccessfulRemoteRun = (input: GameState): GameState => {
      let next = apply(
        input,
        "runner",
        (action) =>
          action.type === "start_run" &&
          action.payload?.serverId === "r1",
      );
      next = passRootRezWindowBeforeAccessIfOpen(next);
      if (
        getLegalActions(next, "runner").some(
          (action) => action.type === "access_card",
        )
      )
        next = apply(next, "runner", (action) => action.type === "access_card");
      if (
        getLegalActions(next, "runner").some(
          (action) => action.type === "decline_trash",
        )
      )
        next = apply(
          next,
          "runner",
          (action) => action.type === "decline_trash",
        );
      return next;
    };

    state = makeSuccessfulRemoteRun(state);
    state = makeSuccessfulRemoteRun(state);
    expect(state.serverAgendaCostCountersByServer?.r1).toBe(2);

    const remoteOne = state.corp.servers.find((server) => server.id === "r1");
    if (!remoteOne) throw new Error("r1 missing");
    const agendaId = findCard(state, 588);
    removeEverywhere(state, agendaId);
    remoteOne.root.push(agendaId);
    state.cardInstances[agendaId] = {
      ...state.cardInstances[agendaId]!,
      zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
      advancementCounters: 3,
      faceup: false,
      rezzed: false,
    };
    if (state.run) {
      delete state.run;
    }

    expect(state.cardInstances[agendaId]?.zone).toMatchObject({
      side: "corp",
      zone: "serverRoot",
      serverId: "r1",
    });
    // The test arranges the same agenda at the scoring boundary after the real runs.
    state = apply(state, "runner", (action) => action.type === "end_turn");
    while (state.pendingChoice?.source === "discard_phase")
      state = applyChoice(
        state,
        state.pendingChoice.side,
        state.pendingChoice.options[0]!.id,
      );
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    const knownAgenda = (input: GameState, serverId: string) =>
      getPlayerView(input, "corp").servers.find((s) => s.id === serverId)!
        .root.find((card) => card.instanceId === agendaId);
    const scoreOffer = (input: GameState) =>
      getLegalActions(input, "corp").find(
        (action) =>
          action.type === "score_agenda" &&
          action.payload?.cardId === agendaId,
      );
    expect(knownAgenda(state, "r1")).toMatchObject({
      advancementRequirement: 4,
      agendaDifficultyModifier: 1,
    });
    expect(scoreOffer(state)).toBeUndefined();

    const elsewhere = structuredClone(state);
    const previousFort = elsewhere.corp.servers.find((s) => s.id === "r1")!;
    previousFort.root = previousFort.root.filter((id) => id !== agendaId);
    elsewhere.corp.servers.push({
      id: "r99",
      kind: "remote",
      label: "Remote 99",
      root: [agendaId],
      ice: [],
    });
    elsewhere.cardInstances[agendaId]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: "r99",
    };
    expect(knownAgenda(elsewhere, "r99")?.advancementRequirement).toBe(3);
    const score = scoreOffer(elsewhere);
    expect(score).toBeDefined();
    const scored = apply(elsewhere, "corp", (a) => a.actionId === score!.actionId);
    expect(scored.corp.scoreArea).toContain(agendaId);
  });
});

describe("V1.9.20 Global Modifier/Special-State WIP", () => {
  it("adds all V1.9.20 WIP runtime definitions without release-promoting V1.9.21", () => {
    expect([...MECHANIC_SMOKE_CARD_IDS.globalModifiers].sort((a, b) => a - b)).toEqual([
      234, 241, 345, 346, 372, 380, 383, 402, 403, 404, 412, 416, 417, 430, 525,
      534, 536, 537, 539, 543, 544, 546, 547, 550, 555, 572,
    ]);
    for (const definitionId of MECHANIC_SMOKE_CARD_IDS.globalModifiers) {
      const definition = CARD_DEFINITIONS_BY_ID[definitionId];
      expect(definition?.implementationStatus, String(definitionId)).toBe(
        "playable_mvp",
      );
      expect(definition?.rulesText, String(definitionId)).not.toContain("WIP");
      if (CARD_SPEC_RUNTIME_DEFINITION_IDS.has(definitionId))
        expect(definition?.mechanics.length, String(definitionId)).toBeGreaterThan(0);
      else
        expect(definition?.mechanics.join(" "), String(definitionId)).toMatch(
          /persistent_special_state|action_economy|modify_hand_limit|modify_memory_limit|global_static_modifier|meat_damage|tag_condition/,
        );
    }
    expect(
      CARD_DEFINITIONS_BY_ID[488]?.implementationStatus,
    ).toBe("playable_mvp");
  });

  it("scores Encryption Breakthrough with code-gate reveal credits and a scored code-gate strength modifier", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "v1920-encryption-breakthrough-code-gates",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
          id: "onr_v1_corp_v1920_encryption_breakthrough_code_gate",
          cards: [
            ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards,
            { id: 442, quantity: 1 },
          ],
        },
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 30;
    state.corp.clicks = 10;
    state.corp.maxHandSize = 99;
    moveCorpCardToHq(state, 412);
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) ===
          412,
    );
    const codeGateId = putCorpIceOnServer(
      state,
      "rd",
      442,
    );
    for (let index = 0; index < 5; index += 1) {
      state = apply(
        state,
        "corp",
        (action) =>
          action.type === "advance_card" &&
          sourceDefinition(state, action) ===
            412,
      );
    }
    const creditsBeforeScore = state.corp.credits;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "score_agenda" &&
        sourceDefinition(state, action) ===
          412,
    );
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      visibility: "hidden_info_barrier",
      minSelections: 0,
      maxSelections: 1,
    });
    state = applyChoices(state, "corp", [`card_${codeGateId}`]);
    expect(state.corp.credits).toBe(creditsBeforeScore + 1);
    expect(state.cardInstances[codeGateId]?.faceup).toBe(true);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      abilityId: "scored_subtype_reveal",
      hiddenZoneAction: "scored_subtype_reveal_code_gates",
      revealedCount: 1,
      gainedCredits: 1,
    });
  });

  it("uses I Got a Rock only against a double-tagged Runner with agenda-point costs", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "v1920-i-got-a-rock-tagged-finisher",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 20;
    state.runner.tags = 2;
    drawRunnerCardsForTest(state, 5);
    const scoredAgendaId = scoreCorpAgendaForTest(
      state,
      416,
    );
    const rockId = putCorpRootInRemote(state, 539);
    state.cardInstances[rockId] = {
      ...state.cardInstances[rockId]!,
      faceup: true,
      rezzed: true,
    };
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "gain_credit" &&
        action.payload?.v1920AssetAbility === "tagged_meat_damage",
    );

    expect(state.corp.scoreArea).toContain(scoredAgendaId);
    expect(state.specialZones?.removedFromGame ?? []).not.toContain(
      scoredAgendaId,
    );
    expect(state.cardInstances[scoredAgendaId]?.agendaPointsSpent).toBe(3);
    expect(agendaPoints(state, "corp")).toBe(0);
    expect(state.winner).toBe("corp");
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "gain_credit",
      abilityId: "tagged_meat_damage",
      agendaPointCost: 3,
      agendaPointCostPaid: 3,
      spentAgendaDefinitionIds: String(416),
      damageResolved: true,
      damageType: "meat",
      damageAmount: 15,
      flatline: true,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"grip"|cardInstances|privatePayload/,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("uses Emergency Self-Construct as a flatline replacement without leaking grip cards", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "v1920-emergency-self-construct-flatline",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
          id: "onr_v1_corp_v1920_emergency_self_construct_flatline",
          cards: [
            { id: 514, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards,
          ],
        },
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 20;
    state.corp.credits = 20;
    state.runner.tags = 1;
    state.runner.coreDamage = 1;
    const emergencyId = installRunnerProgramForTest(
      state,
      234,
    );
    emptyRunnerGripForTest(state);
    drawRunnerCardsForTest(state, 2);
    const gripCardsLost = state.runner.grip.slice();
    moveCorpCardToHq(state, 514);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;

    state = apply(state, "runner", (action) => action.type === "end_turn");
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 514,
    );
    expect(state.pendingChoice?.source).toContain("replacement");
    const replacementOption = getPlayerView(
      state,
      "runner",
    ).pendingChoice?.options.find((option) => option.id !== "pass")?.id;
    expect(replacementOption).toBeDefined();

    state = applyChoice(state, "runner", String(replacementOption));

    expect(state.winner).toBeNull();
    expect(state.runner.coreDamage).toBe(0);
    expect(state.runner.maxHandSize).toBe(4);
    expect(state.runnerActionsPerTurnOverride).toBe(3);
    expect(state.runnerPermanentMeatDamagePrevention).toBe(true);
    expect(state.runner.heap).toContain(emergencyId);
    for (const gripCardId of gripCardsLost) {
      expect(state.runner.heap).toContain(gripCardId);
    }
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      replacementDecision: "apply",
      replacementOutcome: "replaced",
      flatlineReplacementAbility: "installed_flatline_prevention",
      sourceDefinitionId: 234,
      preventedAmount: 4,
      coreDamageRemoved: 1,
      gripCardsLost: 2,
      runnerMaxHandSizeAfter: 4,
      runnerActionsPerTurnOverride: 3,
      permanentMeatDamagePrevention: true,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"cardInstances"|"privatePayload"|"grip"|"stack"/,
    );
    const afterPermanentPrevention = applyEffectCommands(state, [
      {
        type: "do_damage",
        randomSource: ["g", 0],
        damageType: "meat",
        amount: 1,
        source: "typed_emergency_flatline_replacement_witness",
      },
    ]);
    expect(afterPermanentPrevention.pendingChoice).toBeUndefined();
    expect(afterPermanentPrevention.runner.grip).toEqual(state.runner.grip);
    expect(afterPermanentPrevention.runnerPermanentMeatDamagePrevention).toBe(
      true,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("does not offer Emergency Self-Construct as ordinary meat-damage prevention before flatlining", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "v1920-emergency-self-construct-prevention",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
          id: "onr_v1_corp_v1920_emergency_self_construct_prevention",
          cards: [
            { id: 514, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards,
          ],
        },
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 20;
    state.corp.credits = 20;
    state.runner.tags = 1;
    installRunnerProgramForTest(state, 234);
    emptyRunnerGripForTest(state);
    drawRunnerCardsForTest(state, 5);
    moveCorpCardToHq(state, 514);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;

    state = apply(state, "runner", (action) => action.type === "end_turn");
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    const beforeDamage = structuredClone(state);
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 514,
    );
    expect(state.pendingChoice).toBeUndefined();
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    expect(state.winner).toBeNull();
    expect(state.runner.grip).toHaveLength(1);
    const draws = state.randomDrawRecords.slice(beforeDamage.randomDrawRecords.length);
    expect(draws).toHaveLength(4);
    const remaining = [...beforeDamage.runner.grip];
    const expectedTrashed = draws.map((draw) => {
      expect(draw.purpose.slice(0, 2)).toEqual([11, 1]);
      return remaining.splice(Math.floor(draw.value * remaining.length), 1)[0]!;
    });
    expect(state.runner.grip).toEqual(remaining);
    expect(state.runner.heap).toEqual([...beforeDamage.runner.heap, ...expectedTrashed]);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "play_operation",
      damageResolved: true,
      damageType: "meat",
      damageAmount: 4,
      flatline: false,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"cardInstances"|"privatePayload"|"grip"|"stack"/,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("scores Ice Transmutation and persists a public rezzed-ICE modifier", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "v1920-ice-transmutation-target",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 20;
    state.corp.clicks = 10;
    const iceId = putCorpIceOnServer(state, "rd", 444);
    state.cardInstances[iceId] = {
      ...state.cardInstances[iceId]!,
      faceup: true,
      rezzed: true,
    };
    const agendaId = putCorpRootInRemote(state, 416);
    state.cardInstances[agendaId] = {
      ...state.cardInstances[agendaId]!,
      advancementCounters: 5,
    };
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "score_agenda" && action.payload?.cardId === agendaId,
    );

    expect(state.pendingChoice?.source).toContain(
      "card_implementation_primitive.select_rezzed_ice_mark_modifier",
    );
    expect(state.pendingChoice).toMatchObject({
      sourceCardInstanceId: agendaId,
      sourceCardDefinitionId: 416,
    });
    expect(getPlayerView(state, "corp").pendingChoice?.options[0]?.value).toBe(
      iceId,
    );
    state = applyChoices(state, "corp", [`card_${iceId}`]);

    expect(cardCounterAmount(state, iceId, "mark")).toBe(1);
    const visibleIce = getPlayerView(state, "corp")
      .servers.find((server) => server.id === "rd")
      ?.ice.find((card) => card.instanceId === iceId);
    expect(visibleIce?.counterDisplays).toContainEqual({
      id: "ice_mark_modifier",
      amount: 1,
      displayKind: "generic_counter",
      label: "ICE-Modifikator",
      ariaLabel: "1 ICE-Mark-Modifikator",
      counterType: "mark",
      usageHint: "status_marker",
    });
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      abilityId: "scored_rezzed_ice_mark_modifier",
      targetIceDefinitionId: 444,
      strengthBonus: 1,
      cardImplementationDuplicateEachSelfProvidedSubroutinePerCounter: true,
    });
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("installs V1.9.20 MRAM hardware through legal actions and recomputes visible hand size", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "v1920-mram-memory",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 20;
    moveRunnerCardToGrip(state, 345);
    moveRunnerCardToGrip(state, 346);

    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const beforeMemoryLimit = state.runner.memoryLimit;
    const beforeMaxHandSize = getPlayerView(state, "runner").own.maxHandSize;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 345,
    );
    expect(state.runner.memoryLimit).toBe(beforeMemoryLimit);
    expect(getPlayerView(state, "runner").own.maxHandSize).toBe(
      beforeMaxHandSize + 3,
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 346,
    );
    expect(state.runner.memoryLimit).toBe(beforeMemoryLimit);

    const runnerView = getPlayerView(state, "runner");
    expect(runnerView.own.memoryLimit).toBe(beforeMemoryLimit);
    expect(runnerView.own.maxHandSize).toBe(beforeMaxHandSize + 5);
    const modifiers = collectActiveModifiers(state).filter(
      (modifier) => modifier.kind === "max_hand_size",
    );
    expect(modifiers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourceDefinitionId: 345,
          kind: "max_hand_size",
          side: "runner",
          amount: 3,
          duration: "while_installed",
          target: { kind: "side", id: "runner" },
          visibility: "public",
        }),
        expect.objectContaining({
          sourceDefinitionId: 346,
          kind: "max_hand_size",
          side: "runner",
          amount: 2,
          duration: "while_installed",
          target: { kind: "side", id: "runner" },
          visibility: "public",
        }),
      ]),
    );
    expect(modifiers.reduce((sum, modifier) => sum + modifier.amount, 0)).toBe(
      5,
    );
    expect(
      runnerView.own.rig?.find(
        (card) => card.definitionId === 345,
      )?.maxHandSizeBonus,
    ).toBe(3);
    expect(
      runnerView.own.rig?.find(
        (card) => card.definitionId === 346,
      )?.maxHandSizeBonus,
    ).toBe(2);
    expect(
      getPlayerView(state, "corp").opponent.rig?.some(
        (card) => card.definitionId === 345,
      ),
    ).toBe(true);
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("uses rezzed V1.9.20 action-economy assets through explicit legal actions", () => {
    for (const definitionId of [546]) {
      let state = apply(
        createGameAfterSetup({
          seed: `v1920-asset-actions-${definitionId}`,
          runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
          corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
          agendaPointsToWin: 7,
        }),
        "corp",
        (action) => action.type === "mandatory_draw",
      );
      state.corp.credits = 20;
      state.corp.clicks = 3;
      state.corp.maxHandSize = 100;

      const assetId = putCorpRootInRemote(state, definitionId);
      state.cardInstances[assetId] = {
        ...state.cardInstances[assetId]!,
        faceup: true,
        rezzed: true,
        advancementCounters: 1,
      };
      const initial = structuredClone(state);
      const replayStart = state.eventLog.length;
      const clicksBefore = state.corp.clicks;
      state = apply(
        state,
        "corp",
        (action) =>
          action.type === "activated_card_ability" &&
          String(action.payload?.cardId) === assetId,
      );

      expect(state.corp.clicks, String(definitionId)).toBe(clicksBefore + 1);
      expect(state.eventLog.at(-1)?.publicPayload, String(definitionId)).toMatchObject({
        actionType: "activated_card_ability",
        gainedActions: 1,
        corpClicksAfter: clicksBefore + 1,
      });
      expect(
        JSON.stringify(state.eventLog.at(-1)?.publicPayload),
        String(definitionId),
      ).not.toMatch(
        /"privatePayload"|"cardInstances"|"hq"\s*:|"rd"\s*:|"Simple Agenda"|"Simple Economy Operation"/,
      );
      expect(
        getPlayerView(state, "runner").opponent.handCount,
        String(definitionId),
      ).toBe(state.corp.hq.length);
      expect(
        JSON.stringify(getPlayerView(state, "runner").opponent),
        String(definitionId),
      ).not.toContain("Simple Economy Operation");
      const replay = replayEvents(initial, state.eventLog.slice(replayStart));
      expect(replay.ok, String(definitionId)).toBe(true);
      expect(hashState(replay.state), String(definitionId)).toBe(hashState(state));
    }
  });

  it("applies Newsgroup Taunting as a rezzed start-of-run tax", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "v1920-newsgroup-taunting-run-tax",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 1;
    state.runner.clicks = 4;
    state.corp.credits = 10;
    const newsgroupId = putCorpRootInRemote(
      state,
      544,
    );
    state.cardInstances[newsgroupId] = {
      ...state.cardInstances[newsgroupId]!,
      faceup: true,
      rezzed: true,
    };
    putCorpCardOnTopOfRd(state, 596);

    const legal = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    expect(legal.costs[0]?.credits).toBe(1);
    expect(legal.payload).toMatchObject({
      runStartTaxCredits: 1,
      runStartTaxSourceDefinitionIds: String(544),
    });
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(
      state,
      "runner",
      (action) => action.actionId === legal.actionId,
    );
    expect(state.runner.credits).toBe(0);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "start_run",
      runStartTaxCredits: 1,
      runStartTaxSourceDefinitionIds: String(544),
      runnerCreditsAfter: 0,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"privatePayload"|"cardInstances"|"hq"\s*:|"rd"\s*:|"Simple Economy Operation"/,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));

    let poorRunner = toRunnerTurn(
      createGameAfterSetup({
        seed: "v1920-newsgroup-taunting-run-tax-insufficient",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    poorRunner.runner.credits = 0;
    poorRunner.runner.clicks = 4;
    const poorNewsgroupId = putCorpRootInRemote(
      poorRunner,
      544,
    );
    poorRunner.cardInstances[poorNewsgroupId] = {
      ...poorRunner.cardInstances[poorNewsgroupId]!,
      faceup: true,
      rezzed: true,
    };
    expect(
      getLegalActions(poorRunner, "runner").some(
        (action) => action.type === "start_run",
      ),
    ).toBe(false);
  });

  it("rejects wrong-side and stale V1.9.20 action-economy asset actions", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "v1920-asset-actions-revalidation",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 20;
    state.corp.clicks = 3;
    state.corp.maxHandSize = 100;
    const assetId = putCorpRootInRemote(
      state,
      546,
    );
    state.cardInstances[assetId] = {
      ...state.cardInstances[assetId]!,
      faceup: true,
      rezzed: true,
      advancementCounters: 1,
    };
    const legal = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "activated_card_ability" &&
        String(action.payload?.cardId) === assetId,
    );

    const before = structuredClone(state);
    const wrongSide = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: legal.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "v1920-wrong-side",
    });
    expect(wrongSide.ok).toBe(false);
    if (!wrongSide.ok) expect(wrongSide.error.code).toBe("ERR_WRONG_SIDE");
    expect(state).toEqual(before);
    expect(wrongSide.state).toEqual(before);

    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: legal.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
      idempotencyKey: "v1920-stale",
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe("ERR_STALE_STATE");
    expect(state).toEqual(before);
    expect(stale.state).toEqual(before);
  });

  it("applies Fortress Architects as a Corp ICE install-cost modifier", () => {
    const corpDeck: DeckDefinition = {
      ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
      cards: [
        ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards,
        { id: 589, quantity: 1 },
        { id: 590, quantity: 1 },
      ],
    };
    let state = apply(
      createGameAfterSetup({
        seed: "v1920-fortress-install-cost",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck,
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 20;
    state.corp.maxHandSize = 100;
    const fortressId = putCorpRootInRemote(
      state,
      536,
    );
    putCorpIceOnServer(state, "rd", 589);
    putCorpIceOnServer(state, "rd", 590);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "rez_card" &&
        sourceDefinition(state, action) === 536,
    );
    const iceId = moveCorpCardToHq(state, 444);
    const legal = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === iceId &&
        action.payload?.serverId === "rd",
    );
    expect(legal.costs[0]?.credits).toBe(1);
    expect(legal.payload).toMatchObject({
      iceInstallBaseCost: 2,
      iceInstallAdditionalCost: 0,
      iceInstallReduction: 1,
      iceInstallTotalCost: 1,
      iceInstallReductionSourceDefinitionIds: String(536),
    });

    const stale = structuredClone(state);
    stale.cardInstances[fortressId] = {
      ...stale.cardInstances[fortressId]!,
      rezzed: false,
    };
    const rejected = applyAction(stale, {
      matchId: stale.matchId,
      side: "corp",
      actionId: legal.actionId,
      clientKnownStateVersion: stale.stateVersion,
      idempotencyKey: "v1920-fortress-install-cost-stale",
    });
    expect(rejected.ok).toBe(false);

    const creditsBefore = state.corp.credits;
    state = apply(
      state,
      "corp",
      (action) => action.actionId === legal.actionId,
    );
    expect(state.corp.credits).toBe(creditsBefore - 1);
    expect(
      state.corp.servers.find((server) => server.id === "rd")?.ice,
    ).toContain(iceId);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "install_card",
      iceInstallBaseCost: 2,
      iceInstallReduction: 1,
      iceInstallTotalCost: 1,
      iceInstallReductionSourceDefinitionIds: String(536),
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"privatePayload"|"cardInstances"|"hq"\s*:|"rd"\s*:|"Simple Agenda"|"Simple Economy Operation"/,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("does not apply Fortress Architects install-cost modifier when inactive or for non-ICE installs", () => {
    const corpDeck: DeckDefinition = {
      ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
      cards: [
        ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards,
        { id: 589, quantity: 1 },
        { id: 590, quantity: 1 },
      ],
    };
    let unrezzed = apply(
      createGameAfterSetup({
        seed: "v1920-fortress-install-cost-unrezzed",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck,
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    unrezzed.corp.credits = 20;
    putCorpRootInRemote(unrezzed, 536);
    putCorpIceOnServer(unrezzed, "rd", 589);
    putCorpIceOnServer(unrezzed, "rd", 590);
    const unrezzedIceId = moveCorpCardToHq(unrezzed, 444);
    const unrezzedInstall = mustAction(
      unrezzed,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === unrezzedIceId &&
        action.payload?.serverId === "rd",
    );
    expect(unrezzedInstall.costs[0]?.credits).toBe(2);
    expect(unrezzedInstall.payload?.iceInstallReduction).toBe(0);
    expect(
      unrezzedInstall.payload?.iceInstallReductionSourceDefinitionIds,
    ).toBeUndefined();

    let nonIce = apply(
      createGameAfterSetup({
        seed: "v1920-fortress-install-cost-non-ice",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    nonIce.corp.credits = 20;
    putCorpRootInRemote(nonIce, 536);
    nonIce = apply(
      nonIce,
      "corp",
      (action) =>
        action.type === "rez_card" &&
        sourceDefinition(nonIce, action) === 536,
    );
    const regionId = moveCorpCardToHq(nonIce, 572);
    const regionInstall = mustAction(
      nonIce,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === regionId &&
        action.payload?.serverId === "r1",
    );
    expect(regionInstall.costs[0]?.credits).toBe(2);
    expect(regionInstall.payload?.iceInstallReduction).toBeUndefined();
  });

  it("does not apply Fortress Architects install-cost modifier to Runner installs", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "v1920-fortress-install-cost-runner-install",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 20;
    state.runner.credits = 20;
    putCorpRootInRemote(state, 536);
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "rez_card" &&
        sourceDefinition(state, action) === 536,
    );
    state = toRunnerTurnFromCorpMain(state);
    const decoderId = moveRunnerCardToGrip(state, 591);
    const legal = mustAction(
      state,
      "runner",
      (action) => action.type === "install_card" && action.source === decoderId,
    );
    expect(legal.costs[0]).toMatchObject({ clicks: 1, credits: 3 });
    expect(legal.payload?.iceInstallReduction).toBeUndefined();
    expect(
      legal.payload?.iceInstallReductionSourceDefinitionIds,
    ).toBeUndefined();
    expect(legal.payload?.iceInstallTotalCost).toBeUndefined();

    const creditsBefore = state.runner.credits;
    state = apply(
      state,
      "runner",
      (action) => action.actionId === legal.actionId,
    );
    expect(state.runner.credits).toBe(creditsBefore - 3);
    expect(state.runner.rig.programs).toContain(decoderId);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "install_card",
      cardDefinitionId: 591,
    });
    expect(state.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
      "iceInstallReduction",
    );
    expect(state.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
      "iceInstallReductionSourceDefinitionIds",
    );
  });

  it("projects V1.9.20 scored-agenda handlimit modifiers through PlayerViews", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "v1920-main-office-handlimit",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 20;
    state.corp.clicks = 10;
    state.corp.maxHandSize = 5;

    moveCorpCardToHq(state, 417);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 417,
    );
    for (let index = 0; index < 4; index += 1) {
      state = apply(
        state,
        "corp",
        (action) =>
          action.type === "advance_card" &&
          sourceDefinition(state, action) ===
            417,
      );
    }
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "score_agenda" &&
        sourceDefinition(state, action) === 417,
    );

    expect(state.corp.maxHandSize).toBe(5);
    expect(getPlayerView(state, "corp").own.maxHandSize).toBe(7);
    expect(getPlayerView(state, "runner").opponent.maxHandSize).toBe(7);
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"privatePayload"|"cardInstances"|"hq"\s*:|"rd"\s*:|"Simple Economy Operation"/,
    );
    expect(getPlayerView(state, "runner").opponent.handCount).toBe(
      state.corp.hq.length,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("applies Bioweapons Engineering to meat-damage sources before resolution", () => {
    const corpDeck: DeckDefinition = {
      ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
      id: "onr_v1_corp_v1920_bioweapons_meat_damage",
      name: "O:NR V1.9.20 Bioweapons Meat Damage",
      cards: [
        { id: 514, quantity: 1 },
        ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards,
      ],
    };
    let state = apply(
      createGameAfterSetup({
        seed: "v1920-bioweapons-meat-damage",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck,
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 20;
    state.corp.clicks = 20;
    state.corp.maxHandSize = 100;
    state.runner.tags = 1;
    drawRunnerCardsForTest(state, 3);

    moveCorpCardToHq(state, 402);
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) ===
          402 &&
        action.payload?.serverId === "new_remote" &&
        action.payload?.placement === "root",
    );
    for (let index = 0; index < 4; index += 1) {
      state = apply(
        state,
        "corp",
        (action) =>
          action.type === "advance_card" &&
          sourceDefinition(state, action) ===
            402,
      );
    }
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "score_agenda" &&
        sourceDefinition(state, action) === 402,
    );
    expect(
      state.corp.scoreArea.map((id) => state.cardInstances[id]?.definitionId),
    ).toContain(402);

    moveCorpCardToHq(state, 514);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 514,
    );

    const removed = initial.runner.grip.filter(
      (id) => !state.runner.grip.includes(id),
    );
    expect(removed).toHaveLength(5);
    expect(state.runner.grip).toEqual(
      initial.runner.grip.filter((id) => !removed.includes(id)),
    );
    expect([...state.runner.heap].sort()).toEqual(
      [...initial.runner.heap, ...removed].sort(),
    );
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "play_operation",
      cardDefinitionId: 514,
      damageResolved: true,
      damageType: "meat",
      baseDamageAmount: 4,
      damageAmountModifier: 1,
      damageAmount: 5,
      cardsTrashed: 5,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"hq"\s*:|"rd"\s*:|"cardInstances"|"privatePayload"|"grip"/,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("installs Loan from Chiba as a 12-credit gain without recurring counters", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "v1920-loan-install-credit",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 20;
    moveRunnerCardToGrip(state, 380);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 380,
    );
    const loanId = state.runner.rig.resources.find(
      (id) =>
        state.cardInstances[id]?.definitionId === 380,
    );
    expect(loanId).toBeDefined();
    if (!loanId) throw new Error("Missing Loan from Chiba");
    expect(state.runner.credits).toBe(32);
    expect(cardCounterAmount(state, loanId, "recurring_credit")).toBe(0);
    expect(
      getPlayerView(state, "corp").opponent.rig?.find(
        (card) => card.definitionId === 380,
      )?.counters?.recurring_credit,
    ).toBeUndefined();
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      cardDefinitionId: 380,
      resolvedEffects: [
        expect.objectContaining({
          kind: "gain_credits",
          side: "runner",
          amount: 12,
          sourceDefinitionId: 380,
          reason: "card_resolver",
        }),
      ],
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"privatePayload"|"cardInstances"|"hq"\s*:|"rd"\s*:|"Simple Economy Operation"/,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("resolves Loan from Chiba start-of-turn loss from CardImplementation only while installed", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p324-loan-start-runner-turn",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 20;
    state.corp.maxHandSize = 100;
    moveRunnerCardToGrip(state, 380);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 380,
    );
    expect(state.runner.credits).toBe(32);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(state, "runner", (a) => a.payload?.runnerEndTurnActionsForgone === 3);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "end_turn" &&
        action.payload?.cardImplementationLifecycleAction !==
          "end_of_runner_turn",
    );
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state = apply(state, "corp", (action) => action.type === "end_turn");
    expect(state.runner.credits).toBe(31);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "end_turn",
      resolvedEffects: expect.arrayContaining([
        expect.objectContaining({
          kind: "lose_credits",
          side: "runner",
          amount: 1,
          reason: "start_of_turn",
          sourceDefinitionId: 380,
        }),
      ]),
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"privatePayload"|"cardInstances"|"hq"\s*:|"rd"\s*:/,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));

    state.runner.credits = 0;
    state.corp.maxHandSize = 100;
    state = apply(state, "runner", (a) => a.payload?.runnerEndTurnActionsForgone === 4);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "end_turn" &&
        action.payload?.cardImplementationLifecycleAction !==
          "end_of_runner_turn",
    );
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state = apply(state, "corp", (action) => action.type === "end_turn");
    expect(state.runner.credits).toBe(0);
  });

  it("lets the Runner trash Loan from Chiba at end of turn and pays the leave-play penalty once", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p324-loan-end-turn-trash-pay",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 20;
    moveRunnerCardToGrip(state, 380);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 380,
    );
    const loanId = state.runner.rig.resources.find(
      (id) =>
        state.cardInstances[id]?.definitionId === 380,
    );
    expect(loanId).toBeDefined();
    if (!loanId) throw new Error("Missing Loan from Chiba");
    state = apply(state, "runner", (a) => a.payload?.runnerEndTurnActionsForgone === 3);
    const trashAction = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "end_turn" &&
        action.payload?.cardImplementationLifecycleAction ===
          "end_of_runner_turn" &&
        action.payload?.cardId === loanId,
    );
    expect(trashAction).toMatchObject({
      source: loanId,
      expiresAtStateVersion: state.stateVersion,
      payload: {
        cardId: loanId,
        cardImplementationLifecycleAction: "end_of_runner_turn",
        cardImplementationLifecycleLeavePlayPaymentAmount: 10,
        cardImplementationLifecycleLeavePlayPaymentStatus: "payable",
      },
    });
    expect(trashAction.actionId).toContain(loanId);
    expect(JSON.stringify(getLegalActions(state, "corp"))).not.toContain(
      "cardImplementationLifecycleLeavePlayPayment",
    );
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      "cardImplementationLifecycleLeavePlayPayment",
    );
    const removed = structuredClone(state);
    removeEverywhere(removed, loanId);
    expect(
      applyAction(removed, {
        matchId: removed.matchId,
        side: "runner",
        actionId: trashAction.actionId,
        clientKnownStateVersion: removed.stateVersion,
        idempotencyKey: "p324-loan-stale-removed",
      }).ok,
    ).toBe(false);

    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(
      state,
      "runner",
      (action) => action.actionId === trashAction.actionId,
    );
    expect(state.runner.heap).toContain(loanId);
    expect(state.runner.rig.resources).not.toContain(loanId);
    expect(state.runner.credits).toBe(22);
    expect(state.winner).toBeNull();
    expect(state.activeSide).toBe("runner");
    expect(state.phase).toBe("runner_action_phase");
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "end_turn",
      sourceDefinitionId: 380,
      sourceTrashed: true,
      resolvedEffects: [
        expect.objectContaining({
          kind: "pay_credits_or_lose_game",
          side: "runner",
          amount: 10,
          paidCredits: 10,
          gameLost: false,
          reason: "source_left_play",
          sourceDefinitionId: 380,
        }),
        expect.objectContaining({
          kind: "trash_source",
          reason: "end_of_turn",
          sourceDefinitionId: 380,
        }),
      ],
    });
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "end_turn" &&
        action.payload?.cardImplementationLifecycleAction !==
          "end_of_runner_turn",
    );
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state = apply(state, "corp", (action) => action.type === "end_turn");
    expect(state.runner.credits).toBe(22);
    expect(
      serializedDefinitionReferences(JSON.stringify(state.eventLog.at(-1)?.publicPayload ?? {})),
    ).not.toContain(380);
  });

  it("makes the Runner lose the game if Loan from Chiba leaves play without 10 credits", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p324-loan-end-turn-trash-lose",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 0;
    moveRunnerCardToGrip(state, 380);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 380,
    );
    state.runner.credits = 9;
    state = apply(state, "runner", (a) => a.payload?.runnerEndTurnActionsForgone === 3);
    const leavePlayAction = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "end_turn" &&
        action.payload?.cardImplementationLifecycleAction ===
          "end_of_runner_turn",
    );
    expect(leavePlayAction).toMatchObject({
      source: leavePlayAction.payload?.cardId,
      expiresAtStateVersion: state.stateVersion,
      payload: {
        cardImplementationLifecycleLeavePlayPaymentAmount: 10,
        cardImplementationLifecycleLeavePlayPaymentStatus: "unpayable",
      },
    });
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(
      state,
      "runner",
      (action) => action.actionId === leavePlayAction.actionId,
    );
    expect(state.winner).toBe("corp");
    expect(state.gameEndReason).toBe("card_effect");
    expect(state.phase).toBe("game_over");
    expect(state.runner.credits).toBe(9);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "end_turn",
      gameEndReason: "card_effect",
      resolvedEffects: expect.arrayContaining([
        expect.objectContaining({
          kind: "pay_credits_or_lose_game",
          paidCredits: 0,
          gameLost: true,
          winner: "corp",
          sourceDefinitionId: 380,
        }),
      ]),
    });
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("keeps the end-of-runner-turn opportunity open for two optional sources", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "p324-two-loans-end-turn",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    moveRunnerCardToGrip(state, 380);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 380,
    );
    const firstLoanId = state.runner.rig.resources.find(
      (id) =>
        state.cardInstances[id]?.definitionId === 380,
    );
    if (!firstLoanId) throw new Error("Missing first Loan from Chiba");
    const secondLoanId = "loan_from_chiba_second" as CardInstanceId;
    state.cardInstances[secondLoanId] = {
      ...state.cardInstances[firstLoanId]!,
      instanceId: secondLoanId,
    };
    state.runner.rig.resources.push(secondLoanId);
    state.runner.credits = 25;
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const open = mustAction(state, "runner", (a) => a.payload?.runnerEndTurnActionsForgone === 3);
    expect(getLegalActions(state, "runner").filter((a) => a.type === "end_turn")).toEqual([open]);
    state = apply(state, "runner", (a) => a.actionId === open.actionId);
    expect(state.runner.clicks).toBe(0);
    expect(state.runner.credits).toBe(25);
    const trash = mustAction(state, "runner", (a) => a.source === firstLoanId);
    expect(applyAction(initial, {
      matchId: initial.matchId,
      side: "runner",
      actionId: trash.actionId,
      clientKnownStateVersion: initial.stateVersion,
    })).toMatchObject({ ok: false, error: { code: "ERR_UNKNOWN_ACTION" } });

    for (const loanId of [firstLoanId, secondLoanId]) {
      expect(getLegalActions(state, "runner").every((a) => a.type === "end_turn")).toBe(true);
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "end_turn" &&
          action.payload?.cardImplementationLifecycleAction ===
            "end_of_runner_turn" &&
          action.payload.cardId === loanId,
      );
      expect(state.activeSide).toBe("runner");
      expect(state.phase).toBe("runner_action_phase");
      expect(state.runner.heap).toContain(loanId);
    }
    expect(state.runner.credits).toBe(5);
    expect(
      getLegalActions(state, "runner").filter(
        (action) =>
          action.payload?.cardImplementationLifecycleAction ===
          "end_of_runner_turn",
      ),
    ).toHaveLength(0);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "end_turn" &&
        action.payload?.cardImplementationLifecycleAction !==
          "end_of_runner_turn",
    );
    expect(state.activeSide).toBe("corp");
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("tracks Rabbit's reduced ICE trace limit without capping Modern payment", () => {
    const runnerDeck: DeckDefinition = {
      ...MECHANIC_SMOKE_DECKS.traceTags.runner,
      id: "spotcheck_rabbit_trace_runner",
      name: "Spotcheck Rabbit Trace Runner",
      cards: [
        { id: 263, quantity: 1 },
        ...MECHANIC_SMOKE_DECKS.traceTags.runner.cards,
      ],
    };
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "spotcheck-rabbit-trace",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck,
        corpDeck: MECHANIC_SMOKE_DECKS.traceTags.corp,
        agendaPointsToWin: 7,
      }),
    );
    installRunnerProgramForTest(state, 263);
    putCorpIceOnServer(state, "rd", 433);
    state.corp.credits = 20;
    state.runner.credits = 4;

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
        sourceDefinition(state, action) === 433,
    );
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(state, "runner", (action) => action.type === "continue_run");

    expect(state.pendingChoice?.side).toBe("corp");
    const expectedCorpBidMax = state.corp.credits;
    expect(state.pendingChoice?.options.map((option) => option.id).sort()).toEqual(
      Array.from({ length: expectedCorpBidMax + 1 }, (_, bid) => `bid_${bid}`).sort(),
    );
    expect(state.trace).toMatchObject({
      sourceDefinitionId: 433,
      effectiveTraceLimit: 4,
      corpBidMax: expectedCorpBidMax,
      rabbitTraceLimitReduction: 1,
    });
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      traceStarted: true,
      corpBidMax: expectedCorpBidMax,
      rabbitTraceLimitReduction: 1,
    });
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("loads Artemis MU and recurring icebreaker credits while replacing older decks", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "spotcheck-artemis-recurring",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
          id: "spotcheck_artemis_runner",
          name: "Spotcheck Artemis Runner",
          cards: [
            { id: 348, quantity: 1 },
            { id: 334, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards,
          ],
        },
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 30;
    state.runner.clicks = 10;
    moveRunnerCardToGrip(state, 348);
    moveRunnerCardToGrip(state, 334);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 348,
    );
    const oldDeckId = state.runner.rig.hardware.find(
      (id) =>
        state.cardInstances[id]?.definitionId === 348,
    );
    const memoryBefore = state.runner.memoryLimit;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 334,
    );
    const artemisId = state.runner.rig.hardware.find(
      (id) =>
        state.cardInstances[id]?.definitionId === 334,
    );
    expect(artemisId).toBeDefined();
    if (!artemisId) throw new Error("Missing Artemis");
    expect(state.runner.memoryLimit).toBe(memoryBefore);
    expect(getPlayerView(state, "runner").own.memoryLimit).toBe(
      memoryBefore + 2,
    );
    expect(cardCounterAmount(state, artemisId, "bit")).toBe(2);
    if (oldDeckId) expect(state.runner.heap).toContain(oldDeckId);
  });

  it("resolves South African Mining Corp as a 3-action CardImplementation economy ability", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "spotcheck-south-african-mining",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 5;
    state.corp.clicks = 3;
    const assetId = putCorpRootInRemote(
      state,
      555,
    );
    expect(
      getLegalActions(state, "corp").some(
        (action) =>
          action.type === "activated_card_ability" &&
          sourceDefinition(state, action) ===
            555,
      ),
    ).toBe(false);
    state.cardInstances[assetId] = {
      ...state.cardInstances[assetId]!,
      faceup: true,
      rezzed: true,
    };
    const legal = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "activated_card_ability" &&
        sourceDefinition(state, action) ===
          555,
    );
    expect(legal.costs).toEqual([{ clicks: 3 }]);
    expect(legal.label).toBe("Gain 6 credits");
    for (const remainingClicks of [0, 1, 2]) {
      const lowClickLegalState = structuredClone(state);
      lowClickLegalState.corp.clicks = remainingClicks;
      expect(
        getLegalActions(lowClickLegalState, "corp").some(
          (action) =>
            action.type === "activated_card_ability" &&
            sourceDefinition(lowClickLegalState, action) ===
              555,
        ),
      ).toBe(false);
    }
    const unrezzed = structuredClone(state);
    unrezzed.cardInstances[assetId] = {
      ...unrezzed.cardInstances[assetId]!,
      rezzed: false,
    };
    const rejected = applyAction(unrezzed, {
      matchId: unrezzed.matchId,
      side: "corp",
      actionId: legal.actionId,
      clientKnownStateVersion: unrezzed.stateVersion,
      idempotencyKey: "south-african-unrezzed-source",
    });
    expect(rejected.ok).toBe(false);
    const lowClicks = structuredClone(state);
    lowClicks.corp.clicks = 2;
    const clickRejected = applyAction(lowClicks, {
      matchId: lowClicks.matchId,
      side: "corp",
      actionId: legal.actionId,
      clientKnownStateVersion: lowClicks.stateVersion,
      idempotencyKey: "south-african-low-clicks",
    });
    expect(clickRejected.ok).toBe(false);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(
      state,
      "corp",
      (action) => action.actionId === legal.actionId,
    );

    expect(state.corp.credits).toBe(11);
    expect(state.corp.clicks).toBe(0);
    expect(state.corp.archives).not.toContain(assetId);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "activated_card_ability",
      cardDefinitionId: 555,
      cardImplementationAbility: "activated",
      gainedCredits: 6,
      corpCreditsAfter: 11,
      resolvedEffects: [
        expect.objectContaining({
          kind: "gain_credits",
          side: "corp",
          amount: 6,
          reason: "card_resolver",
          sourceDefinitionId: 555,
          sourceTitle: "South African Mining Corp",
        }),
      ],
    });
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("keeps Jerusalem City Grid wall modifiers server-bound", () => {
    const approachIce = (
      seed: string,
      iceServerId: "rd" | "r1",
      iceDefinitionId = 444,
    ): GameState => {
      let state = apply(
        createGameAfterSetup({
          seed,
          runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
          corpDeck: {
            ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
            cards: [
              ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards,
              { id: 590, quantity: 1 },
            ],
          },
          agendaPointsToWin: 7,
        }),
        "corp",
        (action) => action.type === "mandatory_draw",
      );
      state.corp.credits = 20;
      const gridId = putCorpRootInRemote(
        state,
        572,
      );
      state.cardInstances[gridId] = {
        ...state.cardInstances[gridId]!,
        faceup: true,
        rezzed: true,
      };
      putCorpIceOnServer(state, iceServerId, iceDefinitionId);
      state = toRunnerTurnFromCorpMain(state);
      state.runner.credits = 20;
      state.runner.clicks = 4;
      return apply(
        state,
        "runner",
        (action) =>
          action.type === "start_run" &&
          action.payload?.serverId === iceServerId,
      );
    };
    const ownServerState = approachIce(
      "spotcheck-jerusalem-city-grid-own",
      "r1",
    );
    const otherServerState = approachIce(
      "spotcheck-jerusalem-city-grid-other",
      "rd",
    );
    const sameServerNonWallState = approachIce(
      "spotcheck-jerusalem-city-grid-non-wall",
      "r1",
      590,
    );
    const ownServerRez = mustAction(
      ownServerState,
      "corp",
      (action) => action.type === "rez_ice",
    );
    const otherServerRez = mustAction(
      otherServerState,
      "corp",
      (action) => action.type === "rez_ice",
    );
    const sameServerNonWallRez = mustAction(
      sameServerNonWallState,
      "corp",
      (action) => action.type === "rez_ice",
    );
    expect(ownServerRez.costs[0]?.credits).toBe(2);
    expect(ownServerRez.payload).toMatchObject({
      rezCostPaid: 2,
      rezCostReductionAmount: 2,
    });
    expect(ownServerRez.payload?.rezCostReductionSourceDefinitionIds).toContain(
      572,
    );
    expect(otherServerRez.costs[0]?.credits).toBe(4);
    expect(
      otherServerRez.payload?.rezCostReductionSourceDefinitionIds,
    ).toBeUndefined();
    const ownServerAfterRez = apply(
      ownServerState,
      "corp",
      (action) => action.actionId === ownServerRez.actionId,
    );
    expect(
      getPlayerView(ownServerAfterRez, "runner").run?.encounteredIce?.strength,
    ).toBe(
      (CARD_DEFINITIONS_BY_ID[444]?.strength ?? 0) + 1,
    );
    const otherServerAfterRez = apply(
      otherServerState,
      "corp",
      (action) => action.actionId === otherServerRez.actionId,
    );
    expect(
      getPlayerView(otherServerAfterRez, "runner").run?.encounteredIce
        ?.strength,
    ).toBe(CARD_DEFINITIONS_BY_ID[444]?.strength);
    const sameServerNonWallAfterRez = apply(
      sameServerNonWallState,
      "corp",
      (action) => action.actionId === sameServerNonWallRez.actionId,
    );
    expect(
      getPlayerView(sameServerNonWallAfterRez, "runner").run?.encounteredIce
        ?.strength,
    ).toBe(CARD_DEFINITIONS_BY_ID[590]?.strength);
    const unrezzedGrid = approachIce(
      "spotcheck-jerusalem-city-grid-unrezzed",
      "r1",
    );
    const gridId = unrezzedGrid.corp.servers
      .find((server) => server.id === "r1")
      ?.root.find(
        (cardId) =>
          unrezzedGrid.cardInstances[cardId]?.definitionId ===
          572,
      );
    if (gridId) {
      unrezzedGrid.cardInstances[gridId] = {
        ...unrezzedGrid.cardInstances[gridId]!,
        rezzed: false,
      };
    }
    const unrezzedGridRez = mustAction(
      unrezzedGrid,
      "corp",
      (action) => action.type === "rez_ice",
    );
    const unrezzedGridAfterRez = passCorpApproachRezWindowIfOpen(
      apply(
        unrezzedGrid,
        "corp",
        (action) => action.actionId === unrezzedGridRez.actionId,
      ),
    );
    expect(
      getPlayerView(unrezzedGridAfterRez, "runner").run?.encounteredIce
        ?.strength,
    ).toBe(CARD_DEFINITIONS_BY_ID[444]?.strength);
    expect(
      cardImplementationCoverageForDefinitionId(
        572,
      )?.status,
    ).toBe("implemented");
  });

  it("applies City Surveillance draw tax only from rezzed public assets", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "spotcheck-city-surveillance-draw-tax",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    const cityId = putCorpRootInRemote(state, 525);
    state.corp.credits = 0;
    state.runner.credits = 1;
    state.runner.tags = 0;
    state.runner.clicks = 4;
    const unrezzed = apply(
      state,
      "runner",
      (action) => action.type === "draw_card",
    );
    expect(unrezzed.runner.grip).toEqual([...state.runner.grip, state.runner.stack[0]]);
    expect(unrezzed.runner.stack).toEqual(state.runner.stack.slice(1));
    expect(unrezzed.runner.credits).toBe(1);
    expect(unrezzed.runner.tags).toBe(0);

    state = unrezzed;
    state.cardInstances[cityId] = {
      ...state.cardInstances[cityId]!,
      faceup: true,
      rezzed: true,
    };
    const drawActions = getLegalActions(state, "runner").filter(
      (action) => action.type === "draw_card",
    );
    expect(drawActions).toHaveLength(1);
    expect(drawActions[0]).toMatchObject({
      type: "draw_card",
      side: "runner",
      costs: [{ clicks: 1 }],
    });
    expect(drawActions[0]?.payload).toEqual({
      runnerDrawProjectionSchemaVersion: RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
      projectedGrossDrawCount: 1,
      projectedPostDrawDispositionCount: 0,
      projectedNetHandDelta: 1,
      visibleDrawTaxSourceCount: 1,
    });
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(state, "runner", (action) => action.actionId === drawActions[0]!.actionId);
    expect(state.runner.grip).toEqual([...initial.runner.grip, initial.runner.stack[0]]);
    expect(state.runner.stack).toEqual(initial.runner.stack.slice(1));
    expect(state.runner.credits).toBe(1);
    expect(state.runner.tags).toBe(0);
    expect(state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "pay_credit",
      "take_tag",
    ]);
    const expectPendingTax = () => {
      const receipt = state.eventLog.at(-1)!.publicPayload;
      expect(receipt).toMatchObject({ amount: 1, drawnCount: 1, drawTaxSourceCount: 1 });
      for (const key of ["drawTaxDecision", "drawTaxCreditsPaid", "drawTaxTagsAdded", "drawTaxTags"])
        expect(receipt).not.toHaveProperty(key);
    };
    expectPendingTax();
    state = applyChoice(state, "runner", "pay_credit");
    expect(state.runner.grip).toEqual([...initial.runner.grip, initial.runner.stack[0]]);
    expect(state.runner.stack).toEqual(initial.runner.stack.slice(1));
    expect(state.runner.credits).toBe(0);
    expect(state.runner.tags).toBe(0);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      drawTaxSourceCount: 1,
      drawTaxDecision: "pay",
      drawTaxCreditsPaid: 1,
      drawTaxTagsAdded: 0,
      runnerCreditsAfter: 0,
    });
    const tagOnlyDrawActions = getLegalActions(state, "runner").filter(
      (action) => action.type === "draw_card",
    );
    expect(tagOnlyDrawActions).toHaveLength(1);
    expect(tagOnlyDrawActions[0]?.payload).toEqual({
      runnerDrawProjectionSchemaVersion: RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
      projectedGrossDrawCount: 1,
      projectedPostDrawDispositionCount: 0,
      projectedNetHandDelta: 1,
      visibleDrawTaxSourceCount: 1,
    });
    const beforeTagDraw = structuredClone(state);
    state = apply(state, "runner", (action) => action.actionId === tagOnlyDrawActions[0]!.actionId);
    expect(state.runner.grip).toEqual([...beforeTagDraw.runner.grip, beforeTagDraw.runner.stack[0]]);
    expect(state.runner.stack).toEqual(beforeTagDraw.runner.stack.slice(1));
    expect(state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "take_tag",
    ]);
    expectPendingTax();
    state = applyChoice(state, "runner", "take_tag");
    expect(state.runner.grip).toEqual([...beforeTagDraw.runner.grip, beforeTagDraw.runner.stack[0]]);
    expect(state.runner.stack).toEqual(beforeTagDraw.runner.stack.slice(1));
    expect(state.runner.tags).toBe(1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      drawTaxSourceCount: 1,
      drawTaxDecision: "tag",
      drawTaxCreditsPaid: 0,
      drawTaxTagsAdded: 1,
      runnerTagsAfter: 1,
    });
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });
});

describe("V1.9.21 Deterministic Random WIP", () => {
  it("adds all V1.9.21 WIP runtime definitions without release-promoting V1.9.22", () => {
    expect([...MECHANIC_SMOKE_CARD_IDS.randomEffects].sort((a, b) => a - b)).toEqual([
      214, 220, 316, 384, 551, 579,
    ]);
    for (const definitionId of MECHANIC_SMOKE_CARD_IDS.randomEffects) {
      const definition = CARD_DEFINITIONS_BY_ID[definitionId];
      expect(definition?.implementationStatus, String(definitionId)).toBe(
        "playable_mvp",
      );
      expect(definition?.rulesText, String(definitionId)).not.toContain("WIP");
      expect(
        cardImplementationForDefinitionId(definitionId),
        String(definitionId),
      ).toBeDefined();
    }
    expect(
      CARD_DEFINITIONS_BY_ID[488]?.implementationStatus,
    ).toBe("playable_mvp");
  });

  it("resolves Schlaghund as a tag-threshold die roll with meat damage and self-trash", () => {
    let state = apply(
      createGameAfterSetup({
        seed: "v1921-schlaghund-tag-damage",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
          id: "onr_v1_corp_v1921_random_probe",
          name: "O:NR V1.9.21 Schlaghund Corp",
          cards: [
            { id: 551, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards,
          ],
        },
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 20;
    state.corp.clicks = 3;
    state.corp.maxHandSize = 100;
    state.runner.tags = 6;
    while (state.runner.grip.length < 10) {
      const cardId = state.runner.stack.shift();
      if (!cardId)
        throw new Error("Schlaghund test needs ten Runner grip cards.");
      state.runner.grip.push(cardId);
      state.cardInstances[cardId] = {
        ...state.cardInstances[cardId]!,
        zone: { side: "runner", zone: "grip" },
      };
    }

    const assetId = putCorpRootInRemote(state, 551);
    state.cardInstances[assetId] = {
      ...state.cardInstances[assetId]!,
      faceup: true,
      rezzed: true,
    };
    const legal = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "gain_credit" &&
        action.payload?.v1921AssetAbility === "schlaghund_tag_damage" &&
        String(action.payload?.cardId) === assetId,
    );
    const wrongSide = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: legal.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "v1921-schlaghund-wrong-side",
    });
    expect(wrongSide.ok).toBe(false);
    if (!wrongSide.ok) expect(wrongSide.error.code).toBe("ERR_WRONG_SIDE");

    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: legal.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
      idempotencyKey: "v1921-schlaghund-stale",
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe("ERR_STALE_STATE");

    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const randomBefore = state.randomDrawRecords.length;
    state = apply(
      state,
      "corp",
      (action) => action.actionId === legal.actionId,
    );

    const randomRecord = state.randomDrawRecords[randomBefore];
    expect(state.randomDrawRecords).toHaveLength(randomBefore + 11);
    expect(randomRecord?.purpose).toEqual([13, 551]);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "gain_credit",
      abilityId: "schlaghund_tag_damage",
      randomPurpose: 13,
      randomCounterAfter: randomBefore + 1,
      runnerTags: 6,
      tagThresholdMet: true,
      damageResolved: true,
      damageType: "meat",
      damageAmount: 10,
      selfTrashed: true,
    });
    const publicRoll = Number(
      state.eventLog.at(-1)?.publicPayload.v1921DieRoll ?? 0,
    );
    expect(publicRoll).toBe(Math.floor(randomRecord!.value * 6) + 1);
    expect(Number.isInteger(publicRoll)).toBe(true);
    expect(publicRoll).toBeGreaterThanOrEqual(1);
    expect(publicRoll).toBeLessThanOrEqual(6);
    expect(state.runner.grip).toEqual([]);
    expect([...state.runner.heap].sort()).toEqual(
      [...initial.runner.heap, ...initial.runner.grip].sort(),
    );
    expect(state.corp.archives).toContain(assetId);
    expect(
      state.corp.servers.some((server) => server.root.includes(assetId)),
    ).toBe(false);
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"privatePayload"|"cardInstances"|"hq"\s*:|"rd"\s*:|"Simple Agenda"|"Simple Economy Operation"/,
    );
    expect(getPlayerView(state, "runner").opponent.handCount).toBe(
      state.corp.hq.length,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    expect(replay.state.randomDrawRecords).toEqual(state.randomDrawRecords);
  });

  it.each([
    { seed: "rio-visible-6", expectedRoll: 1, expectedRunEnded: true },
    { seed: "rio-visible-3", expectedRoll: 2, expectedRunEnded: false },
  ])(
    "rolls Rio de Janeiro City Grid visibly after passed ICE on roll $expectedRoll",
    ({ seed, expectedRoll, expectedRunEnded }) => {
      let state = toRunnerTurn(
        createGameAfterSetup({
          seed,
          baseline: CURRENT_RULES_BASELINE,
          runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
          corpDeck: {
            ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
            id: "onr_v1_corp_v1921_rio_after_pass",
            name: "O:NR V1.9.21 Rio After Pass Corp",
            cards: [
              { id: 579, quantity: 1 },
              { id: 589, quantity: 1 },
              ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards,
            ],
          },
          agendaPointsToWin: 7,
        }),
      );
      state.runner.credits = 20;
      state.runner.clicks = 4;
      state.corp.credits = 20;
      state.corp.clicks = 3;

      const upgradeId = putCorpRootInRemote(
        state,
        579,
      );
      const iceId = putCorpIceOnServer(state, "r1", 589);
      state.cardInstances[upgradeId] = {
        ...state.cardInstances[upgradeId]!,
        faceup: true,
        rezzed: true,
      };
      state.cardInstances[iceId] = {
        ...state.cardInstances[iceId]!,
        faceup: true,
        rezzed: true,
      };

      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "start_run" &&
          action.payload?.serverId === "r1",
      );
      expect(state.run?.encounteredIceId).toBe(iceId);
      state.run = {
        ...state.run!,
        brokenSubroutineIndexes: [0],
      };
      const initial = structuredClone(state);
      const replayStart = state.eventLog.length;
      const randomBefore = state.randomDrawRecords.length;
      state = apply(
        state,
        "runner",
        (action) => action.type === "continue_run",
      );

      expect(state.randomDrawRecords).toHaveLength(randomBefore + 1);
      const rioDraw = state.randomDrawRecords.at(-1)!;
      expect(Math.floor(rioDraw.value * 6) + 1).toBe(expectedRoll);
      const rioPurpose = rioDraw.purpose;
      expect(rioPurpose).toEqual([18, 579, initial.run!.runId, iceId, upgradeId]);
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        actionType: "continue_run",
        abilityId: "rio_de_janeiro_passed_ice",
        sourceDefinitionId: 579,
        passedIceDefinitionId: 589,
        serverLabel: "Remote 1",
        randomCounterAfter: randomBefore + 1,
        v1921DieRoll: expectedRoll,
        rioRunEnded: expectedRunEnded,
      });
      expect(Boolean(state.run)).toBe(!expectedRunEnded);
      for (const side of ["runner", "corp"] as const) {
        expect(
          getPlayerView(state, side).publicEvents.at(-1)?.publicPayload,
        ).toMatchObject({
          abilityId: "rio_de_janeiro_passed_ice",
          sourceDefinitionId: 579,
          passedIceDefinitionId: 589,
          serverLabel: "Remote 1",
          v1921DieRoll: expectedRoll,
          rioRunEnded: expectedRunEnded,
        });
      }
      expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
        /"privatePayload"|"cardInstances"|"hq"\s*:|"rd"\s*:|"Simple Agenda"|"Simple Economy Operation"/,
      );
      const replay = replayEvents(initial, state.eventLog.slice(replayStart));
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
      expect(replay.state.randomDrawRecords).toEqual(state.randomDrawRecords);
    },
  );

  it("does not invent a manual Boardwalk die-probe action", () => {
    for (const definitionId of [220]) {
      let state = toRunnerTurn(
        createGameAfterSetup({
          seed: `v1921-${definitionId}-program-die-probe`,
          runnerDeck: {
            ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
            id: `onr_v1_runner_v1921_${definitionId}_random_probe`,
            name: "O:NR V1.9.21 Program Random Probe Runner",
            cards: [
              { id: definitionId, quantity: 1 },
              ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards,
            ],
          },
          corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
          agendaPointsToWin: 7,
        }),
      );
      state.runner.credits = 20;
      state.runner.clicks = 3;
      state.runner.memoryLimit = 20;

      const programId = installRunnerProgramForTest(state, definitionId);
      expect(
        getLegalActions(state, "runner").some(
          (action) =>
            action.type === "gain_credit" &&
            action.payload?.v1921RunnerProgramAbility ===
              "deterministic_die_probe" &&
            String(action.payload?.cardId) === programId,
        ),
        String(definitionId),
      ).toBe(false);
    }
  });

  it("rolls AI Boon automatically at run start and clears the strength with the run", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "v1921-ai-boon-run-start-strength",
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
          id: "onr_v1_runner_v1921_ai_boon_run_start",
          name: "O:NR V1.9.21 AI Boon Run Start Runner",
          cards: [
            { id: 214, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards,
          ],
        },
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 20;
    state.runner.clicks = 3;
    state.runner.memoryLimit = 20;
    const aiBoonId = installRunnerProgramForTest(state, 214);
    putCorpCardOnTopOfRd(state, 596);

    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.payload?.v1921RunnerProgramAbility ===
          "deterministic_die_probe",
      ),
    ).toBe(false);

    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const randomBefore = state.randomDrawRecords.length;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );

    expect(state.randomDrawRecords).toHaveLength(randomBefore + 1);
    expect(state.randomDrawRecords.at(-1)?.purpose).toEqual([29, 214]);
    const roll = Math.floor(state.randomDrawRecords.at(-1)!.value * 6) + 1;
    expect(state.run?.runStartRandomStrength).toBe(roll);
    expect(state.run?.runStartRandomStrengthByBreaker?.[aiBoonId]).toBe(roll);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "start_run",
      resolvedEffects: [{
        effectId: 0, kind: "icebreaker_strength_change", visibility: "public",
        reason: "run_start_random_strength_bonus", sourceDefinitionId: 214,
        runId: state.run!.runId, serverId: "rd", dieRoll: roll, amount: roll,
        randomPurpose: 29, randomCounterAfter: randomBefore + 1,
      }],
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"privatePayload"|"cardInstances"|"hq"\s*:|"rd"\s*:|"Simple Agenda"|"Simple Economy Operation"/,
    );

    state = apply(state, "runner", (action) => action.type === "access_card");
    expect(state.run).toBeUndefined();
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    expect(replay.state.randomDrawRecords).toEqual(state.randomDrawRecords);

    let withoutAiBoon = toRunnerTurn(
      createGameAfterSetup({
        seed: "v1921-ai-boon-run-start-no-source",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    withoutAiBoon.runner.clicks = 3;
    putCorpCardOnTopOfRd(withoutAiBoon, 596);
    const noSourceRandomBefore = withoutAiBoon.randomDrawRecords.length;
    withoutAiBoon = apply(
      withoutAiBoon,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    expect(withoutAiBoon.randomDrawRecords).toHaveLength(noSourceRandomBefore);
    expect(withoutAiBoon.run?.runStartRandomStrength).toBeUndefined();
    expect(withoutAiBoon.eventLog.at(-1)?.publicPayload.resolvedEffects?.some(
      effect => effect.reason === "run_start_random_strength_bonus",
    ) ?? false).toBe(false);
  });

  it("ends Playful AI without a choice or credits on a high roll", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "playful-ai-probe-2",
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
          id: "onr_v1_runner_random_dice_split_high_roll",
          name: "O:NR V1.9.21 Playful AI High Roll Runner",
          cards: [
            { id: 316, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards,
          ],
        },
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 20;
    state.runner.clicks = 3;

    const eventId = moveRunnerCardToGrip(state, 316);
    const legal = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "play_event" &&
        String(action.payload?.cardId) === eventId,
    );
    const wrongSide = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: legal.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "v1921-playful-ai-wrong-side",
    });
    expect(wrongSide.ok).toBe(false);
    if (!wrongSide.ok) expect(wrongSide.error.code).toBe("ERR_WRONG_SIDE");

    const creditsBeforePlay = state.runner.credits;
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const randomBefore = state.randomDrawRecords.length;
    state = apply(
      state,
      "runner",
      (action) => action.actionId === legal.actionId,
    );

    expect(state.runner.heap).toContain(eventId);
    expect(state.randomDrawRecords).toHaveLength(randomBefore + 1);
    expect(state.randomDrawRecords.at(-1)?.purpose).toEqual([21, 316]);
    expect(Math.floor(state.randomDrawRecords.at(-1)!.value * 6) + 1).toBe(5);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "play_event",
      abilityId: "random_dice_loop",
      v1921DieRoll: 5,
      randomDiceSplitChoiceOpened: false,
      randomDiceLoopComplete: true,
      randomDiceLoopRemainingDice: 0,
      randomCounterAfter: randomBefore + 1,
    });
    expect(state.runner.credits).toBe(creditsBeforePlay - 1);
    expect(state.pendingChoice).toBeUndefined();
    expect(
      getLegalActions(state, "runner").some(
        (action) => action.type === "resolve_choice",
      ),
    ).toBe(false);
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"privatePayload"|"cardInstances"|"hq"\s*:|"rd"\s*:|"Simple Agenda"|"Simple Economy Operation"/,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    expect(replay.state.randomDrawRecords).toEqual(state.randomDrawRecords);
  });

  it("resolves Playful AI split choices and queued dice through replay", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "playful-ai-probe-16",
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
          id: "onr_v1_runner_random_dice_split_split_loop",
          name: "O:NR V1.9.21 Playful AI Split Loop Runner",
          cards: [
            { id: 316, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards,
          ],
        },
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 20;
    state.runner.clicks = 3;

    const optionGain = (option: { value?: unknown }): number => {
      if (typeof option.value !== "number")
        throw new Error("Playful-AI-Optionswert fehlt.");
      return option.value;
    };
    const eventId = moveRunnerCardToGrip(state, 316);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const randomBefore = state.randomDrawRecords.length;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "play_event" &&
        String(action.payload?.cardId) === eventId,
    );

    expect(Math.floor(state.randomDrawRecords.at(-1)!.value * 6) + 1).toBe(3);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "play_event",
      abilityId: "random_dice_loop",
      v1921DieRoll: 3,
      randomDiceSplitChoiceOpened: true,
      randomDiceLoopComplete: false,
      randomDiceLoopRemainingDice: 0,
    });
    expect(state.pendingChoice?.options.map((option) => option.id)).toEqual([
      "1",
      "2",
      "3",
      "4",
    ]);

    const creditsBeforeChoice = state.runner.credits;
    const recordsBeforeChoice = state.randomDrawRecords.length;
    state = applyChoice(state, "runner", "2");
    const firstResolvePayload = state.eventLog.at(-1)?.publicPayload;
    const firstFollowupRolls = String(
      firstResolvePayload?.randomDiceLoopRolls ?? "",
    )
      .split(",")
      .filter(Boolean)
      .map((value) => Number(value));
    expect(state.runner.credits).toBe(creditsBeforeChoice + 1);
    expect(firstResolvePayload).toMatchObject({
      actionType: "resolve_choice",
      abilityId: "random_dice_loop",
      randomDiceSplitGainedCredits: 1,
      randomDiceSplitSetAsideDice: 2,
      randomDiceLoopQueuedBeforeRolls: 2,
    });
    expect(firstFollowupRolls).toEqual(
      state.randomDrawRecords.slice(recordsBeforeChoice).map((draw) => {
        expect(draw.purpose.slice(0, 2)).toEqual([22, 316]);
        return Math.floor(draw.value * 6) + 1;
      }),
    );
    expect(firstFollowupRolls.length).toBeGreaterThan(0);
    expect(firstFollowupRolls.length).toBeLessThanOrEqual(2);
    expect(firstFollowupRolls.every((roll) => roll >= 1 && roll <= 6)).toBe(
      true,
    );
    if (firstResolvePayload?.randomDiceSplitChoiceOpened === true) {
      expect(firstResolvePayload.randomDiceLoopRemainingDice).toBe(
        2 - firstFollowupRolls.length,
      );
      expect(state.pendingChoice?.source).toContain(
        "card_implementation.random_dice_split",
      );
    } else {
      expect(firstResolvePayload?.randomDiceLoopRemainingDice).toBe(0);
    }

    let guard = 0;
    while (state.pendingChoice) {
      guard += 1;
      expect(guard).toBeLessThanOrEqual(10);
      const selected = state.pendingChoice.options
        .slice()
        .sort(
          (left, right) =>
            optionGain(right) - optionGain(left) ||
            left.id.localeCompare(right.id),
        )[0];
      expect(selected).toBeDefined();
      const recordsBefore = state.randomDrawRecords.length;
      state = applyChoice(state, "runner", selected!.id);
      const eventRolls = String(state.eventLog.at(-1)?.publicPayload.randomDiceLoopRolls ?? "")
        .split(",").filter(Boolean).map(Number);
      expect(eventRolls).toEqual(
        state.randomDrawRecords.slice(recordsBefore).map((draw) => {
          expect(draw.purpose.slice(0, 2)).toEqual([22, 316]);
          return Math.floor(draw.value * 6) + 1;
        }),
      );
    }

    expect(state.randomDrawRecords.length).toBeGreaterThan(randomBefore + 1);
    expect(state.pendingChoice).toBeUndefined();
    expect(
      state.eventLog
        .slice(replayStart)
        .map((event) => JSON.stringify(event.publicPayload))
        .join("\n"),
    ).not.toMatch(
      /"privatePayload"|"cardInstances"|"hq"\s*:|"rd"\s*:|"Simple Agenda"|"Simple Economy Operation"/,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    expect(replay.state.randomDrawRecords).toEqual(state.randomDrawRecords);
  });

  it("does not invent a manual Quest for Cattekin die-probe action", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "v1921-quest-for-cattekin-resource-die-probe",
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
          id: "onr_v1_runner_v1921_quest_random_probe",
          name: "O:NR V1.9.21 Quest Random Probe Runner",
          cards: [
            { id: 384, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards,
          ],
        },
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
        agendaPointsToWin: 7,
      }),
    );
    state.runner.credits = 20;
    state.runner.clicks = 3;

    const resourceId = installRunnerResourceForTest(
      state,
      384,
    );
    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "gain_credit" &&
          action.payload?.v1921RunnerResourceAbility ===
            "deterministic_die_probe" &&
          String(action.payload?.cardId) === resourceId,
      ),
    ).toBe(false);
  });
});
