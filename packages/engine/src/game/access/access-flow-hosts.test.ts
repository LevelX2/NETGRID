import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
  CorpServer,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  createAccessFlowAdapters,
  type AccessFlowCompositionHost,
} from "./access-flow-hosts";

const CARD_ID = "accessed_card" as CardInstanceId;

function state(): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 2,
    activeSide: "runner",
    phase: "run",
    timingPoint: "access.resolve_card",
    baseline: { engineSchemaVersion: "0.99.0" },
    runner: {
      credits: 5,
      clicks: 1,
      tags: 0,
      stack: [],
      grip: [],
      heap: [],
      scoreArea: [],
      identity: "runner_identity" as CardInstanceId,
      rig: { programs: [], hardware: [], resources: [] },
    },
    corp: {
      credits: 5,
      hq: [CARD_ID],
      rd: [],
      archives: [],
      scoreArea: [],
      identity: "corp_identity" as CardInstanceId,
      servers: [
        {
          id: "hq",
          kind: "hq",
          label: "HQ",
          ice: [],
          root: [],
        } as CorpServer,
      ],
    },
    cardInstances: {
      [CARD_ID]: {
        id: CARD_ID,
        definitionId: 2974352677,
        owner: "corp",
        controller: "corp",
        zone: { side: "corp", zone: "hq" },
        faceup: false,
        rezzed: false,
        advancementCounters: 0,
      } as unknown as CardInstance,
    },
    run: {
      runId: 3,
      attackedServerId: "hq",
      phase: "access",
      position: { kind: "server", serverId: "hq" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
      accessCount: 1,
    },
    eventLog: [],
    randomCounter: 0,
  } as unknown as GameState;
}

function definition(type: CardDefinition["type"] = "agenda"): CardDefinition {
  return {
    id: "agenda",
    title: "Agenda",
    side: "corp",
    type,
    subtypes: [],
    implementationStatus: "implemented",
    rulesText: "",
    mechanics: [],
  } as unknown as CardDefinition;
}

function hostFor(calls: string[]): AccessFlowCompositionHost {

  return {
    cards: {
      definitionFor: () => definition(),
      cardInstanceFor: (targetState, cardId) => targetState.cardInstances[cardId]!,
      cardHasSubtype: () => false,
      accessEffectsForDefinition: () => [],
      hiddenReplacementLongtailKindForDefinition: () => undefined,
    },
    servers: {
      mustServer: (targetState, serverId) => {
        calls.push(`mustServer:${serverId}`);
        const server = targetState.corp.servers.find(({ id }) => id === serverId);
        if (!server) throw new Error(`Missing server: ${serverId}`);
        return server;
      },
      randomHqAccess: (targetState) => {
        calls.push("randomHqAccess");
        return targetState.corp.hq[0];
      },
    },
    run: {
      finishRun: (_state, successful) => calls.push(`finishRun:${successful}`),
      successfulRunProgramActions: () => [],
      runnerDuringRunCardImplementationLegalActions: () => [],
      hiddenStackInstallRunActions: () => [],
      startPostAccessInstalledProgramChoice: () => false,
    },
    damage: {
      resolveDamageOperation: () => {
        calls.push("resolveDamageOperation");
        return false;
      },
      doDamage: () => ({
        damageType: "net",
        amount: 0,
        cardsTrashed: 0,
        flatline: false,
      }),
      setDamagePayload: () => calls.push("setDamagePayload"),
    },
    tags: {
      addRunnerTagsWithPrevention: () => {
        calls.push("addRunnerTags");
        return false;
      },
    },
    trace: {
      startTraceFromOperation: () => calls.push("startTrace"),
      traceSuccessEffectForCardImplementation: () => undefined,
    },
    payment: {
      spendCorpRunTemporaryCreditsForCurrentRunCost: (_state, amount) =>
        calls.push(`spendCorpRunCredits:${amount}`),
      spendCredits: (_state, side, amount) =>
        calls.push(`spendCredits:${side}:${amount}`),
      hostedPaymentCredits: () => 0,
      restrictedHostedCreditSourceIds: () => [],
      isRestrictedHostedCreditSource: () => false,
      spendRunnerAccessTrashCredits: () => ({
        recurringSpent: 0,
        runnerCreditsSpent: 0,
      }),
    },
    counters: {
      cardCounter: () => 0,
      addCardCounter: () => undefined,
      addCounterToAllInstalledRunnerIcebreakers: () => ({
        amount: 0,
        counterType: "virus",
        countersAfter: 0,
        publicPayload: {},
      }),
    },
    zones: {
      removeFromAllZones: () => calls.push("removeFromAllZones"),
      ensureSpecialZones: () =>
        ({ removedFromGame: [], setAside: [] }) as unknown as ReturnType<
          AccessFlowCompositionHost["zones"]["ensureSpecialZones"]
        >,
      trashCorpInstalledCardToArchives: () => calls.push("trashCorp"),
      trashRunnerInstalledCardToHeap: () => calls.push("trashRunner"),
      shuffleCorpCardIntoRd: () => ({ publicPayload: {} }),
      returnRunnerInstalledProgramsToGripForAccess: () => ({
        publicPayload: {},
      }),
    },
    choices: {
      openRunnerInstalledTrashPreventionWindow: () => false,
      startRunnerInstalledMultiTrashChoice: () => undefined,
    },
    turn: {
      ensureRunnerTurnFlags: (targetState) => {
        calls.push("ensureRunnerTurnFlags");
        targetState.runnerTurnFlags ??= {
          stoleAgendaThisTurn: false,
          stoleAgendaLastTurn: false,
        };
        return targetState.runnerTurnFlags;
      },
    },
    random: {
      nextRandom: () => 0,
    },
    callbacks: {
      agendaPointsForScoredCard: () => 1,
      snapshotPersistentStealCostModifiersForSource: () =>
        calls.push("snapshotStealCost"),
      archivesAccessRequiresDecisionOrEffect: () => false,
      installedRevealHelperCount: () => 0,
    },
    constants: {
      setup: 1652316486,
      trap: 1619048978,
      crybaby: 3019838199,
      taggedRunnerMeatDamageUpgrade: 3643140533,
      accessNetDamageUpgrade: 3535329764,
      oncePerRunAccessTraceUpgrade: 2191907399,
      hardwareTrashByAdvancementAsset: 3872476703,
      programTrashByAdvancementAsset: 3394580047,
      advancementCoreDamageAsset: 1544035109,
      advancementNetDamageAsset: "virus",
    },
  } as AccessFlowCompositionHost;
}

