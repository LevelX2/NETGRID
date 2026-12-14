import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  toPublicEventForSide,
  validateGameState,
} from "../../index";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { quoteAccessTrashCost } from "../../ability-engine/trash-cost-modifiers";
import { snapshotPersistentTrashCostModifiersForSource } from "../../ability-engine/trash-cost-lifecycle";
import { uninstallCorpInstalledCardToHq } from "../../game/state/zone-mutation";
import {
  prepareCentralTax,
  approachAccess,
  accessNext,
  apply,
  SOURCE,
  TARGET,
} from "../../test-fixtures/central-trash-tax";
import type { GameState } from "@netgrid/shared";

const targetBase = CARD_DEFINITIONS_BY_ID[TARGET]!.trashCost!;

const quote = (state: GameState, id: string) => {
  const d = CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!;
  return quoteAccessTrashCost(state, id, d, d.trashCost ?? 0);
};
function replay(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  const r = replayEvents(before, after.eventLog.slice(before.eventLog.length));
  expect(r.ok).toBe(true);
  expect(r.actualFinalStateHash).toBe(hashState(after));
}
describe("stored and installed fort trash-cost modifiers", () => {
  it.each(["hq", "rd"] as const)(
    "protects %s contents and itself, persists through trash, and expires at run end",
    (server) => {
      const f = prepareCentralTax(server);
      let state = f.state;
      const source = f.sources[0]!;
      expect(quote(state, source).totalCost).toBe(4);
      expect(quote(state, f.target).totalCost).toBe(targetBase + 2);
      expect(getPlayerView(state, "runner").opponent).not.toHaveProperty(
        "gripOrHq",
      );
      state = approachAccess(state, server);
      state = accessNext(state, source);
      expect(state.run?.accessedCardId).toBe(source);
      const action = getLegalActions(state, "runner").find(
        (a) => a.type === "trash_accessed_card",
      )!;
      expect(action.costs).toEqual([{ credits: 4 }]);
      const old = structuredClone(state);
      const cash = state.runner.credits;
      state = apply(state, "runner", (a) => a.actionId === action.actionId);
      expect(state.runner.credits).toBe(cash - 4);
      expect(state.run?.trashCostModifierSnapshots).toHaveLength(2);
      expect(quote(state, f.target).totalCost).toBe(targetBase + 2);
      const stale = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: old.stateVersion,
      });
      expect(stale.ok).toBe(false);
      state = accessNext(state);
      expect(state.run?.accessedCardId).toBe(f.target);
      expect(
        getLegalActions(state, "runner").find(
          (a) => a.type === "trash_accessed_card",
        )?.costs,
      ).toEqual([{ credits: targetBase + 2 }]);
      state = apply(state, "runner", (a) => a.type === "decline_trash");
      expect(state.run).toBeUndefined();
      expect(quote(state, f.target).totalCost).toBe(targetBase);
      const events = state.eventLog.map((e) =>
        toPublicEventForSide(e, "runner"),
      );
      expect(JSON.stringify(events)).toContain("runTrashCostPersistedJson");
      expect(JSON.stringify(events)).toContain("runTrashCostExpiredJson");
      state = apply(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === server,
      );
      while (state.timingPoint !== "access.resolve_card") {
        if (
          getLegalActions(state, "corp").some((a) => a.type === "decline_rez")
        )
          state = apply(state, "corp", (a) => a.type === "decline_rez");
        else state = apply(state, "runner", (a) => a.type === "continue_run");
      }
      state = accessNext(state);
      expect(
        getLegalActions(state, "runner").find(
          (a) => a.type === "trash_accessed_card",
        )?.costs,
      ).toEqual([{ credits: targetBase }]);
      state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
      replay(f.initial, state);
    },
  );
  it("adds copies once each and preserves only active surviving contributions after the run", () => {
    const f = prepareCentralTax("hq", { copies: 2 });
    let state = approachAccess(f.state, "hq");
    expect(quote(state, f.target).totalCost).toBe(targetBase + 4);
    expect(quote(state, f.sources[0]!).totalCost).toBe(6);
    state = accessNext(state, f.sources[0]);
    state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
    expect(quote(state, f.target).totalCost).toBe(targetBase + 4);
    while (state.run) {
      if (!state.run.accessedCardId) state = accessNext(state);
      state = apply(state, "runner", (a) => a.type === "decline_trash");
    }
    expect(quote(state, f.target).totalCost).toBe(targetBase + 2);
    replay(f.initial, state);
  });
  it("enforces HQ/R&D installation and never exposes protected stored identities before access", () => {
    const f = prepareCentralTax();
    const actions = getLegalActions(f.initial, "corp").filter(
      (a) => a.type === "install_card" && a.source === f.sources[0],
    );
    expect(actions.map((a) => a.payload?.serverId).sort()).toEqual([
      "hq",
      "rd",
    ]);
    const publicText = JSON.stringify(getPlayerView(f.state, "runner"));
    expect(publicText).not.toContain(f.target);
    expect(publicText).not.toContain("Bandbreitenbörse");
    expect(CARD_DEFINITIONS_BY_ID[SOURCE]).toMatchObject({
      rezCost: 1,
      trashCost: 2,
      subtypes: [],
    });
  });
  it("ignores inactive sources, other forts and non-trash departures; out-of-run trash creates no later contribution", () => {
    const f = prepareCentralTax("hq", { rezzed: false });
    expect(quote(f.state, f.target).totalCost).toBe(targetBase);
    let state = approachAccess(f.state, "hq");
    state = accessNext(state, f.sources[0]);
    state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
    expect(state.run?.trashCostModifierSnapshots).toBeUndefined();
    const active = prepareCentralTax("rd");
    expect(quote(active.state, active.target).totalCost).toBe(targetBase + 2);
    active.state.cardInstances[active.target]!.zone = {
      side: "corp",
      zone: "hq",
    };
    expect(quote(active.state, active.target).totalCost).toBe(targetBase);
    snapshotPersistentTrashCostModifiersForSource(
      active.state,
      active.sources[0]!,
    );
    expect(active.state.run).toBeUndefined();
    uninstallCorpInstalledCardToHq(active.state, active.sources[0]!);
    expect(quote(active.state, active.target).totalCost).toBe(targetBase);
    const departing = prepareCentralTax();
    state = approachAccess(departing.state, "hq");
    uninstallCorpInstalledCardToHq(state, departing.sources[0]!);
    expect(state.run?.trashCostModifierSnapshots).toBeUndefined();
    expect(quote(state, departing.target).totalCost).toBe(targetBase);
  });
});
