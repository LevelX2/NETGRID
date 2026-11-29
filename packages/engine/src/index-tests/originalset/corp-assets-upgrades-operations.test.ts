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
  passRootRezWindowBeforeAccessIfOpen,
  traceChoiceOptionIdForDefinition,
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
  addRezzedCorpIceForTest,
  addInstalledRunnerProgramForTest,
} from "../../test-fixtures/index-test-helpers";

describe("Originalset Spotcheck 2026-05-16 Corp Asset/Upgrade Rest hardening", () => {
  const privatePayloadMarkers =
    /"cardInstances"|"privatePayload"|"grip"|"stack"|"hq"|"rd"/;

  it("keeps Rockerboy Promotion rezzed, source-bound and replay-safe", () => {
    let state = MECHANIC_SMOKE_GAMES.assetNodeEffects(
      "spotcheck-rockerboy-source-binding",
    );
    state.corp.credits = 10;
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    const rockerboyId = moveCorpCardToHq(
      state,
      549,
    );
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.payload?.cardId === rockerboyId &&
        action.payload?.serverId === "new_remote" &&
        action.payload?.placement === "root",
    );
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "rez_card" &&
        sourceDefinition(state, action) === 549,
    );

    const ability = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "activated_card_ability" &&
        action.payload?.cardImplementationAbility === "activated" &&
        action.payload?.cardId === rockerboyId,
    );
    expect(ability.costs).toEqual([{ clicks: 1 }]);
    const wrongSide = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: ability.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "spotcheck-rockerboy-wrong-side",
    });
    expect(wrongSide.ok).toBe(false);
    if (!wrongSide.ok) expect(wrongSide.error.code).toBe("ERR_WRONG_SIDE");
    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: ability.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
      idempotencyKey: "spotcheck-rockerboy-stale",
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe("ERR_STALE_STATE");

    const removedSource = structuredClone(state);
    removeEverywhere(removedSource, rockerboyId);
    removedSource.corp.archives.push(rockerboyId);
    removedSource.cardInstances[rockerboyId] = {
      ...removedSource.cardInstances[rockerboyId]!,
      zone: { side: "corp", zone: "archives" },
      faceup: true,
      rezzed: true,
    };
    const removed = applyAction(removedSource, {
      matchId: removedSource.matchId,
      side: "corp",
      actionId: ability.actionId,
      clientKnownStateVersion: removedSource.stateVersion,
      idempotencyKey: "spotcheck-rockerboy-removed-source",
    });
    expect(removed.ok).toBe(false);

    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const creditsBefore = state.corp.credits;
    state = apply(
      state,
      "corp",
      (action) => action.actionId === ability.actionId,
    );
    expect(state.corp.credits).toBe(creditsBefore + 3);
    expect(cardCounterAmount(state, rockerboyId, "bit")).toBe(12);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "activated_card_ability",
      cardDefinitionId: 549,
      cardImplementationAbility: "activated",
      hostedCreditsTaken: 3,
      hostedCreditsAfter: 12,
      gainedCredits: 3,
      resolvedEffects: [
        expect.objectContaining({
          kind: "take_hosted_credits",
          amount: 3,
          remainingCounters: 12,
          sourceDefinitionId: 549,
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

  it("keeps Chester Mix server-scoped while Namatoki Plaza stays access/trash safe", () => {
    let state = v199CardReleaseGame("spotcheck-chester-server-scope");
    state.corp.credits = 20;
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    const chesterId = putCorpRootInRemote(state, 564);
    state.cardInstances[chesterId] = {
      ...state.cardInstances[chesterId]!,
      faceup: true,
      rezzed: true,
    };
    putCorpIceOnServer(state, "r1", 491);
    putCorpIceOnServer(state, "rd", 491);
    const discountedIceId = moveCorpCardToHq(state, 590);
    const fullCostIceId = moveCorpCardCopyToHq(state, 590);

    const discounted = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === discountedIceId &&
        action.payload?.serverId === "r1" &&
        action.payload?.placement === "ice",
    );
    expect(discounted.payload).toMatchObject({
      iceInstallReduction: 2,
      iceInstallTotalCost: 0,
    });
    const otherServer = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === fullCostIceId &&
        action.payload?.serverId === "rd" &&
        action.payload?.placement === "ice",
    );
    expect(otherServer.payload).toMatchObject({
      iceInstallReduction: 0,
    });

    let accessState = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.assetNodeEffects("spotcheck-namatoki-access-trash"),
    );
    accessState.runner.credits = 10;
    const namatokiId = putCorpRootInRemote(
      accessState,
      573,
    );
    accessState.cardInstances[namatokiId] = {
      ...accessState.cardInstances[namatokiId]!,
      faceup: true,
      rezzed: true,
    };
    const initial = structuredClone(accessState);
    const replayStart = accessState.eventLog.length;
    accessState = apply(
      accessState,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    accessState = apply(
      accessState,
      "runner",
      (action) => action.type === "access_card",
    );
    expect(accessState.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "access_card",
      cardDefinitionId: 573,
    });
    expect(
      JSON.stringify(accessState.eventLog.at(-1)?.publicPayload),
    ).not.toMatch(privatePayloadMarkers);
    const trash = mustAction(
      accessState,
      "runner",
      (action) => action.type === "trash_accessed_card",
    );
    const staleTrash = applyAction(accessState, {
      matchId: accessState.matchId,
      side: "runner",
      actionId: trash.actionId,
      clientKnownStateVersion: accessState.stateVersion - 1,
      idempotencyKey: "spotcheck-namatoki-stale-trash",
    });
    expect(staleTrash.ok).toBe(false);
    if (!staleTrash.ok) expect(staleTrash.error.code).toBe("ERR_STALE_STATE");
    accessState = apply(
      accessState,
      "runner",
      (action) => action.actionId === trash.actionId,
    );
    expect(accessState.corp.archives).toContain(namatokiId);
    expect(accessState.pendingChoice).toBeUndefined();
    expect(validateGameState(accessState).ok).toBe(true);
    const replay = replayEvents(
      initial,
      accessState.eventLog.slice(replayStart),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(accessState));
  });

  it("uses Namatoki Plaza install, capacity and leave-play cleanup without region replacement", () => {
    let state = MECHANIC_SMOKE_GAMES.assetNodeEffects("p355-namatoki-capacity");
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state.corp.credits = 20;
    const namatokiId = addCorpCardToHqForTest(
      state,
      573,
      "namatoki_capacity",
    );
    const namatokiInstall = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === namatokiId &&
        action.payload?.serverId === "new_remote" &&
        action.payload?.placement === "root",
    );
    expect(namatokiInstall.costs).toEqual([{ clicks: 1, credits: 3 }]);
    state = apply(
      state,
      "corp",
      (action) => action.actionId === namatokiInstall.actionId,
    );
    expect(state.cardInstances[namatokiId]).toMatchObject({
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
    });
    expect(state.eventLog.at(-1)?.publicPayload).not.toMatchObject({
      regionReplacementWarning: true,
    });

    const agendaId = addCorpCardToHqForTest(
      state,
      588,
      "namatoki_agenda",
    );
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === agendaId &&
        action.payload?.serverId === "r1" &&
        action.payload?.placement === "root",
    );
    const assetId = addCorpCardToHqForTest(
      state,
      594,
      "namatoki_asset",
    );
    const assetInstall = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === assetId &&
        action.payload?.serverId === "r1" &&
        action.payload?.placement === "root",
    );
    expect(assetInstall.payload?.rootReplacement).toBeUndefined();
    state = apply(
      state,
      "corp",
      (action) => action.actionId === assetInstall.actionId,
    );
    const remote = state.corp.servers.find(
      (server) => server.id === "r1",
    );
    if (!remote) throw new Error("r1 missing");
    expect(remote.root).toEqual(
      expect.arrayContaining([namatokiId, agendaId, assetId]),
    );

    remote.root = [namatokiId, agendaId, assetId];
    state = toRunnerTurnFromCorpMain(state);
    state.runner.credits = 10;
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    state = passRootRezWindowBeforeAccessIfOpen(state);
    state = apply(state, "runner", (action) => action.type === "access_card");
    expect(state.run?.accessedCardId).toBe(namatokiId);
    state = apply(
      state,
      "runner",
      (action) => action.type === "trash_accessed_card",
    );
    expect(state.corp.archives).toContain(namatokiId);
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      source: "card_implementation.fort_capacity_cleanup",
      visibility: "hidden_info_barrier",
      minSelections: 1,
      maxSelections: 1,
    });
    expect(state.pendingChoice?.options.map((option) => option.value)).toEqual([
      agendaId,
      assetId,
    ]);
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toContain(
      agendaId,
    );
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toContain(
      assetId,
    );
    const agendaChoice = state.pendingChoice?.options.find(
      (option) => option.value === agendaId,
    )?.id;
    const assetChoice = state.pendingChoice?.options.find(
      (option) => option.value === assetId,
    )?.id;
    if (!agendaChoice) throw new Error("Namatoki agenda choice missing");
    if (!assetChoice) throw new Error("Namatoki asset choice missing");
    const agendaSelectionState = applyChoice(
      structuredClone(state),
      "corp",
      agendaChoice,
    );
    expect(agendaSelectionState.corp.archives).toContain(agendaId);
    expect(agendaSelectionState.corp.archives).not.toContain(assetId);
    state = applyChoice(state, "corp", assetChoice);
    expect(state.corp.archives).toContain(assetId);
    expect(state.corp.archives).not.toContain(agendaId);
    expect(
      state.corp.servers
        .find((server) => server.id === "r1")
        ?.root.filter((id) => [agendaId, assetId].includes(id)),
    ).toHaveLength(1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      resolvedEffects: [
        expect.objectContaining({
          kind: "trash_card",
          reason: "fort_capacity_exceeded",
          sourceDefinitionId: 573,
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

  it("binds each Node overwrite to one target in a full Namatoki Plaza remote", () => {
    let state = MECHANIC_SMOKE_GAMES.assetNodeEffects("namatoki-node-replacement");
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state.corp.credits = 20;
    state.corp.clicks = 5;
    const plaza = addCorpCardToHqForTest(state, 573, "overwrite_plaza");
    const first = addCorpCardToHqForTest(state, 594, "overwrite_first");
    const second = addCorpCardToHqForTest(state, 594, "overwrite_second");
    const incoming = addCorpCardToHqForTest(state, 594, "overwrite_incoming");
    state = apply(
      state, "corp",
      (action) => action.source === plaza && action.payload?.serverId === "new_remote",
    );
    for (const node of [first, second]) {
      const install = mustAction(
        state, "corp",
        (action) => action.source === node && action.payload?.serverId === "r1",
      );
      expect(install.payload?.rootReplacement).toBeUndefined();
      state = apply(state, "corp", (action) => action.actionId === install.actionId);
    }

    const options = getLegalActions(state, "corp").filter(
      (action) => action.source === incoming && action.payload?.serverId === "r1",
    );
    expect(new Set(options.map((action) => action.actionId)).size).toBe(2);
    expect(options.map((action) => action.payload?.replacedRootCardId)).toEqual([first, second]);
    expect(options.map((action) => action.payload?.replacedRootCardPosition)).toEqual([2, 3]);

    state = apply(state, "corp", (action) => action.actionId === options[1]!.actionId);
    expect(state.corp.servers.find((server) => server.id === "r1")?.root)
      .toEqual([plaza, first, incoming]);
    expect(state.corp.archives).toContain(second);
    expect(state.corp.archives).not.toContain(first);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      replacedRootIndices: "2",
      rootReplacementSingleMainSlot: false,
    });
  });

  it("resolves migrated Chimera access without legacy daemon choices", () => {
    let state = toRunnerTurn(v199CardReleaseGame("spotcheck-chimera-source"));
    state.runner.credits = 20;
    const daemonId = installRunnerProgramForTest(state, 213);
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
    const access = mustAction(
      state,
      "runner",
      (action) => action.type === "access_card",
    );
    const wrongSide = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: access.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "spotcheck-chimera-wrong-side",
    });
    expect(wrongSide.ok).toBe(false);
    if (!wrongSide.ok) expect(wrongSide.error.code).toBe("ERR_WRONG_SIDE");
    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: access.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
      idempotencyKey: "spotcheck-chimera-stale",
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe("ERR_STALE_STATE");

    state = apply(
      state,
      "runner",
      (action) => action.actionId === access.actionId,
    );
    expect(state.runner.heap).toContain(daemonId);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      actionType: "access_card",
      trashedCardDefinitionId: 213,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      privatePayloadMarkers,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });
});

