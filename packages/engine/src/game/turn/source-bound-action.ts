import type {
  CardDefinitionId,
  CardInstanceId,
  LegalAction,
} from "@netgrid/shared";

/** The variant of an offer that spends an extra action granted by one card. */
export function bindActionToGrant(
  offer: LegalAction,
  grant: {
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
  },
  label: string,
): LegalAction {
  return {
    ...offer,
    actionId: `${offer.actionId}.source_bound_action.${grant.sourceCardInstanceId}`,
    label,
    payload: {
      ...(offer.payload ?? {}),
      sourceBoundActionGrantCardId: grant.sourceCardInstanceId,
      sourceBoundActionGrantDefinitionId: grant.sourceDefinitionId,
    },
  };
}

/**
 * Finds the rebuilt offer behind an action. An action that spends a granted
 * extra action matches the same offer in its granted variant.
 */
export function findRebuiltOffer(
  offers: readonly LegalAction[],
  action: LegalAction,
): LegalAction | undefined {
  const cardId = action.payload?.sourceBoundActionGrantCardId;
  const definitionId = action.payload?.sourceBoundActionGrantDefinitionId;
  if (typeof cardId !== "string" || typeof definitionId !== "number")
    return offers.find((offer) => offer.actionId === action.actionId);
  const grant = {
    sourceCardInstanceId: cardId,
    sourceDefinitionId: definitionId,
  };
  return offers
    .map((offer) => bindActionToGrant(offer, grant, action.label))
    .find((offer) => offer.actionId === action.actionId);
}
