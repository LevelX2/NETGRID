import { describe, expect, it } from "vitest";
import type {
  CardInstance,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  DEMO_DECKS,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { quoteCorpRezCost } from "./corp-rez-cost";
import { moveRunnerCardCopyToGrip } from "../../test-fixtures/mechanic-smoke-fixtures";
import { runnerInstallCreditCost } from "./runner-install-cost";

function stateFor(side: "runner" | "corp", installFixture = false): GameState {
  // Synthetic public decision fixture; no played setup, hand or trace choices.
  const state = createGameAfterSetup({
    seed: "u23-public-cost-reader",
    ...(installFixture
      ? {
          runnerDeck: DEMO_DECKS.demo_runner_001,
          corpDeck: DEMO_DECKS.demo_corp_001,
        }
      : {}),
  });
  state.activeSide = side;
  state.phase = side === "runner" ? "runner_action_phase" : "corp_action_phase";
  state.timingPoint =
    side === "runner" ? "runner_action.main" : "corp_action.main";
  state.runner.clicks = 4;
  state.corp.clicks = 3;
  return state;
}
function publicInstalled(
  state: GameState,
  name: string,
  definitionId: number,
  zone: CardInstance["zone"],
  rezzed = true,
): CardInstanceId {
  const instanceId = ("u23-" + name) as CardInstanceId;
  const side = zone.side === "runner" ? "runner" : "corp";
  state.cardInstances[instanceId] = {
    instanceId,
    definitionId,
    owner: side,
    controller: side,
    zone,
    faceup: true,
    rezzed,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return instanceId;
}
function use(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.pendingChoice).toBeUndefined();
  const replay = replayEvents(state, [result.event]);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  const corp = getPlayerView(result.state, "corp");
  const runner = getPlayerView(result.state, "runner");
  expect(corp.own.credits).toBe(runner.opponent.credits);
  expect(runner.own.credits).toBe(corp.opponent.credits);
  return result;
}

describe("ordinary native public cost reads", () => {
  it("publishes the actually paid click in an ordinary known synthetic installation", () => {
    const state = stateFor("runner", true);
    // Same declared fixture card as the earlier ordinary public P10 install.
    // No concealed hand inspection or protected choice; subsequent install is native.
    const id = moveRunnerCardCopyToGrip(state, 597);
    state.runner.credits = 20;
    const cost = runnerInstallCreditCost(state, id);
    const action = getLegalActions(state, "runner").find(
      (a) => a.type === "install_card" && a.source === id,
    )!;
    expect(action.costs).toEqual([{ clicks: 1, credits: cost }]);
    const paid = use(state, action);
    expect(paid.state.runner.clicks).toBe(state.runner.clicks - 1);
    expect(paid.state.runner.credits).toBe(state.runner.credits - cost);
    expect(paid.state.runner.rig.programs).toContain(id);
    expect(paid.event.publicPayload).toMatchObject({ actionCostClicks: 1 });
  });
  it("pays public Data Fort lock removal only with general funds", () => {
    const state = stateFor("corp");
    const resource = publicInstalled(state, "lock", 204, {
      side: "runner",
      zone: "rig",
    });
    state.runner.rig.resources.push(resource);
    const eligible = (a: LegalAction) =>
      a.payload?.corpAbility === "trash_new_data_fort_creation_lock_source" &&
      a.source === resource;
    state.corp.credits = 3;
    expect(getLegalActions(state, "corp").some(eligible)).toBe(false);
    state.corp.credits = 10;
    const action = getLegalActions(state, "corp").find(eligible)!;
    expect(action.costs).toEqual([{ clicks: 1, credits: 4 }]);
    const paid = use(state, action);
    expect(paid.state.corp.credits).toBe(6);
    expect(paid.state.corp.clicks).toBe(2);
    expect(paid.state.runner.heap).toContain(resource);
    expect(paid.event.publicPayload).toMatchObject({
      trashCostPaid: 4,
      actionCostClicks: 1,
    });
  });
  it("pays a public fort pass advancement from general funds", () => {
    const state = stateFor("corp");
    const server = state.corp.servers.find((s) => s.id === "rd")!;
    const root = publicInstalled(state, "lesley", 120, {
      side: "corp",
      zone: "serverRoot",
      serverId: "rd",
    });
    const ice = publicInstalled(state, "passed", 491, {
      side: "corp",
      zone: "serverIce",
      serverId: "rd",
    });
    server.root.push(root);
    server.ice.push(ice);
    state.phase = "run";
    state.timingPoint = "run.jack_out_window";
    state.run = {
      runId: 1,
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "server", serverId: "rd" },
      lastPassedIceId: ice,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: false,
    };
    const eligible = (a: LegalAction) =>
      a.payload?.fortRunWindowAbility ===
        "add_advancement_counters_after_passing_last_ice_on_this_fort" &&
      a.source === root &&
      a.payload?.targetCardId === root;
    state.corp.credits = 4;
    expect(getLegalActions(state, "corp").some(eligible)).toBe(false);
    state.corp.credits = 8;
    const action = getLegalActions(state, "corp").find(eligible)!;
    expect(action.costs).toEqual([{ credits: 5 }]);
    const paid = use(state, action);
    expect(paid.state.corp.credits).toBe(3);
    expect(paid.state.cardInstances[root]!.advancementCounters).toBe(2);
    expect(paid.event.publicPayload).toMatchObject({
      addedCounterAmount: 2,
      corpCreditsAfter: 3,
    });
  });
  it.each([15, 491])(
    "matches actual public ICE rez quote without protected payment choice (%s)",
    (definitionId) => {
      const state = stateFor("corp");
      const ice = publicInstalled(
        state,
        "rez",
        definitionId,
        { side: "corp", zone: "serverIce", serverId: "rd" },
        false,
      );
      state.corp.servers.find((s) => s.id === "rd")!.ice.push(ice);
      state.phase = "run";
      state.timingPoint = "run.approach_ice";
      state.run = {
        runId: 2,
        attackedServerId: "rd",
        phase: "approach_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: 0 },
        approachedIceId: ice,
        brokenSubroutineIndexes: [],
        resolvedSubroutineIndexes: [],
        successful: false,
      };
      state.corpBonusAgendaPoints = 0;
      state.corp.credits = definitionId === 15 ? 0 : 2;
      const eligible = (a: LegalAction) =>
        a.type === "rez_ice" && a.source === ice;
      expect(quoteCorpRezCost(state, ice).canPay).toBe(false);
      expect(getLegalActions(state, "corp").some(eligible)).toBe(false);
      state.corpBonusAgendaPoints = definitionId === 15 ? 1 : 0;
      state.corp.credits = definitionId === 15 ? 0 : 3;
      const quote = quoteCorpRezCost(state, ice);
      expect(quote.canPay).toBe(true);
      const action = getLegalActions(state, "corp").find(eligible)!;
      expect(action.costs).toEqual(quote.costs);
      const paid = use(state, action);
      expect(paid.state.cardInstances[ice]!.rezzed).toBe(true);
      expect(paid.state.corp.credits).toBe(0);
      if (definitionId === 15) {
        expect(paid.state.corpBonusAgendaPoints).toBe(0);
        expect(paid.event.publicPayload).toMatchObject({
          amounts: { agendaPointCostPaid: 1 },
        });
      }
    },
  );
});
