import { afterEach, expect, it, vi } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import * as capabilities from "./card-capability-binding";
import type { ActivatedCardAbilityImplementation } from "./definition-types";
import {
  apply,
  toRunnerTurnFromCorpMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import { addIncomeFixtureGripCard } from "../test-fixtures/rip-runner-income";

afterEach(() => vi.restoreAllMocks());

/** Keep the native installed source and capability binding; vary its effect contract. */
function activatedFormula(includeUnquotedEffect: boolean) {
  const project = (
    ability: ActivatedCardAbilityImplementation,
  ): ActivatedCardAbilityImplementation => ({
    ...ability,
    costs: [
      { kind: "action", amount: 1 },
      { kind: "credit", amount: 1 },
    ],
    effects: [
      {
        kind: "gain_credits",
        recipient: "controller",
        amount: 2,
        condition: {
          kind: "controller_credits_at_most",
          maximumCredits: 2,
          amountIfMet: 6,
        },
        visibility: "public",
      },
      ...(includeUnquotedEffect
        ? [
            {
              kind: "gain_actions",
              recipient: "runner",
              amount: 1,
              visibility: "public",
            } as const,
          ]
        : []),
    ],
  });
  const variants = capabilities.activatedAbilityBindingsForDefinition;
  vi.spyOn(
    capabilities,
    "activatedAbilityBindingsForDefinition",
  ).mockImplementation((definition, sources) =>
    variants(definition, sources).map((binding) =>
      definition.id === 366 && binding.capabilityKey === "store_credits"
        ? { ...binding, ability: project(binding.ability) }
        : binding,
    ),
  );
  const bound = capabilities.activatedAbilityBindingForLegalAction;
  vi.spyOn(
    capabilities,
    "activatedAbilityBindingForLegalAction",
  ).mockImplementation((definition, action, sources) => {
    const binding = bound(definition, action, sources);
    return definition.id === 366 && binding.capabilityKey === "store_credits"
      ? { ...binding, ability: project(binding.ability) }
      : binding;
  });
}

it.each([false, true])(
  "quotes an activated formula after native payment and preserves an unknown suffix (unquoted=%s)",
  (includeUnquotedEffect) => {
    activatedFormula(includeUnquotedEffect);
    let state = createGameAfterSetup({ seed: "current-credit-activated" });
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state = toRunnerTurnFromCorpMain(state);
    state.runner.credits = 20;
    const source = addIncomeFixtureGripCard(
      state,
      366,
      "current-credit-source",
    );
    state = apply(
      state,
      "runner",
      (action) => action.type === "install_card" && action.source === source,
    );
    state.runner.credits = 3;
    const initial = structuredClone(state);
    const offered = getLegalActions(state, "runner").find(
      (action) =>
        action.source === source &&
        action.payload?.cardImplementationAbilityKey === "store_credits",
    )!;
    expect(offered).toBeDefined();
    expect(offered.costs).toEqual([{ clicks: 1, credits: 1 }]);
    if (includeUnquotedEffect) {
      expect(offered.runnerDrawTaxQuote).toMatchObject({
        complete: false,
        reason: "unsupported_effect_sequence",
      });
      expect(offered.payload).not.toHaveProperty("gainCreditsAmount");
    } else {
      expect(offered.runnerDrawTaxQuote).toMatchObject({
        complete: true,
        projectedCreditsGained: 6,
        creditsAfterResourceEffectsAndTaxes: 8,
      });
      expect(offered.payload?.gainCreditsAmount).toBe(6);
    }
    const after = apply(
      state,
      "runner",
      (action) => action.actionId === offered.actionId,
    );
    expect(after.runner.credits).toBe(8);
    expect(after.runner.clicks).toBe(
      initial.runner.clicks - 1 + Number(includeUnquotedEffect),
    );
    expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      initial,
      after.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  },
);
