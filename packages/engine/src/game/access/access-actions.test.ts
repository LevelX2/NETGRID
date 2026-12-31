import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  CorpServer,
  GameState,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { buildLegalAction } from "../turn/action-builders";
import { accessQueueZone } from "./access-queue-zone";
import {
  buildRunnerAccessActions,
  freeTrashAccessSourceForCurrentAccessCard,
  type RunnerAccessActionHost,
} from "./access-actions";

function demoDefinition(
  type: CardDefinition["type"],
  trashCost?: number,
): CardDefinition {
  const found = Object.values(CARD_DEFINITIONS_BY_ID).find(
    (candidate) => candidate.type === type,
  );
  if (!found) throw new Error(`missing demo ${type}`);
  return {
    ...found,
    ...(trashCost !== undefined ? { trashCost } : {}),
  } as CardDefinition;
}

function instance(
  id: string,
  definitionId: number,
  zone: CardInstance["zone"],
): CardInstance {
  return {
    id: id as CardInstanceId,
    definitionId: definitionId as CardDefinitionId,
    owner: "corp",
    controller: "corp",
    zone,
    faceup: true,
    rezzed: true,
  } as unknown as CardInstance;
}

function makeHost(
  overrides: {
    accessedCardId?: string;
    cardType?: CardDefinition["type"];
    trashCost?: number;
    serverId?: string;
    breach?: NonNullable<GameState["run"]>["breach"];
    corpArchives?: string[];
    runnerCredits?: number;
    purgeableCorpCounters?: NonNullable<
      GameState["purgeableRunnerVirusCounters"]
    >["corp"];
  } = {},
): RunnerAccessActionHost {
  const serverId = overrides.serverId ?? "r1";
  const cardType = overrides.cardType ?? "asset";
  const definitions: Record<string, CardDefinition> = {
    agenda: demoDefinition("agenda"),
    asset: demoDefinition("asset", overrides.trashCost ?? 3),
    ice: demoDefinition("ice"),
  };
  const accessedCardId = overrides.accessedCardId as CardInstanceId | undefined;
  const cardId = accessedCardId ?? "asset";
  const accessedDefinition =
    cardType === "agenda"
      ? definitions.agenda!
      : cardType === "ice"
        ? definitions.ice!
        : definitions.asset!;
  const cardInstances: Record<string, CardInstance> = {
    [cardId]: instance(
      cardId,
      accessedDefinition.id,
      overrides.corpArchives?.includes(cardId)
        ? { side: "corp", zone: "archives" }
        : serverId === "hq" || serverId === "rd"
          ? { side: "corp", zone: serverId }
          : ({
              side: "corp",
              zone: "serverRoot",
              serverId,
            } as CardInstance["zone"]),
    ),
  };
  const servers: CorpServer[] = [
    { id: "r1", ice: [], root: serverId === "r1" && !overrides.corpArchives?.includes(cardId) ? [cardId] : [] } as unknown as CorpServer,
    { id: "rd", ice: [], root: [] } as unknown as CorpServer,
    { id: "hq", ice: [], root: [] } as unknown as CorpServer,
    { id: "archives", ice: [], root: [] } as unknown as CorpServer,
  ];
  const state = {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 12,
    timingPoint: "runner_action",
    runner: {
      credits: overrides.runnerCredits ?? 10,
      rig: { programs: [], hardware: [], resources: [] },
    },
    corp: {
      hq: serverId === "hq" ? [cardId] : [],
      rd: serverId === "rd" ? [cardId] : [],
      archives: overrides.corpArchives ?? [],
      servers,
    },
    cardInstances,
    ...(overrides.purgeableCorpCounters
      ? {
          purgeableRunnerVirusCounters: {
            corp: overrides.purgeableCorpCounters,
          },
        }
      : {}),
    run:
      overrides.accessedCardId === undefined && !overrides.breach
        ? {
            runId: 1,
            attackedServerId: serverId,
          }
        : {
            runId: 1,
            attackedServerId: serverId,
            ...(accessedCardId ? { accessedCardId } : {}),
            ...(overrides.breach ? { breach: overrides.breach } : {}),
          },
  } as unknown as GameState;
  return {
    state,
    cards: {
      definitionFor: (lookupId) => {
        const instance = cardInstances[lookupId];
        if (!instance) throw new Error(`missing card ${lookupId}`);
        const found = Object.values(definitions).find(
          (candidate) => candidate.id === instance.definitionId,
        );
        if (!found)
          throw new Error(`missing definition ${instance.definitionId}`);
        return found;
      },
      cardInstanceFor: (lookupId) => cardInstances[lookupId]!,
      cardHasSubtype: () => false,
    },
    servers: {
      mustServer: (lookupId) => {
        const server = servers.find((candidate) => candidate.id === lookupId);
        if (!server) throw new Error(`missing server ${lookupId}`);
        return server;
      },
    },
    actions: {
      buildLegalAction: (side, type, label, source, costs, payload) =>
        buildLegalAction(state, side, type, label, source, costs, payload),
    },
    payment: {
      hostedPaymentCredits: () => 0,
      restrictedHostedCreditSourceIds: () => [],
      isRestrictedHostedCreditSource: () => false,
    },
    counters: {
      cardCounter: () => 0,
    },
    callbacks: {
      successfulRunProgramActions: () => [],
      runnerDuringRunCardImplementationLegalActions: () => [],
      hiddenStackInstallRunActions: () => [],
    },
  };
}