describe("Originalset Spotcheck 2026-05-16 Corp Operation/Asset Node hardening", () => {
  const privatePayloadMarkers =
    /"cardInstances"|"privatePayload"|"grip"|"stack"|"hq"|"rd"/;

  it("keeps Night Shift, Overtime Incentives and Trojan Horse public-result safe", () => {
    let state = apply(
      v123CardReleaseGame("spotcheck-operation-asset-node-ops"),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    state.corp.credits = 20;
    state.corp.clicks = 10;
    state.corp.maxHandSize = 100;
    moveCorpCardToHq(state, 507);
    moveCorpCardToHq(state, 509);

    const night = mustAction(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 507,
    );
    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: night.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
      idempotencyKey: "spotcheck-night-shift-stale",
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe("ERR_STALE_STATE");

    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    const hqBeforeNight = state.corp.hq.length;
    const creditsBeforeNight = state.corp.credits;
    state = apply(
      state,
      "corp",
      (action) => action.actionId === night.actionId,
    );
    expect(state.corp.credits).toBe(creditsBeforeNight + 2);
    expect(state.corp.hq.length).toBe(hqBeforeNight);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      cardDefinitionId: 507,
      gainedCredits: 2,
      drawnCards: 1,
      corpCreditsAfter: state.corp.credits,
      resolvedEffects: [
        expect.objectContaining({
          kind: "gain_credits",
          side: "corp",
          amount: 2,
          reason: "card_resolver",
          sourceDefinitionId: 507,
        }),
        expect.objectContaining({
          kind: "draw_cards",
          side: "corp",
          amount: 1,
          reason: "card_resolver",
          sourceDefinitionId: 507,
        }),
      ],
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      privatePayloadMarkers,
    );

    const clicksBeforeOvertime = state.corp.clicks;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(state, action) === 509,
    );
    expect(state.corp.clicks).toBe(clicksBeforeOvertime + 1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      cardDefinitionId: 509,
      gainedActions: 2,
      corpClicksAfter: state.corp.clicks,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      privatePayloadMarkers,
    );
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));

    let trojan = apply(
      v123CardReleaseGame("spotcheck-trojan-result-payload"),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    const trojanId = moveCorpCardToHq(trojan, 518);
    keepOnlyCorpHqCard(trojan, trojanId);
    trojan.corp.credits = 8;
    trojan = apply(trojan, "corp", (action) => action.type === "end_turn");
    moveCorpCardToArchives(trojan, 432);
    trojan = apply(
      trojan,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "archives",
    );
    trojan = apply(trojan, "runner", (action) => action.type === "access_card");
    trojan = apply(
      trojan,
      "runner",
      (action) => action.type === "steal_agenda",
    );
    trojan = apply(trojan, "runner", (action) => action.type === "end_turn");
    trojan = apply(
      trojan,
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    const activeTrojanId = moveCorpCardToHq(trojan, 518);
    keepOnlyCorpHqCard(trojan, activeTrojanId);
    trojan.corp.credits = 8;
    const trojanInitial = structuredClone(trojan);
    const trojanReplayStart = trojan.eventLog.length;
    const tagsBefore = trojan.runner.tags;
    trojan = apply(
      trojan,
      "corp",
      (action) =>
        action.type === "play_operation" &&
        sourceDefinition(trojan, action) === 518,
    );
    expect(trojan.runner.tags).toBe(tagsBefore + 1);
    expect(trojan.eventLog.at(-1)?.publicPayload).toMatchObject({
      cardDefinitionId: 518,
      tagsAdded: 1,
      runnerTagsAfter: trojan.runner.tags,
    });
    expect(JSON.stringify(trojan.eventLog.at(-1)?.publicPayload)).not.toMatch(
      privatePayloadMarkers,
    );
    const trojanReplay = replayEvents(
      trojanInitial,
      trojan.eventLog.slice(trojanReplayStart),
    );
    expect(trojanReplay.ok).toBe(true);
    expect(hashState(trojanReplay.state)).toBe(hashState(trojan));
  });

  it("keeps Blood Cat, Cowboy Sysop and action/economy assets source-bound", () => {
    let trace = apply(
      MECHANIC_SMOKE_GAMES.assetNodeEffects("spotcheck-blood-cat-source"),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    trace.corp.credits = 20;
    trace.runner.credits = 10;
    const bloodCatId = moveCorpCardToHq(trace, 522);
    trace = apply(
      trace,
      "corp",
      (action) =>
        action.type === "install_card" && action.payload?.cardId === bloodCatId,
    );
    trace = apply(
      trace,
      "corp",
      (action) =>
        action.type === "rez_card" &&
        sourceDefinition(trace, action) === 522,
    );
    const traceInitial = structuredClone(trace);
    const traceReplayStart = trace.eventLog.length;
    trace = apply(
      trace,
      "corp",
      (action) =>
        action.type === "activated_card_ability" &&
        action.payload?.cardId === bloodCatId,
    );
    expect(trace.trace).toMatchObject({
      sourceDefinitionId: 522,
      traceLimit: 5,
    });
    trace = applyChoice(trace, "corp", "bid_1");
    trace = applyChoice(trace, "runner", "bid_0");
    expect(trace.runner.tags).toBe(1);
    expect(
      replayEvents(traceInitial, trace.eventLog.slice(traceReplayStart)).ok,
    ).toBe(true);

    let cowboy = apply(
      createGameAfterSetup({
        seed: "spotcheck-cowboy-source",
        baseline: CURRENT_RULES_BASELINE,
        runnerDeck: {
          ...MECHANIC_SMOKE_DECKS.assetNodeEffects.runner,
          id: "spotcheck_cowboy_runner",
          name: "Spotcheck Cowboy Runner",
          cards: [
            { id: 370, quantity: 1 },
            ...MECHANIC_SMOKE_DECKS.assetNodeEffects.runner.cards.filter(
              (card) => card.id !== 370,
            ),
          ],
        },
        corpDeck: MECHANIC_SMOKE_DECKS.assetNodeEffects.corp,
        agendaPointsToWin: 7,
      }),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    cowboy.corp.credits = 20;
    cowboy.runner.credits = 20;
    const corpTargetId = putCorpRootInRemote(
      cowboy,
      521,
    );
    const cowboyId = moveCorpCardToHq(cowboy, 528);
    cowboy = apply(
      cowboy,
      "corp",
      (action) =>
        action.type === "install_card" && action.payload?.cardId === cowboyId,
    );
    cowboy = apply(
      cowboy,
      "corp",
      (action) =>
        action.type === "rez_card" &&
        sourceDefinition(cowboy, action) === 528,
    );
    const cowboyAction = mustAction(
      cowboy,
      "corp",
      (action) =>
        action.type === "gain_credit" &&
        action.payload?.v1951CorpUtilityAbility ===
          "corp_installed_card_to_hq" &&
        action.payload?.targetCardId === corpTargetId,
    );
    const removedTarget = structuredClone(cowboy);
    removeEverywhere(removedTarget, corpTargetId);
    removedTarget.corp.hq.push(corpTargetId);
    removedTarget.cardInstances[corpTargetId] = {
      ...removedTarget.cardInstances[corpTargetId]!,
      zone: { side: "corp", zone: "hq" },
      faceup: false,
      rezzed: false,
    };
    const drift = applyAction(removedTarget, {
      matchId: removedTarget.matchId,
      side: "corp",
      actionId: cowboyAction.actionId,
      clientKnownStateVersion: removedTarget.stateVersion,
      idempotencyKey: "spotcheck-cowboy-removed-target",
    });
    expect(drift.ok).toBe(false);
    cowboy = apply(
      cowboy,
      "corp",
      (action) => action.actionId === cowboyAction.actionId,
    );
    expect(cowboy.corp.hq).toContain(corpTargetId);
    expect(cowboy.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneBarrier: true,
      hiddenZoneAction: "corp_installed_card_to_hq",
    });

    for (const definitionId of [
      556,
      533,
    ] as const) {
      let state = apply(
        createGameAfterSetup({
          seed: `spotcheck-${definitionId}`,
          baseline: CURRENT_RULES_BASELINE,
          runnerDeck: MECHANIC_SMOKE_DECKS.assetNodeEffects.runner,
          corpDeck: MECHANIC_SMOKE_DECKS.assetNodeEffects.corp,
          agendaPointsToWin: 7,
        }),
        "corp",
        (action) => action.type === "mandatory_draw",
      );
      state.corp.credits = 20;
      const assetId = moveCorpCardToHq(state, definitionId);
      state = apply(
        state,
        "corp",
        (action) =>
          action.type === "install_card" && action.payload?.cardId === assetId,
      );
      state = apply(
        state,
        "corp",
        (action) =>
          action.type === "rez_card" &&
          sourceDefinition(state, action) === definitionId,
      );
      const initial = structuredClone(state);
      const replayStart = state.eventLog.length;
      const ability = mustAction(
        state,
        "corp",
        (action) =>
          action.type === "activated_card_ability" &&
          action.payload?.cardId === assetId,
      );
      state = apply(
        state,
        "corp",
        (action) => action.actionId === ability.actionId,
      );
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        cardDefinitionId: definitionId,
      });
      expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
        privatePayloadMarkers,
      );
      const replay = replayEvents(initial, state.eventLog.slice(replayStart));
      expect(replay.ok, String(definitionId)).toBe(true);
      expect(hashState(replay.state), String(definitionId)).toBe(hashState(state));
    }
  });

  it("keeps Department of Truth Enhancement and Encoder install/rez/trash/modifier safe", () => {
    let department = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.assetNodeEffects("spotcheck-department-access"),
    );
    department.runner.credits = 10;
    const departmentId = putCorpRootInRemote(
      department,
      530,
    );
    department.cardInstances[departmentId] = {
      ...department.cardInstances[departmentId]!,
      faceup: true,
      rezzed: true,
    };
    const departmentInitial = structuredClone(department);
    const departmentReplayStart = department.eventLog.length;
    department = apply(
      department,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    department = apply(
      department,
      "runner",
      (action) => action.type === "access_card",
    );
    department = apply(
      department,
      "runner",
      (action) => action.type === "trash_accessed_card",
    );
    expect(department.corp.archives).toContain(departmentId);
    expect(
      replayEvents(
        departmentInitial,
        department.eventLog.slice(departmentReplayStart),
      ).ok,
    ).toBe(true);

    let encoder = apply(
      v162CardReleaseGame("spotcheck-encoder-rez-cost"),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    encoder.corp.credits = 20;
    keepOnlyCorpHqCards(encoder, []);
    putCorpRootInRemote(encoder, 532);
    encoder = apply(
      encoder,
      "corp",
      (action) =>
        action.type === "rez_card" &&
        sourceDefinition(encoder, action) === 532,
    );
    const codeGateId = putCorpIceOnServer(
      encoder,
      "rd",
      442,
    );
    encoder = apply(encoder, "corp", (action) => action.type === "end_turn");
    encoder = apply(
      encoder,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    const rezCodeGate = mustAction(
      encoder,
      "corp",
      (action) => action.type === "rez_ice" && action.source === codeGateId,
    );
    expect(rezCodeGate.payload).toMatchObject({
      rezCostReductionAmount: 1,
      rezCostPaid: 6,
    });
    expect(
      String(rezCodeGate.payload?.rezCostReductionSourceDefinitionIds),
    ).toContain(532);
  });
});
