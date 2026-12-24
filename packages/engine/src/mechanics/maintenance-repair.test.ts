import { describe, expect, it } from "vitest";
import type { RepairMaintainedCardsEffectImplementation } from "@netgrid/cards/engine";
import type { GameState } from "@netgrid/shared";
import { applyAction, createGameAfterSetup, getLegalActions } from "../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  endInstalledMaintenance,
  maintenanceRepairSelections,
  quoteMaintenanceRepairTargets,
  resolveMaintenanceRepairSelection,
} from "./maintenance-repair";

const effect = {
  kind: "repair_maintained_cards",
  minTargets: 1,
  maxTargets: 2,
  excludeSource: true,
  payment: {
    kind: "printed_repair_credits",
    reductionPerTarget: 0,
    minimumPerTarget: 0,
    modifiers: "ignore",
  },
  visibility: "public",
} satisfies RepairMaintainedCardsEffectImplementation;
function fixture() {
  let state = createGameAfterSetup({
    seed: "maintenance-repair-core",
    corpDeck: ONR_V1_1_2K_CORP_DECK,
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [
        ...ONR_V1_1_2K_RUNNER_DECK.cards,
        { id: 650, quantity: 1 },
        { id: 651, quantity: 2 },
        { id: 660, quantity: 1 },
      ],
    },
  });
  const apply = (type: string, source?: string) => {
    const action = getLegalActions(state, state.activeSide).find(
      (a) => a.type === type && (source === undefined || a.source === source),
    );
    if (!action) throw Error("native fixture action missing");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: action.side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
  };
  apply("mandatory_draw");
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 30;
  const source = moveRunnerCardToGrip(state, 650),
    first = moveRunnerCardToGrip(state, 651),
    second = moveRunnerCardToGrip(state, 660);
  apply("install_card", source);
  apply("install_card", first);
  apply("install_card", second);
  // Explicit maintained-board precondition; installation/canonical printed prices are real.
  state.cardInstances[first]!.maintenance = true;
  state.cardInstances[second]!.maintenance = true;
  return { state, source, first, second };
}
const quote = (
  f: ReturnType<typeof fixture>,
  ids = [f.first, f.second],
  e: RepairMaintainedCardsEffectImplementation = effect,
) => quoteMaintenanceRepairTargets(f.state, "runner", f.source, e, ids);

describe("shared printed-price maintenance repair owner", () => {
  it("quotes original per-target 3 + 2 credits and stable single/pair choices", () => {
    const f = fixture(),
      q = quote(f)!;
    expect(q.creditCost).toBe(5);
    expect(q.targets.map((t) => [t.cardInstanceId, t.printedCredits, t.payableCredits])).toEqual([
      [f.first, 3, 3],
      [f.second, 2, 2],
    ]);
    const selections = maintenanceRepairSelections(f.state, "runner", f.source, effect);
    expect(selections.map((selection) => ({
      ids: selection.targets.map((t) => t.cardInstanceId).sort(),
      price: selection.creditCost,
    }))).toEqual(expect.arrayContaining([
      { ids: [f.first], price: 3 },
      { ids: [f.second], price: 2 },
      { ids: [f.first, f.second].sort(), price: 5 },
    ]));
    expect(selections).toHaveLength(3);
  });
  it("uses the explicit per-target reduction/floor, with no action per target", () => {
    const f = fixture();
    const e = {
      ...effect,
      maxTargets: 1 as const,
      payment: {
        ...effect.payment,
        reductionPerTarget: 2,
        minimumPerTarget: 1,
      },
    };
    expect(quote(f, [f.first], e)?.creditCost).toBe(1);
    expect(quote(f, [f.second], e)?.creditCost).toBe(1);
    expect(quote(f, [f.first, f.second], e)).toBeUndefined();
  });
  it("allows a zero floor, charges positive excess costs and never refunds credits", () => {
    const f = fixture();
    const e = {
      ...effect,
      maxTargets: 1 as const,
      payment: {
        ...effect.payment,
        reductionPerTarget: 2,
        minimumPerTarget: 0,
      },
    };
    expect(quote(f, [f.first], e)?.creditCost).toBe(1);
    expect(quote(f, [f.second], e)?.creditCost).toBe(0);
    expect(
      quote(f, [f.second], {
        ...e,
        payment: { ...e.payment, reductionPerTarget: 3 },
      })?.creditCost,
    ).toBe(0);
  });
  it("ends both markers after source shutdown without reactivating the source", () => {
    const f = fixture(),
      q = quote(f)!;
    f.state.cardInstances[f.source]!.maintenance = true;
    resolveMaintenanceRepairSelection(f.state, effect, q);
    expect(f.state.cardInstances[f.first]!.maintenance).toBeUndefined();
    expect(f.state.cardInstances[f.second]!.maintenance).toBeUndefined();
    expect(f.state.cardInstances[f.source]!.maintenance).toBe(true);
  });
  it("rejects duplicate, source, foreign and uninstalled targets", () => {
    const f = fixture();
    expect(quote(f, [f.first, f.first])).toBeUndefined();
    expect(quote(f, [f.source])).toBeUndefined();
    expect(quote(f, [f.state.corp.hq[0]!])).toBeUndefined();
    const hand = moveRunnerCardToGrip(f.state, 651);
    f.state.cardInstances[hand]!.maintenance = true;
    expect(quote(f, [hand])).toBeUndefined();
  });
  it("revalidates all targets before ending any marker", () => {
    const f = fixture(),
      q = quote(f)!;
    delete f.state.cardInstances[f.second]!.maintenance;
    expect(() => resolveMaintenanceRepairSelection(f.state, effect, q)).toThrow(
      "maintenance_repair_selection_changed",
    );
    expect(f.state.cardInstances[f.first]!.maintenance).toBe(true);
  });
  it("rejects a forged quote price and a changed definition", () => {
    const f = fixture(),
      q = quote(f)!;
    expect(() =>
      resolveMaintenanceRepairSelection(f.state, effect, {
        ...q,
        creditCost: 0,
      }),
    ).toThrow("maintenance_repair_selection_changed");
    const swapped = structuredClone(q);
    swapped.targets[0]!.payableCredits = 2;
    swapped.targets[1]!.payableCredits = 3;
    expect(swapped.targets.reduce((sum, t) => sum + t.payableCredits, 0)).toBe(q.creditCost);
    expect(() => resolveMaintenanceRepairSelection(f.state, effect, swapped)).toThrow("maintenance_repair_selection_changed");
    expect(f.state.cardInstances[f.first]!.maintenance).toBe(true);
    expect(f.state.cardInstances[f.second]!.maintenance).toBe(true);
    q.targets[0]!.definitionId = 650;
    expect(() => resolveMaintenanceRepairSelection(f.state, effect, q)).toThrow(
      "maintenance_repair_selection_changed",
    );
  });
  it.each(["corp_action.main", "run.encounter"])(
    "does not quote outside own main: %s",
    (timing) => {
      const f = fixture();
      f.state.timingPoint = timing as GameState["timingPoint"];
      expect(quote(f)).toBeUndefined();
    },
  );
  it("normal repair mutation also requires an installed own maintained target", () => {
    const f = fixture();
    expect(() => endInstalledMaintenance(f.state, "corp", f.first)).toThrow();
    endInstalledMaintenance(f.state, "runner", f.first);
    expect(() => endInstalledMaintenance(f.state, "runner", f.first)).toThrow();
  });
});