describe("access-flow-hosts", () => {
  it("does not import from index or contain public event wiring", () => {
    const source = readFileSync(
      new URL("./access-flow-hosts.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain("../index");
    expect(source).not.toContain("../../index");
    expect(source).not.toContain("PublicPayload");
    expect(source).not.toContain("BuildEvent");
  });

  it("creates the expected access composition adapters", () => {
    const adapters = createAccessFlowAdapters(hostFor([]));

    expect(Object.keys(adapters).sort()).toEqual([
      "accessEffectHandlerHost",
      "accessFlowHost",
      "breachStateHost",
      "runnerAccessActionHost",
    ]);
  });

  it("wires access flow, action, effect, and breach hosts through grouped callbacks", () => {
    const calls: string[] = [];
    const adapters = createAccessFlowAdapters(hostFor(calls));
    const targetState = state();
    const legalAction = { type: "access_card", payload: {} } as LegalAction;

    const targetCard = "target-only-card" as CardInstanceId;
    targetState.cardInstances[targetCard] = {
      ...targetState.cardInstances[CARD_ID]!, instanceId: targetCard,
    };
    targetState.corp.hq = [targetCard, CARD_ID];
    targetState.corp.servers.push({ id: "rd", kind: "rd", label: "R&D", root: [], ice: [] });
    expect(adapters.breachStateHost(targetState).servers.mustServer("rd")).toBe(targetState.corp.servers[1]);
    expect(adapters.runnerAccessActionHost(targetState).servers.mustServer("hq")).toBe(targetState.corp.servers[0]);
    expect(adapters.accessFlowHost(targetState).servers.randomHqAccess()).toBe(targetCard);
    expect(adapters.accessEffectHandlerHost(targetState, legalAction).cards.mustInstance(targetCard)).toBe(targetState.cardInstances[targetCard]);
    adapters.accessFlowHost(targetState).runner.ensureTurnFlags();
    adapters
      .accessEffectHandlerHost(targetState, legalAction)
      .payment.spendCorpCredits(2);

    expect(calls).toEqual([
      "mustServer:rd",
      "mustServer:hq",
      "randomHqAccess",
      "ensureRunnerTurnFlags",
      "spendCorpRunCredits:2",
    ]);
  });

  it("fails clearly when required host groups are absent", () => {
    expect(() =>
      createAccessFlowAdapters({} as AccessFlowCompositionHost),
    ).toThrow("AccessFlowCompositionHost missing group: cards");
  });
});
