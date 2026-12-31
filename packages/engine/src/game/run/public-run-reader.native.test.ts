import { describe, expect, it } from "vitest";
import type { CardInstance, CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { applyAction, createGameAfterSetup, getLegalActions, getPlayerView, hashState, replayEvents, CARD_DEFINITIONS_BY_ID } from "../../index";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";
import { visibleCorpCard } from "../view/card-view";
import { visibleEffectiveIceRunQuote } from "../view/visible-run-quote";

function stateFor(side: "runner" | "corp"): GameState {
  // Synthetic public board position only; no played setup or private choice.
  const state = createGameAfterSetup({ seed: "u24-public-run-readers" });
  state.activeSide = side;
  state.phase = side === "runner" ? "runner_action_phase" : "corp_action_phase";
  state.timingPoint = side === "runner" ? "runner_action.main" : "corp_action.main";
  state.runner.clicks = 4;
  state.corp.clicks = 3;
  state.runner.credits = 10;
  state.corp.credits = 10;
  return state;
}
function install(state: GameState, name: string, definitionId: number, zone: CardInstance["zone"], rezzed = true): CardInstanceId {
  const instanceId = ("u24-" + name) as CardInstanceId;
  const side = zone.side === "runner" ? "runner" : "corp";
  state.cardInstances[instanceId] = {
    instanceId, definitionId, owner: side, controller: side, zone,
    faceup: true, rezzed, advancementCounters: 0, strengthModifier: 0,
  };
  return instanceId;
}
function use(state: GameState, action: LegalAction, publicSelection?: string) {
  const result = applyAction(state, { matchId: state.matchId, side: action.side,
    actionId: action.actionId, clientKnownStateVersion: state.stateVersion,
    ...(publicSelection ? { selectedChoices: { choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [publicSelection] } } : {}) });
  if (!result.ok) throw Error(result.error.message);
  return result;
}
function replay(initial: GameState, result: GameState) {
  const replay = replayEvents(initial, result.eventLog.slice(initial.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result));
}

describe("ordinary native public run reader paths", () => {
  it("shares physical encounter geometry across both public views and native run", () => {
    const initial = stateFor("runner");
    const a = install(initial, "ice-rd", 491, { side: "corp", zone: "serverIce", serverId: "rd" });
    const b = install(initial, "ice-hq", 491, { side: "corp", zone: "serverIce", serverId: "hq" });
    const source = install(initial, "tutor", 486, { side: "corp", zone: "serverIce", serverId: "rd" });
    initial.corp.servers.find(s => s.id === "rd")!.ice.push(a);
    initial.corp.servers.find(s => s.id === "hq")!.ice.push(b);
    initial.corp.servers.find(s => s.id === "rd")!.ice.unshift(source);
    // Outer ICE a is already disclosed and rezzed. Start and enter the actual native encounter.
    const action = getLegalActions(initial, "runner").find(a => a.type === "start_run" && a.payload?.serverId === "rd")!;
    const result = use(initial, action).state;
    expect(result.pendingChoice).toBeUndefined();
    expect(result.run?.encounteredIceId).toBe(a);
    const def = CARD_DEFINITIONS_BY_ID[491]!;
    for (const viewer of ["runner", "corp"] as const) {
      expect(visibleEffectiveIceRunQuote(result, a, visibleCorpCard(result, a, viewer, "ice"))?.subroutines.map(s => s.type))
        .toEqual(effectiveIceRunSubroutines(result, a, def).map(s => s.type));
    }
    replay(initial, result);
    // Separate controlled public modifier fixture, not a played activation.
    const controlled = structuredClone(result);
    controlled.run!.runDurationAdditionalSubroutineModifiers = [{
      modifierId: "public-duration", sourceCardInstanceId: source, sourceDefinitionId: 486,
      subroutineKind: "end_the_run", append: "after_existing",
    }];
    const sizes = (s: GameState, id: CardInstanceId) => {
      const expected = effectiveIceRunSubroutines(s, id, def).map(x => x.type);
      for (const viewer of ["runner", "corp"] as const)
        expect(visibleEffectiveIceRunQuote(s, id, visibleCorpCard(s, id, viewer, "ice"))?.subroutines.map(x => x.type)).toEqual(expected);
      return expected.length;
    };
    expect(sizes(controlled, a)).toBe(sizes(controlled, b) + 1);
    controlled.run!.accessServerOverride = "hq";
    expect(sizes(controlled, a)).toBe(sizes(controlled, b) + 1);
    // Public, bound temporary encounter fixture only; not a played intervention,
    // and no hand source or hidden identity is inspected.
    const temporary = structuredClone(controlled);
    temporary.cardInstances[a]!.zone = { side: "special", zone: "set_aside", visibility: "public" };
    temporary.cardInstances[a]!.rezzed = false;
    temporary.corp.servers.find(s => s.id === "rd")!.ice = [source];
    temporary.specialZones = { setAside: [a], removedFromGame: [] };
    temporary.run!.delayedSuccessfulRun = { originalServerId: "rd", interventionSourceId: source,
      pendingMode: "temporary_hq_ice_encounter", temporaryIceId: a };
    const temporarySubs = effectiveIceRunSubroutines(temporary, a, def).map(x => x.type);
    expect(temporarySubs).toHaveLength(sizes(controlled, b));
    for (const viewer of ["runner", "corp"] as const) {
      const known = visibleCorpCard(controlled, a, viewer, "ice");
      const quote = visibleEffectiveIceRunQuote(temporary, a, { ...known, rezzed: false });
      expect(quote?.subroutines.map(x => x.type)).toEqual(temporarySubs);
      expect(quote?.iceGeometry?.kind).toBe("temporary");
    }
  });
  it("uses the current matching public fort window in a native advancement", () => {
    const state = stateFor("corp");
    const server = state.corp.servers.find(s => s.id === "rd")!;
    const root = install(state, "lesley", 120, { side: "corp", zone: "serverRoot", serverId: "rd" });
    const ice = install(state, "passed", 491, { side: "corp", zone: "serverIce", serverId: "rd" });
    server.root.push(root); server.ice.push(ice);
    // Controlled already-passed public window, no hidden access.
    state.phase = "run"; state.timingPoint = "run.jack_out_window";
    state.run = { runId: 1, attackedServerId: "rd", phase: "movement", position: { kind: "server", serverId: "rd" },
      lastPassedIceId: ice, brokenSubroutineIndexes: [], resolvedSubroutineIndexes: [], successful: false };
    const action = getLegalActions(state, "corp").find(a => a.source === root &&
      a.payload?.fortRunWindowAbility === "add_advancement_counters_after_passing_last_ice_on_this_fort" && a.payload?.targetCardId === root)!;
    expect(action.costs).toEqual([{ credits: 5 }]);
    const paid = use(state, action);
    expect(paid.state.pendingChoice).toBeUndefined();
    expect(paid.state.corp.credits).toBe(5);
    expect(paid.state.cardInstances[root]!.advancementCounters).toBe(2);
    for (const viewer of ["runner", "corp"] as const)
      expect(getPlayerView(paid.state, viewer).publicEvents.at(-1)?.publicPayload.addedCounterAmount).toBe(2);
    replay(state, paid.state);
  });
  it("resolves the ordinary public rez intervention without accessing any card", () => {
    const initial = stateFor("corp");
    const server = initial.corp.servers.find(s => s.id === "rd")!;
    const root = install(initial, "root", 606, { side: "corp", zone: "serverRoot", serverId: "rd" }, false);
    const speed = install(initial, "speed", 279, { side: "runner", zone: "rig" });
    initial.runner.rig.programs.push(speed);
    server.root.push(root);
    // Both cards are already public fixture facts; actual rez and public response are native.
    initial.phase = "run"; initial.timingPoint = "run.movement_rez_window";
    initial.run = { runId: 2, attackedServerId: "rd", phase: "movement", position: { kind: "server", serverId: "rd" },
      brokenSubroutineIndexes: [], resolvedSubroutineIndexes: [], successful: false };
    const rez = getLegalActions(initial, "corp").find(a => a.type === "rez_card" && a.payload?.cardId === root)!;
    const opened = use(initial, rez);
    expect(opened.state.pendingChoice).toMatchObject({ visibility: "public", side: "runner" });
    const selected = getLegalActions(opened.state, "runner").find(a => a.type === "resolve_choice")!;
    const done = use(opened.state, selected, "jack_out");
    expect(done.state.run).toBeUndefined();
    expect(done.state.pendingChoice).toBeUndefined();
    expect(done.event.publicPayload).toMatchObject({ successfulRunWithoutAccess: true });
    for (const viewer of ["runner", "corp"] as const)
      expect(getPlayerView(done.state, viewer).publicEvents.at(-1)?.publicPayload.successfulRunWithoutAccess).toBe(true);
    replay(initial, done.state);
  });
});
