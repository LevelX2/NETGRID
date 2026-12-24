import { afterEach, expect, it, vi } from "vitest";
import { getLegalActions, getPlayerView, hashState } from "../../index";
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
      if (id !== 694 || !rule) return rule;
      // Isolate the draw protocol from Back Online's optional run.
      // Its printed followup is exercised in maintenance-window-back-online.
      const { lifecycle: _run, ...base } = rule;
      return {
        ...base,
        normalMaintenanceReward: {
          availability: "runner_installed",
          trigger: "first_own_normal_maintenance_completed",
          optional: true,
          effect: { kind: "draw_cards", amount: parameters.amount },
          visibility: "public",
        },
      } satisfies typeof rule;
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
    const expectedDrawIds = state.runner.stack.slice(0, amount);
    const gripBeforeIds = [...state.runner.grip];
    const pendingCorpView = getPlayerView(state, "corp");
    for (const id of expectedDrawIds)
      expect(JSON.stringify(pendingCorpView)).not.toContain(JSON.stringify(id));
    state = applyChoice(state, "runner", "draw");
    expect(state.runner.grip.length - gripBefore).toBe(amount);
    expect(state.runner.grip.filter((id) => !gripBeforeIds.includes(id)))
      .toEqual(expectedDrawIds);
    const runnerView = getPlayerView(state, "runner");
    const corpView = getPlayerView(state, "corp");
    for (const id of expectedDrawIds) {
      expect(runnerView.own.gripOrHq.find((card) => card.instanceId === id))
        .toMatchObject({ known: true, definitionId: state.cardInstances[id]!.definitionId });
      expect(JSON.stringify(corpView)).not.toContain(JSON.stringify(id));
    }
  },
);
