import { describe, expect, it } from "vitest";
import { dreffVortexFixture, progressDreffVortex } from "../../test-fixtures/dreff-vortex";
import { prepareClassicDeflectorRedirect } from "../../game/run/encounter-printed-nontrace-effects";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import type { LegalAction } from "@netgrid/shared";
import { RandomPurposeCode, type GameState } from "@netgrid/shared";
import { resolveEncounterRolledIceSubtype } from "../../game/run/encounter-rolled-ice-subtype";
import {
  applyAction,
  CARD_DEFINITIONS_BY_ID,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
  onrV1Game,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
  setCorpRunBudgetForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";

const MARIONETTE = 87;
const returnCases = [
  [76, "pay", 0],
  [MARIONETTE, "pay", 0],
  [101, "pay", 0],
  [77, "decline", 1],
  [95, "decline", 1],
  [100, "decline", 1],
] as const;

function setup(definitionId = MARIONETTE) {
  const state = toRunnerTurn(onrV1Game(`dreff-return-${definitionId}`));
  state.corp.credits = 20;
  state.runner.credits = 20;
  addRezzedCorpRootForTest(state, 570, "r1", "dreff");
  const iceId = addCorpCardToHqForTest(state, definitionId, "temporary");
  const secretId = addCorpCardToHqForTest(state, 435, "secret");
  return { state, iceId, secretId };
}

function encounter(state: GameState, iceId: string) {
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  const option = state.pendingChoice!.options.find((o) => o.value === iceId)!;
  return applyChoice(state, "corp", option.id);
}

function assertReplay(initial: GameState, state: GameState) {
  expect(validateGameState(state)).toMatchObject({ ok: true });
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
}

describe("Dr. Dreff temporary ICE pass lifecycle", () => {
  it("rolls Hecate once for a real unrezzed Dr. Dreff encounter", () => {
    const { state, iceId } = setup(1020);
    const rolled = encounter(state, iceId);
    expect(rolled.run?.encounteredIceId).toBe(iceId);
    expect(rolled.cardInstances[iceId]!.rezzed).toBe(false);
    expect(rolled.randomCounter).toBe(state.randomCounter + 1);
    const draw = rolled.randomDrawRecords!.at(-1)!;
    expect(draw.purpose).toEqual([
      RandomPurposeCode.IceEncounterDie, 1020, rolled.run!.runId, iceId,
    ]);
    const subtype = ["sentry", "wall", "code_gate"][Math.floor(draw.value * 3)];
    expect(rolled.cardInstances[iceId]!.encounterRolledIceSubtype).toBe(subtype);
    for (const side of ["runner", "corp"] as const) {
      expect(getPlayerView(rolled, side).run?.encounteredIce?.subtypes).toContain(subtype);
    }
    const unbound = structuredClone(rolled);
    delete unbound.run!.delayedSuccessfulRun;
    expect(() => resolveEncounterRolledIceSubtype(
      unbound, iceId, CARD_DEFINITIONS_BY_ID[1020]!, () => {
        throw Error("unexpected roll");
      },
    )).toThrow("ice_encounter_subtype_roll_unbound");
    const done = apply(rolled, "runner", (a) => a.type === "continue_run");
    expect(done.randomCounter).toBe(rolled.randomCounter);
    expect(done.cardInstances[iceId]!.encounterRolledIceSubtype).toBeUndefined();
    expect(done.corp.archives.filter((id) => id === iceId)).toHaveLength(1);
    assertReplay(state, done);
  });

  it("returns Marionette before trash through real breaks, hides other HQ ICE and permits reuse", () => {
    const setupState = setup();
    let { state } = setupState;
    const { iceId, secretId } = setupState;
    addInstalledRunnerProgramForTest(state, 252, "breaker");
    const initial = structuredClone(state);
    for (let run = 0; run < 2; run++) {
      state = encounter(state, iceId);
      expect(state.cardInstances[iceId]).toMatchObject({
        rezzed: false,
        zone: { zone: "set_aside" },
      });
      for (const index of [0, 1])
        state = apply(
          state,
          "runner",
          (a) =>
            a.type === "break_subroutine" &&
            a.payload?.subroutineIndex === index,
        );
      state = apply(state, "runner", (a) => a.type === "continue_run");
      expect(state.run?.corpPostPassIceReturnToHq?.passedIceId).toBe(iceId);
      expect(state.run?.successful).toBe(false);
      expect(state.corp.archives).not.toContain(iceId);
      const actions = getLegalActions(state, "corp");
      expect(
        actions.every(
          (a) => a.payload?.postPassIceTrashedUnlessReturned === true,
        ),
      ).toBe(true);
      const returnAction = actions.find(
        (a) => a.payload?.decision === "return_to_hq",
      )!;
      expect(returnAction).toBeDefined();
      expect(getLegalActions(state, "runner")).toEqual([]);
      for (const [side, version] of [
        ["runner", state.stateVersion],
        ["corp", state.stateVersion - 1],
      ] as const) {
        expect(
          applyAction(state, {
            matchId: state.matchId,
            side,
            actionId: returnAction.actionId,
            clientKnownStateVersion: version,
            idempotencyKey: `invalid-${run}-${side}`,
          }).ok,
        ).toBe(false);
      }
      state = apply(state, "corp", (a) => a.actionId === returnAction.actionId);
      expect(state.corp.hq.filter((id) => id === iceId)).toHaveLength(1);
      expect(state.specialZones?.setAside).not.toContain(iceId);
      expect(state.corp.archives).not.toContain(iceId);
      expect(state.cardInstances[iceId]).toMatchObject({
        faceup: false,
        rezzed: false,
        zone: { side: "corp", zone: "hq" },
      });
      expect(state.run?.delayedSuccessfulRun).toBeUndefined();
      const event = state.eventLog.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        returnedToHq: true,
        returnedCardDefinitionId: MARIONETTE,
        sourceDefinitionId: MARIONETTE,
      });
      for (const serialized of [
        JSON.stringify(event.publicPayload),
        JSON.stringify(getPlayerView(state, "runner")),
      ]) {
        expect(serialized).not.toContain(secretId);
        expect(serialized).not.toContain(435);
        expect(serialized).not.toContain(iceId);
      }
      state = apply(state, "runner", (a) => a.type === "continue_run");
      expect(state.run).toMatchObject({ successful: true, phase: "access" });
      // Leave the access window without trashing Dreff, then run the same fort again.
      state = apply(state, "runner", (a) => a.type === "access_card");
      state = apply(state, "runner", (a) => a.type === "decline_trash");
      expect(state.run).toBeUndefined();
    }
    expect(state.corp.credits).toBe(initial.corp.credits - 2);
    assertReplay(initial, state);
  });

  it.each(returnCases)(
    "returns temporary %s under its declared pass mode",
    (definitionId, alternative, gain) => {
      let { state, iceId } = setup(definitionId);
      state = encounter(state, iceId);
      state.run!.brokenSubroutineIndexes = CARD_DEFINITIONS_BY_ID[
        definitionId
      ]!.subroutines!.map((_, i) => i);
      const initial = structuredClone(state);
      state = apply(state, "runner", (a) => a.type === "continue_run");
      expect(
        getLegalActions(state, "corp")
          .map((a) => a.payload?.decision)
          .sort(),
      ).toEqual([alternative, "return_to_hq"].sort());
      expect(
        getLegalActions(state, "corp").every(
          (a) => a.payload?.postPassIceTrashedUnlessReturned === true,
        ),
      ).toBe(true);
      state = apply(
        state,
        "corp",
        (a) => a.payload?.decision === "return_to_hq",
      );
      expect(state.corp.hq).toContain(iceId);
      expect(state.corp.archives).not.toContain(iceId);
      expect(state.corp.credits).toBe(initial.corp.credits + gain);
      expect(state.run?.delayedSuccessfulRun).toBeUndefined();
      assertReplay(initial, state);
    },
  );

  it.each(returnCases)(
    "trashes temporary %s after choosing %s",
    (definitionId, alternative) => {
      let { state, iceId } = setup(definitionId);
      state = encounter(state, iceId);
      state.run!.brokenSubroutineIndexes = CARD_DEFINITIONS_BY_ID[
        definitionId
      ]!.subroutines!.map((_, i) => i);
      const initial = structuredClone(state);
      state = apply(state, "runner", (a) => a.type === "continue_run");
      state = apply(state, "corp", (a) => a.payload?.decision === alternative);
      expect(state.corp.archives.filter((id) => id === iceId)).toHaveLength(1);
      expect(state.corp.hq).not.toContain(iceId);
      expect(state.specialZones?.setAside).not.toContain(iceId);
      expect(state.corp.credits).toBe(
        initial.corp.credits - (alternative === "pay" ? 1 : 0),
      );
      expect(state.run?.delayedSuccessfulRun).toBeUndefined();
      assertReplay(initial, state);
    },
  );

  it.each([true, false])(
    "binds Marionette payments to the available run budget (restricted %s)",
    (restricted) => {
      const { state, iceId } = setup();
      const initial = encounter(state, iceId);
      initial.run!.brokenSubroutineIndexes = [0, 1];
      setCorpRunBudgetForTest(initial, restricted ? "install_rez" : "run", 1);
      const passed = apply(initial, "runner", (a) => a.type === "continue_run");
      const decisions = getLegalActions(passed, "corp").map(
        (a) => a.payload?.decision,
      );
      expect(decisions).toEqual(
        restricted ? ["return_to_hq"] : ["pay", "return_to_hq"],
      );
      const done = apply(
        passed,
        "corp",
        (a) => a.payload?.decision === (restricted ? "return_to_hq" : "pay"),
      );
      expect(done.corp.credits).toBe(restricted ? 1 : 0);
      if (restricted)
        expect(done.corpTemporaryInstallRezCredits?.remaining).toBe(1);
      else expect(done.run?.corpRunTemporaryCredits?.remaining).toBe(0);
      assertReplay(initial, done);
    },
  );

  it("offers only return when the Corp cannot pay Marionette's pass cost", () => {
    let { state, iceId } = setup();
    state.corp.credits = 1;
    state = encounter(state, iceId);
    state.run!.brokenSubroutineIndexes = [0, 1];
    const initial = structuredClone(state);
    state = apply(state, "runner", (a) => a.type === "continue_run");
    expect(
      getLegalActions(state, "corp").map((a) => a.payload?.decision),
    ).toEqual(["return_to_hq"]);
    state = apply(state, "corp", (a) => a.payload?.decision === "return_to_hq");
    expect(state.corp.credits).toBe(0);
    assertReplay(initial, state);
  });

  it("trashes Marionette without a return window when its end-run subroutine resolves", () => {
    let { state, iceId } = setup();
    state = encounter(state, iceId);
    state.run!.brokenSubroutineIndexes = [0];
    const initial = structuredClone(state);
    state = apply(state, "runner", (a) => a.type === "continue_run");
    expect(state.run).toBeUndefined();
    expect(state.corp.archives.filter((id) => id === iceId)).toHaveLength(1);
    expect(state.corp.hq).not.toContain(iceId);
    assertReplay(initial, state);
  });
});

