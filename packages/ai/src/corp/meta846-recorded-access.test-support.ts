import { applyAction, getLegalActions, getPlayerView } from "@netgrid/engine";
import type { GameState, PlayerAction, Side } from "@netgrid/shared";
import { expect } from "vitest";

type Command = [Side, string, PlayerAction["selectedChoices"]?];
type Recording = "campaign" | "after-campaign";
type Position = { seed: string; matchId: string };
type Binding = readonly [
  version: number,
  oldId: string,
  currentId: string,
  target: string,
  definition: number,
  zone: "hq" | "rd" | "serverRoot" | "serverIce",
  server: string,
  credits: number,
  publicSource: string,
];

// Only the audited commands of these two immutable meta846 recordings.
// A different branch (including a live decision at the same stateVersion)
// must not inherit these historical ID migrations.
const captures = [
  { recording: "campaign", seed: "meta-846-r1-69e9c6aeff2e2c6e-008", matchId: "match_aaca63c75123b6fd", start: 0, length: 88, bindings: [
    [10, "r3.c1jt.c1jt.c1jt.c2ry.0.0.328", "r3.c1jt.c1jt.c1jt.installed-position-v2:2.0.0.328", "c2ry", 449, "serverIce", "rd", 2, "c1jt"],
    [14, "rt.c2h1", "rt.current-access", "c2h1", 400, "rd", "rd", 0, "current-access"],
    [17, "r3.c1jt.c1jt.c1jt.c2rx.0.0.328", "r3.c1jt.c1jt.c1jt.installed-position-v2:1.0.0.328", "c2rx", 449, "serverIce", "hq", 2, "c1jt"],
    [60, "r3.c1jt.c1jt.c1jt.c2x9.0.0.328", "r3.c1jt.c1jt.c1jt.installed-position-v2:11.0.0.328", "c2x9", 473, "serverIce", "hq", 2, "c1jt"],
    [64, "rj.c1jt.c1jt.c1jt.c2yu.329", "rj.c1jt.c1jt.c1jt.installed-position-v2:6.329", "c2yu", 480, "serverIce", "hq", 2, "c1jt"],
    [65, "r3.c1jt.c1jt.c1jt.c2yu.0.0.328", "r3.c1jt.c1jt.c1jt.installed-position-v2:6.0.0.328", "c2yu", 480, "serverIce", "hq", 2, "c1jt"],
    [68, "r3.c1jt.c1jt.c1jt.c2rx.0.0.328", "r3.c1jt.c1jt.c1jt.installed-position-v2:1.0.0.328", "c2rx", 449, "serverIce", "hq", 2, "c1jt"],
    [72, "rt.c2hq", "rt.current-access", "c2hq", 403, "hq", "hq", 0, "current-access"],
  ] },
  { recording: "campaign", seed: "meta-846-r1-69e9c6aeff2e2c6e-012", matchId: "match_0c05aff38a9c21e2", start: 0, length: 140, bindings: [
    [122, "rv.c37y.4", "rv.current-access.4", "c37y", 521, "serverRoot", "r2", 4, "installed-position-v2:12"],
  ] },
  { recording: "campaign", seed: "meta-846-r1-69e9c6aeff2e2c6e-014", matchId: "match_e439816b63a85605", start: 0, length: 252, bindings: [
    [52, "r3.c1ju.c1ju.c1ju.c2rx.0.0.328", "r3.c1ju.c1ju.c1ju.installed-position-v2:3.0.0.328", "c2rx", 449, "serverIce", "rd", 2, "c1ju"],
    [62, "rv.c3jx.1", "rv.current-access.1", "c3jx", 575, "serverRoot", "rd", 1, "installed-position-v2:4"],
    [98, "rv.c37y.4", "rv.current-access.4", "c37y", 521, "serverRoot", "r2", 4, "installed-position-v2:8"],
    [145, "rj.c1ju.c1ju.c1ju.c2xa.329", "rj.c1ju.c1ju.c1ju.installed-position-v2:1.329", "c2xa", 473, "serverIce", "hq", 2, "c1ju"],
    [146, "r3.c1ju.c1ju.c1ju.c2xa.0.0.328", "r3.c1ju.c1ju.c1ju.installed-position-v2:1.0.0.328", "c2xa", 473, "serverIce", "hq", 2, "c1ju"],
    [182, "rj.c1ju.c1ju.c1ju.c2xa.329", "rj.c1ju.c1ju.c1ju.installed-position-v2:1.329", "c2xa", 473, "serverIce", "hq", 2, "c1ju"],
    [183, "r3.c1ju.c1ju.c1ju.c2xa.0.0.328", "r3.c1ju.c1ju.c1ju.installed-position-v2:1.0.0.328", "c2xa", 473, "serverIce", "hq", 2, "c1ju"],
    [187, "rt.c2h2", "rt.current-access", "c2h2", 400, "hq", "hq", 0, "current-access"],
    [197, "rj.c1ju.c1ju.c1ju.c2xa.329", "rj.c1ju.c1ju.c1ju.installed-position-v2:1.329", "c2xa", 473, "serverIce", "hq", 2, "c1ju"],
    [198, "r3.c1ju.c1ju.c1ju.c2xa.0.0.328", "r3.c1ju.c1ju.c1ju.installed-position-v2:1.0.0.328", "c2xa", 473, "serverIce", "hq", 2, "c1ju"],
    [214, "rj.c1ju.c1ju.c1ju.c2xa.329", "rj.c1ju.c1ju.c1ju.installed-position-v2:1.329", "c2xa", 473, "serverIce", "hq", 2, "c1ju"],
    [215, "r3.c1ju.c1ju.c1ju.c2xa.0.0.328", "r3.c1ju.c1ju.c1ju.installed-position-v2:1.0.0.328", "c2xa", 473, "serverIce", "hq", 2, "c1ju"],
    [219, "rt.c2kn", "rt.current-access", "c2kn", 416, "hq", "hq", 0, "current-access"],
    [231, "r3.c1ju.c1ju.c1ju.c2ry.0.0.328", "r3.c1ju.c1ju.c1ju.installed-position-v2:17.0.0.328", "c2ry", 449, "serverIce", "hq", 2, "c1ju"],
    [236, "r3.c1ju.c1ju.c1ju.c2ry.0.0.328", "r3.c1ju.c1ju.c1ju.installed-position-v2:17.0.0.328", "c2ry", 449, "serverIce", "hq", 2, "c1ju"],
    [242, "rj.c1ju.c1ju.c1ju.c2xa.329", "rj.c1ju.c1ju.c1ju.installed-position-v2:1.329", "c2xa", 473, "serverIce", "hq", 2, "c1ju"],
    [243, "r3.c1ju.c1ju.c1ju.c2xa.0.0.328", "r3.c1ju.c1ju.c1ju.installed-position-v2:1.0.0.328", "c2xa", 473, "serverIce", "hq", 2, "c1ju"],
  ] },
  { recording: "after-campaign", seed: "meta-846-r1-69e9c6aeff2e2c6e-008", matchId: "match_aaca63c75123b6fd", start: 88, length: 77, bindings: [
    [100, "rj.c1jt.c1jt.c1jt.c2u5.329", "rj.c1jt.c1jt.c1jt.installed-position-v2:5.329", "c2u5", 459, "serverIce", "r1", 2, "c1jt"],
    [101, "rj.c1jt.c1jt.c1jt.c2u5.329", "rj.c1jt.c1jt.c1jt.installed-position-v2:5.329", "c2u5", 459, "serverIce", "r1", 2, "c1jt"],
    [102, "rj.c1jt.c1jt.c1jt.c2u5.329", "rj.c1jt.c1jt.c1jt.installed-position-v2:5.329", "c2u5", 459, "serverIce", "r1", 2, "c1jt"],
    [103, "rj.c1jt.c1jt.c1jt.c2u5.329", "rj.c1jt.c1jt.c1jt.installed-position-v2:5.329", "c2u5", 459, "serverIce", "r1", 2, "c1jt"],
    [104, "r3.c1jt.c1jt.c1jt.c2u5.0.0.328", "r3.c1jt.c1jt.c1jt.installed-position-v2:5.0.0.328", "c2u5", 459, "serverIce", "r1", 2, "c1jt"],
  ] },
 ] as const satisfies readonly {
  recording: Recording;
  seed: string;
  matchId: string;
  start: number;
  length: number;
  bindings: readonly Binding[];
}[];

