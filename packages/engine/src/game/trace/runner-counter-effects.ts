import type { CardDefinitionId, GameState, LegalAction } from "@netgrid/shared";
import {
  appendPublicCounterMutation,
  publicCounterMutation,
} from "../../mechanics/public-counter-mutations";
import { cardCounter, setCardCounter } from "../state/turn-flags-counters";
import type { RunnerTraceCounterEffectImplementation } from "../../ability-engine/definition-types";
import { CARD_IMPLEMENTATIONS } from "../../card-implementations/registry";

export type RunnerTraceCounterEffect = Readonly<
  RunnerTraceCounterEffectImplementation & {
    sourceDefinitionId: CardDefinitionId;
  }
>;

const effects: readonly RunnerTraceCounterEffect[] = Object.freeze(
  CARD_IMPLEMENTATIONS.flatMap((implementation) =>
    (implementation.runnerCounterEffects ?? []).map((effect) =>
      Object.freeze({
        ...effect,
        sourceDefinitionId: implementation.cardDefinitionId,
      }),
    ),
  ),
);

export function runnerTraceCounterEffectDefinitions(): readonly RunnerTraceCounterEffect[] {
  return effects;
}

export function traceCounterEffectDefinitionFor(
  counterType: unknown,
): RunnerTraceCounterEffect | undefined {
  return effects.find((effect) => effect.counterType === counterType);
}

/** Expire only definitions that explicitly bind their counters to this turn. */
export function expireRunnerCountersAtTurnEnd(
  state: GameState,
  legalAction: LegalAction,
): void {
  for (const effect of effects) {
    if (!effect.expiresAtTurnEnd) continue;
    const before = cardCounter(
      state,
      state.runner.identity,
      effect.counterType,
    );
    if (!before) continue;
    setCardCounter(state, state.runner.identity, effect.counterType, 0);
    const mutation = publicCounterMutation({
      operation: "remove",
      counterType: effect.counterType,
      scope: {
        kind: "public_card",
        side: "runner",
        cardInstanceId: state.runner.identity,
      },
      before,
      after: 0,
    });
    appendPublicCounterMutation(legalAction, mutation);
    const resolved = (legalAction.resolvedEffects ??= []);
    resolved.push({
      effectId: `${effect.counterType}:turn_end_expiry:${resolved.length}`,
      kind: "counter_change",
      reason: "runner_counter_turn_end_expiry",
      visibility: "public",
      sourceDefinitionId: effect.sourceDefinitionId,
      side: "runner",
      counterType: effect.counterType,
      removedCounterAmount: before,
      remainingCounters: 0,
      counterMutation: mutation,
    });
  }
}
