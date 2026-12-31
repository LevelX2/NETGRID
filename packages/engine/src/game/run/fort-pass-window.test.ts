import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
  CorpServer,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { setCorpRunBudgetForTest } from "../../test-fixtures/index-test-helpers";
import { buildLegalAction } from "../turn/action-builders";
import {
  buildCorpFortPassWindowActions,
  buildHqIceSwapRunActions,
  buildStartRunIceRepositionActions,
  resolveFortPassAdvancementWindow,
  resolveHqIceSwapChoice,
  resolveStartRunIceRepositionWindow,
  startHqIceSwapChoice,
  type FortPassWindowHost,
} from "./fort-pass-window";

function instance(
  id: string,
  definitionId: number,
  options: Partial<CardInstance> = {},
): CardInstance {
  return {
    id: id as CardInstanceId,
    definitionId,
    owner: options.owner ?? "corp",
    controller: options.controller ?? "corp",
    zone: options.zone ?? { side: "corp", zone: "serverRoot", serverId: "rd" },
    faceup: options.faceup ?? true,
    rezzed: options.rezzed ?? true,
    strengthModifier: options.strengthModifier ?? 0,
    advancementCounters: options.advancementCounters ?? 0,
    ...options,
  } as CardInstance;
}

function definition(
  id: number,
  options: Partial<CardDefinition> = {},
): CardDefinition {
  return {
    id,
    title: options.title ?? id,
    side: options.side ?? "corp",
    type: options.type ?? "upgrade",
    subtypes: options.subtypes ?? [],
    rezCost: options.rezCost ?? 0,
    ...options,
  } as CardDefinition;
}

function makeState(
  options: {
    timingPoint?: GameState["timingPoint"];
    phase?: NonNullable<GameState["run"]>["phase"];
    positionKind?: "ice" | "server";
    positionIceIndex?: number;
    serverIce?: CardInstanceId[];
  } = {},
): GameState {
  const iceInner = "ice_inner" as CardInstanceId;
  const iceOuter = "ice_outer" as CardInstanceId;
  const sourceRoot = "source_root" as CardInstanceId;
  const targetRoot = "target_root" as CardInstanceId;
  const hqIce = "hq_ice" as CardInstanceId;
  const serverIce = options.serverIce ?? [iceInner, iceOuter];
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 21,
    turnSerial: 1,
    corpDevelopment: {
      turnSerial: 1,
      basicAdvanceCount: 0,
      continuouslyInstalledCardIds: ["ice_inner", "ice_outer"],
    },
    activeSide: "corp",
    phase: "run",
    timingPoint: options.timingPoint ?? "run.jack_out_window",
    baseline: { engineSchemaVersion: "0.99.0" },
    runner: {
      credits: 5,
      clicks: 0,
      tags: 0,
      stack: [],
      grip: [],
      heap: [],
      scoreArea: [],
      identity: "runner_identity" as CardInstanceId,
      rig: { programs: [], hardware: [], resources: [] },
    },
    corp: {
      credits: 8,
      hq: [hqIce],
      rd: [],
      archives: [],
      scoreArea: [],
      identity: "corp_identity" as CardInstanceId,
      servers: [
        {
          id: "rd",
          kind: "rd",
          label: "R&D",
          ice: serverIce,
          root: [sourceRoot, targetRoot],
        },
      ],
    },
    cardInstances: {
      [iceInner]: instance(iceInner, 2394377751, {
        zone: { side: "corp", zone: "serverIce", serverId: "rd" },
        faceup: false,
        rezzed: false,
      }),
      [iceOuter]: instance(iceOuter, 91, {
        zone: { side: "corp", zone: "serverIce", serverId: "rd" },
        faceup: false,
        rezzed: false,
      }),
      [sourceRoot]: instance(sourceRoot, 120),
      [targetRoot]: instance(targetRoot, 1078402943, {
        advancementCounters: 0,
      }),
      [hqIce]: instance(hqIce, 2966027182, {
        zone: { side: "corp", zone: "hq" },
        faceup: false,
        rezzed: false,
      }),
    },
    run: {
      runId: 1,
      attackedServerId: "rd",
      phase: options.phase ?? "movement",
      position:
        options.positionKind === "ice"
          ? {
              kind: "ice",
              serverId: "rd",
              iceIndex: options.positionIceIndex ?? serverIce.length - 1,
            }
          : { kind: "server", serverId: "rd" },
      approachedIceId: iceOuter,
      lastPassedIceId: iceOuter,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: false,
      accessCount: 1,
    },
    eventLog: [],
    randomCounter: 0,
  } as unknown as GameState;
}

