import { corpStartCreditProfile } from "@netgrid/cards/engine";
import type { CorpStartIncomeQuote, GameState } from "@netgrid/shared";
import { lifecycleForDefinition } from "../../ability-engine/card-capability-binding";
import { sourceFortHadNoSuccessfulRunLastRunnerTurn } from "../../mechanics/runner-turn-run-history";
import { definitionFor } from "../state/card-server-lookup";

export function corpStartIncomeQuote(
  state: GameState,
  id: string,
): CorpStartIncomeQuote | undefined {
  const instance = state.cardInstances[id],
    zone = instance?.zone;
  if (
    instance?.controller !== "corp" ||
    zone?.side !== "corp" ||
    zone.zone !== "serverRoot"
  )
    return;
  const lifecycle = lifecycleForDefinition(definitionFor(state, id));
  const profile = corpStartCreditProfile(lifecycle ? { lifecycle } : {});
  if (!profile?.some((p) => p.condition !== "always")) return;
  const baseCreditsDue = profile.reduce(
    (n, p) =>
      n +
      (p.condition === "always" ||
      sourceFortHadNoSuccessfulRunLastRunnerTurn(state, id)
        ? p.credits
        : 0),
    0,
  );
  return {
    schemaVersion: 1,
    scope: "previous_completed_runner_turn_before_gain_modifiers",
    stateVersion: state.stateVersion,
    sourceCardInstanceId: id,
    sourceDefinitionId: instance.definitionId,
    sourceServerId: zone.serverId,
    baseCreditsDue,
  };
}
