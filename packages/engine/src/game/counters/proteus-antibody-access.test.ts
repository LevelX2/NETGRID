import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import type {
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  GameState,
  Side,
} from "@netgrid/shared";

function apply(
  state: GameState,
  side: Side,
  predicate: (action: ReturnType<typeof getLegalActions>[number]) => boolean,
): GameState {
  const action = getLegalActions(state, side).find(predicate);
  expect(action).toBeDefined();
  if (!action) throw new Error("Missing action");
  const selectedChoices =
    action.type === "resolve_choice"
      ? { choiceId: state.pendingChoice?.choiceId, selectedOptionIds: ["pay"] }
      : undefined;
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw new Error(result.error.message);
  expect(result.ok).toBe(true);
  return result.state;
}

function corpCard(
  id: string,
  definitionId: number,
  zone: CardInstance["zone"],
  rezzed = false,
): CardInstance {
  return {
    instanceId: id as CardInstanceId,
    definitionId: definitionId as CardDefinitionId,
    owner: "corp",
    controller: "corp",
    faceup: rezzed,
    rezzed,
    advancementCounters: 0,
    strengthModifier: 0,
    zone,
  };
}

function runnerProgram(id: string, definitionId: number): CardInstance {
  return {
    instanceId: id as CardInstanceId,
    definitionId: definitionId as CardDefinitionId,
    owner: "runner",
    controller: "runner",
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
    zone: { side: "runner", zone: "rig" },
  };
}

function accessFixture(
  definitionId: number,
  zone: "rd" | "archives",
): GameState {
  const state = createGame({
    seed: `proteus-8b-${definitionId}-${zone}`,
    setupMode: "completed",
  });
  const cardId = `${definitionId}_test` as CardInstanceId;
  state.cardInstances[cardId] = corpCard(cardId, definitionId, {
    side: "corp",
    zone,
  });
  if (zone === "rd") state.corp.rd.unshift(cardId);
  else state.corp.archives.unshift(cardId);
  state.activeSide = "runner";
  state.phase = "run";
  state.timingPoint = "access.resolve_card";
  state.run = {
    runId: 1,
    attackedServerId: zone,
    phase: "access",
    position: { kind: "server", serverId: zone },
    brokenSubroutineIndexes: [],
    resolvedSubroutineIndexes: [],
    successful: true,
    accessCount: 1,
    breach: {
      breachId: "breach_1",
      serverId: zone,
      accessMode: "single",
      queue: [
        {
          entryId: "entry_1",
          cardInstanceId: cardId,
          serverId: zone,
          zone,
          status: "pending",
          hiddenInfo: zone === "rd",
        },
      ],
      currentIndex: 0,
      completed: false,
      accessedSummaries: [],
    },
  };
  return state;
}

function installedAccessFixture(
  definitionId: number,
  rezzed: boolean,
): GameState {
  const state = createGame({
    seed: `proteus-8b-${definitionId}-installed-${rezzed}`,
    setupMode: "completed",
  });
  const serverId = "r1";
  const cardId = `${definitionId}_installed_test` as CardInstanceId;
  state.corp.servers.push({
    id: serverId,
    kind: "remote",
    label: "Remote 1",
    ice: [],
    root: [cardId],
  });
  state.cardInstances[cardId] = corpCard(
    cardId,
    definitionId,
    { side: "corp", zone: "serverRoot", serverId },
    rezzed,
  );
  state.activeSide = "runner";
  state.phase = "run";
  state.timingPoint = "access.resolve_card";
  state.run = {
    runId: 1,
    attackedServerId: serverId,
    phase: "access",
    position: { kind: "server", serverId },
    brokenSubroutineIndexes: [],
    resolvedSubroutineIndexes: [],
    successful: true,
    accessCount: 1,
    breach: {
      breachId: "breach_1",
      serverId,
      accessMode: "single",
      queue: [
        {
          entryId: "entry_1",
          cardInstanceId: cardId,
          serverId,
          zone: "remote_root",
          status: "pending",
          hiddenInfo: !rezzed,
        },
      ],
      currentIndex: 0,
      completed: false,
      accessedSummaries: [],
    },
  };
  return state;
}