describe("access action generation", () => {
  it("classifies central, remote and overridden access destinations without accessing a concealed card", () => {
    expect(["hq", "rd", "archives", "r1"].map(id =>
      accessQueueZone(id as "hq" | "rd" | "archives" | "r1"))).toEqual(["hq", "rd", "archives", "remote_root"]);
    const definition = demoDefinition("asset");
    const host = makeHost({ serverId: "r1" });
    const run = host.state.run!;
    run.freeTrashAccessZones = ["hq", "rd"];
    const check = () => freeTrashAccessSourceForCurrentAccessCard(host, run, definition).enabled;
    expect(check()).toBe(false);
    run.accessServerOverride = "rd";
    expect(check()).toBe(true);
    expect(run.attackedServerId).toBe("r1");
    run.accessServerOverride = "hq";
    expect(check()).toBe(true);
    run.accessServerOverride = "archives";
    expect(check()).toBe(false);
    expect(run.attackedServerId).toBe("r1");
    // Synthetic queue: a central root is not the central stored-card zone.
    run.accessServerOverride = "hq";
    run.breach = {
      breachId: "1.breach",
      serverId: "hq",
      accessMode: "multi",
      completed: false,
      accessedSummaries: [],
      currentIndex: 0,
      queue: [
        {
          entryId: "entry_0",
          serverId: "hq",
          cardInstanceId: "root",
          status: "accessed",
          zone: "remote_root",
          hiddenInfo: true,
        },
        {
          entryId: "entry_1",
          serverId: "hq",
          cardInstanceId: "stored",
          status: "pending",
          zone: "hq",
          hiddenInfo: true,
        },
      ],
    };
    expect(check()).toBe(false);
    run.breach.currentIndex = 1;
    expect(check()).toBe(true);
    run.breach.currentIndex = 2;
    expect(check()).toBe(true);
    expect(run.attackedServerId).toBe("r1");
  });

  it("builds no actions without an active access context", () => {
    const host = makeHost();
    delete host.state.run;
    const before = structuredClone(host.state);

    expect(buildRunnerAccessActions(host)).toEqual({
      handled: false,
      legalActions: [],
    });
    expect(host.state).toEqual(before);
  });

  it("builds access or finish actions before a card is accessed", () => {
    const accessHost = makeHost();
    const accessActions = buildRunnerAccessActions(accessHost).legalActions;

    const emptyHost = makeHost();
    emptyHost.state.corp.servers[0]!.root = [];
    const finishActions = buildRunnerAccessActions(emptyHost).legalActions;

    expect(accessActions.map((action) => action.type)).toEqual(["access_card"]);
    expect(accessActions[0]!.actionId).toBe("r0");
    expect(finishActions.map((action) => action.type)).toEqual([
      "continue_run",
    ]);
    expect(finishActions[0]!.actionId).toBe("r5");
  });

  it("offers only the next access between breach candidates", () => {
    const host = makeHost({
      breach: {
        breachId: "breach_1",
        serverId: "hq",
        accessMode: "multi",
        completed: false,
        accessedSummaries: [
          {
            entryId: "entry_0",
            status: "declined",
            cardDefinitionId: 606,
          },
        ],
        currentIndex: 1,
        queue: [
          {
            entryId: "entry_0",
            serverId: "hq",
            cardInstanceId: "previous_card",
            status: "declined",
            zone: "remote_root",
            hiddenInfo: true,
          },
          {
            entryId: "entry_1",
            serverId: "hq",
            cardInstanceId: "next_card",
            status: "pending",
            zone: "hq",
            hiddenInfo: true,
          },
        ],
      } as NonNullable<GameState["run"]>["breach"],
    });
    host.callbacks.successfulRunProgramActions = () => {
      throw new Error(
        "successful-run actions must not reopen between accesses",
      );
    };
    host.callbacks.runnerDuringRunCardImplementationLegalActions = () => {
      throw new Error("during-run actions must not open between accesses");
    };
    host.callbacks.hiddenStackInstallRunActions = () => {
      throw new Error("hidden-stack actions must not open between accesses");
    };

    expect(buildRunnerAccessActions(host).legalActions).toMatchObject([
      {
        actionId: "r0",
        type: "access_card",
        source: "game_rule",
      },
    ]);
  });

  it("keeps normal R&D access legal when Armageddon offers its optional replacement", () => {
    const host = makeHost({ serverId: "rd" });
    host.state.corp.rd = ["asset"];
    host.callbacks.successfulRunProgramActions = () => [
      buildLegalAction(
        host.state,
        "runner",
        "trigger_ability",
        "Armageddon: Doom-Counter statt Zugriff",
        "armageddon",
        [],
        {
          cardId: "armageddon",
          serverId: "rd",
          successfulRunAccessReplacement:
            "skip_access_add_purgeable_runner_virus_counter",
          counterSide: "corp",
          counterType: "doom",
          counterDelta: 1,
        },
      ),
    ];

    expect(buildRunnerAccessActions(host).legalActions).toMatchObject([
      {
        type: "trigger_ability",
        payload: {
          successfulRunAccessReplacement:
            "skip_access_add_purgeable_runner_virus_counter",
        },
      },
      {
        type: "access_card",
        source: "game_rule",
      },
    ]);
  });

  it("offers ordinary access beside an optional remote trash and closes the trigger after access", () => {
    const beforeAccess = makeHost({ cardType: "agenda" });
    const afterAccess = makeHost({
      accessedCardId: "asset",
      cardType: "agenda",
    });
    beforeAccess.callbacks.successfulRunProgramActions = () => [
      buildLegalAction(
        beforeAccess.state,
        "runner",
        "trigger_ability",
        "Remote-Fort trashen",
        "remote-trash-resource",
        [],
        {
          cardImplementationPrimitiveKind:
            "successful_run_before_access_effect",
          cardImplementationEffectKind: "trash_remote_fort",
        },
      ),
    ];
    afterAccess.callbacks.successfulRunProgramActions = () => {
      throw new Error("before-access ability reopened during access");
    };

    expect(
      buildRunnerAccessActions(beforeAccess).legalActions.map(
        (action) => action.type,
      ),
    ).toEqual(["trigger_ability", "access_card"]);
    expect(
      buildRunnerAccessActions(afterAccess).legalActions.map(
        (action) => action.type,
      ),
    ).toEqual(["steal_agenda"]);

    beforeAccess.state.corp.servers[0]!.root = [];
    expect(
      buildRunnerAccessActions(beforeAccess).legalActions.map(
        (action) => action.type,
      ),
    ).toEqual(["trigger_ability", "continue_run"]);
  });

  it("builds stable steal actions only for accessed agendas", () => {
    const agendaHost = makeHost({
      accessedCardId: "agenda",
      cardType: "agenda",
    });
    const agendaActions = buildRunnerAccessActions(agendaHost).legalActions;
    const assetActions = buildRunnerAccessActions(
      makeHost({ accessedCardId: "asset", cardType: "asset" }),
    ).legalActions;

    expect(agendaActions).toHaveLength(1);
    expect(agendaActions[0]).toMatchObject({
      type: "steal_agenda",
      source: "agenda",
      actionId: "rt.current-access",
    });
    expect(agendaActions[0]!.payload).toBeUndefined();
    expect(assetActions.some((action) => action.type === "steal_agenda")).toBe(
      false,
    );
  });

  it("builds stable trash and decline actions for trashable accessed cards", () => {
    const host = makeHost({
      accessedCardId: "asset",
      cardType: "asset",
      trashCost: 3,
    });
    const before = JSON.stringify(host.state);

    const actions = buildRunnerAccessActions(host).legalActions;

    expect(actions.map((action) => action.type)).toEqual([
      "trash_accessed_card",
      "decline_trash",
    ]);
    expect(actions[0]).toMatchObject({
      actionId: "rv.current-access.3",
      source: "asset",
      costs: [{ credits: 3 }],
      payload: {
        accessTrashBaseCost: 3,
        accessTrashCostModifier: 0,
        accessTrashTotalCost: 3,
      },
    });
    expect(actions[1]).toMatchObject({
      actionId: "r7",
      label: "Nicht trashen",
    });
    expect(actions[1]!.payload).toBeUndefined();
    expect(JSON.stringify(host.state)).toBe(before);
  });

  it("offers Crumble free trash alongside stealing an accessed HQ agenda", () => {
    const host = makeHost({
      accessedCardId: "agenda",
      cardType: "agenda",
      serverId: "hq",
      purgeableCorpCounters: { crumble: 2 },
      breach: {
        breachId: "1.breach",
        serverId: "hq",
        accessMode: "single",
        completed: false,
        accessedSummaries: [],
        currentIndex: 0,
        queue: [
          {
            entryId: "entry_0",
            serverId: "hq",
            cardInstanceId: "agenda",
            status: "accessed",
            zone: "hq",
            hiddenInfo: true,
          },
        ],
      } as NonNullable<GameState["run"]>["breach"],
    });

    const actions = buildRunnerAccessActions(host).legalActions;

    expect(actions[0]).toMatchObject({
      type: "trash_accessed_card",
      source: "agenda",
      costs: [],
      payload: {
        accessTrashCostOverride: 0,
        freeAccessTrash: true,
        proteusRunnerVirusFreeTrashCounterType: "crumble",
      },
    });
    expect(actions.map(({ type, source }) => ({ type, source }))).toEqual([
      { type: "trash_accessed_card", source: "agenda" },
      { type: "steal_agenda", source: "agenda" },
    ]);
  });

  it("does not build trash actions for Archives access", () => {
    const host = makeHost({
      accessedCardId: "asset",
      cardType: "asset",
      serverId: "archives",
      corpArchives: ["asset"],
    });

    const actions = buildRunnerAccessActions(host).legalActions;

    expect(actions.map((action) => action.type)).toEqual(["decline_trash"]);
    expect(actions[0]).toMatchObject({
      actionId: "r7",
      label: "Zugriff abschließen",
    });
  });

  it("keeps breach continue wording stable for multiaccess", () => {
    const host = makeHost({
      accessedCardId: "asset",
      cardType: "asset",
      corpArchives: ["asset"],
      breach: {
        breachId: "breach_1",
        serverId: "archives",
        accessMode: "multi",
        completed: false,
        accessedSummaries: [],
        currentIndex: 0,
        queue: [
          {
            entryId: "entry_1",
            serverId: "archives",
            cardInstanceId: "asset",
            status: "accessed",
            zone: "archives",
            hiddenInfo: false,
          },
        ],
      },
    });

    const actions = buildRunnerAccessActions(host).legalActions;

    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({
      actionId: "r7",
      label: "Weiter accessen",
    });
  });
});
