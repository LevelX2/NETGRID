import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import { authoredCardSpecByDefinitionId } from "@netgrid/cards/editor";
import {
  juniperSetup,
  enterJuniper,
  currentJuniper,
  apply,
  applyChoice,
  addRigCard,
} from "../../test-fixtures/juniper-samurai-fixture";
import { breakCurrentSubroutine } from "../../test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../game/state/zone-mutation";

describe("Juniper Samurai encounter snapshot", () => {
  it.each([0, 1, 5, 6])(
    "counts %i installed program/hardware cards once, then resolves the native run",
    (count) => {
      const setup = juniperSetup(count);
      addRigCard(setup.state, 48, "excluded-resource");
      const f = enterJuniper(setup);
      const x = Math.floor(count / 2);
      expect(f.state.pendingChoice).toBeUndefined();
      expect(f.state.run!.encounterInstalledCardSnapshot).toMatchObject({
        installedCount: count,
        value: x,
        sourceCardInstanceId: f.ice,
      });
      const view = currentJuniper(f.state);
      expect(view.strength).toBe(x);
      expect(view.effectiveRunQuote!.subroutines).toHaveLength(x);
      expect(
        new Set(view.effectiveRunQuote!.subroutines.map((s) => s.id)).size,
      ).toBe(x);
      expect(f.state.eventLog.at(-1)!.publicPayload).toMatchObject({
        encounterInstalledCardSourceDefinitionId: 1026,
        encounterInstalledCardCount: count,
        encounterInstalledCardValue: x,
      });
      const ended = apply(f.state, "runner", (a) => a.type === "continue_run");
      if (x > 0) expect(ended.run).toBeUndefined();
      else expect(ended.run?.phase).toBe("movement");
      expect(validateGameState(ended).ok).toBe(true);
      const replay = replayEvents(
        f.before,
        ended.eventLog.slice(f.before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(ended));
    },
  );

  it("uses independent Clown/strength contributions, breaks each sentry routine and rejects stale/wrong-side actions", () => {
    const f = enterJuniper(juniperSetup(6, { clown: true }));
    expect(currentJuniper(f.state).strength).toBe(2);
    expect(currentJuniper(f.state).effectiveRunQuote!.subroutines).toHaveLength(
      3,
    );
    let s = breakCurrentSubroutine(f.state, 266, 0);
    const a = getLegalActions(s, "runner").find(
      (a) => a.type === "break_subroutine",
    )!;
    expect(a).toBeDefined();
    for (const [side, version] of [
      ["corp", s.stateVersion],
      ["runner", s.stateVersion - 1],
    ] as const) {
      const before = hashState(s);
      expect(
        applyAction(s, {
          matchId: s.matchId,
          side,
          actionId: a.actionId,
          clientKnownStateVersion: version,
        }).ok,
      ).toBe(false);
      expect(hashState(s)).toBe(before);
    }
    s = breakCurrentSubroutine(s, 266, 1);
    s = breakCurrentSubroutine(s, 266, 2);
    expect(s.run!.brokenSubroutineIndexes).toEqual([0, 1, 2]);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.run?.phase).toBe("movement");
    expect(s.run?.encounterInstalledCardSnapshot).toBeUndefined();
    const replay = replayEvents(
      f.before,
      s.eventLog.slice(f.before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(s));
  });

  it("keeps the captured value after rig changes, recounts on native Vortex re-entry, and fails closed on a missing receipt", () => {
    const f = enterJuniper(juniperSetup(5, { vortex: true }));
    const broken = structuredClone(f.state);
    delete broken.run!.encounterInstalledCardSnapshot;
    expect(() => getPlayerView(broken, "runner")).toThrow(
      "encounter_installed_card_snapshot_binding_invalid",
    );
    let s = f.state;
    const removed = f.rig.at(-1)!;
    removeFromAllZones(s, removed);
    s.runner.heap.push(removed);
    s.cardInstances[removed]!.zone = { side: "runner", zone: "heap" };
    addRigCard(s, 193, "new-hardware-a");
    addRigCard(s, 193, "new-hardware-b");
    expect(currentJuniper(s).strength).toBe(2);
    expect(currentJuniper(s).effectiveRunQuote!.subroutines).toHaveLength(2);
    const before = structuredClone(s);
    s = breakCurrentSubroutine(s, 266, 0);
    s = breakCurrentSubroutine(s, 266, 1);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    s = apply(s, "runner", (a) => a.type === "continue_run");
    s = apply(s, "runner", (a) => a.type === "continue_run");
    s = applyChoice(s, "corp", "server_rd");
    expect(s.run!.encounteredIceId).toBe(f.ice);
    expect(s.run!.runId).toBe(before.run!.runId);
    expect(s.run!.encounterInstalledCardSnapshot).toMatchObject({
      installedCount: 6,
      value: 3,
    });
    expect(currentJuniper(s).strength).toBe(3);
    expect(currentJuniper(s).effectiveRunQuote!.subroutines).toHaveLength(3);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.run).toBeUndefined();
    const replay = replayEvents(
      before,
      s.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(s));
  });

  it("uses the same receipt for Dr. Dreff's public temporary HQ ICE and trashes it after passage", () => {
    const f = enterJuniper(juniperSetup(5, { temporary: true }));
    expect(f.state.cardInstances[f.ice]).toMatchObject({
      rezzed: false,
      zone: { zone: "set_aside" },
    });
    expect(currentJuniper(f.state).strength).toBe(2);
    expect(currentJuniper(f.state).effectiveRunQuote!.subroutines).toHaveLength(
      2,
    );
    let s = breakCurrentSubroutine(f.state, 266, 0);
    s = breakCurrentSubroutine(s, 266, 1);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.corp.archives).toContain(f.ice);
    expect(s.run?.encounterInstalledCardSnapshot).toBeUndefined();
    const replay = replayEvents(
      f.before,
      s.eventLog.slice(f.before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(s));
  });

  it("auto-passes all generated routines after the actual rez and clears its encounter snapshot", () => {
    const f = enterJuniper(juniperSetup(6));
    let s = apply(
      f.before,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    s.run!.secretSpendGuessRunAutoPassIceId = f.ice;
    const before = structuredClone(s);
    s = apply(s, "corp", (a) => a.type === "rez_ice" && a.source === f.ice);
    expect(s.run?.phase).toBe("movement");
    expect(s.run?.encounterInstalledCardSnapshot).toBeUndefined();
    expect(s.eventLog.at(-1)!.publicPayload).toMatchObject({
      encounterInstalledCardValue: 3,
    });
    expect(
      replayEvents(before, s.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(s) });
  });

  it("retains the approved printing, exact bilingual text and original printed strength zero", () => {
    const spec = authoredCardSpecByDefinitionId(1026)!;
    expect(spec.identity.title).toBe("Juniper Samurai");
    expect(spec.text.rulesText).toBe(
      "At the start of each encounter with Juniper Samurai, count the total number of installed programs and hardware cards. X is half that number, rounded down. For that encounter, Juniper Samurai gets +X strength and has X “-> End the run.” subroutines.",
    );
    expect(spec.text.localizations!.de).toEqual({
      title: "Juniper Samurai",
      rulesText:
        "Bestimme zu Beginn jeder Begegnung mit Juniper Samurai die Gesamtzahl installierter Programme und Hardwarekarten. X ist die Hälfte dieser Zahl, abgerundet. Für diese Begegnung erhält Juniper Samurai +X Stärke und hat X Subroutinen „-> Beende den Run.“.",
    });
    expect(spec.engine.characteristics).toMatchObject({
      strength: { kind: "fixed", value: 0 },
      numeric: { rezCost: 5 },
      subtypes: ["sentry"],
    });
    expect(spec.engine.printedSubroutines).toEqual([]);
    expect(spec.printings[0]).toMatchObject({
      printingId: "chrysalid_matrix_cm-c026",
      collectorNumber: "CM-C026",
      rarity: "uncommon",
    });
    expect(Object.keys(spec.text.localizations!)).toEqual(["de"]);
    expect(spec.rules.references).toContainEqual({
      source: "project_ruling",
      reference:
        "studio:card:cm-c026:5ea7ddd1383a578a0a4f2d677312d627939b21a229935c5ae62117e5175b6978",
    });
  });
});
