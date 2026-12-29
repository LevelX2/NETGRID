import { grantRunnerTagAvoidance, runnerTagAvoidanceRemaining } from "./runner-tag-avoidance";
import { syntheticCardDefinitionId } from "../../test-fixtures/synthetic-card-definition-id";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  EventModificationWindow,
  GameState,
  ImminentEvent,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import {
  addRunnerTagsWithPrevention,
  configureDamageCoreHost,
  createDamageImminentEvent,
  doDamage,
  resetDamageCoreHostForTests,
  resolveDamageOperation,
  resolveDamageImminentEvent,
  resolveEventModificationChoice,
  resolveReplacementChoice,
  type DamageCoreHost,
} from "./damage-core";
import {
  eventModificationChoice,
  eventModificationStageCandidates,
} from "./prevention-window";
import { collectRuntimeTrashPreventionCandidates } from "./prevention-sources";
import {
  createRunnerInstalledTrashImminentEvent,
  resolveRunnerInstalledTrashImminentEvent,
} from "./damage-event-resolution";
import { nextRandom as deterministicNextRandom } from "../state/draw-random";

// These unit tests supply the packet directly. Its controller comes from a registered Corp source.
const damageSource = 446; // Data Darts

describe("damage core", () => {
  afterEach(() => {
    resetDamageCoreHostForTests();
  });

  it("applies net damage by moving Runner grip cards to heap", () => {
    const gripCardId = "grip_1" as CardInstanceId;
    const state = minimalState({
      cardInstances: {
        [gripCardId]: instance(gripCardId, 3202026548, "runner", "grip"),
      },
      runnerGrip: [gripCardId],
    });
    configureDamageCoreHost(testHost());

    const summary = doDamage(state, {
      damageId: "damage_1",
      damageType: "net",
      amount: 1,
      source: "test",
      randomSource: ["g", 0] as const,
    });

    expect(summary).toEqual({
      damageType: "net",
      amount: 1,
      cardsTrashed: 1,
      flatline: false,
      runnerGripBefore: 1,
      runnerGripAfter: 0,
    });
    expect(state.runner.grip).toEqual([]);
    expect(state.runner.heap).toEqual([gripCardId]);
    expect(state.cardInstances[gripCardId]?.zone).toEqual({
      side: "runner",
      zone: "heap",
    });
  });

  it("keeps damage randomness independent from transport match IDs", () => {
    const firstCardId = "grip_first" as CardInstanceId;
    const secondCardId = "grip_second" as CardInstanceId;
    const createState = (matchId: string) => {
      const state = minimalState({
        cardInstances: {
          [firstCardId]: instance(firstCardId, 2350464868, "runner", "grip"),
          [secondCardId]: instance(secondCardId, 2457450858, "runner", "grip"),
        },
        runnerGrip: [firstCardId, secondCardId],
      });
      state.matchId = matchId;
      state.seed = "same-damage-seed";
      return state;
    };
    const left = createState("transport-left");
    const right = createState("transport-right");
    const deterministicHost = testHost();
    deterministicHost.rng.nextRandom = deterministicNextRandom;
    configureDamageCoreHost(deterministicHost);

    resolveDamageOperation(
      left,
      actionFor("corp", "play_operation"),
      "net",
      1,
      damageSource,
    );
    resolveDamageOperation(
      right,
      actionFor("corp", "play_operation"),
      "net",
      1,
      damageSource,
    );

    expect(left.runner.heap).toEqual(right.runner.heap);
    expect(left.randomDrawRecords).toEqual(right.randomDrawRecords);
    expect(left.randomDrawRecords.at(-1)?.purpose).toEqual([
      11,
      0,
      ["c", damageSource],
      1,
      0,
    ]);
    expect(left.runner.heap).toHaveLength(1);
    expect(left.runner.grip).toHaveLength(1);
    expect(new Set([...left.runner.grip, ...left.runner.heap])).toEqual(
      new Set([firstCardId, secondCardId]),
    );
  });

  it("binds resolved damage to the runner action that created its event", () => {
    const gripCardId = "grip_action" as CardInstanceId;
    const state = minimalState({
      cardInstances: {
        [gripCardId]: instance(gripCardId, 3202026548, "runner", "grip"),
      },
      runnerGrip: [gripCardId],
    });
    configureDamageCoreHost(testHost());
    state.activeSide = "runner";
    state.runnerTurnFlags = {
      runnerActionOrdinal: 7,
      currentRunnerActionOrdinal: 7,
    } as NonNullable<GameState["runnerTurnFlags"]>;
    const event = createDamageImminentEvent(state, {
      damageId: "action_damage",
      damageType: "net",
      amount: 1,
      source: "test",
      randomSource: ["g", 0] as const,
    });

    delete state.runnerTurnFlags.currentRunnerActionOrdinal;
    state.activeSide = "corp";
    resolveDamageImminentEvent(state, event);

    expect(state.runnerTurnFlags.lastDamageRunnerActionOrdinal).toBe(7);
    expect(state.runner.grip).toEqual([]);
    expect(state.runner.heap).toEqual([gripCardId]);
    expect(state.winner).not.toBe("corp");
  });

  it("does not attribute damage during a no-action bonus run", () => {
    const gripCardId = "grip_bonus_run" as CardInstanceId;
    const state = minimalState({
      cardInstances: {
        [gripCardId]: instance(gripCardId, 3202026548, "runner", "grip"),
      },
      runnerGrip: [gripCardId],
    });
    configureDamageCoreHost(testHost());
    state.activeSide = "runner";
    state.runnerTurnFlags = {
      runnerActionOrdinal: 7,
    } as NonNullable<GameState["runnerTurnFlags"]>;
    state.run = { runId: 857038, attackedServerId: "rd" } as any;

    doDamage(state, {
      damageId: "bonus_run_damage",
      damageType: "net",
      amount: 1,
      source: "test",
      randomSource: ["g", 0] as const,
    });

    expect(state.runnerTurnFlags.lastDamageRunnerActionOrdinal).toBeUndefined();
    expect(state.runner.grip).toEqual([]);
    expect(state.runner.heap).toEqual([gripCardId]);
    expect(state.winner).not.toBe("corp");
  });

  it("attributes damage during an action-initiated run to that action", () => {
    const gripCardId = "grip_action_run" as CardInstanceId;
    const state = minimalState({
      cardInstances: {
        [gripCardId]: instance(gripCardId, 3202026548, "runner", "grip"),
      },
      runnerGrip: [gripCardId],
    });
    configureDamageCoreHost(testHost());
    state.runnerTurnFlags = {
      runnerActionOrdinal: 7,
    } as NonNullable<GameState["runnerTurnFlags"]>;
    state.run = {
      runId: 898613,
      attackedServerId: "rd",
      runnerActionOrdinal: 7,
    } as any;

    doDamage(state, {
      damageId: "action_run_damage",
      damageType: "net",
      amount: 1,
      source: "test",
      randomSource: ["g", 0] as const,
    });

    expect(state.runnerTurnFlags.lastDamageRunnerActionOrdinal).toBe(7);
    expect(state.runner.grip).toEqual([]);
    expect(state.runner.heap).toEqual([gripCardId]);
    expect(state.winner).not.toBe("corp");
  });

  it("does not count fully prevented damage as action damage", () => {
    const state = minimalState({ cardInstances: {}, runnerGrip: [] });
    configureDamageCoreHost(testHost());
    state.runnerTurnFlags = {
      runnerActionOrdinal: 4,
      currentRunnerActionOrdinal: 4,
    } as NonNullable<GameState["runnerTurnFlags"]>;
    const event = createDamageImminentEvent(state, {
      damageId: "prevented_action_damage",
      damageType: "net",
      amount: 1,
      source: "test",
      randomSource: ["g", 0] as const,
    });

    resolveDamageImminentEvent(state, {
      ...event,
      payload: { ...event.payload, amount: 0 },
    });

    expect(state.runnerTurnFlags.lastDamageRunnerActionOrdinal).toBeUndefined();
    expect(state.winner).not.toBe("corp");
    expect(state.runner.heap).toEqual([]);
    expect(state.randomCounter).toBe(0);
  });

  it("keeps flatline timing and state markers stable", () => {
    const state = minimalState({ cardInstances: {}, runnerGrip: [] });
    state.run = { runId: 1, attackedServerId: "rd" } as any;
    configureDamageCoreHost(testHost());

    const summary = doDamage(state, {
      damageId: "flatline_1",
      damageType: "meat",
      amount: 1,
      source: "test",
      randomSource: ["g", 0] as const,
    });

    expect(summary).toMatchObject({
      damageType: "meat",
      amount: 1,
      cardsTrashed: 0,
      flatline: true,
    });
    expect(state.winner).toBe("corp");
    expect(state.gameEndReason).toBe("flatline");
    expect(state.phase).toBe("game_over");
    expect(state.timingPoint).toBe("game.checkpoint");
    expect(state.activeSide).toBe("corp");
    expect(state.run).toBeUndefined();
    expect(state.randomCounter).toBe(0);
  });

  it.each(["net", "meat", "core"] as const)(
    "trashes every available grip card on lethal %s damage before ending the game",
    (damageType) => {
      const grip = ["terminal_a", "terminal_b", "terminal_c", "terminal_d"].map(
        (id) => id as CardInstanceId,
      );
      const state = minimalState({
        cardInstances: Object.fromEntries(
          grip.map((id) => [id, instance(id, 3202026548, "runner", "grip")]),
        ),
        runnerGrip: grip,
      });
      const host = testHost();
      const openReaction = vi.fn(() => false);
      host.reactions = { openPostMeatDamageReactionWindow: openReaction };
      configureDamageCoreHost(host);
      const action = actionFor("corp", "play_operation");

      resolveDamageOperation(
        state,
        action,
        damageType,
        5,
        damageSource,
      );

      expect(state.winner).toBe("corp");
      expect(state.gameEndReason).toBe("flatline");
      expect(state.runner.grip).toHaveLength(0);
      expect(state.runner.heap).toEqual(grip);
      for (const id of grip) {
        expect(state.cardInstances[id]).toMatchObject({
          zone: { side: "runner", zone: "heap" },
          faceup: true,
        });
      }
      expect(state.randomCounter).toBe(grip.length);
      expect(openReaction).not.toHaveBeenCalled();
      expect(action.payload).toMatchObject({
        flatline: true,
        damageAmount: 5,
        cardsTrashed: 4,
        runnerGripBefore: 4,
        runnerGripAfter: 0,
      });
    },
  );

  it("opens and resolves damage prevention choices with stable metadata", () => {
    const gripCardId = "grip_1" as CardInstanceId;
    const state = minimalState({
      cardInstances: {
        [gripCardId]: instance(gripCardId, 3202026548, "runner", "grip"),
      },
      runnerGrip: [gripCardId],
    });
    state.eventModificationHarness = {
      damagePrevention: { side: "runner", preventAmount: 1 },
    };
    configureDamageCoreHost(testHost());
    const action = actionFor("corp", "play_operation");

    resolveDamageOperation(
      state,
      action,
      "net",
      1,
      damageSource,
    );

    expect(state.pendingChoice).toMatchObject({
      source: "v120.event_modification.prevent",
      kind: "select_option",
      side: "runner",
    });
    expect(action.payload).toMatchObject({
      eventModificationWindowOpened: true,
      eventModificationKind: "prevent",
      imminentEventType: "damage",
      redactedKind: "event_modification",
    });
    const preventOption = state.pendingChoice?.options.find(
      (option) => option.id !== "pass",
    )?.id;
    const choiceAction = actionFor("runner", "resolve_choice");

    resolveEventModificationChoice(
      state,
      choiceAction,
      playerChoice(String(preventOption)),
    );

    expect(state.pendingChoice).toBeUndefined();
    expect(state.eventModificationWindow).toBeUndefined();
    expect(state.imminentEvent).toBeUndefined();
    expect(state.runner.grip).toEqual([gripCardId]);
    expect(choiceAction.payload).toMatchObject({
      eventModificationDecision: "apply",
      eventModificationOutcome: "prevented",
      originalAmount: 1,
      preventedAmount: 1,
      finalAmount: 0,
      damageResolved: true,
      damageAmount: 0,
    });
    expect(state.runner.heap).toEqual([]);
    expect(state.randomCounter).toBe(0);
    const settled = structuredClone(state);
    expect(() => resolveEventModificationChoice(
      state,
      actionFor("runner", "resolve_choice"),
      playerChoice(String(preventOption)),
    )).toThrow("kein Event-Modification-Fenster offen");
    expect(state).toEqual(settled);
  });

  it("sums meat-damage bonuses from every scored Bioweapons Engineering", () => {
    const firstId = "bioweapons_1" as CardInstanceId;
    const secondId = "bioweapons_2" as CardInstanceId;
    const state = minimalState({
      cardInstances: {
        [firstId]: instance(firstId, 402, "corp", "identity"),
        [secondId]: instance(secondId, 402, "corp", "identity"),
      },
      runnerGrip: [],
    });
    state.corp.scoreArea = [firstId, secondId];
    const host = testHost();
    host.cards.scoredAgendaKindForDefinition = (definition) =>
      definition.id === 402 ? "meat_damage_bonus" : undefined;
    configureDamageCoreHost(host);

    expect(
      createDamageImminentEvent(state, {
        damageId: "stacked_bioweapons",
        damageType: "meat",
        amount: 1,
        source: "test",
        randomSource: ["g", 0] as const,
      }).payload,
    ).toMatchObject({
      baseDamageAmount: 1,
      damageAmountModifier: 2,
      amount: 3,
    });
    expect(createDamageImminentEvent(state, {
      damageId: "non_meat",
      damageType: "net",
      amount: 1,
      source: "test",
      randomSource: ["g", 0] as const,
    }).payload.amount).toBe(1);
  });

  it("offers every simultaneous Umbrella Policy target but allows one", () => {
    const umbrellaId = "umbrella" as CardInstanceId;
    const firstTargetId = "program_a" as CardInstanceId;
    const secondTargetId = "program_b" as CardInstanceId;
    const state = minimalState({
      cardInstances: {
        [umbrellaId]: instance(umbrellaId, 398, "runner", "identity"),
        [firstTargetId]: instance(
          firstTargetId,
          2381570239,
          "runner",
          "identity",
        ),
        [secondTargetId]: instance(
          secondTargetId,
          2562566734,
          "runner",
          "identity",
        ),
      },
      runnerGrip: [],
    });
    state.runner.rig.resources = [umbrellaId];
    state.runner.rig.programs = [firstTargetId, secondTargetId];
    configureDamageCoreHost(testHost());
    const event = createRunnerInstalledTrashImminentEvent(
      state,
      [firstTargetId, secondTargetId],
      "test",
    );

    const umbrella = collectRuntimeTrashPreventionCandidates(state, event).find(
      (candidate) => candidate.sourceRef.instanceId === umbrellaId,
    );

    expect(umbrella).toMatchObject({
      selectablePreventTrashTargets: true,
      maxPreventedTrashTargets: 1,
      preventedTrashTargetIds: [firstTargetId, secondTargetId],
    });
  });

  it("preserves ordered surviving targets in one batch after trash prevention", () => {
    const targetIds = ["hardware_a", "hardware_b", "hardware_c"].map(
      (id) => id as CardInstanceId,
    );
    const state = minimalState({
      cardInstances: Object.fromEntries(
        targetIds.map((cardId) => [
          cardId,
          instance(
            cardId,
            syntheticCardDefinitionId(`${cardId}_def`),
            "runner",
            "identity",
          ),
        ]),
      ),
      runnerGrip: [],
    });
    state.runner.rig.hardware = [...targetIds];
    const batches: CardInstanceId[][] = [];
    const host = testHost();
    host.zones.trashRunnerInstalledCardsToHeapBatch = (next, cardIds) => {
      batches.push([...cardIds]);
      for (const cardId of cardIds) {
        next.runner.rig.hardware = next.runner.rig.hardware.filter(
          (candidate) => candidate !== cardId,
        );
        next.runner.heap.push(cardId);
      }
    };
    configureDamageCoreHost(host);
    const event = createRunnerInstalledTrashImminentEvent(
      state,
      [targetIds[2]!, targetIds[0]!, targetIds[1]!],
      "installed_hardware_trash_by_counter",
      "ordered_batch",
    );
    const legalAction = actionFor("corp", "resolve_choice");

    resolveRunnerInstalledTrashImminentEvent(state, event, legalAction, [
      targetIds[0]!,
    ]);

    expect(batches).toEqual([[targetIds[2], targetIds[1]]]);
    expect(state.runner.heap).toEqual([targetIds[2], targetIds[1]]);
    expect(legalAction.payload).toMatchObject({
      preventedTrashCount: 1,
      trashedHardwareCount: 2,
      runnerInstalledMultiTrashTargetCount: 3,
      runnerInstalledMultiTrashOrdering: "ordered",
    });
    expect(state.runner.rig.hardware).toEqual([targetIds[0]]);
  });

  it("offers every legal partial quantity from a run damage-prevention pool", () => {
    const gripCardIds = ["grip_1", "grip_2", "grip_3"].map(
      (id) => id as CardInstanceId,
    );
    const state = minimalState({
      cardInstances: Object.fromEntries(
        gripCardIds.map((cardId) => [
          cardId,
          instance(cardId, 3202026548, "runner", "grip"),
        ]),
      ),
      runnerGrip: gripCardIds,
    });
    state.run = {
      runId: 236827,
      attackedServerId: "rd",
      damagePreventionPool: {
        sourceDefinitionId: 185,
        remaining: 7,
      },
    } as NonNullable<GameState["run"]>;
    configureDamageCoreHost(testHost());
    const action = actionFor("corp", "play_operation");

    resolveDamageOperation(
      state,
      action,
      "net",
      3,
      damageSource,
    );

    const preventionOptions = state.pendingChoice?.options.filter((option) =>
      option.id.includes("run_damage_prevent_"),
    );
    expect(preventionOptions?.map((option) => option.value)).toEqual([1, 2, 3]);
    const choiceAction = actionFor("runner", "resolve_choice");
    resolveEventModificationChoice(
      state,
      choiceAction,
      playerChoice(String(preventionOptions?.[1]?.id)),
    );

    expect(state.run?.damagePreventionPool?.remaining).toBe(5);
    expect(choiceAction.payload).toMatchObject({
      eventModificationOutcome: "partially_prevented",
      originalAmount: 3,
      preventedAmount: 2,
      finalAmount: 1,
    });
    expect(
      state.pendingChoice?.options.some((option) => option.id !== "pass"),
    ).toBe(true);
    resolveEventModificationChoice(
      state,
      actionFor("runner", "resolve_choice"),
      playerChoice("pass"),
    );
    expect(state.runner.grip).toHaveLength(2);
    expect(state.runner.heap).toHaveLength(1);
    expect(new Set([...state.runner.grip, ...state.runner.heap])).toEqual(new Set(gripCardIds));
    expect(state.run?.damagePreventionPool?.remaining).toBe(5);
    expect(state.pendingChoice).toBeUndefined();
  });

  it("keeps differently sized prevention sources in the same priority stage", () => {
    const window: EventModificationWindow = {
      windowId: 1,
      eventId: "damage_event",
      eventType: "damage",
      kind: "prevent",
      side: "runner",
      createdAtStateVersion: 1,
      optional: true,
      candidates: [
        {
          candidateId: "run_pool",
          eventId: "damage_event",
          kind: "prevent",
          controller: "runner",
          sourceRef: { kind: "game_rule", label: "Run pool" },
          priority: 145,
          visibility: "hidden_info_barrier",
          optional: true,
          preventAmount: 3,
          selectablePreventAmount: true,
        },
        {
          candidateId: "card_source",
          eventId: "damage_event",
          kind: "prevent",
          controller: "runner",
          sourceRef: { kind: "card", label: "Card source" },
          priority: 145,
          visibility: "hidden_info_barrier",
          optional: true,
          preventAmount: 1,
        },
      ],
    };
    const candidates = eventModificationStageCandidates(window);

    expect(candidates.map((candidate) => candidate.candidateId)).toEqual([
      "run_pool",
      "card_source",
    ]);

    const event: ImminentEvent = {
      eventId: "damage_event",
      eventType: "damage",
      source: { kind: "test_harness" },
      controller: "system",
      affectedSide: "runner",
      payload: { amount: 3, damageType: "net" },
      visibility: "hidden_info_barrier",
      createdAtStateVersion: 1,
    };
    const choice = eventModificationChoice(
      minimalState({ cardInstances: {}, runnerGrip: [] }),
      window,
      event,
      1,
    );
    expect(choice.options.map((option) => option.id)).toEqual([
      "pass",
      "run_pool__prevent_amount_1",
      "run_pool__prevent_amount_2",
      "run_pool__prevent_amount_3",
      "card_source",
    ]);
    expect(
      choice.options.slice(1, 4).map((option) => option.metadata?.cardTitle),
    ).toEqual([undefined, undefined, undefined]);
    expect(choice.options[4]?.metadata?.cardTitle).toBe("Card source");
  });

  it("chains public tag-avoidance sources until every incoming tag is handled", () => {
    const fallGuyId = "fall_guy_1" as CardInstanceId;
    const nomadId = "nomad_allies_1" as CardInstanceId;
    const state = minimalState({
      cardInstances: {
        [fallGuyId]: {
          ...instance(fallGuyId, 373, "runner", "grip"),
          faceup: true,
          rezzed: true,
          zone: { side: "runner", zone: "rig" },
        } as CardInstance,
        [nomadId]: {
          ...instance(nomadId, 382, "runner", "grip"),
          faceup: true,
          rezzed: true,
          zone: { side: "runner", zone: "rig" },
        } as CardInstance,
      },
      runnerGrip: [],
    });
    state.runner.rig.resources = [fallGuyId, nomadId];
    configureDamageCoreHost(testHost());
    const initiatingAction = actionFor("corp", "play_operation");

    expect(
      addRunnerTagsWithPrevention(state, initiatingAction, 2, "trace:test"),
    ).toBe(true);
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      source: "v120.event_modification.avoid",
      prompt: "Tag vermeiden",
    });

    const firstChoice = actionFor("runner", "resolve_choice");
    resolveEventModificationChoice(
      state,
      firstChoice,
      playerChoice(
        String(
          state.pendingChoice?.options.find((option) =>
            option.id.includes(String(fallGuyId)),
          )?.id,
        ),
      ),
    );
    expect(state.runner.tags).toBe(0);
    expect(state.runner.heap).toEqual([fallGuyId]);
    expect(state.runner.rig.resources).toEqual([nomadId]);
    expect(state.pendingChoice?.options.some((o) => o.id.includes(String(fallGuyId)))).toBe(false);
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      prompt: "Tag vermeiden",
    });
    expect(
      state.pendingChoice?.options.some((option) =>
        option.id.includes(String(nomadId)),
      ),
    ).toBe(true);

    const secondChoice = actionFor("runner", "resolve_choice");
    resolveEventModificationChoice(
      state,
      secondChoice,
      playerChoice(
        String(
          state.pendingChoice?.options.find((option) =>
            option.id.includes(String(nomadId)),
          )?.id,
        ),
      ),
    );
    expect(state.runner.tags).toBe(0);
    expect(state.runner.heap).toEqual(
      expect.arrayContaining([fallGuyId, nomadId]),
    );
    expect(state.pendingChoice).toBeUndefined();
    expect(state.eventModificationWindow).toBeUndefined();
    expect(state.imminentEvent).toBeUndefined();
    expect(state.runner.rig.resources).toEqual([]);
    expect(state.runner.heap).toEqual([fallGuyId, nomadId]);
  });

  it("continues prevention after an automatic avoid-next-tag credit", () => {
    const fallGuyId = "fall_guy_after_automatic_avoid" as CardInstanceId;
    const state = minimalState({
      cardInstances: {
        [fallGuyId]: {
          ...instance(fallGuyId, 373, "runner", "grip"),
          faceup: true,
          rezzed: true,
          zone: { side: "runner", zone: "rig" },
        } as CardInstance,
      },
      runnerGrip: [],
    });
    state.runner.rig.resources = [fallGuyId];
    const grantSource = "retrofit_after_play" as CardInstanceId;
    // Controlled prior native grant, with source subsequently in the stack.
    state.cardInstances[grantSource] = {
      ...instance(grantSource,328,"runner","grip"),
      zone:{side:"runner",zone:"stack"},faceup:false,rezzed:false,
    } as CardInstance;
    state.runner.stack.push(grantSource);
    grantRunnerTagAvoidance(state,1,{sourceCardInstanceId:grantSource,sourceDefinitionId:328,
      sourceCapabilityKey:"abilities_on_play_remove_tags", controller:"runner",effectIndex:1});
    configureDamageCoreHost(testHost());
    const legacy = structuredClone(state);
    delete legacy.runnerTagAvoidance;
    Reflect.set(legacy, "runnerTagAvoidanceCredits", 1);
    const legacyBefore = structuredClone(legacy);
    expect(() => addRunnerTagsWithPrevention(legacy, actionFor("corp", "play_operation"), 2, "trace:test"))
      .toThrow("runner_tag_avoidance_legacy_stock_unbound");
    expect(legacy).toEqual(legacyBefore);
    const initiatingAction = actionFor("corp", "play_operation");

    expect(
      addRunnerTagsWithPrevention(state, initiatingAction, 2, "trace:test"),
    ).toBe(true);
    expect(runnerTagAvoidanceRemaining(state)).toBe(0);
    expect(state.runner.tags).toBe(0);
    expect(initiatingAction.payload).toMatchObject({
      tagsAdded: 0,
      preventedTags: 1,
      tagAvoidanceCreditsAfter: 0,
      eventModificationWindowOpened: true,
    });
    const avoidOption = state.pendingChoice?.options.find((option) =>
      option.id.includes(String(fallGuyId)),
    )?.id;
    resolveEventModificationChoice(
      state,
      actionFor("runner", "resolve_choice"),
      playerChoice(String(avoidOption)),
    );

    expect(state.runner.tags).toBe(0);
    expect(state.runner.heap).toContain(fallGuyId);
    expect(state.pendingChoice).toBeUndefined();
    expect(runnerTagAvoidanceRemaining(state)).toBe(0);
    expect(state.runner.rig.resources).toEqual([]);
    expect(state.runner.heap).toEqual([fallGuyId]);
  });

  it("charges Vintage Camaro credits and future-action debt when avoiding a tag", () => {
    const camaroId = "vintage_camaro_1" as CardInstanceId;
    const state = minimalState({
      cardInstances: {
        [camaroId]: {
          ...instance(camaroId, 55, "runner", "grip"),
          faceup: true,
          rezzed: true,
          zone: { side: "runner", zone: "rig" },
        } as CardInstance,
      },
      runnerGrip: [],
    });
    state.runner.credits = 1;
    state.runner.rig.hardware = [camaroId];
    configureDamageCoreHost(testHost());
    const initiatingAction = actionFor("corp", "play_operation");

    expect(
      addRunnerTagsWithPrevention(state, initiatingAction, 1, "trace:test"),
    ).toBe(true);
    const avoidOption = state.pendingChoice?.options.find((option) =>
      option.id.includes(String(camaroId)),
    )?.id;
    const choiceAction = actionFor("runner", "resolve_choice");
    resolveEventModificationChoice(
      state,
      choiceAction,
      playerChoice(String(avoidOption)),
    );

    expect(state.runner.tags).toBe(0);
    expect(state.runner.credits).toBe(0);
    expect(state.runner.rig.hardware).toContain(camaroId);
    expect(state.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
    expect(choiceAction.payload).toMatchObject({
      eventModificationOutcome: "avoided",
      sourceDefinitionId: 55,
      paidCredits: 1,
      runnerForgoNextActions: 1,
      tagsAdded: 0,
    });
    expect(state.pendingChoice).toBeUndefined();
    addRunnerTagsWithPrevention(state, actionFor("corp", "play_operation"), 1, "trace:second");
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.tags).toBe(1);
    expect(state.runner.credits).toBe(0);
    expect(state.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
  });

  it("opens and resolves replacement choices without changing payload markers", () => {
    const gripCardId = "grip_1" as CardInstanceId;
    const state = minimalState({
      cardInstances: {
        [gripCardId]: instance(gripCardId, 3202026548, "runner", "grip"),
      },
      runnerGrip: [gripCardId],
    });
    state.eventModificationHarness = {
      damageReplacement: { side: "runner", tagAmount: 2 },
    };
    configureDamageCoreHost(testHost());
    const action = actionFor("corp", "play_operation");

    resolveDamageOperation(
      state,
      action,
      "net",
      1,
      damageSource,
    );

    expect(state.pendingChoice).toMatchObject({
      source: "v121.replacement.damage",
      kind: "select_option",
      side: "runner",
    });
    expect(action.payload).toMatchObject({
      replacementWindowOpened: true,
      originalEventType: "damage",
      redactedKind: "replacement",
    });
    const replacementOption = state.pendingChoice?.options.find(
      (option) => option.id !== "pass",
    )?.id;
    const choiceAction = actionFor("runner", "resolve_choice");

    resolveReplacementChoice(
      state,
      choiceAction,
      playerChoice(String(replacementOption)),
    );

    expect(state.pendingChoice).toBeUndefined();
    expect(state.replacementWindow).toBeUndefined();
    expect(state.imminentEvent).toBeUndefined();
    expect(state.runner.tags).toBe(2);
    expect(state.runner.grip).toEqual([gripCardId]);
    expect(choiceAction.payload).toMatchObject({
      replacementDecision: "apply",
      replacementOutcome: "replaced",
      replacementEventType: "add_tag",
      originalAmount: 1,
      tagsAdded: 2,
      sourceKind: "test_harness",
    });
    expect(state.runner.heap).toEqual([]);
    expect(state.randomCounter).toBe(0);
  });

  it("does not import from index.ts", () => {
    const source = readFileSync(
      new URL("./damage-core.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain("../index");
    expect(source).not.toContain("../../index");
  });
});

function minimalState(input: {
  cardInstances: Record<CardInstanceId, CardInstance>;
  runnerGrip: CardInstanceId[];
}): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    matchId: "match_1",
    stateVersion: 1,
    turnSerial: 0,
    randomCounter: 0,
    randomDrawRecords: [],
    activeSide: "corp",
    phase: "corp_action_phase",
    timingPoint: "corp_action.main",
    runner: {
      identity: "runner_identity" as CardInstanceId,
      clicks: 4,
      credits: 5,
      stack: [],
      grip: [...input.runnerGrip],
      heap: [],
      scoreArea: [],
      tags: 0,
      coreDamage: 0,
      memoryUsed: 0,
      memoryLimit: 4,
      rig: { programs: [], hardware: [], resources: [] },
    },
    corp: {
      clicks: 3,
      credits: 5,
      rd: [],
      hq: [],
      archives: [],
      scoreArea: [],
      badPublicity: 0,
      servers: [],
    },
    cardInstances: {
      runner_identity: instance(
        "runner_identity" as CardInstanceId,
        198573098,
        "runner",
        "identity",
      ),
      ...input.cardInstances,
    },
    eventLog: [],
  } as unknown as GameState;
}