describe("Proteus Phase 8b Corp Antibody access", () => {
  it.each([
    [115, 2],
    [126, 3],
  ] as const)(
    "opens the installed %s payment only while the source is rezzed",
    (definitionId, cost) => {
      let unrezzed = installedAccessFixture(definitionId, false);
      unrezzed.corp.credits = cost;
      unrezzed = apply(
        unrezzed,
        "runner",
        (action) => action.type === "access_card",
      );
      expect(unrezzed.pendingChoice).toBeUndefined();
      expect(unrezzed.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
        "ambushPaymentChoiceOpened",
      );

      let rezzed = installedAccessFixture(definitionId, true);
      rezzed.corp.credits = cost;
      rezzed = apply(
        rezzed,
        "runner",
        (action) => action.type === "access_card",
      );
      expect(rezzed.pendingChoice?.source).toContain("p3_35.access_payment");
      expect(rezzed.pendingChoice).toMatchObject({
        sourceCardInstanceId: `${definitionId}_installed_test`,
        sourceCardDefinitionId: definitionId,
      });
      expect(rezzed.pendingChoice?.options.find((option) => option.id === "pay")?.metadata?.creditCost).toBe(cost);
      let poor = installedAccessFixture(definitionId, true);
      poor.corp.credits = cost - 1;
      poor = apply(poor, "runner", (action) => action.type === "access_card");
      expect(poor.pendingChoice).toBeUndefined();
      expect(poor.corp.credits).toBe(cost - 1);
      expect(rezzed.eventLog.at(-1)?.publicPayload).toMatchObject({
        ambushPaymentChoiceOpened: true,
        ambushPaymentAmount: cost,
      });
    },
  );

  it("lets Doppelganger Antibody create removable public Runner status counters", () => {
    let state = accessFixture(115, "rd");
    state.corp.credits = 2;
    const initial = structuredClone(state);

    state = apply(state, "runner", (action) => action.type === "access_card");
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      kind: "select_option",
      prompt:
        "Doppelganger Antibody wurde aus R&D accessed. 2 Credits bezahlen, um dem Runner 1 Counter zu geben?",
    });
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      ambushPaymentChoiceOpened: true,
      ambushPaymentAmount: 2,
    });

    state = apply(state, "corp", (action) => action.type === "resolve_choice");
    expect(
      state.cardInstances[state.runner.identity]?.counters?.doppelganger,
    ).toBe(1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      ambushDefinitionId: 115,
      ambushPaidCost: 2,
      counterType: "doppelganger",
      addedCounterAmount: 1,
      remainingCounters: 1,
    });
    expect(
      replayEvents(initial, state.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
    const trashAction = getLegalActions(state, "runner").find(
      (action) => action.type === "trash_accessed_card",
    );
    expect(trashAction).toBeDefined();
    expect(trashAction?.costs).toEqual([{ credits: 0 }]);

    state.runner.credits = 4;
    state.activeSide = "runner";
    state.phase = "runner_action_phase";
    state.timingPoint = "runner_action.main";
    state.runner.clicks = 1;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "trigger_ability" &&
        action.payload?.counterType === "doppelganger",
    );
    expect(
      state.cardInstances[state.runner.identity]?.counters?.doppelganger,
    ).toBeUndefined();
    expect(state.runner.credits).toBe(0);
  });

  it("puts Pattel counters only on installed icebreakers and reduces strength below zero", () => {
    let state = accessFixture(126, "rd");
    const breakerId = "proteus_8b_dwarf" as CardInstanceId;
    state.cardInstances[breakerId] = runnerProgram(
      breakerId,
      233,
    );
    state.runner.rig.programs.push(breakerId);
    state.corp.credits = 3;

    state = apply(state, "runner", (action) => action.type === "access_card");
    state = apply(state, "corp", (action) => action.type === "resolve_choice");

    expect(state.cardInstances[breakerId]?.counters?.pattel).toBe(1);
    const runnerView = getPlayerView(state, "runner");
    const visibleBreaker = runnerView.own.rig?.find(
      (card) => card.instanceId === breakerId,
    );
    expect(visibleBreaker?.counterDisplays).toContainEqual(
      expect.objectContaining({
        id: "pattel",
        counterType: "pattel",
        amount: 1,
      }),
    );
    state.cardInstances[breakerId] = {
      ...state.cardInstances[breakerId]!,
      counters: { pattel: 4 },
    };
    const reducedView = getPlayerView(state, "runner");
    const reducedBreaker = reducedView.own.rig?.find(
      (card) => card.instanceId === breakerId,
    );
    expect(reducedBreaker?.strength).toBe(-1);
  });

  it("shuffles Bel-Digmo on rez and Stereogram on Archives access without leaking R&D order", () => {
    let state = createGame({
      seed: "proteus-8b-shuffle-antibodies",
      setupMode: "completed",
    });
    const serverId = "r1";
    state.corp.servers.push({
      id: serverId,
      kind: "remote",
      label: "Remote 1",
      ice: [],
      root: [],
    });
    const server = state.corp.servers.find(
      (candidate) => candidate.id === serverId,
    );
    if (!server) throw new Error("Missing remote");
    const belId = "proteus_8b_bel" as CardInstanceId;
    state.cardInstances[belId] = corpCard(
      belId,
      112,
      { side: "corp", zone: "serverRoot", serverId },
    );
    server.root.push(belId);
    state.activeSide = "corp";
    state.phase = "run";
    state.timingPoint = "run.movement_rez_window";
    state.run = {
      runId: 1,
      attackedServerId: serverId,
      phase: "movement",
      position: { kind: "server", serverId },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
    };
    state = apply(
      state,
      "corp",
      (action) => action.type === "rez_card" && action.source === belId,
    );
    expect(state.corp.rd).toContain(belId);
    expect(state.cardInstances[belId]?.zone).toEqual({
      side: "corp",
      zone: "rd",
    });
    const belPayload = state.eventLog.at(-1)?.publicPayload;
    expect(belPayload).toMatchObject({
      hiddenZoneAction: "shuffle_source_into_corp_rd",
    });
    expect(
      (belPayload?.amounts as { movedCardCount?: number } | undefined)
        ?.movedCardCount,
    ).toBe(1);

    state = accessFixture(133, "archives");
    const stereogramId = state.run?.breach?.queue[0]?.cardInstanceId;
    expect(stereogramId).toBeDefined();
    state = apply(state, "runner", (action) => action.type === "access_card");
    expect(stereogramId ? state.corp.rd.includes(stereogramId) : false).toBe(
      true,
    );
    const stereogramPayload = state.eventLog.at(-1)?.publicPayload;
    expect(stereogramPayload).toMatchObject({
      damageType: "net",
      damageAmount: 1,
      hiddenZoneAction: "shuffle_source_into_corp_rd",
    });
    expect(
      (stereogramPayload?.amounts as { movedCardCount?: number } | undefined)
        ?.movedCardCount,
    ).toBe(1);
  });
});