export function applyRecordedMeta846Action(
  state: GameState,
  command: Command,
  recording: Recording,
  position: Position,
  commandIndex: number,
): GameState {
  const capture = captures.find((candidate) =>
    candidate.recording === recording && candidate.seed === position.seed &&
    candidate.matchId === position.matchId,
  );
  if (!capture) throw Error("Unknown meta846 recording");
  expect(state.seed).toBe(capture.seed);
  expect(state.matchId).toBe(capture.matchId);
  expect(commandIndex).toBeGreaterThanOrEqual(0);
  expect(commandIndex).toBeLessThan(capture.length);
  expect(state.stateVersion).toBe(capture.start + commandIndex);
  const [side, oldId, selectedChoices] = command;
  const binding: Binding | undefined = capture.bindings.find(
    (entry) => entry[0] === state.stateVersion,
  );
  let actionId = oldId;
  if (binding) {
    const [version, recordedId, currentId, target, definition, zone, server, credits, publicSource] = binding;
    expect(oldId).toBe(recordedId);
    expect(side).toBe("runner");
    expect(selectedChoices).toBeUndefined();
    expect(state.activeSide).toBe("runner");
    expect(state.run?.attackedServerId).toBe(server);
    const targetCard = state.cardInstances[target]!;
    expect(targetCard).toMatchObject({
      owner: "corp", definitionId: definition,
      zone: { side: "corp", zone, ...(zone === "serverRoot" || zone === "serverIce" ? { serverId: server } : {}) },
    });
    const [kind, physicalSource, , , physicalIce] = recordedId.split(".");
    const encounter = kind === "r3" || kind === "rj";
    const type = kind === "r3" ? "break_subroutine" : kind === "rj" ? "pump_breaker" : kind === "rt" ? "steal_agenda" : "trash_accessed_card";
    const timingPoint = encounter ? "run.encounter_ice" : "access.resolve_card";
    expect(state.timingPoint).toBe(timingPoint);
    const native = getLegalActions(state, side).filter((offer) => offer.actionId === currentId);
    const visible = getPlayerView(state, side).legalActions.filter((offer) => offer.actionId === currentId);
    expect(native).toHaveLength(1);
    expect(visible).toHaveLength(1);
    const offer = native[0]!;
    const publicOffer = visible[0]!;
    for (const exact of [offer, publicOffer]) {
      expect(exact).toMatchObject({ side, type, timingPoint, expiresAtStateVersion: version });
      expect(exact.costs).toEqual(credits ? [{ credits }] : []);
      expect(exact.choiceRequirements).toBeUndefined();
    }
    expect(publicOffer.source).toBe(publicSource);
    if (encounter) {
      expect(zone).toBe("serverIce");
      expect(physicalIce).toBe(target);
      expect(state.run?.encounteredIceId).toBe(target);
      expect(state.runner.rig.programs).toContain(physicalSource);
      expect(state.cardInstances[physicalSource!]!).toMatchObject({ owner: "runner", definitionId: 251, zone: { side: "runner", zone: "rig" } });
      const iceRef = targetCard.publicInstallation;
      expect(iceRef).toBeDefined();
      expect(iceRef).not.toBe(target);
      const ability = kind === "r3" ? 328 : 329;
      const subroutine = kind === "r3" ? { subroutineIndex: 0, subroutineId: "0", targetIceDefinitionId: definition } : { pumpStrengthAmount: 1 };
      expect(offer).toMatchObject({ source: physicalSource, abilityRef: { sourceCardInstanceId: physicalSource, sourceAbilityId: ability }, payload: { breakerId: physicalSource, iceId: target, ...subroutine } });
      expect(publicOffer).toMatchObject({ source: physicalSource, payload: { breakerId: physicalSource, iceId: iceRef, ...subroutine } });
      expect(offer.targetRequirements).toEqual([{ id: "encounteredIce", kind: "card", visibility: "public" }, { id: "subroutine", kind: "subroutine", sourceIceRef: target }]);
      expect(publicOffer.targetRequirements).toEqual([{ id: "encounteredIce", kind: "card", visibility: "public" }, { id: "subroutine", kind: "subroutine", sourceIceRef: iceRef }]);
    } else {
      expect(physicalSource).toBe(target);
      expect(state.run?.accessedCardId).toBe(target);
      const breach = state.run?.breach;
      expect(breach?.queue[breach.currentIndex]).toMatchObject({ cardInstanceId: target, serverId: server, zone: zone === "serverRoot" ? "remote_root" : zone, status: "accessed" });
      expect(offer.source).toBe(target);
      expect(offer.targetRequirements).toEqual([]);
      expect(publicOffer.targetRequirements).toEqual([]);
      if (zone === "serverRoot") expect(publicSource).toBe(targetCard.publicInstallation);
      else expect(publicSource).toBe("current-access");
      if (kind === "rv") expect(offer.payload?.accessTrashTotalCost).toBe(credits);
    }
    expect(JSON.stringify(publicOffer)).not.toContain(`"${target}"`);
    actionId = currentId;
  }
  const result = applyAction(state, {
    matchId: state.matchId, side, actionId, clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  }, { publicEventsMode: "latest" });
  if (!result.ok) throw Error(result.error.code);
  if (binding) {
    const [, oldId, , target, definition] = binding;
    if (oldId.startsWith("rt.")) expect(result.state.runner.scoreArea).toContain(target);
    if (oldId.startsWith("rv.")) expect(result.state.corp.archives).toContain(target);
    if (oldId.startsWith("r3.")) expect(result.state.run?.brokenSubroutineIndexes).toContain(0);
    expect(result.state.cardInstances[target]?.definitionId).toBe(definition);
  }
  return result.state;
}
