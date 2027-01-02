import {
  isCardDefinitionId,
  readCorpArchivesRecoveryLocal,
  readPublicChroniclePart,
  readRevealedSearchInstallReceipt,
  readStackInspectionReceipt,
  type CardDefinitionId,
  type PublicGameEvent,
  type Side,
} from "@netgrid/shared";
import { cardDefinitionIdsFromCsv } from "../cards/card-definition-id";

type Reveal = {
  sourceDefinitionId: CardDefinitionId;
  definitionIds: CardDefinitionId[];
};

// Use recipient-visible results only. A search offer, a private inspection
// and a later installation can all name cards without revealing them here.
export function opponentCardReveal(
  event: PublicGameEvent,
  viewer: Side,
): Reveal | null {
  const p = event.publicPayload;
  if (viewer === "runner") {
    if (p.corpArchivesRecoveryReveal === true) {
      const result = readCorpArchivesRecoveryLocal(event);
      if (result?.phase === "completed" && result.revealedDefinitionIds?.length)
        return {
          sourceDefinitionId: result.sourceDefinitionId,
          definitionIds: result.revealedDefinitionIds,
        };
    }
    if (p.scoredAgendaHostedOperationStage === "stored") {
      const sourceDefinitionId = p.scoredAgendaHostedOperationHostDefinitionId;
      const definitionIds = cardDefinitionIdsFromCsv(
        p.scoredAgendaHostedOperationDefinitionIds,
      );
      if (
        isCardDefinitionId(sourceDefinitionId) &&
        definitionIds.length &&
        definitionIds.length === p.scoredAgendaHostedOperationCount
      )
        return { sourceDefinitionId, definitionIds };
    }
    // Only the transition that actually reveals the replacement carries
    // both fields. A resumed completion can repeat the replacement ID.
    if (
      p.hiddenZoneAction === "upgrade_exchange" &&
      p.publicRevealKind === "reveal" &&
      (p.upgradeExchangeStatus === "installed" ||
        p.upgradeExchangeStatus === "complete") &&
      isCardDefinitionId(p.upgradeExchangeSourceDefinitionId) &&
      isCardDefinitionId(p.upgradeExchangeReplacementDefinitionId) &&
      p.publicRevealDefinitionIds ===
        String(p.upgradeExchangeReplacementDefinitionId)
    )
      return {
        sourceDefinitionId: p.upgradeExchangeSourceDefinitionId,
        definitionIds: [p.upgradeExchangeReplacementDefinitionId],
      };
    return null;
  }

  if (
    p.gripHardwareRevealStatus === "shown" &&
    isCardDefinitionId(p.gripHardwareRevealSourceDefinitionId) &&
    isCardDefinitionId(p.publicRevealDefinitionId)
  )
    return {
      sourceDefinitionId: p.gripHardwareRevealSourceDefinitionId,
      definitionIds: [p.publicRevealDefinitionId],
    };

  // Viacox can be resolved on the other player's turn-ending action.
  // Only the player projection contains the card selected by the roll.
  const forced = p.resolvedEffects?.filter((effect) =>
    isCardDefinitionId(effect.knownForcedGripCardDefinitionId),
  );
  if (forced?.length && isCardDefinitionId(forced[0]?.sourceDefinitionId))
    return {
      sourceDefinitionId: forced[0].sourceDefinitionId,
      definitionIds: forced.map(
        (effect) => effect.knownForcedGripCardDefinitionId!,
      ),
    };

  if (p.publicRevealKind !== "reveal") return null;
  for (const candidate of p.chronicleParts ?? []) {
    const part = readPublicChroniclePart(candidate);
    if (!part || !isCardDefinitionId(part.sourceDefinitionId)) continue;
    if (
      part.receipt.kind === "revealedSearchInstall" &&
      p.hiddenZoneAction === "p3_37_search_stack_to_grip" &&
      part.step === 1
    ) {
      const search = readRevealedSearchInstallReceipt(event, part);
      if (search?.foundDefinitionIds.length)
        return {
          sourceDefinitionId: search.sourceDefinitionId,
          definitionIds: search.foundDefinitionIds,
        };
    }
    if (part.receipt.kind === "stackInspection") {
      const inspection = readStackInspectionReceipt(event, part);
      if (
        inspection?.phase === "selected" &&
        inspection.foundDefinitionIds.length
      )
        return {
          sourceDefinitionId: part.sourceDefinitionId,
          definitionIds: inspection.foundDefinitionIds,
        };
    }
  }
  return null;
}
