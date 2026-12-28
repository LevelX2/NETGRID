import { createGameAfterSetup } from "@netgrid/engine";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { currentTurnPlanningInvocationVariants } from "../../plans/corp-turn-planner-shadow";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import {
  applyNativeAuditAction,
  nativeRunnerAuditFrame,
} from "../../test-fixtures/runner-plan-audit.test-support";

it.each([1, 2])(
  "keeps the native Amateur Hack target with %s offered breaker(s)",
  (count) => {
    const breakers = [1178, 1179].slice(0, count);
    const runnerDeck = {
      ...ORIGINALSET_DEFAULT_DECKS.runner,
      cards: [
        ...ORIGINALSET_DEFAULT_DECKS.runner.cards,
        { id: 1195, quantity: 1 },
        ...breakers.map((id) => ({ id, quantity: 1 })),
      ],
    };
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "native-targeted-strength-prep",
        corpDeck: ORIGINALSET_DEFAULT_DECKS.corp,
        runnerDeck,
      }),
    );
    const builder = RealEngineFixtureBuilder.forState(state)
      .withRunnerCredits(5)
      .withRunnerCardInGrip(1195);
    for (const id of breakers) builder.withRunnerProgramInstalled(id);
    const f = nativeRunnerAuditFrame(state, runnerDeck);
    const actions = f.input.legalActions.filter(
      (a) => a.payload?.runnerHackStrengthCounterPlacement === 3,
    );
    expect(actions).toHaveLength(count);
    const stateIdentity = buildPlanningStateIdentity(f.input);
    const invocationKeys = new Set<string>();
    for (const action of actions) {
      const target = action.payload?.targetCardId;
      expect(typeof target).toBe("string");
      const variants = currentTurnPlanningInvocationVariants({
        action,
        candidate: f.actionCandidates.find(
          (c) => c.actionId === action.actionId,
        )!,
        stateIdentity,
        selectedChoices: undefined,
      });
      expect(variants).toHaveLength(1);
      expect(variants[0]?.boundTargets).toContainEqual({
        slotId: "targetCard",
        values: [{ kind: "card", id: target }],
        ordering: "single",
      });
      invocationKeys.add(variants[0]!.invocationKey);
      const after = applyNativeAuditAction(state, action);
      for (const id of state.runner.rig.programs) {
        expect(after.cardInstances[id]?.counters?.hack ?? 0).toBe(
          id === target ? 3 : 0,
        );
      }
    }
    expect(invocationKeys.size).toBe(count);
  },
);