function definition(id: number, type: CardDefinition["type"]): CardDefinition {
  return {
    id: id as CardDefinitionId,
    title: id,
    type,
    installCost: 0,
    rezCost: 0,
    agendaPoints: 0,
    advancementRequirement: 0,
    mechanics: [],
    subtypes: [],
  } as unknown as CardDefinition;
}

function instance(
  id: CardInstanceId,
  definitionId: number,
  owner: "corp" | "runner",
  runnerZone: "grip" | "heap" | "identity",
): CardInstance {
  return {
    id,
    definitionId: definitionId as CardDefinitionId,
    owner,
    controller: owner,
    faceup: runnerZone !== "grip",
    rezzed: runnerZone !== "grip",
    zone: { side: "runner", zone: runnerZone },
  } as unknown as CardInstance;
}

function actionFor(
  side: "corp" | "runner",
  type: LegalAction["type"],
): LegalAction {
  return {
    actionId: `${side}.${type}`,
    type,
    side,
    label: type,
    source: "test",
    timing: "main",
    costs: [],
    payload: {},
  } as unknown as LegalAction;
}

function playerChoice(optionId: string): PlayerAction {
  return {
    actionId: "choice",
    side: "runner",
    type: "resolve_choice",
    stateVersion: 1,
    selectedChoices: { selectedOptionIds: [optionId] },
  } as unknown as PlayerAction;
}