function definitionsFor(state: GameState): Record<string, CardDefinition> {
  const definitions: Record<string, CardDefinition> = {
    2394377751: definition(2394377751, { type: "ice", title: "Simple ICE" }),
    2966027182: definition(2966027182, { type: "ice", title: "HQ ICE" }),
    1078402943: definition(1078402943, {
      type: "agenda",
      title: "Agenda Target",
    }),
    120: definition(120, {
      title: "Lesley Major",
    }),
    581: definition(581, { title: "HQ Ice Swap" }),
    576: definition(576, {
      title: "Omni Kismet, Ph.D.",
    }),
    91: definition(91, { type: "ice", title: "Mobile Barricade" }),
    onr_classic_011_glacier: definition(15, {
      type: "ice",
      title: "Glacier",
    }),
  };
  for (const card of Object.values(state.cardInstances)) {
    definitions[card.definitionId] ??= definition(card.definitionId);
  }
  return definitions;
}

function hostFor(state: GameState): FortPassWindowHost {
  const definitions = definitionsFor(state);
  return {
    state,
    cards: {
      definitionFor: (cardId) =>
        definitions[state.cardInstances[cardId]!.definitionId]!,
      cardInstanceFor: (cardId) => state.cardInstances[cardId]!,
      publicInstalledCorpCardIdentityKnown: (cardId) =>
        Boolean(
          state.cardInstances[cardId]?.faceup ||
          state.cardInstances[cardId]?.rezzed,
        ),
    },
    servers: {
      mustServer: (serverId) => {
        const server = state.corp.servers.find(
          (candidate) => candidate.id === serverId,
        );
        if (!server) throw new Error(`Server fehlt: ${serverId}`);
        return server as CorpServer;
      },
    },
    payment: {
      spendCorpCredits: (amount) => {
        state.corp.credits -= amount;
      },
    },
    rules: { approachIceExposeCanBeOfferedForCurrentIce: () => false },
  };
}

function action(
  state: GameState,
  payload?: LegalAction["payload"],
  costs: LegalAction["costs"] = [],
): LegalAction {
  return buildLegalAction(
    state,
    "corp",
    "trigger_ability",
    "trigger_ability",
    "source_root",
    costs,
    payload,
  );
}

function choiceAction(selectedOptionId: string): PlayerAction {
  return {
    matchId: "match_1",
    side: "corp",
    actionId: "choice",
    clientKnownStateVersion: 21,
    selectedChoices: {
      choiceId: "choice",
      selectedOptionIds: [selectedOptionId],
    },
  };
}

