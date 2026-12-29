import { moveCorpCardToArchivesFaceup } from "../state/zone-mutation";
import { DEMO_DECKS, RandomPurposeCode, type RandomPurpose } from "@netgrid/shared";
import {
  type CardInstance,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type SubroutineDefinition,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { applyAction, createGameAfterSetup, getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../../index";
import { apply, applyChoice, encounterIce, moveCorpCardToHq, toRunnerTurnFromCorpMain } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  encounterSpecialWindowHost,
  fullyBrokenPassedIcePostPassActions,
  markTraceLinkForceJackOutAfterEncounter,
  resolveEncounterSpecialWindowSubroutine,
  resolveFullyBrokenPassedIceDerez,
  resolveFullyBrokenPassedIceTrash,
  resolveSecretSpendCompareChoice,
  resolveRezzedIceRewindSubroutine,
  resolveRezzedIceRewindChoice,
  fullyBrokenPassedIceTrashPostPassActions,
} from "./encounter-special-windows";

function instance(
  id: string,
  definitionId: number,
  zone: CardInstance["zone"],
  options: Partial<CardInstance> = {},
): CardInstance {
  return {
    id: id as CardInstanceId,
    definitionId,
    owner: zone.side,
    controller: zone.side,
    zone,
    faceup: options.faceup ?? true,
    rezzed: options.rezzed ?? true,
    counters: options.counters,
    ...options,
  } as CardInstance;
}

function playerChoice(optionId: string, side: "corp" | "runner" = "runner"): PlayerAction {
  return {
    matchId: "match_1",
    side,
    actionId: "rn",
    clientKnownStateVersion: 9,
    selectedChoices: { selectedOptionIds: [optionId] },
  } as PlayerAction;
}

function makeState(): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 9,
    activeSide: "runner",
    phase: "run",
    timingPoint: "run.encounter_ice",
    runner: {
      credits: 6,
      tags: 0,
      identity: "runner_identity",
      rig: {
        programs: ["startup_1" as CardInstanceId],
        hardware: [],
        resources: ["submarine_1" as CardInstanceId],
      },
      grip: [],
      stack: [],
      heap: [],
      scoreArea: [],
    },
    corpDevelopment: {
      turnSerial: 0,
      basicAdvanceCount: 0,
      continuouslyInstalledCardIds: ["ice_current", "ice_middle", "ice_outer"],
    },
    corp: {
      credits: 5,
      hq: [],
      rd: [],
      archives: [],
      scoreArea: [],
      servers: [
        {
          id: "rd",
          kind: "rd",
          ice: [
            "ice_current" as CardInstanceId,
            "ice_middle" as CardInstanceId,
            "ice_outer" as CardInstanceId,
          ],
          root: [],
        },
        { id: "hq", kind: "hq", ice: [], root: [] },
        { id: "archives", kind: "archives", ice: [], root: [] },
      ],
    },
    cardInstances: {
      startup_1: instance("startup_1", 280, {
        side: "runner",
        zone: "rig",
      }),
      submarine_1: instance("submarine_1", 394, {
        side: "runner",
        zone: "rig",
      }),
      ice_current: instance("ice_current", 484, {
        side: "corp",
        zone: "serverIce",
        serverId: "rd",
      }),
      ice_middle: instance("ice_middle", 462, {
        side: "corp",
        zone: "serverIce",
        serverId: "rd",
      }),
      ice_outer: instance("ice_outer", 487, {
        side: "corp",
        zone: "serverIce",
        serverId: "rd",
      }),
    },
    run: {
      runId: 1,
      attackedServerId: "rd",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      encounteredIceId: "ice_current" as CardInstanceId,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      fullyBrokenIceIds: ["ice_current" as CardInstanceId],
      fullyBrokenPassedIceTrashPendingId: "ice_current" as CardInstanceId,
    },
  } as unknown as GameState;
}