function testHost(): DamageCoreHost {
  return {
    cards: {
      definitionFor: (state, cardId) => {
        const definitionId = state.cardInstances[cardId]?.definitionId;
        if (!definitionId) throw new Error(`Definition fehlt: ${cardId}`);
        if (definitionId === 198573098)
          return { ...definition(definitionId, "identity"), baseLink: 0 };
        return definition(definitionId, "program");
      },
      runnerInstalledCardIds: (state) => [
        ...state.runner.rig.programs,
        ...state.runner.rig.hardware,
        ...state.runner.rig.resources,
      ],
      scoredCorpAgendaIds: (state) => [...state.corp.scoreArea],
      scoredAgendaKindForDefinition: () => undefined,
    },
    zones: {
      removeFromAllZones: (state, cardId) => {
        state.runner.grip = state.runner.grip.filter((id) => id !== cardId);
        state.runner.heap = state.runner.heap.filter((id) => id !== cardId);
        state.runner.stack = state.runner.stack.filter((id) => id !== cardId);
      },
      trashRunnerInstalledCardToHeap: (state, cardId) => {
        state.runner.rig.programs = state.runner.rig.programs.filter(
          (id) => id !== cardId,
        );
        state.runner.rig.hardware = state.runner.rig.hardware.filter(
          (id) => id !== cardId,
        );
        state.runner.rig.resources = state.runner.rig.resources.filter(
          (id) => id !== cardId,
        );
        state.runner.heap.push(cardId);
      },
      returnRunnerInstalledCardToGrip: (state, cardId) => {
        state.runner.grip.push(cardId);
      },
    },
    runner: {
      drawRunnerCard: (state) => {
        const cardId = state.runner.stack.shift();
        if (cardId) state.runner.grip.push(cardId);
      },
      ensureRunnerTurnFlags: (state) => {
        state.runnerTurnFlags ??= {
          stoleAgendaThisTurn: false,
          stoleAgendaLastTurn: false,
          stolenAgendaAdvancementCountersThisTurn: 0,
          stolenAgendaAdvancementCountersLastTurn: 0,
          runnerReceivedTagThisTurn: false,
          stoleResearchAgendaThisTurn: false,
          stoleGrayOpsAgendaThisTurn: false,
          stoleBlackOpsAgendaThisTurn: false,
          runAttemptsThisTurn: 0,
          runAttemptsLastTurn: 0,
          successfulHqRunThisTurn: false,
          successfulRunThisTurn: false,
          damagePreventionUsage: {},
          runnerActionOrdinal: 0,
          abilityUsedSourceIdsByLimitKey: {},
          startOfTurnFloatingCreditsApplied: false,
          bonusRunPending: false,
          forgoNextActionPending: false,
          forgoNextActionsPending: 0,
          runLockActionsPending: 0,
          runnerRunLockCreditCost: 0,
          valuPakProgramInstallActionsRemaining: 0,
          valuPakTemporaryProgramInstallCredits: 0,
          delayedInstallStartTurnResolvedSourceIds: [],
          successfulRunExtraRunPending: false,
          successfulRunExtraRunUsedThisTurn: false,
        };
        return state.runnerTurnFlags;
      },
      addFutureActionDebt: (state, amount) => {
        const flags = (state.runnerTurnFlags ??= {} as any);
        flags.forgoNextActionsPending =
          Math.max(0, Math.floor(flags.forgoNextActionsPending ?? 0)) + amount;
      },
    },
    corp: {
      agendaPointTotal: () => 0,
      chooseAgendasForPointCost: () => [],
      agendaPointsForScoredCard: () => 0,
      forfeitAgendaForPointCost: () => undefined,
      spendAgendaPointCost: () => ({
        paidPoints: 0,
        bonusPointsSpent: 0,
        spentAgendaIds: [],
        spentAgendaDefinitionIds: [],
      }),
    },
    counters: {
      cardCounter: () => 0,
      spendCardCounter: () => undefined,
    },
    credits: {
      gain: (state, side, amount) => {
        state[side].credits += amount;
      },
      spend: (state, side, amount) => {
        state[side].credits -= amount;
      },
    },
    rng: {
      nextRandom: (state) => {
        state.randomCounter += 1;
        return 0;
      },
    },
  };
}