it.each([false, true])(
  "collapses a remote vacated by a rez shuffle only if unprotected (ICE=%s)",
  (protectedFort) => {
    const setup = createGame({ seed: "antibody-rez", setupMode: "completed" });
    const initial = apply(setup, "corp", (a) => a.type === "mandatory_draw");
    initial.corp.credits = 15;
    const source = "antibody_test" as CardInstanceId;
    initial.cardInstances[source] = corpCard(source, 112, {
      side: "corp",
      zone: "hq",
    });
    initial.corp.hq.push(source);
    const installed = apply(
      initial,
      "corp",
      (a) => a.type === "install_card" && a.source === source &&
        a.payload?.serverId === "new_remote",
    );
    const server = installed.corp.servers.find(s => s.root.includes(source))!;
    const ice = "guard_test" as CardInstanceId;
    if (protectedFort) {
      installed.cardInstances[ice] = corpCard(ice, 79, {
        side: "corp", zone: "serverIce", serverId: server.id,
      });
      server.ice.push(ice);
    }
    const result = apply(
      installed,
      "corp",
      (a) => a.type === "rez_card" && a.source === source,
    );
    const remaining = result.corp.servers.find(s => s.id === server.id);
    expect(Boolean(remaining)).toBe(protectedFort);
    if (protectedFort) expect(remaining?.ice).toEqual([ice]);
    expect(result.corp.rd.filter(id => id === source)).toHaveLength(1);
    expect(getPlayerView(result, "runner").servers.some(s => s.id === server.id)).toBe(protectedFort);
    expect(getLegalActions(result, "corp").some(a =>
      a.type === "install_card" && a.payload?.serverId === server.id,
    )).toBe(protectedFort);
    expect(validateGameState(result).errors).toEqual([]);
    const replay = replayEvents(installed, result.eventLog.slice(installed.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result));
  },
);
