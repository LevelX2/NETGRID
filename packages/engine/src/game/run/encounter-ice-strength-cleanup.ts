import { finishPaidBreakerCountertraceEncounter } from "./paid-break-countertrace";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PublicCounterMutationScope,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { clearEncounterIceStrengthBonuses } from "../../ability-engine/encounter-ice-strength";
import { installedCorpPosition } from "../../mechanics/installed-corp-position";
import {
  publicCounterMutation,
} from "../../mechanics/public-counter-mutations";

/** Finish the shared rule effects, then report source, expired bonus and actual debt. */
export function cleanupEncounterIceStrength(
  state: GameState,
  action?: LegalAction,
  trashEncounteredCorpIceForCountertrace?: (id: CardInstanceId) => void,
): void {
  const bonuses = state.run?.encounterIceStrengthBonuses ?? [];
  const changes = clearEncounterIceStrengthBonuses(state);
  if (!action) {
    finishPaidBreakerCountertraceEncounter(
      state,
      action,
      trashEncounteredCorpIceForCountertrace,
    );
    return;
  }
  for (const [index, change] of changes.entries()) {
    const scope: PublicCounterMutationScope | undefined =
      isCurrentTemporaryIceEncounter(state, change.targetIceId)
        ? {
            kind: "public_card",
            side: "corp",
            cardInstanceId: change.targetIceId,
          }
        : installedCorpPosition(state, change.targetIceId);
    if (!scope) throw Error("ENCOUNTER_END_ICE_COUNTER_POSITION_MISSING");
    const source = CARD_DEFINITIONS_BY_ID[change.sourceDefinitionId];
    const target =
      CARD_DEFINITIONS_BY_ID[
        state.cardInstances[change.targetIceId]!.definitionId
      ];
    const bonus = bonuses.find(
      (b) =>
        b.sourceCardInstanceId === change.sourceCardInstanceId &&
        b.targetIceId === change.targetIceId,
    );
    if (!source || !target || !bonus)
      throw Error("ENCOUNTER_END_ICE_COUNTER_PUBLIC_BINDING_MISSING");
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      {
        effectId: `encounter-strength-end:${state.run!.runId}:${state.stateVersion}:${index}`,
        kind: "counter_change",
        visibility: "public",
        side: "corp",
        reason: "encounter_strength_expired",
        sourceDefinitionId: source.id,
        sourceTitle: source.title,
        cardDefinitionId: target.id,
        cardTitle: target.title,
        amount: bonus.amount,
        counterMutation: publicCounterMutation({
          operation: "add",
          counterType: change.counterType,
          scope,
          before: change.before,
          after: change.after,
        }),
      },
    ];
  }
  finishPaidBreakerCountertraceEncounter(
    state,
    action,
    trashEncounteredCorpIceForCountertrace,
  );
}
