import type {
  VisibleChoiceRequest,
  ChoiceOption,
  CorpArchivesRootInstallQuote,
  LegalAction,
} from "@netgrid/shared";

function validCreditOutcome(
  value: CorpArchivesRootInstallQuote["normalRezCreditOutcome"],
  rezCredits: number,
): boolean {
  return (
    value === undefined ||
    ((value.resolution === "guaranteed" ||
      value.resolution === "runner_interruptible") &&
      Number.isSafeInteger(value.grossCreditGain) &&
      value.grossCreditGain > 0 &&
      Number.isSafeInteger(value.netCreditGain) &&
      value.netCreditGain === value.grossCreditGain - rezCredits)
  );
}

export function sanitizeCorpArchivesRootInstallQuote(
  action: LegalAction,
): CorpArchivesRootInstallQuote | undefined {
  const q = action.corpArchivesRootInstallQuote;
  const rez = q?.normalRezCostQuote;
  return q?.schemaVersion === "corp-archives-root-install-v1" &&
    action.side === "corp" &&
    action.type === "activated_card_ability" &&
    q.actionId === action.actionId &&
    q.sourceCardInstanceId === action.source &&
    q.sourceCardInstanceId === action.abilityRef?.sourceCardInstanceId &&
    q.sourceCapabilityKey === action.payload?.cardImplementationAbilityKey &&
    q.expiresAtStateVersion === action.expiresAtStateVersion &&
    q.targetCardInstanceId === action.payload?.targetCardId &&
    q.targetServerId === action.payload?.serverId &&
    Number.isSafeInteger(q.targetDefinitionId) &&
    q.targetDefinitionId > 0 &&
    Number.isSafeInteger(q.normalInstallCredits) &&
    q.normalInstallCredits >= 0 &&
    typeof q.mandatoryRezOnInstall === "boolean" &&
    rez?.context === "post_install" &&
    rez.cardId === q.targetCardInstanceId &&
    rez.targetServerId === q.targetServerId &&
    rez.expiresAtStateVersion === q.expiresAtStateVersion &&
    (rez.complete === false ||
      (rez.complete === true &&
        rez.costKind === "fixed" &&
        Number.isSafeInteger(rez.finalCredits) &&
        rez.finalCredits >= 0 &&
        Number.isSafeInteger(rez.mandatoryAdditionalCosts.agendaPoints) &&
        rez.mandatoryAdditionalCosts.agendaPoints >= 0)) &&
    (q.normalRezCreditOutcome === undefined ||
      (rez.complete &&
        validCreditOutcome(q.normalRezCreditOutcome, rez.finalCredits)))
    ? { ...q }
    : undefined;
}

export function sanitizeCorpArchivesRootRezQuote(
  option: ChoiceOption,
  stateVersion: number,
): ChoiceOption["corpArchivesRootRezQuote"] {
  const q = option.corpArchivesRootRezQuote;
  return option.id === "rez" &&
    q &&
    q.expiresAtStateVersion === stateVersion &&
    typeof q.targetCardId === "string" &&
    q.targetCardId.length > 0 &&
    Number.isSafeInteger(q.targetDefinitionId) &&
    q.targetDefinitionId > 0 &&
    (q.targetServerId === "hq" ||
      q.targetServerId === "rd" ||
      /^r[1-9]\d*$/.test(q.targetServerId)) &&
    Number.isSafeInteger(q.regularCreditsAvailable) &&
    q.regularCreditsAvailable >= 0 &&
    q.costs.length === 1 &&
    Object.keys(q.costs[0]!).every((key) => key === "credits") &&
    Number.isSafeInteger(q.costs[0]?.credits) &&
    q.costs[0]!.credits! >= 0 &&
    Object.values(q.costPayload).every(
      (value) =>
        typeof value === "string" ||
        typeof value === "boolean" ||
        (typeof value === "number" && Number.isFinite(value)),
    ) &&
    validCreditOutcome(q.creditOutcome, q.costs[0]!.credits!)
    ? structuredClone(q)
    : undefined;
}

export function isCorpArchivesRootContinuation(
  value: NonNullable<VisibleChoiceRequest["continuation"]>,
  sourceId: string | undefined,
  definitionId: number | undefined,
): boolean {
  return (
    value.family === "corp_archives_root_install_rez" &&
    value.sourceCardInstanceId === sourceId &&
    value.sourceCardDefinitionId === definitionId &&
    typeof value.sourceCapabilityKey === "string" &&
    value.sourceCapabilityKey.length > 0 &&
    typeof value.targetCardInstanceId === "string" &&
    value.targetCardInstanceId.length > 0 &&
    Number.isSafeInteger(value.targetCardDefinitionId) &&
    value.targetCardDefinitionId > 0 &&
    (value.targetServerId === "hq" ||
      value.targetServerId === "rd" ||
      /^r[1-9]\d*$/.test(value.targetServerId))
  );
}
