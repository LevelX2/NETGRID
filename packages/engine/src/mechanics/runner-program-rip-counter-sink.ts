import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { CardInstanceId, CounterType, GameState } from "@netgrid/shared";
import { cardCounter } from "../game/state/turn-flags-counters";
import { faceupRunnerControlledProgramIds } from "./runner-program-targets";

export function activeRunnerProgramRipCounterSink(
  state: GameState,
  source: CardInstanceId,
) {
  const instance = state.cardInstances[source];
  if (
    !instance ||
    instance.maintenance ||
    !faceupRunnerControlledProgramIds(state).includes(source)
  )
    return undefined;
  return engineCardByDefinitionId(instance.definitionId)?.engine
    .runnerProgramRipCounterSink;
}

/** One replacement per placement: installation order binds equivalent mandatory sinks. */
export function installedRunnerProgramCounterRecipient(
  state: GameState,
  target: CardInstanceId,
  counterType: CounterType,
  delta: number,
): CardInstanceId {
  if (
    counterType !== "rip" ||
    delta <= 0 ||
    !faceupRunnerControlledProgramIds(state).includes(target)
  )
    return target;
  return (
    state.runner.rig.programs.find((id) =>
      activeRunnerProgramRipCounterSink(state, id),
    ) ?? target
  );
}

export function ripCounterSinkRunEndThreshold(
  state: GameState,
  source: CardInstanceId,
): number | undefined {
  const sink = activeRunnerProgramRipCounterSink(state, source);
  if (!sink) return undefined;
  const amount = cardCounter(state, source, "rip");
  return amount >= sink.trashThreshold ? amount : undefined;
}
