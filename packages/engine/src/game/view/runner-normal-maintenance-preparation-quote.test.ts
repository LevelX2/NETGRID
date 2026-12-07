import { afterEach, expect, it, vi } from "vitest";
import { getLegalActions, hashState } from "../../index";
import {
  apply,
  applyChoice,
  moveRunnerCardCopyToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { normalMaintenanceRewardFixture } from "../../test-fixtures/normal-maintenance-reward-fixture";

const parameters = vi.hoisted(() => ({ amount: 2 }));
vi.mock("../../card-implementations/registry", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../card-implementations/registry")
    >();
  return {
    ...actual,
    cardImplementationForDefinitionId: (id: number) => {
      const rule = actual.cardImplementationForDefinitionId(id);
      return id !== 694
        ? rule
        : {
            ...rule!,
            normalMaintenanceReward: {
              ...rule!.normalMaintenanceReward!,
              effect: {
                ...rule!.normalMaintenanceReward!.effect,
                amount: parameters.amount,
              },
            },
          };
    },
  };
});
afterEach(() => {
  parameters.amount = 2;
});

it.each([1, 3, 5])(
  "shares reward amount %s between install quote, real repair and ordinary draw",
  (amount) => {
    parameters.amount = amount;
    const f = normalMaintenanceRewardFixture(0);
    const source = moveRunnerCardCopyToGrip(f.state, 694);
    const hash = hashState(f.state);
    const install = getLegalActions(f.state, "runner").find(
      (a) => a.type === "install_card" && a.source === source,
    )!;
    expect(hashState(f.state)).toBe(hash);
    const quote = install.runnerNormalMaintenancePreparationQuote!;
    expect(quote.complete).toBe(true);
    if (!quote.complete) throw Error("Missing deterministic preparation");
    expect(quote.options[0]).toMatchObject({
      amount,
      draw: { projectedGrossDrawCount: amount, projectedNetHandDelta: amount },
    });
    let state = apply(
      f.state,
      "runner",
      (a) => a.actionId === install.actionId,
    );
    const repair = getLegalActions(state, "runner").find(
      (a) => a.type === "repair_card",
    )!;
    const gripBefore = state.runner.grip.length;
    state = apply(state, "runner", (a) => a.actionId === repair.actionId);
    expect(
      state.pendingChoice!.options.find((o) => o.id === "draw")
        ?.runnerDrawProjection?.projectedNetHandDelta,
    ).toBe(amount);
    state = applyChoice(state, "runner", "draw");
    expect(state.runner.grip.length - gripBefore).toBe(amount);
  },
);