describe("Dreff Vortex redirect ends only the old temporary encounter", () => {
  it("does not trash a removed temporary card again on redirect", () => {
    const f = dreffVortexFixture("r1");
    // Isolated zone departure countercase: no second native offer is
    // claimed while the Corp's Vortex choice is open.
    const state = structuredClone(f.opened);
    removeFromAllZones(state, f.temporary);
    state.corp.hq.push(f.temporary);
    Object.assign(state.cardInstances[f.temporary]!, {
      zone: { side: "corp", zone: "hq" }, faceup: false, rezzed: false,
    });
    const action = { payload: {} } as LegalAction;
    prepareClassicDeflectorRedirect(state, "r2", action);
    expect(state.run?.delayedSuccessfulRun).toBeUndefined();
    expect(state.corp.hq.filter(id => id === f.temporary)).toHaveLength(1);
    expect(state.corp.archives).not.toContain(f.temporary);
    expect(action.payload?.temporaryEncounterTrashed).not.toBe(true);
    expect(state.run?.lastIcePassage).toEqual(f.passage);
  });
  it.each(["r1", "r3"] as const)("returns to %s with the physical passage preserved", (destination) => {
    const f = dreffVortexFixture(destination);
    expect(f.passage).toMatchObject({ iceId: f.inner, innermostServerId: "r1", kind: "encounter" });
    expect(f.encounter.run?.encounteredIceId).toBe(f.temporary);
    expect(f.opened.run?.delayedSuccessfulRun?.temporaryIceId).toBe(f.temporary);
    expect(f.opened.corp.credits).toBe(30);
    expect(f.opened.run?.lastIcePassage).toEqual(f.passage);
    const before = hashState(f.opened);
    const quoteBefore = hashState(f.encounter);
    expect(getPlayerView(f.encounter, "runner").run?.classicDeflectionQuote?.destinations.some(d => d.serverId === "r2")).toBe(true);
    expect(hashState(f.encounter)).toBe(quoteBefore);
    const choice = f.opened.pendingChoice!;
    const legal = getLegalActions(f.opened, "corp").find(a => a.type === "resolve_choice")!;
    const invalid = applyAction(f.opened, {
      matchId: f.opened.matchId, side: "corp", actionId: legal.actionId,
      clientKnownStateVersion: f.opened.stateVersion,
      selectedChoices: { choiceId: choice.choiceId, selectedOptionIds: ["server_r99"] },
    });
    expect(invalid.ok).toBe(false);
    expect(hashState(invalid.state)).toBe(before);
    let state = applyChoice(f.opened, "corp", "server_r2");
    expect(state.run?.encounteredIceId).toBe(f.intermediate);
    expect(state.run?.delayedSuccessfulRun).toBeUndefined();
    expect(state.specialZones?.setAside ?? []).not.toContain(f.temporary);
    expect(state.corp.archives.filter(id => id === f.temporary)).toHaveLength(1);
    expect(state.cardInstances[f.temporary]?.zone).toEqual({ side: "corp", zone: "archives" });
    expect(state.run?.lastIcePassage).toEqual(f.passage);
    expect(state.run?.encounterPassageContext?.previousPassage).toEqual(f.passage);
    expect(state.run?.successful).not.toBe(true);
    const redirected = state.eventLog.at(-1)!;
    expect(redirected.publicPayload).toMatchObject({
      deflectedRun: true, paidCredits: 2, temporaryEncounterTrashed: true,
      temporaryIceDefinitionId: 19,
    });
    expect(redirected.publicPayload.successfulRunFinalizedAfterIntervention).not.toBe(true);
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(state, side);
      expect(view.run?.encounteredIce?.definitionId).toBe(19);
      const event = view.publicEvents.find(e => e.eventId === redirected.eventId)!;
      expect(event.publicPayload).toMatchObject({
        deflectedRun: true, paidCredits: 2, temporaryEncounterTrashed: true, temporaryIceDefinitionId: 19,
      });
      if (side === "runner") expect(JSON.stringify(view)).not.toContain(f.secret);
    }
    state = apply(state, "runner", a => a.type === "continue_run");
    state = applyChoice(state, "corp", "server_" + destination);
    expect(state.run?.encounteredIceId).toBe(f.targetIce);
    expect(state.run?.lastIcePassage).toEqual(f.passage);
    expect(state.run?.encounterPassageContext?.previousPassage).toEqual(f.passage);
    expect(state.run?.delayedSuccessfulRun).toBeUndefined();
    expect(state.eventLog.at(-1)?.publicPayload.temporaryEncounterTrashed).not.toBe(true);
    state = apply(state, "runner", a => a.type === "continue_run");
    state = applyChoice(state, "corp", "decline");
    for (let i = 0; i < 4 && state.run?.lastIcePassage?.passageNumber === f.passage.passageNumber; i++)
      state = progressDreffVortex(state);
    expect(state.run?.lastIcePassage).toMatchObject({
      iceId: f.targetIce, innermostServerId: destination,
      passageNumber: f.passage.passageNumber + 1, kind: "encounter",
    });
    for (let i = 0; i < 4 && state.run?.phase !== "access"; i++)
      state = progressDreffVortex(state);
    expect(state.run).toMatchObject({ attackedServerId: destination, successful: true, phase: "access" });
    state = apply(state, "runner", a => a.type === "access_card");
    expect(state.run?.accessedCardId).toBe(f.targetRoot);
    state = apply(state, "runner", a => a.type === "decline_trash");
    expect(state.run).toBeUndefined();
    expect(state.runnerTurnFlags?.lastSuccessfulRunServerId).toBe(destination);
    expect(state.corp.credits).toBe(26);
    expect(state.runner.credits).toBe(f.initial.runner.credits);
    expect(state.corp.archives.filter(id => id === f.temporary)).toHaveLength(1);
    expect(state.eventLog.slice(f.initial.eventLog.length).filter(e => e.publicPayload.temporaryEncounterTrashed === true)).toHaveLength(1);
    expect(state.randomCounter).toBe(f.initial.randomCounter);
    assertReplay(f.initial, state);
  });
});
