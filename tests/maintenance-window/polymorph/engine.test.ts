import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
} from "../../../packages/engine/src/index";
import {
  breakCurrentSubroutine,
  encounterIce,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  encounterResolutionHost,
  passedIceFollowupMarkersForCurrentIce,
  resolvePostEncounterNetDamage,
} from "../../../packages/engine/src/game/run/encounter-resolution";
import {
  encounterSpecialWindowHost,
  resolveFullyBrokenPassedIceDerez,
} from "../../../packages/engine/src/game/run/encounter-special-windows";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r32_polymorph.card-spec";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import { apply, assertReplay, offer } from "../repair-reactive-group/fixture";

const POLYMORPH = 686;
function fixture(iceDefinitionId = 446) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "polymorph-native",
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [
          ...DEMO_DECKS.demo_runner_001.cards.filter(
            (c) => ![POLYMORPH, 631, 35].includes(c.id),
          ),
          { id: POLYMORPH, quantity: 2 },
          { id: 631, quantity: 1 },
          { id: 35, quantity: 1 },
        ],
      },
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards.filter(
            (c) => c.id !== iceDefinitionId,
          ),
          { id: iceDefinitionId, quantity: 2 },
        ],
      },
    }),
  );
  state.runner.credits = 50;
  state.corp.credits = 50;
  state.runner.clicks = 8; // Bounded setup budget before the replay snapshot.
  const ice = putCorpIceOnServer(state, "hq", iceDefinitionId);
  let source = "";
  for (const definition of [631, 35, POLYMORPH]) {
    const id = moveRunnerCardToGrip(state, definition);
    const credits = state.runner.credits;
    const clicks = state.runner.clicks;
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
    if (definition === POLYMORPH) {
      source = id;
      expect(state.runner.credits).toBe(credits - 3);
      expect(state.runner.clicks).toBe(clicks - 1);
    }
  }
  return { state, source, ice, iceDefinitionId };
}
function sabotage(state: GameState, source: string) {
  return getLegalActions(state, "runner").find(
    (a) =>
      a.type === "trigger_ability" &&
      a.source === source &&
      a.payload?.runnerUtilityAbility === "derez_fully_broken_passed_ice",
  );
}
function pass(state: GameState) {
  return apply(
    state,
    offer(state, "runner", (a) => a.type === "continue_run"),
  );
}
function fullyBroken(f: ReturnType<typeof fixture>) {
  let state = encounterIce(f.state, "hq", f.iceDefinitionId);
  expect(sabotage(state, f.source)).toBeUndefined();
  state = breakCurrentSubroutine(state, 631, 0);
  state = breakCurrentSubroutine(state, 35, 1);
  expect(sabotage(state, f.source)).toBeUndefined();
  return pass(state);
}

