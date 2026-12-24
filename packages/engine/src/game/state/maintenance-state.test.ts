import { describe, expect, it, vi } from "vitest";
import type { GameState } from "@netgrid/shared";
vi.mock("../../card-implementations/registry", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../card-implementations/registry")
    >();
  return {
    ...actual,
    cardImplementationForDefinitionId: (id: number) => {
      const implementation = actual.cardImplementationForDefinitionId(id);
      if (id !== 357) return implementation;
      return {
        ...implementation,
        maintenance: {
          repair: {
            actions: 1,
            credits: 1,
            timing: "owner_main_outside_run" as const,
          },
        },
        modifiers: [
          ...(implementation?.modifiers ?? []),
          {
            kind: "hand_size" as const,
            operation: "increase" as const,
            amount: 1,
            activeWhile: "installed" as const,
            sourceZone: "runner_installed" as const,
            side: "runner" as const,
            visibility: "public" as const,
          },
        ],
      };
    },
  };
});
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  cleanupUninstalledMaintenance,
  isInstalledRunnerCard,
  payMaintenanceEntryCost,
} from "./maintenance-state";
import {
  maxHandSize,
  runnerMemoryLimit,
} from "../../ability-engine/effective-values";
import { maintenanceRepairActions } from "../access/maintenance-access-protection";
import { validateCardPlacement } from "../state-validation/board-invariants";

function fixture() {
  let state = createGameAfterSetup({
    seed: "runner-maintenance-core",
    corpDeck: ONR_V1_1_2K_CORP_DECK,
    runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 20;
  const source = moveRunnerCardToGrip(state, 357);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === source,
  );
  return { state, source };
}
function marked() {
  const f = fixture();
  payMaintenanceEntryCost(f.state, f.source);
  return f;
}
function placementErrors(state: GameState) {
  const errors: string[] = [];
  validateCardPlacement(errors, state);
  return errors;
}

describe("shared Runner maintenance state and repair", () => {
  it("uses the same public state, disables passive hand/MU text and retains installation", () => {
    const { state, source } = fixture();
    const before = {
      hand: maxHandSize(state, "runner"),
      mu: runnerMemoryLimit(state),
    };
    payMaintenanceEntryCost(state, source);
    expect(isInstalledRunnerCard(state, source)).toBe(true);
    expect(maxHandSize(state, "runner")).toBe(before.hand - 1);
    expect(runnerMemoryLimit(state)).toBe(before.mu - 1);
    expect(state.cardInstances[source]!.rezzed).toBe(true);
    expect(
      getPlayerView(state, "runner").own.rig?.find(
        (c) => c.instanceId === source,
      )?.maintenance,
    ).toBe(true);
    expect(placementErrors(state)).toEqual([]);
  });
  it("charges a normal Runner action and credit, restores passives, and replays", () => {
    const { state, source } = marked();
    const initial = structuredClone(state);
    const repaired = apply(
      state,
      "runner",
      (a) => a.type === "repair_card" && a.source === source,
    );
    expect(repaired.runner.clicks).toBe(state.runner.clicks - 1);
    expect(repaired.runner.credits).toBe(state.runner.credits - 1);
    expect(repaired.cardInstances[source]!.maintenance).toBeUndefined();
    expect(maxHandSize(repaired, "runner")).toBe(
      maxHandSize(state, "runner") + 1,
    );
    expect(runnerMemoryLimit(repaired)).toBe(runnerMemoryLimit(state) + 1);
    expect(isInstalledRunnerCard(repaired, source)).toBe(true);
    const replay = replayEvents(
      initial,
      repaired.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(repaired));
  });
  it.each(["credit", "action", "wrong_phase", "wrong_side"])(
    "does not offer repair without %s prerequisites",
    (kind) => {
      const { state } = marked();
      if (kind === "credit") state.runner.credits = 0;
      if (kind === "action") state.runner.clicks = 0;
      if (kind === "wrong_phase")
        state.timingPoint = "runner_discard.select_cards";
      if (kind === "wrong_side") state.activeSide = "corp";
      expect(maintenanceRepairActions(state)).toEqual([]);
    },
  );
  it("revalidates the current money and state version without spending anything", () => {
    const { state } = marked();
    const action = maintenanceRepairActions(state)[0]!;
    state.runner.credits = 0;
    const beforeUnfunded = structuredClone(state);
    const result = applyAction(state, {
      matchId: state.matchId,
      actionId: action.actionId,
      side: "runner",
      clientKnownStateVersion: state.stateVersion,
    });
    expect(result.ok).toBe(false);
    expect(result.state.runner.clicks).toBe(state.runner.clicks);
    expect(result.state).toEqual(beforeUnfunded);
    expect(state).toEqual(beforeUnfunded);
    state.runner.credits = 3;
    const beforeStale = structuredClone(state);
    const stale = applyAction(state, {
      matchId: state.matchId,
      actionId: action.actionId,
      side: "runner",
      clientKnownStateVersion: state.stateVersion - 1,
    });
    expect(stale.ok).toBe(false);
    expect(stale.state).toEqual(beforeStale);
    expect(state).toEqual(beforeStale);
  });
  it("cannot pay twice and does not offer a repair for an operational source", () => {
    const { state, source } = fixture();
    expect(maintenanceRepairActions(state)).toEqual([]);
    payMaintenanceEntryCost(state, source);
    expect(() => payMaintenanceEntryCost(state, source)).toThrow(
      "maintenance_cost_source_unavailable",
    );
  });
  it("preserves maintenance while installed and clears it on leaving the rig", () => {
    const { state, source } = marked();
    cleanupUninstalledMaintenance(state);
    expect(state.cardInstances[source]!.maintenance).toBe(true);
    state.runner.rig.hardware = state.runner.rig.hardware.filter(
      (id) => id !== source,
    );
    state.runner.heap.push(source);
    state.cardInstances[source]!.zone = { side: "runner", zone: "heap" };
    cleanupUninstalledMaintenance(state);
    expect(state.cardInstances[source]!.maintenance).toBeUndefined();
  });
  it("rejects foreign ownership and a zone-only fake installation", () => {
    const { state, source } = fixture();
    state.cardInstances[source]!.owner = "corp";
    expect(() => payMaintenanceEntryCost(state, source)).toThrow();
    state.cardInstances[source]!.owner = "runner";
    state.runner.rig.hardware = [];
    expect(() => payMaintenanceEntryCost(state, source)).toThrow();
  });
});
