import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";
import { successfulRunServerId } from "../run/run-server-identities";

type ActiveRun = NonNullable<GameState["run"]>;

export function bindCentralPileShunt(state: GameState, run: ActiveRun, action?: LegalAction): ActiveRun {
  if (run.breach || run.centralPileShunt) return run;
  const success = successfulRunServerId(run);
  for (const id of [...state.runner.rig.hardware].sort()) {
    const card = state.cardInstances[id];
    if (!card || card.zone.side !== "runner" || card.zone.zone !== "rig" ||
        card.controller !== "runner" || !card.faceup || card.maintenance) continue;
    const shunt = engineCardByDefinitionId(card.definitionId)?.engine.runnerCentralPileShunt;
    if (!shunt || shunt.from !== success ||
        (run.accessServerOverride ?? run.attackedServerId) !== shunt.from) continue;
    const next = {
      ...run, centralPileShunt: { ...shunt, sourceDefinitionId: card.definitionId },
    };
    state.run = next;
    if (action) {
      (action.resolvedEffects ??= []).push({
        effectId: `${run.runId}.central_pile_shunt`,
        kind: "counter_change",
        reason: "runner_central_pile_shunt",
        visibility: "public",
        side: "runner",
        sourceDefinitionId: card.definitionId,
        sourceTitle: definitionFor(state, id).title,
        attackedServerId: run.attackedServerId,
        serverId: shunt.from,
        accessServerId: shunt.to,
      });
    }
    return next;
  }
  return run;
}
