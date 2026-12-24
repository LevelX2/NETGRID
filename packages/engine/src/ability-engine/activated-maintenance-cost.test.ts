import { describe, expect, it, vi } from "vitest";
import type { GameState, LegalAction } from "@netgrid/shared";
import type { ActivatedCardAbilityImplementation } from "./definition-types";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
vi.mock("../card-implementations/registry", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../card-implementations/registry")>();
  return {
    ...actual,
    cardImplementationForDefinitionId: (id: number) =>
      id === 357
        ? {
            ...actual.cardImplementationForDefinitionId(id),
            maintenance: {
              repair: {
                actions: 1,
                credits: 3,
                timing: "owner_main_outside_run" as const,
              },
            },
          }
        : actual.cardImplementationForDefinitionId(id),
  };
});
import { createGameAfterSetup } from "../index";
import {
  apply,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
} from "../test-fixtures/mechanic-smoke-fixtures";
import { spendClicks, spendCredits } from "../game/state/economy-mutation";
import {
  activatedAbilityLegalActionCosts,
  canPayActivatedCardImplementationCosts,
  payActivatedCardImplementationCosts,
  validateActivatedAbilityCosts,
} from "./card-implementation-runtime-activated-costs";

const ability: ActivatedCardAbilityImplementation = {
  kind: "activated",
  timing: "runner_main",
  costs: [
    { kind: "action", amount: 1 },
    { kind: "credit", amount: 2 },
    { kind: "enter_maintenance", amount: 1 },
  ],
  effects: [
    {
      kind: "gain_credits",
      recipient: "controller",
      amount: 4,
      visibility: "public",
    },
  ],
};
function fixture() {
  let state = createGameAfterSetup({
    seed: "activated-maintenance-cost",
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
  const action = {
    source,
    side: "runner",
    costs: activatedAbilityLegalActionCosts(ability, source),
  } as LegalAction;
  const deps = {
    spendClick: (s: GameState, side: "runner" | "corp") =>
      spendClicks(s, side, 1),
    spendCredits,
  } as CardImplementationRuntimeDependencies;
  return { state, source, action, deps };
}
describe("generic activated source maintenance cost", () => {
  it("quotes and validates one exact source alongside the complete ordinary costs", () => {
    const { state, source, action } = fixture();
    expect(action.costs).toEqual([
      { clicks: 1, credits: 2 },
      { maintenanceSourceCardId: source },
    ]);
    expect(
      canPayActivatedCardImplementationCosts(state, "runner", source, ability),
    ).toBe(true);
    expect(() => validateActivatedAbilityCosts(ability, action)).not.toThrow();
    const other = Object.values(state.cardInstances).find(
      (card) => card.definitionId === state.cardInstances[source]!.definitionId && card.instanceId !== source,
    )!;
    expect(other).toBeDefined();
    const before = structuredClone(state);
    action.costs[1]!.maintenanceSourceCardId = other.instanceId;
    expect(() => validateActivatedAbilityCosts(ability, action)).toThrow();
    expect(state).toEqual(before);
    expect(state.cardInstances[source]!.maintenance).toBeUndefined();
  });
  it("pays the entire cost before any income or strong effect executes", () => {
    const { state, source, action, deps } = fixture();
    const before = {
      credits: state.runner.credits,
      clicks: state.runner.clicks,
    };
    const payload = payActivatedCardImplementationCosts(
      deps,
      state,
      action,
      "runner",
      source,
      ability,
    );
    expect(state.runner.credits).toBe(before.credits - 2);
    expect(state.runner.clicks).toBe(before.clicks - 1);
    expect(state.cardInstances[source]!.maintenance).toBe(true);
    expect(payload.maintenanceSourceCardId).toBe(source);
  });
  it.each([
    "already maintained",
    "not installed",
    "wrong side",
    "no clicks",
    "no credits",
  ])("rejects %s before any partial cost or state mutation", (kind) => {
    const { state, source, action, deps } = fixture();
    if (kind === "already maintained")
      state.cardInstances[source]!.maintenance = true;
    if (kind === "not installed") {
      state.runner.rig.hardware = state.runner.rig.hardware.filter(
        (id) => id !== source,
      );
      state.runner.grip.push(source);
      state.cardInstances[source]!.zone = { side: "runner", zone: "grip" };
    }
    if (kind === "no clicks") state.runner.clicks = 0;
    if (kind === "no credits") state.runner.credits = 1;
    const side = kind === "wrong side" ? "corp" : "runner";
    const before = structuredClone(state);
    expect(
      canPayActivatedCardImplementationCosts(state, side, source, ability),
    ).toBe(false);
    expect(() =>
      payActivatedCardImplementationCosts(
        deps,
        state,
        action,
        side,
        source,
        ability,
      ),
    ).toThrow("maintenance_activation_cost_not_payable");
    expect(state).toEqual(before);
  });
  it("does not accept an absent, repeated or non-unit shutdown source", () => {
    expect(() => activatedAbilityLegalActionCosts(ability)).toThrow();
    expect(() =>
      activatedAbilityLegalActionCosts(
        {
          ...ability,
          costs: [...ability.costs, { kind: "enter_maintenance", amount: 1 }],
        },
        "source",
      ),
    ).toThrow();
    expect(() =>
      activatedAbilityLegalActionCosts(
        {
          ...ability,
          costs: [{ kind: "enter_maintenance", amount: 2 } as any],
        },
        "source",
      ),
    ).toThrow();
  });
});
