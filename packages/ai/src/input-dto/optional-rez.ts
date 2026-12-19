import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import {
  isCardDefinitionId,
  CORP_OPTIONAL_REZ_CHOICE_QUOTE_KIND,
  CORP_OPTIONAL_REZ_CHOICE_QUOTE_SCHEMA_VERSION,
  type CorpOptionalRezChoiceQuote,
  type PlayerView,
  type VisibleCard,
} from "@netgrid/shared";
import {
  isNonEmptyString,
  isNonNegativeSafeInteger,
  sanitizedCardDefinitionIds,
  modifierDefinitionIdListsAreDisjoint,
  isExistingCorpServerId,
} from "./values";

export function sanitizeCorpOptionalRezChoiceQuote(
  value: unknown,
  expected: {
    choiceId: string;
    optionId: string;
    stateVersion: number;
    choiceStateVersion: number;
    actorPrivateCorpChoice: boolean;
    optionValue: unknown;
    optionCard: VisibleCard | undefined;
    ownCredits: number;
    ownAgendaPoints: number;
    ownScoreArea: readonly VisibleCard[];
    servers: readonly PlayerView["servers"][number][];
  },
): CorpOptionalRezChoiceQuote | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const quote = value as Record<string, unknown>;
  const boundServer =
    typeof quote.targetServerId === "string"
      ? expected.servers.find((server) => server.id === quote.targetServerId)
      : undefined;
  const boundServerCard =
    quote.installedZone === "serverIce"
      ? boundServer?.ice.find((card) => card.instanceId === quote.cardId)
      : quote.installedZone === "serverRoot"
        ? visibleInstalledRoot(boundServer).find((card) => card.instanceId === quote.cardId)
        : undefined;
  if (
    quote.schemaVersion !== CORP_OPTIONAL_REZ_CHOICE_QUOTE_SCHEMA_VERSION ||
    !expected.actorPrivateCorpChoice ||
    quote.kind !== CORP_OPTIONAL_REZ_CHOICE_QUOTE_KIND ||
    quote.context !== "hq_to_new_remote_optional_rez" ||
    quote.choiceId !== expected.choiceId ||
    quote.optionId !== expected.optionId ||
    quote.stateVersion !== expected.stateVersion ||
    quote.stateVersion !== expected.choiceStateVersion ||
    !isNonEmptyString(quote.sourceAgendaId) ||
    !isNonEmptyString(quote.cardId) ||
    !isCardDefinitionId(quote.cardDefinitionId) ||
    expected.optionValue !== quote.cardId ||
    expected.optionCard?.known !== true ||
    expected.optionCard.instanceId !== quote.cardId ||
    expected.optionCard.definitionId !== quote.cardDefinitionId ||
    expected.optionCard.rezzed !== false ||
    !expected.ownScoreArea.some(
      (card) =>
        card.known === true &&
        card.type === "agenda" &&
        card.instanceId === quote.sourceAgendaId,
    ) ||
    !isNonEmptyString(quote.targetServerId) ||
    !isExistingCorpServerId(quote.targetServerId) ||
    !boundServer ||
    boundServerCard?.known !== true ||
    boundServerCard.definitionId !== quote.cardDefinitionId ||
    boundServerCard.rezzed !== false ||
    (quote.installedZone !== "serverIce" &&
      quote.installedZone !== "serverRoot") ||
    !isNonNegativeSafeInteger(quote.sequencePosition) ||
    quote.sequencePosition < 1 ||
    (quote.complete !== true && quote.complete !== false)
  )
    return undefined;

  const binding = {
    schemaVersion: CORP_OPTIONAL_REZ_CHOICE_QUOTE_SCHEMA_VERSION,
    kind: CORP_OPTIONAL_REZ_CHOICE_QUOTE_KIND,
    context: "hq_to_new_remote_optional_rez" as const,
    choiceId: quote.choiceId,
    optionId: quote.optionId,
    sourceAgendaId: quote.sourceAgendaId,
    cardId: quote.cardId,
    cardDefinitionId: quote.cardDefinitionId,
    targetServerId: quote.targetServerId,
    installedZone:
      quote.installedZone as CorpOptionalRezChoiceQuote["installedZone"],
    sequencePosition: quote.sequencePosition,
    stateVersion: quote.stateVersion,
  };
  if (quote.complete === false) {
    if (OPTIONAL_REZ_COMPLETE_QUOTE_FIELDS.some((field) => field in quote))
      return undefined;
    return { ...binding, complete: false };
  }

  const cardType = quote.cardType;
  const mandatoryAdditionalCosts = quote.mandatoryAdditionalCosts;
  const reductionSourceDefinitionIds = sanitizedCardDefinitionIds(
    quote.reductionSourceDefinitionIds,
  );
  const increaseSourceDefinitionIds = sanitizedCardDefinitionIds(
    quote.increaseSourceDefinitionIds,
  );
  const optionalModifierIdsValid =
    (quote.reductionSourceDefinitionIds === undefined ||
      reductionSourceDefinitionIds !== undefined) &&
    (quote.increaseSourceDefinitionIds === undefined ||
      increaseSourceDefinitionIds !== undefined) &&
    modifierDefinitionIdListsAreDisjoint(
      reductionSourceDefinitionIds,
      increaseSourceDefinitionIds,
    );
  if (
    (cardType !== "ice" && cardType !== "asset" && cardType !== "upgrade") ||
    (cardType === "ice") !== (quote.installedZone === "serverIce") ||
    !mandatoryAdditionalCosts ||
    typeof mandatoryAdditionalCosts !== "object" ||
    Array.isArray(mandatoryAdditionalCosts) ||
    !isNonNegativeSafeInteger(
      (mandatoryAdditionalCosts as Record<string, unknown>).agendaPoints,
    ) ||
    !isNonNegativeSafeInteger(quote.baseCredits) ||
    !isNonNegativeSafeInteger(quote.finalCredits) ||
    !isNonNegativeSafeInteger(quote.temporaryCreditsAvailable) ||
    !isNonNegativeSafeInteger(quote.temporaryCreditsApplied) ||
    !isNonNegativeSafeInteger(quote.regularCreditsAvailable) ||
    !isNonNegativeSafeInteger(quote.regularCreditsRequired) ||
    typeof quote.creditPayable !== "boolean" ||
    typeof quote.additionalCostsPayable !== "boolean" ||
    typeof quote.affordable !== "boolean" ||
    typeof quote.mandatoryContinuationComplete !== "boolean" ||
    typeof quote.rezAndMandatoryContinuationExecutable !== "boolean" ||
    (quote.rezAndMandatoryContinuationExecutable &&
      !quote.mandatoryContinuationComplete) ||
    !optionalModifierIdsValid ||
    quote.temporaryCreditsApplied !==
      Math.min(quote.temporaryCreditsAvailable, quote.finalCredits) ||
    quote.regularCreditsRequired !==
      quote.finalCredits - quote.temporaryCreditsApplied ||
    quote.creditPayable !==
      quote.regularCreditsAvailable >= quote.regularCreditsRequired ||
    quote.regularCreditsAvailable !== expected.ownCredits ||
    quote.additionalCostsPayable !==
      expected.ownAgendaPoints >=
        (mandatoryAdditionalCosts as { agendaPoints: number }).agendaPoints ||
    quote.affordable !== (quote.creditPayable && quote.additionalCostsPayable)
  )
    return undefined;

  return {
    ...binding,
    complete: true,
    cardType,
    baseCredits: quote.baseCredits,
    finalCredits: quote.finalCredits,
    mandatoryAdditionalCosts: {
      agendaPoints: (mandatoryAdditionalCosts as { agendaPoints: number })
        .agendaPoints,
    },
    ...(reductionSourceDefinitionIds ? { reductionSourceDefinitionIds } : {}),
    ...(increaseSourceDefinitionIds ? { increaseSourceDefinitionIds } : {}),
    temporaryCreditsAvailable: quote.temporaryCreditsAvailable,
    temporaryCreditsApplied: quote.temporaryCreditsApplied,
    regularCreditsAvailable: quote.regularCreditsAvailable,
    regularCreditsRequired: quote.regularCreditsRequired,
    creditPayable: quote.creditPayable,
    additionalCostsPayable: quote.additionalCostsPayable,
    affordable: quote.affordable,
    mandatoryContinuationComplete: quote.mandatoryContinuationComplete,
    rezAndMandatoryContinuationExecutable:
      quote.rezAndMandatoryContinuationExecutable,
  };
}

const OPTIONAL_REZ_COMPLETE_QUOTE_FIELDS = [
  "cardType",
  "baseCredits",
  "finalCredits",
  "mandatoryAdditionalCosts",
  "reductionSourceDefinitionIds",
  "increaseSourceDefinitionIds",
  "temporaryCreditsAvailable",
  "temporaryCreditsApplied",
  "regularCreditsAvailable",
  "regularCreditsRequired",
  "creditPayable",
  "additionalCostsPayable",
  "affordable",
  "mandatoryContinuationComplete",
  "rezAndMandatoryContinuationExecutable",
] as const;
