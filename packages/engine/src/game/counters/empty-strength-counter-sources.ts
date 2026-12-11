import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { strengthTransferRule } from "../../ability-engine/strength-transfer-rule";
import { isInstalledCorpIce } from "../../mechanics/maintenance-state";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";

/** State condition after full effects (in particular, after on_rez loading).
 * The injected lifecycle is the ordinary unconditional zone-transition owner. */
export function trashEmptyStrengthCounterSources(
  state: GameState,
  action: LegalAction,
  trash: (id: CardInstanceId) => void,
  leaveEncounter: (id: CardInstanceId) => void,
) {
  for (const id of Object.keys(state.cardInstances).sort()) {
    const card = state.cardInstances[id]!;
    if (
      card.maintenance ||
      card.controller !== "corp" ||
      (!(card.rezzed && isInstalledCorpIce(state, id)) &&
        !isCurrentTemporaryIceEncounter(state, id))
    )
      continue;
    const rule = strengthTransferRule(card.definitionId);
    if (!rule || (card.counters?.[rule.counterType] ?? 0) !== 0) continue;
    if (state.run?.encounteredIceId === id) leaveEncounter(id);
    if (state.cardInstances[id]!.zone.zone !== "archives") trash(id);
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      {
        effectId: `empty_strength_counter.${id}.${action.resolvedEffects?.length ?? 0}`,
        kind: "trash_card",
        visibility: "public",
        side: "corp",
        sourceDefinitionId: card.definitionId,
        sourceTitle: CARD_DEFINITIONS_BY_ID[card.definitionId]!.title,
        cardDefinitionId: card.definitionId,
        cardTitle: CARD_DEFINITIONS_BY_ID[card.definitionId]!.title,
        reason: "empty_strength_counter_unpreventable",
      },
    ];
    action.payload = {
      ...action.payload,
      strengthCounterSelfTrashed: true,
      strengthCounterTrashDefinitionId: card.definitionId,
    };
  }
}
