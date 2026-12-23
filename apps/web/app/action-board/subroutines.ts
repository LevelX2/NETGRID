import type { LegalAction } from "../../lib/presented-player-view";
import { normalizeVisibleTerms } from "./terminology";
import type { VisibleCard } from "@netgrid/shared";
import type { PublicCardPresentationsById } from "../public-card-presentation";
import { cardRulesText } from "../../i18n/card-rule-translations";
import type { AppLocale } from "../../i18n/locale";
import { primitiveSubroutineTooltip } from "../../i18n/subroutine-tooltips";
import { printedSubroutineTexts } from "./subroutine-text";

export function signedPumpStrengthAmount(action: LegalAction): string {
  const amount = pumpBreakerStrengthAmount(action);
  return `${amount >= 0 ? "+" : "−"}${Math.abs(amount)}`;
}

export function pumpBreakerActionLabel(action: LegalAction): string {
  const breakerName =
    breakerNameFromActionLabel(action.label, "pumpen") ??
    breakerNameFromActionLabel(action.label, "stärke \\+\\d+");
  return breakerName
    ? `Stärke ${signedPumpStrengthAmount(action)} (${normalizeVisibleTerms(breakerName)})`
    : `Stärke ${signedPumpStrengthAmount(action)}`;
}

export function pumpBreakerStrengthAmount(action: LegalAction): number {
  for (const value of [
    action.payload?.pumpStrengthAmount,
    action.payload?.pumpAmount,
  ]) {
    if (typeof value === "number" && Number.isInteger(value) && value !== 0) {
      return value;
    }
  }
  const labelAmount = /stärke\s*\+\s*(\d+)/i.exec(action.label)?.[1];
  return labelAmount !== undefined ? Number(labelAmount) : 1;
}

export function breakSubroutineActionLabel(action: LegalAction): string {
  const base = breakSubroutineTargetLabel(action);
  const breakerName =
    breakerNameFromActionLabel(action.label, "subroutine \\d+ brechen") ??
    breakerNameFromActionLabel(action.label, "\\d+ subroutinen brechen") ??
    breakerNameFromActionLabel(action.label, "subroutine brechen");
  return breakerName ? `${base} (${normalizeVisibleTerms(breakerName)})` : base;
}

export function breakSubroutineTargetLabel(action: LegalAction): string {
  const selectedIndexes = selectedSubroutineIndexes(action);
  if (selectedIndexes.length === 1) {
    return `Subroutine ${selectedIndexes[0]! + 1} brechen`;
  }
  if (selectedIndexes.length > 1) {
    return `Subroutinen ${formatSubroutineNumbers(selectedIndexes)} brechen`;
  }
  return "Subroutine brechen";
}

export function selectedSubroutineIndexes(action: LegalAction): number[] {
  if (action.subroutineIndexes?.length) return action.subroutineIndexes.slice();
  const rawIndex = action.payload?.subroutineIndex;
  return typeof rawIndex === "number" &&
    Number.isFinite(rawIndex) &&
    rawIndex >= 0
    ? [Math.floor(rawIndex)]
    : [];
}

export function breakSubroutineActionTooltip(
  action: LegalAction,
  encounteredIce: VisibleCard | null,
  locale: AppLocale = "de",
  presentations: PublicCardPresentationsById = {},
): string | null {
  if (
    action.type !== "break_subroutine" ||
    !encounteredIce?.known ||
    encounteredIce.type !== "ice" ||
    action.payload?.iceId !== encounteredIce.instanceId
  ) {
    return null;
  }

  const indexes = selectedSubroutineIndexes(action);
  if (
    indexes.length === 0 ||
    new Set(indexes).size !== indexes.length ||
    indexes.some((index) => !Number.isSafeInteger(index) || index < 0)
  ) {
    return null;
  }

  const effectiveSubroutines = encounteredIce.effectiveRunQuote?.subroutines;
  if (
    !effectiveSubroutines ||
    indexes.some((index) => !effectiveSubroutines[index])
  )
    return null;

  const boundSubroutineId = action.payload?.subroutineId;
  if (
    typeof boundSubroutineId === "string" &&
    (indexes.length !== 1 ||
      effectiveSubroutines[indexes[0]!]?.id !== boundSubroutineId)
  ) {
    return null;
  }

  const selectedTexts = indexes.map((index) => {
    const routine = effectiveSubroutines[index]!;
    const primitive = primitiveSubroutineTooltip(routine, locale);
    if (primitive !== undefined) return primitive;
    const source = routine.textSource;
    if (!source) throw new Error("subroutine_tooltip_text_source_missing");
    const card = presentations[source.definitionId];
    const english =
      source.definitionId === encounteredIce.definitionId
        ? encounteredIce.rulesText
        : card?.localizations?.en?.rulesText;
    if (!english) throw new Error("subroutine_tooltip_source_text_missing");
    const rulesText = cardRulesText({
      definitionId: source.definitionId,
      englishRulesText: english,
      localizations: card?.localizations,
      locale,
    });
    const text = printedSubroutineTexts(rulesText)[source.printedIndex];
    if (!text) throw new Error("subroutine_tooltip_printed_index_missing");
    return text.replaceAll("[Subroutine]", "→");
  });
  if (selectedTexts.length === 1) return selectedTexts[0] ?? null;
  return selectedTexts
    .map(
      (text, index) =>
        `${locale === "fr" ? "Sous-routine" : "Subroutine"} ${indexes[index]! + 1}: ${text}`,
    )
    .join(" · ");
}

function formatSubroutineNumbers(indexes: number[]): string {
  const numbers = indexes.map((index) => String(index + 1));
  if (numbers.length === 2) return `${numbers[0]} und ${numbers[1]}`;
  return `${numbers.slice(0, -1).join(", ")} und ${numbers.at(-1)}`;
}

function breakerNameFromActionLabel(
  label: string | undefined,
  actionSuffixPattern: string,
): string | null {
  if (!label) return null;
  const trimmed = label.trim();
  const prefixed = new RegExp(`^(.+?):\\s*${actionSuffixPattern}$`, "i").exec(
    trimmed,
  );
  if (prefixed?.[1]) return prefixed[1].trim();
  const trailing = new RegExp(`^(.+)\\s+${actionSuffixPattern}$`, "i").exec(
    trimmed,
  );
  if (trailing?.[1]) return trailing[1].trim();
  return null;
}
