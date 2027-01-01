import { isCorpRootZone } from "../../mechanics/corp-root-zone";
import type { ExecutionFrame, LegalAction } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import type { PendingChoiceResolutionHost } from "../choices/pending-choice-resolution-host";

/** The Corp owns this effect even when the last answer came from the Runner. */
export function finishDamageSourceTrash(
  host: Pick<PendingChoiceResolutionHost, "state" | "lifecycle">,
  action: LegalAction,
  frame: Extract<ExecutionFrame, { kind: "trash_damage_source" }>,
) {
  const { state } = host;
  const { sourceCardId, sourceDefinitionId } = frame;
  const definition = CARD_DEFINITIONS_BY_ID[sourceDefinitionId];
  const source = state.cardInstances[sourceCardId];
  if (!definition || !source || source.definitionId !== sourceDefinitionId)
    throw Error("damage_trash_source_unbound");
  // A departed installation must never redirect the trash to another copy.
  if (!isCorpRootZone(source.zone)) return;
  host.lifecycle.trashCorpInstalledCardToArchives(
    state,
    sourceCardId,
    action,
    undefined,
    "corp_rule",
  );
  (action.resolvedEffects ??= []).push({
    effectId: `${frame.damageId}.trash_source`,
    kind: "trash_source",
    side: "corp",
    amount: 1,
    visibility: "public",
    sourceDefinitionId,
    sourceTitle: definition.title,
  });
}