describe("Polymorph through normal CardSpec discovery and engine actions", () => {
  it("binds the approved DE/EN card, printing, source and maintenance price", () => {
    expect(cardSpec.identity.cardDefinitionId).toBe(POLYMORPH);
    expect(cardSpec.printings[0]).toMatchObject({
      printingId: "maintenance_window_mw-r32",
      rarity: "uncommon",
    });
    expect(cardSpec.rules.references[0]!.reference).toBe(
      "studio:card:mw-r32:5817bb57cc3a4e27a9d08516e16b49110b62ba8faf1cb4c46514221e4a4edf16",
    );
    expect(cardSpec.text.localizations.de.title).toBe("Polymorph");
    expect(cardSpec.engine.maintenance.repair).toEqual({
      actions: 1,
      credits: 1,
      timing: "owner_main_outside_run",
    });
    expect("unique" in cardSpec.engine).toBe(false);
  });

  it("accepts breaks by two programs, pays credits and maintenance, continues to access, then repairs", () => {
    const f = fixture();
    const before = structuredClone(f.state);
    let state = fullyBroken(f);
    const action = sabotage(state, f.source)!;
    expect(action).toBeDefined();
    expect(action.payload?.targetIceId).toBe(f.ice);
    expect(action.costs).toEqual([
      { credits: 2 },
      { maintenanceSourceCardId: f.source },
    ]);
    const credits = state.runner.credits;
    const memory = state.runner.memoryUsed;
    const runId = state.run!.runId;
    state = apply(state, action);
    expect(state.runner.credits).toBe(credits - 2);
    expect(state.cardInstances[f.source]!.maintenance).toBe(true);
    expect(state.runner.rig.programs).toContain(f.source);
    expect(state.runner.memoryUsed).toBe(memory);
    expect(state.cardInstances[f.ice]!.rezzed).toBe(false);
    expect(state.cardInstances[f.ice]!.maintenance).toBeUndefined();
    expect(state.run?.runId).toBe(runId);
    expect(sabotage(state, f.source)).toBeUndefined();
    expect(
      getLegalActions(state, "runner").some((a) => a.type === "repair_card"),
    ).toBe(false);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      derezzedCount: 1,
      paidCredits: 2,
    });
    expect(JSON.stringify(state.eventLog.at(-1)?.publicPayload)).not.toMatch(
      /"cardInstances"|"privatePayload"|"grip"|"stack"|"hq"\s*:|"rd"\s*:/,
    );
    for (let n = 0; state.run && n < 20; n++) {
      const actions = getLegalActions(state, state.activeSide);
      const next = [
        "decline_rez",
        "continue_run",
        "access_card",
        "steal_agenda",
        "decline_trash",
      ]
        .map((type) => actions.find((a) => a.type === type))
        .find(Boolean);
      if (!next) throw Error("Missing normal run continuation");
      state = apply(state, next);
    }
    expect(state.run).toBeUndefined();
    expect(state.cardInstances[f.source]!.maintenance).toBe(true);
    const repair = offer(
      state,
      "runner",
      (a) => a.type === "repair_card" && a.source === f.source,
    );
    expect(repair.costs).toEqual([{ clicks: 1, credits: 1 }]);
    const repairCredits = state.runner.credits;
    const repairClicks = state.runner.clicks;
    state = apply(state, repair);
    expect(state.runner.credits).toBe(repairCredits - 1);
    expect(state.runner.clicks).toBe(repairClicks - 1);
    expect(state.cardInstances[f.source]!.maintenance).toBeUndefined();
    assertReplay(before, state);
  });

  it("rejects unfunded, inactive, wrong-side, stale, changed-target and closed-window actions without partial payment", () => {
    const f = fixture();
    const state = fullyBroken(f);
    const action = sabotage(state, f.source)!;
    for (const change of [
      (s: GameState) => {
        s.runner.credits = 1;
      },
      (s: GameState) => {
        s.cardInstances[f.source]!.maintenance = true;
      },
      (s: GameState) => {
        s.cardInstances[f.ice]!.rezzed = false;
      },
      (s: GameState) => {
        delete s.run!.fullyBrokenPassedIcePendingId;
      },
    ]) {
      const changed = structuredClone(state);
      change(changed);
      const hash = hashState(changed);
      expect(sabotage(changed, f.source)).toBeUndefined();
      expect(
        applyAction(changed, {
          matchId: changed.matchId,
          side: "runner",
          actionId: action.actionId,
          clientKnownStateVersion: changed.stateVersion,
        }).ok,
      ).toBe(false);
      expect(hashState(changed)).toBe(hash);
    }
    for (const side of ["corp", "runner"] as const) {
      expect(
        applyAction(state, {
          matchId: state.matchId,
          side,
          actionId: action.actionId,
          clientKnownStateVersion:
            side === "runner" ? state.stateVersion - 1 : state.stateVersion,
        }).ok,
      ).toBe(false);
    }
    const before = hashState(state);
    expect(() =>
      resolveFullyBrokenPassedIceDerez(encounterSpecialWindowHost(state), {
        ...action,
        payload: { ...action.payload, targetIceId: f.source },
      }),
    ).toThrow();
    expect(hashState(state)).toBe(before);
    const closed = pass(state);
    expect(sabotage(closed, f.source)).toBeUndefined();
    const aborted = apply(
      state,
      offer(state, "runner", (a) => a.type === "jack_out"),
    );
    expect(aborted.run).toBeUndefined();
    expect(sabotage(aborted, f.source)).toBeUndefined();
  });

  it("does not qualify a partial break or an unrezzed pass", () => {
    const f = fixture();
    let state = encounterIce(f.state, "hq", f.iceDefinitionId);
    state = breakCurrentSubroutine(state, 631, 0); // Resolve the remaining no-break marker.
    state = pass(state);
    expect(state.run?.phase).toBe("movement");
    expect(sabotage(state, f.source)).toBeUndefined();
    const unrez = fixture();
    state = apply(
      unrez.state,
      offer(
        unrez.state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "decline_rez"),
    );
    expect(sabotage(state, unrez.source)).toBeUndefined();
  });

  it.each(["empty", "partial", "bypass"] as const)(
    "does not reuse historical full-break evidence for a new %s encounter",
    (mode) => {
      const f = fixture();
      const state = encounterIce(f.state, "hq", f.iceDefinitionId);
      const run = state.run!;
      run.fullyBrokenIceIds = [f.ice];
      run.fullyBrokenPassedIcePendingId = f.ice;
      run.brokenSubroutineIndexes = mode === "partial" ? [0] : [];
      if (mode === "bypass") delete run.encounteredIceId;
      resolvePostEncounterNetDamage(encounterResolutionHost(state), {
        subroutines:
          mode === "empty"
            ? []
            : [
                { id: "first", type: "end_the_run" },
                { id: "second", type: "end_the_run" },
              ],
        damageSummaries: [],
        createDamageImminentEvent: () => {
          throw Error("Unexpected damage");
        },
        openDamageResolutionWindow: () => false,
        resolveDamageImminentEvent: () => {
          throw Error("Unexpected damage");
        },
        setDamagePayload: () => {
          throw Error("Unexpected damage");
        },
      });
      expect(run.fullyBrokenPassedIcePendingId).toBeUndefined();
      expect(
        passedIceFollowupMarkersForCurrentIce(encounterResolutionHost(state))
          .fullyBrokenPassedIcePendingId,
      ).toBeUndefined();
      expect(run.fullyBrokenIceIds).toEqual([f.ice]); // Historical virus facts remain independent.
    },
  );
});