describe("fort pass window", () => {
  it("returns no fort pass actions without an active server-position run", () => {
    const state = makeState({
      positionKind: "ice",
      timingPoint: "run.approach_ice",
    });
    const host = hostFor(state);

    expect(buildCorpFortPassWindowActions(host)).toEqual([]);
  });

  it("excludes install and rez credits from advancement and same-fort movement", () => {
    const post = makeState();
    setCorpRunBudgetForTest(post, "install_rez", 3);
    post.corp.credits += 4;
    expect(buildCorpFortPassWindowActions(hostFor(post))).toEqual([]);
    post.corp.credits += 1;
    const funded = buildCorpFortPassWindowActions(hostFor(post));
    expect(funded.map((action) => action.payload?.targetCardId)).toEqual([
      "source_root",
      "target_root",
    ]);

    const state = makeState({
      timingPoint: "run.approach_ice",
      phase: "approach_ice",
      positionKind: "ice",
      positionIceIndex: 1,
    });
    state.run!.startOfRunIceRepositionOpen = true;
    setCorpRunBudgetForTest(state, "install_rez", 3);
    const host = hostFor(state);
    const server = host.servers.mustServer("rd");
    const actions = () =>
      buildStartRunIceRepositionActions(host, state.run!, server);
    expect(actions()).toEqual([]);
    state.corp.credits += 1;
    expect(actions()).toHaveLength(1);
  });

  it("sums the public fort pass price from separate credit components without using install/rez funds", () => {
    const state = makeState();
    // Public, controlled fixture: both passed ICE and installed targets are known.
    for (const id of state.corp.servers[0]!.ice) {
      state.cardInstances[id]!.faceup = true;
      state.cardInstances[id]!.rezzed = true;
    }
    const host = hostFor(state);
    setCorpRunBudgetForTest(state, "install_rez", 3);
    state.corp.credits += 4;
    expect(buildCorpFortPassWindowActions(host)).toEqual([]);
    state.corp.credits += 1;
    const action = buildCorpFortPassWindowActions(host).find(
      (a) => a.payload?.targetCardId === "target_root",
    )!;
    expect(action.costs).toEqual([{ credits: 5 }]);
    // Only the internal cost list representation changes; this is not a submitted external action.
    action.costs = [{ credits: 2 }, {}, { credits: 3 }, { credits: 0 }];
    expect(resolveFortPassAdvancementWindow(host, action)).toMatchObject({
      handled: true,
    });
    expect(state.corp.credits).toBe(3);
    expect(state.cardInstances.target_root?.advancementCounters).toBe(2);
  });

  it("builds and resolves fort pass advancement actions with stable payload", () => {
    const state = makeState();
    const plainTargetId = "plain_target" as CardInstanceId;
    state.cardInstances[plainTargetId] = instance(plainTargetId, 3999870048);
    state.corp.servers[0]!.root.push(plainTargetId);
    const host = hostFor(state);

    const actions = buildCorpFortPassWindowActions(host);

    expect(actions).toHaveLength(3);
    expect(actions.map((action) => action.payload?.targetCardId)).toEqual([
      plainTargetId,
      "source_root",
      "target_root",
    ]);
    const agendaAction = actions.find(
      (action) => action.payload?.targetCardId === "target_root",
    );
    expect(agendaAction?.payload).toMatchObject({
      cardId: "source_root",
      sourceDefinitionId: 120,
      targetCardId: "target_root",
      targetCardDefinitionId: 1078402943,
      serverId: "rd",
      serverLabel: "R&D",
      passedIceId: "ice_outer",
      fortRunWindowAbility:
        "add_advancement_counters_after_passing_last_ice_on_this_fort",
      advancementCountersAdded: 2,
      addedCounterAmount: 2,
      creditCost: 5,
    });

    const beforeWrongFort = structuredClone(state);
    expect(() => resolveFortPassAdvancementWindow(host, {
      ...agendaAction!,
      payload: { ...agendaAction!.payload, serverId: "hq" },
    })).toThrow("anderen Fort");
    expect(state).toEqual(beforeWrongFort);
    const result = resolveFortPassAdvancementWindow(host, agendaAction!);

    expect(result).toMatchObject({
      handled: true,
      windowPassed: true,
      sourceDefinitionId: 120,
      serverLabel: "R&D",
    });
    expect(state.corp.credits).toBe(3);
    expect(state.cardInstances.target_root?.advancementCounters).toBe(2);
    expect(state.run?.fortPassWindowUsedSourceIdsThisRun).toEqual([
      "source_root",
    ]);
    expect(state.run?.fortPassWindowPassedKeys).toEqual([
      "fort-pass:1:server:rd",
    ]);
  });

  it("starts and resolves HQ Ice Swap as a hidden-info-safe HQ ICE swap", () => {
    const state = makeState();
    state.cardInstances.source_root = {
      ...state.cardInstances.source_root!,
      definitionId: 581,
    };
    const host = hostFor(state);
    const server = host.servers.mustServer("rd");
    const run = state.run!;

    const actions = buildHqIceSwapRunActions(host, run, server);

    expect(actions.map((candidate) => candidate.payload)).toEqual([
      expect.objectContaining({
        cardId: "source_root",
        targetIceId: "ice_inner",
        serverId: "rd",
        iceIndex: 0,
        targetIceIndex: 0,
        v1918UpgradeAbility: "hq_ice_swap",
        hiddenZoneBarrier: true,
        hiddenZoneAction: "hq_ice_swap_choice",
      }),
      expect.objectContaining({
        targetIceId: "ice_outer",
        iceIndex: 1,
        targetIceIndex: 1,
      }),
    ]);
    expect(new Set(actions.map((candidate) => candidate.actionId)).size).toBe(
      actions.length,
    );
    expect(actions.map((candidate) => candidate.actionId)).not.toEqual(
      expect.arrayContaining([
        expect.stringContaining("ice_inner"),
        expect.stringContaining("ice_outer"),
      ]),
    );

    startHqIceSwapChoice(host, actions[0]!);

    expect(state.pendingChoice).toMatchObject({
      source: "card_implementation.hq_ice_swap:source_root:rd:ice_inner:0:1",
      kind: "select_cards",
      visibility: "hidden_info_barrier",
      options: [
        expect.objectContaining({
          value: "hq_ice",
          publicLabel: "HQ-ICE",
        }),
      ],
    });
    expect(JSON.stringify(actions[0]!.payload)).not.toMatch(/"cardInstances"/);

    const resolveAction = action(state);
    const result = resolveHqIceSwapChoice(
      host,
      resolveAction,
      choiceAction("card_hq_ice"),
    );

    expect(result).toMatchObject({
      handled: true,
      choiceResolved: true,
      selectedIceId: "ice_inner",
      selectedHqIceId: "hq_ice",
      iceOrderChanged: true,
    });
    expect(server.ice).toEqual(["hq_ice", "ice_outer"]);
    expect(state.corp.hq).toEqual(["ice_inner"]);
    expect(state.corpDevelopment.continuouslyInstalledCardIds).toEqual([
      "ice_outer",
    ]);
    expect(state.cardInstances.hq_ice?.zone).toEqual({
      side: "corp",
      zone: "serverIce",
      serverId: "rd",
    });
    expect(state.cardInstances.ice_inner?.zone).toEqual({
      side: "corp",
      zone: "hq",
    });
    expect(resolveAction.payload).toMatchObject({
      hiddenZoneBarrier: true,
      hiddenZoneAction: "hq_ice_swap_swap",
      sourceDefinitionId: 581,
      swappedIceCount: 1,
      oncePerRunConsumed: true,
    });

    expect(run.approachedIceId).toBe("ice_outer");
    const outerState = makeState({ positionKind: "ice" });
    outerState.cardInstances.source_root = {
      ...outerState.cardInstances.source_root!,
      definitionId: 581,
    };
    const outerHost = hostFor(outerState);
    const outerServer = outerHost.servers.mustServer("rd");
    const outerActions = buildHqIceSwapRunActions(
      outerHost,
      outerState.run!,
      outerServer,
    );

    startHqIceSwapChoice(outerHost, outerActions[1]!);
    resolveHqIceSwapChoice(
      outerHost,
      action(outerState),
      choiceAction("card_hq_ice"),
    );

    expect(outerServer.ice).toEqual(["ice_inner", "hq_ice"]);
    expect(outerState.run?.approachedIceId).toBe("hq_ice");
    expect(outerState.run?.lastPassedIceId).toBe("ice_outer");
    expect(outerState.corp.hq).toEqual(["ice_outer"]);
  });

  it("builds and resolves start-run ICE reposition actions without leaking concealed ICE", () => {
    const state = makeState({
      timingPoint: "run.approach_ice",
      phase: "approach_ice",
      positionKind: "ice",
      positionIceIndex: 1,
    });
    const host = hostFor(state);
    const server = host.servers.mustServer("rd");
    const run = state.run!;

    run.startOfRunIceRepositionOpen = true;
    const actions = buildStartRunIceRepositionActions(host, run, server);

    expect(actions).toHaveLength(1);
    expect(actions[0]?.payload).toMatchObject({
      cardId: "ice_outer",
      sourceDefinitionId: 91,
      serverId: "rd",
      serverLabel: "R&D",
      sourceIceIndex: 1,
      targetIceIndex: 0,
      fortRunWindowAbility: "move_self_to_different_position_on_same_fort",
      creditCost: 1,
    });

    const result = resolveStartRunIceRepositionWindow(host, actions[0]!);

    expect(result).toMatchObject({
      handled: true,
      iceOrderChanged: true,
      sourceDefinitionId: 91,
      selectedIceId: "ice_inner",
    });
    expect(server.ice).toEqual(["ice_outer", "ice_inner"]);
    expect(state.cardInstances.ice_outer?.faceup).toBe(true);
    expect(state.corp.credits).toBe(7);
    expect(actions[0]?.payload).toMatchObject({
      publicRevealDefinitionId: 91,
      revealedSource: true,
      newApproachIceRevealed: false,
      corpCreditsAfter: 7,
    });
  });

  it("labels every same-fort ICE reposition target with its public one-based position", () => {
    const iceInner = "ice_inner" as CardInstanceId;
    const iceMiddleOne = "ice_middle_one" as CardInstanceId;
    const iceMiddleTwo = "ice_middle_two" as CardInstanceId;
    const iceOuter = "ice_outer" as CardInstanceId;
    const state = makeState({
      timingPoint: "run.approach_ice",
      phase: "approach_ice",
      positionKind: "ice",
      positionIceIndex: 3,
      serverIce: [iceInner, iceMiddleOne, iceMiddleTwo, iceOuter],
    });
    state.cardInstances[iceMiddleOne] = instance(iceMiddleOne, 2394377751, {
      zone: { side: "corp", zone: "serverIce", serverId: "rd" },
      faceup: false,
      rezzed: false,
    });
    state.cardInstances[iceMiddleTwo] = instance(iceMiddleTwo, 2394377751, {
      zone: { side: "corp", zone: "serverIce", serverId: "rd" },
      faceup: false,
      rezzed: false,
    });
    const host = hostFor(state);
    const server = host.servers.mustServer("rd");

    state.run!.startOfRunIceRepositionOpen = true;
    const actions = buildStartRunIceRepositionActions(host, state.run!, server);

    expect(actions).toHaveLength(3);
    expect(
      actions.map((candidate) => ({
        label: candidate.label,
        targetIceIndex: candidate.payload?.targetIceIndex,
      })),
    ).toEqual([
      {
        label: "Mobile Barricade: ICE in R&D an Position 1 bewegen",
        targetIceIndex: 0,
      },
      {
        label: "Mobile Barricade: ICE in R&D an Position 2 bewegen",
        targetIceIndex: 1,
      },
      {
        label: "Mobile Barricade: ICE in R&D an Position 3 bewegen",
        targetIceIndex: 2,
      },
    ]);
    expect(new Set(actions.map((candidate) => candidate.actionId)).size).toBe(
      3,
    );
    expect(new Set(actions.map((candidate) => candidate.label)).size).toBe(3);
    expect(
      actions.every((candidate) => candidate.costs[0]?.credits === 1),
    ).toBe(true);
    expect(JSON.stringify(actions)).not.toContain("Simple ICE");
    resolveStartRunIceRepositionWindow(host, actions[1]!);
    expect(server.ice).toEqual([iceInner, iceOuter, iceMiddleOne, iceMiddleTwo]);
    expect(state.run?.approachedIceId).toBe(iceMiddleTwo);
    delete state.run!.startOfRunIceRepositionOpen;
    expect(buildStartRunIceRepositionActions(host, state.run!, server)).toEqual([]);
  });

  it("moves unrezzed Glacier to the outermost position of another fort at run start", () => {
    const state = makeState({
      timingPoint: "run.approach_ice",
      phase: "approach_ice",
      positionKind: "ice",
      positionIceIndex: 1,
    });
    // Relocation actions include real Engine rez projections. Every installed
    // card inspected by that projection must belong to the canonical registry.
    state.cardInstances.target_root!.definitionId = 401;
    state.cardInstances.target_root!.rezzed = false;
    state.cardInstances.ice_inner!.definitionId = 449;
    state.cardInstances.hq_ice!.definitionId = 449;
    state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      ice: ["glacier" as CardInstanceId],
      root: [],
    });
    state.cardInstances.glacier = instance("glacier", 15, {
      zone: { side: "corp", zone: "serverIce", serverId: "r1" },
      faceup: false,
      rezzed: false,
    });
    const host = hostFor(state);
    const server = host.servers.mustServer("rd");
    const run = state.run!;

    run.startOfRunIceRepositionOpen = true;
    const glacierAction = buildStartRunIceRepositionActions(
      host,
      run,
      server,
    ).find(
      (candidate) =>
        candidate.payload?.fortRunWindowAbility ===
          "move_self_to_outermost_position_on_other_fort" &&
        candidate.payload?.targetServerId === "rd",
    );

    expect(glacierAction?.payload).toMatchObject({
      cardId: "glacier",
      sourceDefinitionId: 15,
      sourceServerId: "r1",
      targetServerId: "rd",
      sourceIceIndex: 0,
      targetIceIndex: 2,
      creditCost: 1,
    });

    const result = resolveStartRunIceRepositionWindow(host, glacierAction!);

    expect(result).toMatchObject({
      handled: true,
      iceOrderChanged: true,
      selectedIceId: "glacier",
      sourceDefinitionId: 15,
      serverId: "rd",
    });
    expect(host.servers.mustServer("r1").ice).toEqual([]);
    expect(host.servers.mustServer("rd").ice).toEqual([
      "ice_inner",
      "ice_outer",
      "glacier",
    ]);
    expect(state.cardInstances.glacier?.zone).toEqual({
      side: "corp",
      zone: "serverIce",
      serverId: "rd",
    });
    expect(state.cardInstances.glacier?.faceup).toBe(true);
    expect(state.run?.position).toEqual({
      kind: "ice",
      serverId: "rd",
      iceIndex: 2,
    });
    expect(state.run?.approachedIceId).toBe("glacier");
    expect(state.corp.credits).toBe(7);
    expect(glacierAction?.payload).toMatchObject({
      publicRevealDefinitionId: 15,
      revealedSource: true,
      corpCreditsAfter: 7,
    });
    const returnAction = buildStartRunIceRepositionActions(
      host,
      state.run!,
      host.servers.mustServer("rd"),
    ).find(
      (candidate) =>
        candidate.payload?.cardId === "glacier" &&
        candidate.payload?.targetServerId === "r1",
    );
    expect(returnAction).toBeDefined();
    resolveStartRunIceRepositionWindow(host, returnAction!);
    expect(state.corp.credits).toBe(6);
    expect(state.run?.iceRepositionUsedSourceIdsThisRun).toBeUndefined();
    expect(host.servers.mustServer("r1").ice).toEqual(["glacier"]);
  });
});