describe("encounter special windows boundary", () => {
  it("runs Secret Spend Compare secret bid privately, then reveals and ends the run when Corp spent less", () => {
    const state = makeState();
    const legalAction = { payload: {} } as LegalAction;
    const subroutine = {
      id: "too_many_doors_secret",
      type: "secret_spend_compare_end_run_unless_corp_spent_at_least_runner",
    } as SubroutineDefinition;
    let finished: boolean | undefined;
    const host = encounterSpecialWindowHost(state, {
      spendCredits: (side, amount) => {
        state[side].credits -= amount;
      },
      finishRun: (successful) => {
        finished = successful;
        delete state.run;
      },
    });

    const start = resolveEncounterSpecialWindowSubroutine(host, {
      definition: {
        id: 484,
        title: "Secret Spend Compare",
      } as never,
      subroutine,
      subroutineIndex: 2,
      legalAction,
    });

    expect(start).toMatchObject({ handled: true, suspended: true });
    expect(state.pendingChoice).toMatchObject({
      choiceId:
        "card_implementation.secret_spend_compare:1:ice_current:2.corp.10",
      side: "corp",
      kind: "bid_amount",
      visibility: "hidden_info_barrier",
    });
    expect(legalAction.payload).toMatchObject({
      secretSpendStarted: true,
      secretSpendAmounts: "0,1,2",
      sourceDefinitionId: 484,
    });

    const corpStep = resolveSecretSpendCompareChoice(
      host,
      legalAction,
      playerChoice("bid_1", "corp"),
    );
    expect(corpStep).toMatchObject({
      handled: true,
      secretBidCorpAmount: 1,
    });
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      source: "card_implementation.secret_spend_compare:1:ice_current:2",
      visibility: "hidden_info_barrier",
    });
    expect(legalAction.payload).not.toHaveProperty("secretSpendCorp");

    const reveal = resolveSecretSpendCompareChoice(
      host,
      legalAction,
      playerChoice("bid_2"),
    );
    expect(reveal).toMatchObject({
      handled: true,
      revealed: true,
      secretBidCorpAmount: 1,
      secretBidRunnerAmount: 2,
      runShouldEnd: true,
    });
    expect(finished).toBe(false);
    expect(state.corp.credits).toBe(4);
    expect(state.runner.credits).toBe(4);
    expect(state.pendingChoice).toBeUndefined();
    expect(legalAction.payload).toMatchObject({
      choiceVisibility: "public",
      secretSpendRevealed: true,
      secretSpendCorp: 1,
      secretSpendRunner: 2,
      secretSpendEndRun: true,
      corpCreditsAfter: 4,
      runnerCreditsAfter: 4,
    });
  });

  it("keeps Too Many Doors' native bids private until both sides choose", () => {
    let state = createGameAfterSetup({
      seed: "native-secret-spend-visibility",
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 484, quantity: 1 }],
      },
    });
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    const ice = moveCorpCardToHq(state, 484);
    const before = structuredClone(state);
    state = apply(state, "corp", (a) => a.type === "install_card" && a.source === ice && a.payload?.serverId === "rd");
    state = toRunnerTurnFromCorpMain(state);
    state = encounterIce(state, "rd", 484);
    expect(state.run?.attackedServerId).toBe("rd");
    expect(state.run?.encounteredIceId).toBe(ice);
    const corpCredits = state.corp.credits;
    const runnerCredits = state.runner.credits;
    state = apply(state, "runner", (a) => a.type === "continue_run");
    expect(state.secretSpendComparison).toMatchObject({ runId: state.run!.runId, sourceIceId: ice, subroutineIndex: 0 });
    expect(getPlayerView(state, "corp").pendingChoice?.options.map(({ id }) => id)).toEqual(["bid_0", "bid_1", "bid_2"]);
    expect(getPlayerView(state, "runner").pendingChoice?.options ?? []).toEqual([]);
    const offered = getLegalActions(state, "corp").find((a) => a.type === "resolve_choice")!;
    expect(offered).toBeDefined();
    const wrongSide = {
      matchId: state.matchId,
      side: "runner" as const,
      actionId: offered.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: ["bid_1"] },
    };
    const locked = hashState(state);
    expect(applyAction(state, wrongSide).ok).toBe(false);
    expect(hashState(state)).toBe(locked);
    const alternative = applyChoice(state, "corp", "bid_0");
    state = applyChoice(state, "corp", "bid_1");
    expect(state.corp.credits).toBe(corpCredits);
    expect(state.runner.credits).toBe(runnerCredits);
    const runnerView = getPlayerView(state, "runner");
    const otherRunnerView = getPlayerView(alternative, "runner");
    expect(runnerView.pendingChoice).toEqual(otherRunnerView.pendingChoice);
    expect(runnerView.publicEvents.at(-1)?.publicPayload).toEqual(otherRunnerView.publicEvents.at(-1)?.publicPayload);
    expect(runnerView.pendingChoice?.options.map(({ id }) => id)).toEqual(["bid_0", "bid_1", "bid_2"]);
    expect(getPlayerView(state, "corp").pendingChoice?.options ?? []).toEqual([]);
    expect(getLegalActions(state, "corp")).toEqual([]);
    state = applyChoice(state, "runner", "bid_2");
    expect(state.corp.credits).toBe(corpCredits - 1);
    expect(state.runner.credits).toBe(runnerCredits - 2);
    expect(state.run).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    for (const side of ["corp", "runner"] as const) {
      expect(getPlayerView(state, side).publicEvents.at(-1)?.publicPayload).toMatchObject({
        secretSpendRevealed: true, secretSpendCorp: 1, secretSpendRunner: 2, secretSpendEndRun: true,
      });
    }
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(before, state.eventLog.slice(before.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("offers Vacuum Link's explicit Runner choice and resumes from the counted rezzed ICE", () => {
    const state = makeState();
    state.run!.encounteredIceId = "ice_current" as CardInstanceId;
    const legalAction = { payload: {} } as LegalAction;
    const purposes: RandomPurpose[] = [];
    const host = encounterSpecialWindowHost(state, {
      rollDie: (purpose) => {
        purposes.push(purpose);
        state.randomCounter += 1;
        return 2;
      },
      resetBreakerStrength: () => {
        state.runner.memoryUsed = 99;
      },
    });

    const result = resolveRezzedIceRewindSubroutine(host, legalAction);

    expect(result).toMatchObject({
      handled: true,
      suspended: true,
      dieRoll: 2,
      repositionIceId: "ice_outer",
      repositionIndex: 2,
    });
    expect(purposes).toEqual([
      [RandomPurposeCode.RewindEncounterDie, 1, "ice_current"],
    ]);
    expect(state.run?.vacuumLinkRewindChoice).toMatchObject({
      rezzedIceBack: 2,
      targetIceId: "ice_outer",
      targetIceIndex: 2,
    });
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      source: "card_implementation.vacuum_link_rewind",
      kind: "select_option",
      visibility: "public",
    });
    expect(legalAction.payload).toMatchObject({
      rezzedIceRewindDieRoll: 2,
      rezzedIceRewindChoiceOpened: true,
      rezzedIceRewindRezzedIceBack: 2,
      rezzedIceRewindTargetIceId: "ice_outer",
      rezzedIceRewindTargetIceIndex: 2,
    });

    const resolved = resolveRezzedIceRewindChoice(
      host,
      legalAction,
      playerChoice("resume_from_rezzed_ice_back"),
    );

    expect(resolved).toMatchObject({
      handled: true,
      repositionIceId: "ice_outer",
      repositionIndex: 2,
    });
    expect(state.run).toMatchObject({
      phase: "movement",
      position: { kind: "ice", serverId: "rd", iceIndex: 2 },
      approachedIceId: "ice_outer",
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
    });
    expect(state.pendingChoice).toBeUndefined();
    expect(legalAction.payload).toMatchObject({
      rezzedIceRewindChoice: "resume_from_rezzed_ice_back",
      rezzedIceRewindApplied: true,
      rezzedIceRewindRezzedIceBack: 2,
      rezzedIceRewindTargetIceId: "ice_outer",
      rezzedIceRewindTargetIceIndex: 2,
    });
  });

  it("lets Vacuum Link jack out through the card choice even while normal jack out is locked", () => {
    const state = makeState();
    state.run!.jackOutLockedForRun = true;
    let finished: boolean | undefined;
    const legalAction = { payload: {} } as LegalAction;
    const host = encounterSpecialWindowHost(state, {
      rollDie: () => 1,
      finishRun: (successful) => {
        finished = successful;
        delete state.run;
      },
    });

    resolveRezzedIceRewindSubroutine(host, legalAction);
    const opening = legalAction.rezzedIceRewind;
    const result = resolveRezzedIceRewindChoice(
      host,
      legalAction,
      playerChoice("jack_out"),
    );

    expect(result).toMatchObject({
      handled: true,
      runnerJacksOut: true,
      runShouldEnd: true,
    });
    expect(legalAction.rezzedIceRewind).toEqual({...opening, stage:"resolved",outcome:"jack_out"});
    expect(finished).toBe(false);
    expect(state.run).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(legalAction.payload).toMatchObject({
      rezzedIceRewindChoice: "jack_out",
      rezzedIceRewindApplied: false,
    });
  });


  it.each(["source", "choice"] as const)("rejects a synthetically damaged Vacuum Link %s binding before resolution writes", (field) => {
    for (const option of ["jack_out", "resume_from_rezzed_ice_back"]) {
      const state = makeState();
      let finished = false;
      const host = encounterSpecialWindowHost(state, {
        rollDie: () => 1,
        finishRun: () => { finished = true; delete state.run; },
      });
      resolveRezzedIceRewindSubroutine(host, { payload: {} } as LegalAction);
      // Controlled corruption after a real opening at this mechanic owner.
      if (field === "source") state.run!.vacuumLinkRewindChoice!.sourceDefinitionId++;
      else state.pendingChoice!.sourceCardDefinitionId = state.run!.vacuumLinkRewindChoice!.sourceDefinitionId + 1;
      const before = structuredClone(state);
      const action = { payload: {} } as LegalAction;
      expect(() => resolveRezzedIceRewindChoice(host, action, playerChoice(option)))
        .toThrow("run_rewind_binding_invalid");
      expect(state).toEqual(before);
      expect(action).toEqual({ payload: {} });
      expect(finished).toBe(false);
    }
  });

  it("leaves Vacuum Link in place on die 4 without reposition side effects", () => {
    const state = makeState();
    const legalAction = { payload: {} } as LegalAction;
    const result = resolveRezzedIceRewindSubroutine(
      encounterSpecialWindowHost(state, { rollDie: () => 4 }),
      legalAction,
    );

    expect(result).toMatchObject({
      handled: true,
      dieRoll: 4,
      stateChanged: false,
    });
    expect(state.run?.position).toEqual({
      kind: "ice",
      serverId: "rd",
      iceIndex: 0,
    });
    expect(legalAction.payload).toMatchObject({
      rezzedIceRewindDieRoll: 4,
      rezzedIceRewindApplied: false,
    });
  });

  it("builds and resolves Startup Immolator post-pass action through callbacks", () => {
    const state = makeState();
    state.phase = "run";
    state.timingPoint = "run.jack_out_window";
    state.run!.phase = "movement";
    state.runnerTurnFlags = {
      ...(state.runnerTurnFlags ?? {}),
      abilityUsedSourceIdsByLimitKey: {
        "trash_fully_broken_passed_ice:once_per_turn_per_source": [
          "startup_1" as CardInstanceId,
        ],
      },
    } as NonNullable<GameState["runnerTurnFlags"]>;
    const trashed: CardInstanceId[] = [];
    const runnerTrashed: CardInstanceId[] = [];
    const host = encounterSpecialWindowHost(state, {
      spendCredits: (side, amount) => {
        state[side].credits -= amount;
      },
      trashCorpInstalledCard: (cardId) => {
        trashed.push(cardId);
        moveCorpCardToArchivesFaceup(state, cardId);
      },
      trashRunnerInstalledCardToHeap: (cardId) => {
        runnerTrashed.push(cardId);
        state.runner.rig.programs = state.runner.rig.programs.filter(
          (candidate) => candidate !== cardId,
        );
        state.runner.heap = [...(state.runner.heap ?? []), cardId];
      },
    });

    const actions = fullyBrokenPassedIceTrashPostPassActions(host);

    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({
      actionId: "rx.startup_1.startup_1.364",
      side: "runner",
      type: "trigger_ability",
      source: "startup_1",
      costs: [{ credits: 1 }],
      payload: {
        cardId: "startup_1",
        sourceDefinitionId: 280,
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityKey:
          "runner_utility_longtail_trash_fully_broken_passed_ice_after_passing_fully_broken_ice",
        targetIceId: "ice_current",
        targetIceDefinitionId: 484,
        runnerUtilityAbility: "trash_fully_broken_passed_ice",
        abilityKind: "trash_fully_broken_passed_ice",
        cardImplementationTrashSourceCost: true,
        targetRezCost: true,
        rezCostPaid: 1,
      },
    });

    expect(() =>
      resolveFullyBrokenPassedIceTrash(host, {
        ...actions[0]!,
        payload: { ...actions[0]!.payload, rezCostPaid: 0 },
      }),
    ).toThrow("muss exakt die Rez-Kosten zahlen");
    expect(state.runner.credits).toBe(6);
    expect(trashed).toEqual([]);
    expect(runnerTrashed).toEqual([]);

    const result = resolveFullyBrokenPassedIceTrash(host, actions[0]!);

    expect(result).toMatchObject({
      handled: true,
      sourceCardId: "startup_1",
      iceId: "ice_current",
      paymentAmount: 1,
      paid: true,
      iceTrashed: true,
    });
    expect(state.runner.credits).toBe(5);
    expect(trashed).toEqual(["ice_current"]);
    expect(state.corp.archives).toContain("ice_current");
    expect(state.corp.servers[0]?.ice).not.toContain("ice_current");
    expect(runnerTrashed).toEqual(["startup_1"]);
    expect(state.runner.rig.programs).not.toContain("startup_1");
    expect(state.runner.heap).toContain("startup_1");
    expect(state.run?.fullyBrokenPassedIceTrashPendingId).toBeUndefined();
    expect(actions[0]!.payload).toMatchObject({
      sourceDefinitionId: 280,
      trashedCount: 1,
      trashedCardDefinitionId: 484,
      runnerCreditsAfter: 5,
      sourceTrashed: true,
      cardImplementationTrashSourceCost: true,
      targetRezCost: true,
    });
  });

  it("builds and resolves Superglue post-pass derez without ending the run", () => {
    const state = makeState();
    state.phase = "run";
    state.timingPoint = "run.jack_out_window";
    state.run!.phase = "movement";
    state.run!.fullyBrokenPassedIcePendingId = "ice_current" as CardInstanceId;
    state.runner.rig.programs.push("superglue_1" as CardInstanceId);
    state.cardInstances.superglue_1 = instance(
      "superglue_1",
      37,
      {
        side: "runner",
        zone: "rig",
      },
      { tapped: false },
    );
    const derezzed: CardInstanceId[] = [];
    const host = encounterSpecialWindowHost(state, {
      derezCorpInstalledCard: (cardId) => {
        derezzed.push(cardId);
        state.cardInstances[cardId] = {
          ...state.cardInstances[cardId]!,
          faceup: false,
          rezzed: false,
        };
      },
      trashRunnerInstalledCardToHeap: (cardId) => {
        state.runner.rig.programs = state.runner.rig.programs.filter(
          (candidate) => candidate !== cardId,
        );
        state.runner.heap = [...(state.runner.heap ?? []), cardId];
      },
    });

    const actions = fullyBrokenPassedIcePostPassActions(host);

    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({
      actionId: "rx.superglue_1.superglue_1.51",
      side: "runner",
      type: "trigger_ability",
      source: "superglue_1",
      costs: [],
      payload: {
        cardId: "superglue_1",
        targetIceId: "ice_current",
        targetIceDefinitionId: 484,
        runnerUtilityAbility: "derez_fully_broken_passed_ice",
        abilityKind: "derez_fully_broken_passed_ice",
        cardImplementationTrashSourceCost: true,
      },
    });

    const result = resolveFullyBrokenPassedIceDerez(host, actions[0]!);

    expect(result).toMatchObject({
      handled: true,
      sourceCardId: "superglue_1",
      iceId: "ice_current",
      paid: false,
      iceDerezzed: true,
      stateChanged: true,
    });
    expect(derezzed).toEqual(["ice_current"]);
    expect(state.runner.rig.programs).not.toContain("superglue_1");
    // The historical pass remains available to other eligible effects.
    expect(state.run?.fullyBrokenPassedIcePendingId).toBe("ice_current");
    expect(actions[0]!.payload).toMatchObject({
      sourceDefinitionId: 37,
      derezzedCount: 1,
      sourceTrashed: true,
      cardImplementationTrashSourceCost: true,
    });
  });

  it("sets Submarine Uplink forced-jack-out marker only for the matching base-link source", () => {
    const state = makeState();
    const legalAction = { payload: {} } as LegalAction;

    const result = markTraceLinkForceJackOutAfterEncounter(
      encounterSpecialWindowHost(state),
      "submarine_1" as CardInstanceId,
      legalAction,
    );

    expect(result).toMatchObject({
      handled: true,
      sourceCardId: "submarine_1",
      sourceDefinitionId: 394,
      forcedRunEndAfterEncounter: true,
    });
    expect(state.run?.forceJackOutAfterEncounterSourceId).toBe("submarine_1");
    expect(legalAction.payload).toMatchObject({
      forceRunEndAfterEncounter: true,
      sourceDefinitionId: 394,
    });

    const otherAction = { payload: {} } as LegalAction;
    const other = markTraceLinkForceJackOutAfterEncounter(
      encounterSpecialWindowHost(state),
      "startup_1" as CardInstanceId,
      otherAction,
    );
    expect(other).toEqual({ handled: false });
    expect(otherAction.payload).toEqual({});
  });
});
