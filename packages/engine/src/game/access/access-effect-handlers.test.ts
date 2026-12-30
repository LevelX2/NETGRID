import { setCorpRunBudgetForTest } from "../../test-fixtures/index-test-helpers";
import { recordPendingTagReceipt } from "../damage/damage-event-resolution";
import { advanceExecutionStack } from "../../mechanics/execution-stack";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import type { CardAccessEffectImplementation } from "../../ability-engine/definition-types";
import {
  handleAccessEffectsForCard,
  resumeAccessEffectAfterDamage,
  resolveAccessPaymentChoice,
  type AccessEffectHandlerHost,
} from "./access-effect-handlers";

function definition(
  id: number,
  title: string,
  type: CardDefinition["type"] = "asset",
): CardDefinition {
  return { id: id as CardDefinitionId, title, type } as CardDefinition;
}

function instance(
  id: string,
  definitionId: number,
  zone: CardInstance["zone"] = {
    side: "corp",
    zone: "serverRoot",
    serverId: "r1",
  },
): CardInstance {
  return {
    id: id as CardInstanceId,
    definitionId: definitionId as CardDefinitionId,
    owner: "corp",
    controller: "corp",
    faceup: true,
    rezzed: true,
    zone,
  } as unknown as CardInstance;
}

function makeHost(legalAction: LegalAction) {
  const definitions: Record<string, CardDefinition> = {
    setup: definition(552, "Setup!"),
    trap: definition(557, "TRAP!"),
    dedicated: definition(568, "Dedicated Response Team", "upgrade"),
    dieter: definition(569, "Dieter Esslin", "upgrade"),
    crybaby: definition(1467723152, "Crybaby", "upgrade"),
    turbeau: definition(3313239812, "Turbeau Delacroix", "upgrade"),
    remains: definition(3558012119, "Corprunner's Shattered Remains"),
    bizarre: definition(563, "Bizarre Encryption Scheme", "upgrade"),
    daemon: definition(953318085, "Daemon", "program"),
  };
  const cardInstances: Record<string, CardInstance> = {
    setup: instance("setup", definitions.setup!.id),
    trap: instance("trap", definitions.trap!.id, { side: "corp", zone: "rd" }),
    dedicated: instance("dedicated", definitions.dedicated!.id),
    dieter: instance("dieter", definitions.dieter!.id),
    crybaby: instance("crybaby", definitions.crybaby!.id),
    turbeau: instance("turbeau", definitions.turbeau!.id),
    remains: instance("remains", definitions.remains!.id),
    bizarre: instance("bizarre", definitions.bizarre!.id, {
      side: "corp",
      zone: "rd",
    }),
    daemon: instance("daemon", definitions.daemon!.id, {
      side: "runner",
      zone: "rig",
    } as CardInstance["zone"]),
  };
  const accessEffects: Record<
    string,
    readonly CardAccessEffectImplementation[]
  > = {
    [definitions.setup!.id]: [
      {
        kind: "on_access",
        sourceZones: ["installed", "hq", "rd", "archives"],
        ignoreIfAccessedFrom: ["archives"],
        revealIfAccessedFrom: ["rd"],
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: "net",
            amount: 2,
            preventable: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
    [definitions.trap!.id]: [
      {
        kind: "on_access",
        sourceZones: ["installed", "hq", "rd", "archives"],
        ignoreIfAccessedFrom: ["archives"],
        revealIfAccessedFrom: ["rd"],
        cost: { kind: "corp_may_pay_credits", amount: 4 },
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: "net",
            amount: 3,
            preventable: true,
            visibility: "hidden_info_barrier",
          },
          {
            kind: "add_tags",
            recipient: "runner",
            amount: 1,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
    [definitions.dedicated!.id]: [
      {
        kind: "on_access",
        sourceZones: ["installed"],
        condition: { kind: "runner_is_tagged" },
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: "meat",
            amount: 3,
            preventable: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
    [definitions.dieter!.id]: [
      {
        kind: "on_access",
        sourceZones: ["installed"],
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: "net",
            amount: 1,
            preventable: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
    [definitions.crybaby!.id]: [
      {
        kind: "on_access",
        sourceZones: ["installed"],
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "add_runner_counter",
            counterType: "crying",
            amount: 1,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
    [definitions.turbeau!.id]: [
      {
        kind: "on_access",
        sourceZones: ["installed"],
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "trace",
            traceLimit: 10,
            onSuccess: [
              {
                kind: "add_tags",
                recipient: "runner",
                amount: 1,
                visibility: "hidden_info_barrier",
              },
            ],
            limit: "once_per_run_on_this_fort_per_source",
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
    [definitions.remains!.id]: [
      {
        kind: "on_access",
        sourceZones: ["installed"],
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "trash_installed_runner_cards",
            target: "program",
            amount: 1,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  };
  const state = {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 7,
    corp: {
      credits: 6,
      hq: [],
      rd: ["trap"],
      archives: [],
      servers: [],
    },
    runner: {
      tags: 1,
      identity: "runner_identity",
      rig: { programs: ["daemon"], hardware: [], resources: [] },
    },
    cardInstances,
    run: {
      runId: 1,
      attackedServerId: "rd",
      accessedCardId: "trap",
    },
  } as unknown as GameState;
  const calls = {
    damages: [] as Array<{
      type: string;
      amount: number;
      source: CardDefinitionId;
    }>,
    traces: [] as Array<{ base: number; source: CardDefinitionId }>,
    counters: [] as Array<{
      cardId: string;
      counterType: string;
      amount: number;
    }>,
    trashed: [] as CardInstanceId[],
    spentCredits: [] as number[],
  };
  const host: AccessEffectHandlerHost = {
    state,
    legalAction,
    definitions: {
      setup: definitions.setup!.id,
      trap: definitions.trap!.id,
      crybaby: definitions.crybaby!.id,
      taggedRunnerMeatDamageUpgrade: definitions.dedicated!.id,
      accessNetDamageUpgrade: definitions.dieter!.id,
      oncePerRunAccessTraceUpgrade: definitions.turbeau!.id,
      hardwareTrashByAdvancementAsset: definitions.remains!.id,
      programTrashByAdvancementAsset: 3394580047 as CardDefinitionId,
      advancementCoreDamageAsset: 1544035109 as CardDefinitionId,
    },
    cards: {
      definitionFor: (cardId) => definitions[cardId]!,
      mustInstance: (cardId) => cardInstances[cardId]!,
      cardHasSubtype: (cardDefinition, subtype) =>
        cardDefinition.id === definitions.daemon!.id && subtype === "daemon",
      accessEffectsForDefinition: (definitionId) =>
        accessEffects[definitionId] ?? [],
      hiddenReplacementLongtailKindForDefinition: (definitionId) =>
        definitionId === definitions.bizarre!.id
          ? "delayed_agenda_access_replacement"
          : undefined,
    },
    damage: {
      resolveDamageOperation: (type, amount, source) => {
        calls.damages.push({ type, amount, source });
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          damageResolved: true,
          damageType: type,
          damageAmount: amount,
          cardsTrashed: amount,
        };
        return false;
      },
      doDamage: (_id, type, amount, source) => {
        calls.damages.push({ type, amount, source });
        return {
          damageType: type,
          amount,
          cardsTrashed: amount,
          flatline: false,
        };
      },
      setDamagePayload: (summary) => {
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          damageResolved: true,
          damageType: summary.damageType,
          damageAmount: summary.amount,
          cardsTrashed: summary.cardsTrashed,
          flatline: summary.flatline,
        };
      },
    },
    tags: {
      addRunnerTagsWithPrevention: (amount, source) => {
        state.runner.tags += amount;
        recordPendingTagReceipt(state, String(source), amount);
        return false;
      },
    },
    trace: {
      startTraceFromOperation: (source, base) => {
        calls.traces.push({ source, base });
      },
      traceSuccessEffectForCardImplementation: () => ({
        type: "add_tag",
        amount: 1,
      }),
    },
    counters: {
      cardCounter: (cardId, counterType) =>
        calls.counters
          .filter(
            (counter) =>
              counter.cardId === cardId && counter.counterType === counterType,
          )
          .reduce((sum, counter) => sum + counter.amount, 0),
      addCardCounter: (cardId, counterType, amount) => {
        calls.counters.push({ cardId, counterType, amount });
      },
      addCounterToAllInstalledRunnerIcebreakers: (counterType, amount) => ({
        amount,
        counterType,
        countersAfter: amount,
        publicPayload: {
          counterType,
          addedCounterAmount: amount,
          targetCount: 1,
        },
      }),
    },
    corpCards: {
      shuffleCorpCardIntoRd: (cardId, sourceDefinitionId) => ({
        publicPayload: {
          hiddenZoneBarrier: true,
          hiddenZoneAction: "shuffle_source_into_corp_rd",
          movedCardCount: 1,
          cardId,
          sourceDefinitionId,
        },
      }),
    },
    runnerCards: {
      returnInstalledProgramsToGrip: (cardIds) => ({
        publicPayload: {
          returnedProgramCount: cardIds.length,
          returnedProgramDefinitionIds: cardIds.join(","),
          daemonHostedTrashCount: 0,
        },
      }),
    },
    payment: {
      spendCorpCredits: (amount) => {
        calls.spentCredits.push(amount);
        state.corp.credits -= amount;
      },
    },
    trash: {
      trashRunnerInstalledCardToHeap: (cardId) => calls.trashed.push(cardId),
      trashCorpInstalledCardToArchives: (cardId) => calls.trashed.push(cardId),
      openRunnerInstalledTrashPreventionWindow: () => false,
      startRunnerInstalledMultiTrashChoice: () => undefined,
    },
  };
  return { host, calls, state };
}

function accessAction(cardId: string, serverId = "rd"): LegalAction {
  return {
    side: "runner",
    type: "access_card",
    payload: { serverId },
  } as unknown as LegalAction;
}

describe("access effect handlers", () => {
  it.each(
    (["hardware", "program", "daemon"] as const).flatMap((target) =>
      (["corp", "runner"] as const).flatMap((chooser) =>
        ([1, { kind: "source_advancement_counter_count" }] as const).flatMap(
          (amount) =>
            [undefined, 0, 3].map((price) => ({
              target,
              chooser,
              amount,
              price,
            })),
        ),
      ),
    ),
  )(
    "binds $target / $chooser / $amount / price=$price through direct and paid access",
    ({ target, chooser, amount, price }) => {
      const action = accessAction("remains", "r1");
      const { host, state, calls } = makeHost(action);
      state.run!.accessedCardId = "remains";
      state.run!.attackedServerId = "r1";
      state.cardInstances.remains!.advancementCounters = 1;
      const targetIds = ["daemon", "second"];
      state.cardInstances.second = { ...state.cardInstances.daemon!, instanceId: "second" };
      state.runner.rig.hardware = target === "hardware" ? targetIds : [];
      state.runner.rig.programs = target === "hardware" ? [] : targetIds;
      const originalDefinition = host.cards.definitionFor;
      host.cards.definitionFor = (id) =>
        targetIds.includes(id)
          ? {
              ...originalDefinition("daemon"),
              type: target === "hardware" ? "hardware" : "program",
            }
          : originalDefinition(id);
      host.cards.accessEffectsForDefinition = () => [
        {
          kind: "on_access",
          sourceZones: ["installed"],
          installedSourceActivation: "any_rez_state",
          condition: { kind: "runner_has_installed_cards", target },
          ...(price === undefined
            ? {}
            : {
                cost: { kind: "corp_may_pay_credits" as const, amount: price },
              }),
          effects: [
            {
              kind: "trash_installed_runner_cards",
              target,
              amount,
              chooser,
              visibility: "hidden_info_barrier",
            },
          ],
          visibility: "hidden_info_barrier",
        },
      ];
      const selections: unknown[] = [];
      host.trash.startRunnerInstalledMultiTrashChoice = (
        source,
        input,
        ids,
      ) => {
        selections.push({ source, input, ids });
      };
      handleAccessEffectsForCard(host, "remains");
      if (price !== undefined) {
        expect(state.pendingChoice?.options[0]?.metadata?.creditCost).toBe(
          price,
        );
        expect(selections).toEqual([]);
        resolveAccessPaymentChoice(host, "pay");
        expect(calls.spentCredits).toEqual([price]);
      }
      expect(selections).toEqual([
        {
          source: "remains",
          input: expect.objectContaining({
            targetCardType: target,
            chooser,
            usesAdvancement: typeof amount !== "number",
            minimumTargets: 1,
            maximumTargets: 1,
          }),
          ids: targetIds,
        },
      ]);
    },
  );

  it("checks the installed-target condition independently from the effect target and before payment", () => {
    const action = accessAction("remains", "r1");
    const { host, calls } = makeHost(action);
    host.state.run!.accessedCardId = "remains";
    host.cards.accessEffectsForDefinition = () => [
      {
        kind: "on_access",
        sourceZones: ["installed"],
        condition: { kind: "runner_has_installed_cards", target: "hardware" },
        cost: { kind: "corp_may_pay_credits", amount: 3 },
        effects: [
          {
            kind: "trash_installed_runner_cards",
            target: "program",
            amount: 1,
            chooser: "runner",
            visibility: "hidden_info_barrier",
          },
        ],
        visibility: "hidden_info_barrier",
      },
    ];
    handleAccessEffectsForCard(host, "remains");
    expect(action.payload?.accessEffectConditionMet).toBe(false);
    expect(host.state.pendingChoice).toBeUndefined();
    expect(calls.spentCredits).toEqual([]);
    expect(calls.trashed).toEqual([]);
  });

  it("does not activate Bizarre Encryption Scheme when accessed from R&D", () => {
    const action = accessAction("bizarre");
    const { host, state } = makeHost(action);
    state.corp.rd = ["bizarre" as CardInstanceId];
    state.run = {
      ...state.run!,
      accessedCardId: "bizarre" as CardInstanceId,
      attackedServerId: "rd",
    };

    const result = handleAccessEffectsForCard(
      host,
      "bizarre" as CardInstanceId,
    );

    expect(result.handled).toBe(false);
    expect(state.run.runDurationEffects).toBeUndefined();
    expect(action.payload).toEqual({ serverId: "rd" });
  });

  it("dispatches Setup damage through the damage callback", () => {
    const action = accessAction("setup", "r1");
    const { host, calls, state } = makeHost(action);
    state.run = {
      ...state.run!,
      accessedCardId: "setup",
      attackedServerId: "r1",
    };

    const result = handleAccessEffectsForCard(host, "setup" as CardInstanceId);

    expect(result.handled).toBe(true);
    expect(calls.damages).toEqual([{ type: "net", amount: 2, source: 552 }]);
    expect(action.payload).toMatchObject({
      hiddenZoneAction: "v1917_access_ambush",
      damageResolved: true,
      damageAmount: 2,
    });
  });

  it("does not dispatch an installed access effect from an unrezzed source", () => {
    const action = accessAction("setup", "r1");
    const { host, calls, state } = makeHost(action);
    state.run = {
      ...state.run!,
      accessedCardId: "setup",
      attackedServerId: "r1",
    };
    state.cardInstances.setup = {
      ...state.cardInstances.setup!,
      rezzed: false,
    };

    const result = handleAccessEffectsForCard(host, "setup" as CardInstanceId);

    expect(result.handled).toBe(false);
    expect(calls.damages).toEqual([]);
    expect(action.payload).toEqual({ serverId: "r1" });
  });

  it("rechecks the spendable balance before charging TRAP!", () => {
    const action = accessAction("trap");
    const { host, calls, state } = makeHost(action);
    handleAccessEffectsForCard(host, "trap" as CardInstanceId);
    setCorpRunBudgetForTest(state, "install_rez", 3);
    state.corp.credits += 3;
    expect(() => resolveAccessPaymentChoice(host, "pay")).toThrow(
      /Access-Ambush-Kosten/,
    );
    expect(calls.spentCredits).toEqual([]);
    expect(calls.damages).toEqual([]);
    expect(state.pendingChoice).toBeDefined();
  });

  it("keeps TRAP! access payment choice and pay path stable", () => {
    const action = accessAction("trap");
    const { host, calls, state } = makeHost(action);

    handleAccessEffectsForCard(host, "trap" as CardInstanceId);
    expect(state.pendingChoice).toMatchObject({
      choiceId: "p3_35_access_payment_8",
      source: "p3_35.access_payment:trap:0:rd:8",
      kind: "select_option",
      visibility: "hidden_info_barrier",
    });

    resolveAccessPaymentChoice(host, "pay");

    expect(calls.spentCredits).toEqual([4]);
    expect(calls.damages).toEqual([{ type: "net", amount: 3, source: 557 }]);
    expect(action.payload).toMatchObject({
      ambushPaidCost: 4,
      corpCreditsAfter: 2,
      publicRevealDefinitionId: 557,
      damageResolved: true,
      damageAmount: 3,
    });
  });

  it("resumes TRAP! with the tag only after damage prevention finishes", () => {
    const action = accessAction("trap");
    const { host, state } = makeHost(action);
    host.damage.resolveDamageOperation = () => {
      state.imminentEvent = {
        eventId: "imminent_damage_8",
        eventType: "damage",
        source: { kind: "card", instanceId: "trap", definitionId: 557 },
        controller: "corp",
        visibility: "hidden_info_barrier",
        createdAtStateVersion: 8,
        payload: { damageId: "damage.7.557" },
      };
      return true;
    };

    handleAccessEffectsForCard(host, "trap" as CardInstanceId);
    resolveAccessPaymentChoice(host, "pay");

    expect(state.executionStack?.at(-1)).toMatchObject({
      kind: "access_damage",
      step: "finish_damage",
      runId: state.run!.runId,
      paidCredits: 4,
      sourceCardId: "trap",
      damageStepIndex: 0,
      nextStepIndex: 1,
      accessZone: "rd",
    });
    expect(state.runner.tags).toBe(1);

    action.payload = {
      ...(action.payload ?? {}),
      damageResolved: true,
      damageType: "net",
      damageAmount: 2,
      cardsTrashed: 2,
    };
    delete state.imminentEvent;
    advanceExecutionStack(state, {
      ready: () => true,
      resume: (frame) => {
        if (frame.kind !== "access_damage") throw Error("wrong_caller");
        resumeAccessEffectAfterDamage(host, frame);
      },
      finishTerminal: () => { throw Error("unexpected_game_end"); },
    });

    expect(state.executionStack).toBeUndefined();
    expect(state.runner.tags).toBe(2);
    expect(action.resolvedEffects?.map((effect) => effect.kind)).toEqual([
      "damage",
      "add_tags",
    ]);
  });

  it("revalidates the installed source rez state before resolving payment", () => {
    const action = accessAction("trap", "r1");
    const { host, state, calls } = makeHost(action);
    state.run = {
      ...state.run!,
      accessedCardId: "trap",
      attackedServerId: "r1",
    };
    state.cardInstances.trap = {
      ...state.cardInstances.trap!,
      rezzed: true,
      zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
    };
    state.corp.rd = [];

    handleAccessEffectsForCard(host, "trap" as CardInstanceId);
    expect(state.pendingChoice?.source).toContain("p3_35.access_payment");
    expect(state.pendingChoice?.source).toContain(":trap:0:installed:");
    const installed = structuredClone(state.cardInstances.trap!);
    state.cardInstances.trap = { ...installed, zone: { side: "corp", zone: "hq" } };
    state.corp.hq.push("trap");
    const moved = structuredClone(state);
    expect(() => resolveAccessPaymentChoice(host, "pay")).toThrow(
      "Der Access-Payment-Kontext ist nicht mehr gueltig.",
    );
    expect(state).toEqual(moved);
    expect(calls.spentCredits).toEqual([]);
    expect(calls.damages).toEqual([]);
    state.cardInstances.trap = installed;
    state.corp.hq = [];

    state.cardInstances.trap = {
      ...state.cardInstances.trap!,
      rezzed: false,
    };

    expect(() => resolveAccessPaymentChoice(host, "pay")).toThrow(
      "Der Access-Payment-Kontext ist nicht mehr gueltig.",
    );
    expect(calls.spentCredits).toEqual([]);
    expect(calls.damages).toEqual([]);
    state.cardInstances.trap = installed;
    resolveAccessPaymentChoice(host, "pay");
    expect(calls.spentCredits).toEqual([4]);
    expect(calls.damages).toEqual([{ type: "net", amount: 3, source: 557 }]);
    expect(state.corp.credits).toBe(2);
  });

  it("runs Dedicated Response Team and Dieter through access damage callbacks", () => {
    const dedicatedAction = accessAction("dedicated", "r1");
    const dedicated = makeHost(dedicatedAction);
    dedicated.state.run = {
      ...dedicated.state.run!,
      accessedCardId: "dedicated",
      attackedServerId: "r1",
    };
    handleAccessEffectsForCard(dedicated.host, "dedicated" as CardInstanceId);

    const dieterAction = accessAction("dieter", "r1");
    const dieter = makeHost(dieterAction);
    dieter.state.run = {
      ...dieter.state.run!,
      accessedCardId: "dieter",
      attackedServerId: "r1",
    };
    handleAccessEffectsForCard(dieter.host, "dieter" as CardInstanceId);

    expect(dedicated.calls.damages).toEqual([
      { type: "meat", amount: 3, source: 568 },
    ]);
    expect(dieter.calls.damages).toEqual([
      { type: "net", amount: 1, source: 569 },
    ]);
  });

  it("dispatches trace, counter, and installed-trash steps through callbacks", () => {
    const traceAction = accessAction("turbeau", "r1");
    const trace = makeHost(traceAction);
    trace.state.run = {
      ...trace.state.run!,
      accessedCardId: "turbeau",
      attackedServerId: "r1",
    };
    handleAccessEffectsForCard(trace.host, "turbeau" as CardInstanceId);

    const counterAction = accessAction("crybaby", "r1");
    const counter = makeHost(counterAction);
    counter.state.run = {
      ...counter.state.run!,
      accessedCardId: "crybaby",
      attackedServerId: "r1",
    };
    handleAccessEffectsForCard(counter.host, "crybaby" as CardInstanceId);

    const trashAction = accessAction("remains", "r1");
    const trash = makeHost(trashAction);
    trash.state.run = {
      ...trash.state.run!,
      accessedCardId: "remains",
      attackedServerId: "r1",
    };
    handleAccessEffectsForCard(trash.host, "remains" as CardInstanceId);

    expect(trace.calls.traces).toEqual([{ source: 3313239812, base: 10 }]);
    expect(traceAction.payload).toMatchObject({
      hiddenZoneAction: "v1918_upgrade_access_trace",
      traceLimit: 10,
    });
    expect(counter.calls.counters).toEqual([
      { cardId: "runner_identity", counterType: "crying", amount: 1 },
    ]);
    expect(counterAction.payload).toMatchObject({
      hiddenZoneAction: "v1918_crybaby_access_counter",
      cryingCountersAfter: 1,
    });
    expect(trash.calls.trashed).toEqual(["daemon"]);
    expect(trashAction.payload).toMatchObject({
      hiddenZoneAction: "v1919_access_ambush_trash_installed",
      trashedCount: 1,
      trashedCardDefinitionIds: "953318085",
    });
  });
});
