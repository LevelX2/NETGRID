import { hiddenTwin } from "../../test-fixtures/hidden-information-twin";
import { serializedDefinitionReferences } from "../../test-fixtures/serialized-definition-references";
import { describe, expect, it } from "vitest";
import { cardSpecSourceRefByDefinitionId } from "@netgrid/cards/engine";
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

describe("V1.9.13 Damage/Prevention/Replacement Longtail", () => {
  it("adds scoped V1.9.13 runtime definitions without pulling in V1.9.15 cards", () => {
    expect(MECHANIC_SMOKE_CARD_IDS.damagePrevention).toHaveLength(17);
    for (const definitionId of MECHANIC_SMOKE_CARD_IDS.damagePrevention) {
      const definition = CARD_DEFINITIONS_BY_ID[definitionId];
      expect(definition?.implementationStatus, String(definitionId)).toBe(
        "playable_mvp",
      );
      if (definitionId === 351) {
        expect(definition?.mechanics).toEqual(
          expect.arrayContaining(["access_count", "modifiers"]),
        );
        expect(definition?.mechanics).not.toContain("damage_prevention");
      } else if (definitionId === 367) {
        expect(definition?.mechanics).toEqual(
          expect.arrayContaining([
            "runner_made_successful_run_on_server_this_turn",
            "purge_replacement_with_runner_virus_counter_cleanup",
            "corp_trash_installed_runner_resource",
          ]),
        );
        expect(definition?.mechanics).not.toContain("damage_prevention");
      }
    }
    expect(
      CARD_DEFINITIONS_BY_ID[488]?.implementationStatus,
    ).toBe("playable_mvp");
    expect(CARD_DEFINITIONS_BY_ID[446]).toMatchObject({
      rezCost: 5,
      strength: 3,
    });
  });

  it("installs V1.9.13 Runner prevention cards through legal install actions", () => {
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.damagePrevention("v1913-install-prevention"),
    );
    state.runner.credits = 80;
    state.runner.clicks = 30;

    for (const definitionId of MECHANIC_SMOKE_CARD_IDS.damagePrevention.filter(
      (id) =>
        ![
          436,
          446,
          470,
          367,
        ].includes(id),
    )) {
      moveRunnerCardToGrip(state, definitionId);
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "install_card" &&
          sourceDefinition(state, action) === definitionId,
      );
    }

    const installedDefinitions = [
      ...state.runner.rig.programs,
      ...state.runner.rig.hardware,
      ...state.runner.rig.resources,
    ].map((id) => state.cardInstances[id]?.definitionId);
    expect(installedDefinitions).toEqual(
      expect.arrayContaining(
        MECHANIC_SMOKE_CARD_IDS.damagePrevention.filter(
          (id) =>
            !cardSpecSourceRefByDefinitionId(id)?.sourcePath.includes("/onr_v1_2") &&
            id !== 367,
        ),
      ),
    );
  });

  it("gates Code Viral Cache on HQ success, preserves two purge counters and lets Corp trash it", () => {
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.damagePrevention("v1913-code-viral-cache"),
    );
    state.runner.credits = 20;
    state.corp.credits = 20;
    state.runner.clicks = 4;
    const cacheGripId = moveRunnerCardToGrip(
      state,
      367,
    );
    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "install_card" &&
          action.payload?.cardId === cacheGripId,
      ),
    ).toBe(false);

    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
      }),
      successfulHqRunThisTurn: true,
    };
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 367,
    );
    const cacheId = state.runner.rig.resources.find(
      (id) =>
        state.cardInstances[id]?.definitionId === 367,
    );
    expect(cacheId).toBeDefined();
    if (!cacheId) throw new Error("Missing installed Code Viral Cache");
    setCardCounterForTest(state, cacheId, "virus", 3);
    state = toCorpTurnFromRunnerMain(state);
    state.corp.clicks = 3;

    state = apply(
      state,
      "corp",
      (action) => action.type === "purge_virus_counters",
    );
    expect(state.pendingChoice?.side).toBe("runner");
    expect(state.pendingChoice?.maxSelections).toBe(2);
    const preserveOptions =
      state.pendingChoice?.options
        .map((option) => option.id)
        .filter((id) => id.startsWith(`card:virus:${cacheId}:`))
        .slice(0, 2) ?? [];
    state = applyChoices(state, "runner", preserveOptions);
    expect(cardCounterAmount(state, cacheId, "virus")).toBe(2);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 367,
      preservedCounterAmount: 2,
      remainingVirusCounters: 2,
    });

    state.corp.clicks = 1;
    state.corp.credits = 5;
    expect(state.activeSide).toBe("corp");
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "trigger_ability" &&
        action.payload?.corpAbility ===
          "trash_installed_runner_resource_source",
    );
    expect(
      state.runner.rig.resources.some(
        (id) =>
          state.cardInstances[id]?.definitionId ===
          367,
      ),
    ).toBe(false);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 367,
      amounts: {
        trashCostPaid: 5,
      },
      targets: {
        trashedCardDefinitionId: 367,
      },
    });
  });

  it("stacks Code Viral Cache purge preservation per installed source", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "originalset-code-viral-cache-stacking",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.damagePrevention.runner,
          id: "originalset_code_viral_cache_stacking_runner",
          name: "Originalset Code Viral Cache Stacking Runner",
          cards: MECHANIC_SMOKE_DECKS.damagePrevention.runner.cards.map(
            (card) =>
              card.id === 367
                ? { ...card, quantity: 2 }
                : card,
          ),
        },
        corpDeck: MECHANIC_SMOKE_DECKS.damagePrevention.corp,
        agendaPointsToWin: 7,
      }),
    );
    const cacheIds = Object.entries(state.cardInstances)
      .filter(([, card]) => card.definitionId === 367)
      .map(([id]) => id as CardInstanceId)
      .sort();
    expect(cacheIds).toHaveLength(2);
    for (const cacheId of cacheIds) {
      removeEverywhere(state, cacheId);
      state.runner.rig.resources.push(cacheId);
      state.cardInstances[cacheId] = {
        ...state.cardInstances[cacheId]!,
        zone: { side: "runner", zone: "rig" },
        faceup: true,
        rezzed: true,
      };
    }
    setCardCounterForTest(state, cacheIds[0]!, "virus", 3);
    setCardCounterForTest(state, cacheIds[1]!, "virus", 2);
    state = toCorpTurnFromRunnerMain(state);
    state.corp.clicks = 3;
    state.corp.credits = 10;

    const purgeInitial = structuredClone(state);
    const purgeReplayStart = state.eventLog.length;
    state = apply(
      state,
      "corp",
      (action) => action.type === "purge_virus_counters",
    );
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      maxSelections: 4,
      source: expect.stringContaining(cacheIds.join(",")),
    });
    const preserveOptions =
      state.pendingChoice?.options.slice(0, 4).map((option) => option.id) ?? [];
    state = applyChoices(state, "runner", preserveOptions);
    expect(
      cacheIds.reduce(
        (sum, cacheId) => sum + cardCounterAmount(state, cacheId, "virus"),
        0,
      ),
    ).toBe(4);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 367,
      sourceCount: 2,
      preservedCounterAmount: 4,
      remainingVirusCounters: 4,
    });
    const purgeReplay = replayEvents(
      purgeInitial,
      state.eventLog.slice(purgeReplayStart),
    );
    expect(purgeReplay.ok).toBe(true);
    expect(hashState(purgeReplay.state)).toBe(hashState(state));

    expect(state.activeSide).toBe("corp");
    state.corp.clicks = 1;
    state.corp.credits = 5;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "trigger_ability" &&
        action.payload?.corpAbility ===
          "trash_installed_runner_resource_source" &&
        action.payload?.cardId === cacheIds[0],
    );
    const remainingCacheId = cacheIds[1]!;
    setCardCounterForTest(state, remainingCacheId, "virus", 3);
    expect(state.activeSide).toBe("corp");
    state.corp.clicks = 3;
    state = apply(
      state,
      "corp",
      (action) => action.type === "purge_virus_counters",
    );
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      maxSelections: 2,
      source: expect.stringContaining(remainingCacheId),
    });
  });

  it("spends Armored Fridge counters for meat prevention and trashes the empty source", () => {
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.damagePrevention("v1913-armored-fridge"),
    );
    state.runner.credits = 20;
    state.corp.credits = 20;
    moveRunnerCardToGrip(state, 333);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 333,
    );
    const armoredFridgeId = state.runner.rig.hardware.find(
      (cardId) =>
        state.cardInstances[cardId]?.definitionId ===
        333,
    );
    expect(armoredFridgeId).toBeDefined();
    if (!armoredFridgeId) throw new Error("Missing Armored Fridge install");
    expect(cardCounterAmount(state, armoredFridgeId, "ablative")).toBe(7);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      counterType: "ablative",
      addedCounterAmount: 7,
      remainingCounters: 7,
    });

    state = apply(state, "runner", (action) => action.type === "end_turn");
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state.runner.tags = 1;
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
    expect(state.pendingChoice?.source).toBe("v120.event_modification.prevent");
    state = applyChoice(
      state,
      "runner",
      String(
        state.pendingChoice?.options.find((option) => option.id !== "pass")?.id,
      ),
    );
    expect(cardCounterAmount(state, armoredFridgeId, "ablative")).toBe(6);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      eventModificationDecision: "apply",
      preventedAmount: 1,
      counterType: "ablative",
      removedCounterAmount: 1,
      remainingCounters: 6,
      sourceTrashed: false,
    });
    expect(state.pendingChoice?.source).toBe("v120.event_modification.prevent");
    state = applyChoice(state, "runner", "pass");
    expect(state.runner.grip.length).toBe(Math.max(0, gripBefore - 1));
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      eventModificationDecision: "pass",
      damageAmount: 1,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /Simple|Armored Fridge"/,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));

    setCardCounterForTest(state, armoredFridgeId, "ablative", 1);
    const lastGripBefore = state.runner.grip.length;
    moveCorpCardToHq(state, 513);
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 513,
    );
    state = applyChoice(
      state,
      "runner",
      String(
        state.pendingChoice?.options.find((option) => option.id !== "pass")?.id,
      ),
    );
    expect(state.runner.rig.hardware).not.toContain(armoredFridgeId);
    expect(state.runner.heap).toContain(armoredFridgeId);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.grip.length).toBe(lastGripBefore - 1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      remainingCounters: 0,
      sourceTrashed: true,
    });
  });

  it("opens side-safe prevention choices for Corp ICE net damage and replays the resolved StateHash", () => {
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.damagePrevention("v1913-ice-prevention"),
    );
    state.runner.credits = 20;
    state.corp.credits = 20;
    moveRunnerCardToGrip(state, 340);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) ===
          340,
    );
    putCorpIceOnServer(state, "rd", 470);
    putCorpCardOnTopOfRd(state, 588);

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
        sourceDefinition(state, action) === 470,
    );
    state = apply(state, "runner", (action) => action.type === "continue_run");

    expect(state.pendingChoice?.source).toBe("v120.event_modification.prevent");
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    const preventOptionId = getPlayerView(
      state,
      "runner",
    ).pendingChoice?.options.find((option) => option.id !== "pass")?.id;
    expect(preventOptionId).toBeDefined();
    state = applyChoice(state, "runner", String(preventOptionId));
    expect(state.runner.heap.length).toBe(0);
    expect(getPlayerView(state, "runner").publicEvents.at(-1)!.publicPayload.runnerDamageLosses).toBeUndefined();
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "resolve_choice",
      eventModificationDecision: "apply",
      preventedAmount: 1,
      damageAmount: 0,
    });

    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("keeps ordinary TRAP damage separate from the following tag window", () => {
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.damagePrevention("trap-ordinary-damage-tag"),
    );
    state.runner.credits = 20;
    state.corp.credits = 20;
    moveRunnerCardToGrip(state, 373);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 373,
    );
    drawRunnerCardsForTest(state, 4);
    addCorpCardToHqForTest(state, 557, "ordinary-damage-tag");
    putCorpCardOnTopOfRd(state, 557);
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const gripBefore = state.runner.grip.length;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    state = apply(state, "runner", (action) => action.type === "access_card");
    const beforeHit = state;
    state = applyChoice(state, "corp", "pay");
    expect(state.runner.grip.length).toBe(gripBefore - 3);
    const lost = state.runner.heap.at(-1)!;
    const swapped = beforeHit.runner.stack.find(id =>
      beforeHit.cardInstances[id]!.definitionId !== beforeHit.cardInstances[lost]!.definitionId,
    )!;
    const twin = applyChoice(hiddenTwin(beforeHit, lost, swapped), "corp", "pay");
    expect(twin.eventLog.at(-1)!.publicPayload).toEqual(state.eventLog.at(-1)!.publicPayload);
    expect(getPlayerView(twin, "runner").publicEvents.at(-1)!.publicPayload.runnerDamageLosses?.at(-1))
      .toBe(beforeHit.cardInstances[swapped]!.definitionId);
    const losses = state.runner.heap.slice(-3).map(id => state.cardInstances[id]!.definitionId);
    expect(getPlayerView(state, "runner").publicEvents.at(-1)!.publicPayload.runnerDamageLosses).toEqual(losses);
    expect(state.eventLog.at(-1)!.publicPayload).not.toHaveProperty("runnerDamageLosses");
    expect(getPlayerView(state, "corp").publicEvents.at(-1)!.publicPayload).not.toHaveProperty("runnerDamageLosses");
    expect(getPlayerView(state, "runner", { publicTable: true }).publicEvents.at(-1)!.publicPayload)
      .not.toHaveProperty("runnerDamageLosses");
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      damageResolved: true,
      damageType: "net",
      damageAmount: 3,
    });
    expect(state.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
      "imminentEventId",
    );
    expect(state.imminentEvent?.eventType).toBe("add_tag");
    const tagId = state.imminentEvent?.eventId;
    state = applyChoice(state, "runner", "pass");
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      imminentEventId: tagId,
      imminentEventType: "add_tag",
      eventModificationDecision: "pass",
    });
    expect(state.runner.tags).toBe(1);
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it.each([
    { title: "partially prevented flatline", grip: 0, prevent: true, damage: 1 },
    { title: "unprevented flatline", grip: 1, prevent: false, damage: 2 },
    { title: "survived prevention", grip: 1, prevent: true, damage: 1 },
  ])("completes Fetal AI damage after a prevention choice in $title", (testCase) => {
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.damagePrevention(`fetal-prevention-${testCase.title}`),
    );
    const flatline = testCase.damage > testCase.grip;
    state.runner.credits = 10;
    const boxId = moveRunnerCardToGrip(state, 250);
    state.cardInstances[boxId]!.definitionId = 51;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" && sourceDefinition(state, action) === 51,
    );
    emptyRunnerGripForTest(state);
    drawRunnerCardsForTest(state, testCase.grip);
    addCorpCardToHqForTest(state, 62, "fetal-prevention");
    putCorpCardOnTopOfRd(state, 62);

    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    state = apply(state, "runner", (action) => action.type === "access_card");
    const preventionOption = state.pendingChoice?.options.find(
      (option) => option.label === "Little Black Box: 1 Schaden verhindern",
    );
    expect(preventionOption).toBeDefined();
    const eventId = state.imminentEvent?.eventId;
    expect(eventId).toBe(`imminent_damage_${state.stateVersion}`);
    state = applyChoice(
      state,
      "runner",
      testCase.prevent ? preventionOption!.id : "pass",
    );

    expect(state.executionStack).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.grip).toHaveLength(0);
    const expectedLosses = flatline ? undefined : initial.runner.grip.map(id => initial.cardInstances[id]!.definitionId);
    expect(getPlayerView(state, "runner").publicEvents.at(-1)!.publicPayload.runnerDamageLosses).toEqual(expectedLosses);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      imminentEventId: eventId,
      damageType: "net",
      damageAmount: testCase.damage,
      cardsTrashed: testCase.grip,
      flatline,
      resolvedEffects: expect.arrayContaining([
        expect.objectContaining({
          kind: "damage",
          amount: testCase.damage,
          sourceDefinitionId: 62,
        }),
      ]),
    });
    if (flatline) {
      expect(state.winner).toBe("corp");
      expect(state.gameEndReason).toBe("flatline");
      expect(state.run).toBeUndefined();
    } else {
      expect(state.winner).toBeNull();
      expect(
        getLegalActions(state, "runner").some(
          (action) => action.type === "steal_agenda",
        ),
      ).toBe(true);
    }
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
    expect(getPlayerView(replay.state, "runner").publicEvents.at(-1)!.publicPayload.runnerDamageLosses).toEqual(expectedLosses);
  });

  it.each(["avoid", "pass"] as const)(
    "keeps completed damage bound when TRAP opens a later tag window (%s)",
    (tagDecision) => {
      let state = toRunnerTurn(
        MECHANIC_SMOKE_GAMES.damagePrevention(`trap-damage-tag-${tagDecision}`),
      );
      state.runner.credits = 20;
      state.corp.credits = 20;
      const forceShieldId = moveRunnerCardToGrip(
        state,
        250,
      );
      state.cardInstances[forceShieldId]!.definitionId =
        240;
      for (const definitionId of [
        240,
        340,
        373,
      ]) {
        moveRunnerCardToGrip(state, definitionId);
        state = apply(
          state,
          "runner",
          (action) =>
            action.type === "install_card" &&
            sourceDefinition(state, action) === definitionId,
        );
      }
      addCorpCardToHqForTest(state, 557, "damage-tag");
      putCorpCardOnTopOfRd(state, 557);
      const initial = structuredClone(state);
      const replayStart = state.eventLog.length;
      const gripBefore = state.runner.grip.length;
      const tagsBefore = state.runner.tags;
      expect(serializedDefinitionReferences(JSON.stringify(getPlayerView(state, "runner")))).not.toContain(
        557,
      );
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "rd",
      );
      state = apply(state, "runner", (action) => action.type === "access_card");
      state = applyChoice(state, "corp", "pay");
      const damageId = state.imminentEvent?.eventId;
      expect(damageId).toBe(`imminent_damage_${state.stateVersion}`);
      let damageWindowId = state.eventModificationWindow?.windowId;
      expect(damageWindowId).toBe(state.stateVersion);
      expect(state.imminentEvent?.eventType).toBe("damage");
      for (const label of [
        "Force Shield: 1 Schaden verhindern",
        "Force Shield: 1 Schaden verhindern",
        "“Green Knight” Surge Buffers: 1 Schaden verhindern",
      ]) {
        const option = state.pendingChoice?.options.find(
          (entry) => entry.label === label,
        );
        expect(option, label).toBeDefined();
        damageWindowId = state.eventModificationWindow?.windowId;
        expect(damageWindowId).toBe(state.eventModificationWindow?.createdAtStateVersion);
        expect(state.imminentEvent?.modificationWindowId).toBe(damageWindowId);
        state = applyChoice(state, "runner", String(option?.id));
      }
      const damageEvent = state.eventLog.at(-1)!;
      expect(damageEvent.publicPayload).toMatchObject({
        eventModificationWindowId: damageWindowId,
        imminentEventId: damageId,
        imminentEventType: "damage",
        eventModificationKind: "prevent",
        eventModificationDecision: "apply",
        eventModificationOutcome: "prevented",
        sourceDefinitionId: 340,
        damageResolved: true,
        damageAmount: 0,
        finalAmount: 0,
      });
      expect(damageEvent.publicPayload.resolvedEffects).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: "damage",
            amount: 0,
            sourceDefinitionId: 557,
          }),
        ]),
      );
      expect(state.imminentEvent?.eventType).toBe("add_tag");
      const tagId = state.imminentEvent?.eventId;
      expect(tagId).toBe(`imminent_tag_${state.stateVersion}`);
      expect(tagId).not.toBe(damageId);
      expect(state.eventModificationWindow?.eventId).toBe(tagId);
      const tagOption = state.pendingChoice?.options.find((entry) =>
        tagDecision === "pass"
          ? entry.id === "pass"
          : entry.label.includes("Fall Guy"),
      );
      expect(tagOption).toBeDefined();
      state = applyChoice(state, "runner", String(tagOption?.id));
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        imminentEventId: tagId,
        imminentEventType: "add_tag",
        eventModificationKind: "avoid",
        eventModificationDecision: tagDecision === "pass" ? "pass" : "apply",
      });
      expect(state.runner.grip.length).toBe(gripBefore);
      expect(state.runner.tags).toBe(
        tagsBefore + (tagDecision === "pass" ? 1 : 0),
      );
      expect(state.pendingChoice).toBeUndefined();
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
      const replay = replayEvents(initial, state.eventLog.slice(replayStart));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
    },
  );

  it("rebuilds later damage-prevention stages without duplicate source options", () => {
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.damagePrevention("v1913-multi-source-prevention"),
    );
    state.runner.credits = 20;
    state.corp.credits = 20;
    const forceShieldId = moveRunnerCardToGrip(state, 250);
    state.cardInstances[forceShieldId]!.definitionId =
      240;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) === 240,
    );
    moveRunnerCardToGrip(state, 340);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" &&
        sourceDefinition(state, action) ===
          340,
    );
    putCorpIceOnServer(state, "rd", 446);
    putCorpCardOnTopOfRd(state, 588);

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
        sourceDefinition(state, action) === 446,
    );
    state = apply(state, "runner", (action) => action.type === "continue_run");

    const firstForceShieldOption = state.pendingChoice?.options.find(
      (option) => option.label === "Force Shield: 1 Schaden verhindern",
    );
    expect(firstForceShieldOption).toBeDefined();
    state = applyChoice(state, "runner", String(firstForceShieldOption?.id));

    const secondForceShieldOption = state.pendingChoice?.options.find(
      (option) => option.label === "Force Shield: 1 Schaden verhindern",
    );
    expect(secondForceShieldOption).toBeDefined();
    state = applyChoice(state, "runner", String(secondForceShieldOption?.id));

    const optionIds =
      state.pendingChoice?.options.map((option) => option.id) ?? [];
    expect(new Set(optionIds).size).toBe(optionIds.length);
    expect(state.pendingChoice?.options).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: "“Green Knight” Surge Buffers: 1 Schaden verhindern",
        }),
      ]),
    );
    const greenKnightOption = state.pendingChoice?.options.find(
      (option) =>
        option.label === "“Green Knight” Surge Buffers: 1 Schaden verhindern",
    );
    state = applyChoice(state, "runner", String(greenKnightOption?.id));
    expect(state.pendingChoice).toBeUndefined();
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      eventModificationOutcome: "prevented",
      preventedAmount: 1,
      damageAmount: 0,
    });
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  });
});
