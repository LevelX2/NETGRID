import type { EventFacts, EventDraft } from "./event-facts";
import { displayServerLabel } from "./locations";
import type { PublicCardPresentationsById } from "../../cards/public-card-presentation";
import { titlesForDefinitionIds } from "./card-titles";
import { numberValue, stringValue } from "./payload";
import { joinChronicleParts, creditText, creditLabel } from "./wording";

export function runnerHardwareDeckReplacementSuffix(
  payload: Record<string, unknown>,
  cardPresentationsById?: PublicCardPresentationsById,
): string {
  if (payload.deckUniqueReplacement !== true) return "";
  const titles = titlesForDefinitionIds(
    stringValue(payload.trashedDeckDefinitionIds),
    cardPresentationsById,
  );
  const target =
    titles.length > 0
      ? joinChronicleParts(titles)
      : "ein älteres Hardware-Deck";
  const verb = titles.length > 1 ? "wurden" : "wurde";
  return `; ${target} ${verb} getrasht, weil nur ein Hardware-Deck installiert sein darf`;
}

export function runnerHardwareDeckReplacementChips(
  payload: Record<string, unknown>,
  cardPresentationsById?: PublicCardPresentationsById,
): string[] {
  if (payload.deckUniqueReplacement !== true) return [];
  const titles = titlesForDefinitionIds(
    stringValue(payload.trashedDeckDefinitionIds),
    cardPresentationsById,
  );
  return [
    "Deck-Einzigartigkeit",
    "Trashen",
    ...(titles.length > 0
      ? [`${titles.length} Deck${titles.length === 1 ? "" : "s"}`]
      : []),
  ];
}

export function installBlockedReasonLabel(
  reason: string | undefined,
): string | undefined {
  if (reason === "insufficient_credits") return "nicht genug Credits";
  if (reason === "unique_already_installed")
    return "Unique bereits installiert";
  return undefined;
}

export function mysteryBoxRevealedStackText(
  revealCount: number | undefined,
): string {
  if (revealCount === 1) return "Die oberste Stack-Karte wurde";
  if (revealCount && revealCount > 1)
    return `Die obersten ${revealCount} Stack-Karten wurden`;
  return "Die gezeigten Stack-Karten wurden";
}

export function mysteryBoxTopChip(revealCount: number | undefined): string {
  return revealCount && revealCount > 0 ? `Top ${revealCount}` : "Top 5";
}

export function applyInstallationDetails(
  facts: EventFacts,
  item: EventDraft,
): void {
  const { payload, titlesForDefinitionIds } = facts;
  const recurringCreditsLoaded = numberValue(payload.recurringCreditsLoaded);
  const installCostPaid = numberValue(payload.installCostPaid);
  const normalCreditsPaid =
    numberValue(payload.runnerInstallNormalCreditsPaid) ?? 0;
  const hostedCreditsPaid =
    numberValue(payload.runnerInstallHostedCreditsPaid) ?? 0;
  const temporaryCreditsPaid =
    numberValue(payload.runnerInstallTemporaryCreditsPaid) ?? 0;
  const paymentSourceTitles = titlesForDefinitionIds(
    stringValue(payload.runnerInstallPaymentSourceDefinitionIds),
  );
  const iceInstallAdditionalCost =
    numberValue(payload.iceInstallAdditionalCost) ?? 0;
  const iceInstallTotalCost = numberValue(payload.iceInstallTotalCost);
  const selectedTargetLabel = stringValue(payload.selectedTargetLabel);
  const selectedTargetServerLabel = displayServerLabel(
    stringValue(payload.selectedTargetServerLabel),
  );
  const selectedTargetIcePosition = numberValue(
    payload.selectedTargetIcePosition,
  );
  if (recurringCreditsLoaded !== undefined && recurringCreditsLoaded > 0) {
    item.description = `${recurringCreditsLoaded} Recurring Credit${recurringCreditsLoaded === 1 ? "" : "s"} wurden auf die Karte gelegt.`;
    item.chips.push(`${recurringCreditsLoaded} Recurring`);
  }
  if (iceInstallAdditionalCost > 0) {
    item.description = `Die Installation enthält ${creditText(iceInstallAdditionalCost)} Zusatzkosten${iceInstallTotalCost !== undefined ? `; Gesamtkosten: ${creditText(iceInstallTotalCost)}` : ""}.`;
    item.chips.push(
      `+${iceInstallAdditionalCost} Installkosten`,
      ...(iceInstallTotalCost !== undefined
        ? [`${iceInstallTotalCost} gesamt`]
        : []),
    );
  }
  if (installCostPaid !== undefined && installCostPaid > 0) {
    const paymentParts = [
      normalCreditsPaid > 0
        ? `${creditText(normalCreditsPaid)} aus dem Creditpool`
        : undefined,
      hostedCreditsPaid > 0
        ? `${creditText(hostedCreditsPaid)} aus Installationsquellen`
        : undefined,
      temporaryCreditsPaid > 0
        ? `${creditText(temporaryCreditsPaid)} temporär`
        : undefined,
    ].filter(Boolean);
    item.description =
      paymentParts.length > 0
        ? `Installationskosten: ${paymentParts.join(", ")}.`
        : `Installationskosten: ${creditText(installCostPaid)}.`;
    item.chips.push(
      `${installCostPaid} ${creditLabel(installCostPaid)} bezahlt`,
      ...(normalCreditsPaid > 0 ? [`${normalCreditsPaid} Pool`] : []),
      ...(hostedCreditsPaid > 0 ? [`${hostedCreditsPaid} Quelle`] : []),
      ...paymentSourceTitles,
    );
  }
  if (
    selectedTargetServerLabel !== undefined ||
    selectedTargetIcePosition !== undefined ||
    selectedTargetLabel !== undefined
  ) {
    const target = [
      selectedTargetLabel ?? "ICE",
      selectedTargetServerLabel,
      selectedTargetIcePosition !== undefined
        ? `ICE ${selectedTargetIcePosition}`
        : undefined,
    ]
      .filter((value): value is string => value !== undefined)
      .join(" – ");
    item.description = `${item.description ? `${item.description} ` : ""}Gewähltes Ziel: ${target}.`;
    item.chips.push(`Ziel: ${target}`);
  }
}
