import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { CardDefinitionId } from "@netgrid/shared";

export function installedArchivesRecoveryUtility(id: CardDefinitionId) {
  const card = engineCardByDefinitionId(id);
  const rule = card?.engine.corpUtility;
  if (
    rule?.kind !== "corp_archives_to_hq" ||
    (!rule.activatedRecovery && !rule.installedIceTrashProtection)
  )
    return;
  if (
    card?.side !== "corp" ||
    !["asset", "upgrade"].includes(card.cardType) ||
    !rule.filter ||
    !["ice", "upgrade"].includes(rule.filter.cardType) ||
    (rule.installedIceTrashProtection && rule.filter.cardType !== "ice") ||
    rule.maxSelections !== 1 ||
    !rule.revealToRunner ||
    [
      rule.activatedRecovery?.actions,
      rule.activatedRecovery?.credits,
      rule.installedIceTrashProtection?.credits,
    ].some((n) => n !== undefined && (!Number.isSafeInteger(n) || n < 0))
  )
    throw Error("installed_ice_protection_contract_invalid");
  return rule;
}
