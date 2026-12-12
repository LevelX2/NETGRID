import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../public-card-presentation";
import { isCardDefinitionId } from "@netgrid/shared";
import type { LegalAction } from "../../lib/presented-player-view";
import type { AppLocale } from "../../i18n/locale";
import { actionPresentationText } from "../../i18n/action-presentation";
import { actionHasAbility } from "../action-payload";

export function localizedActionDefinitionTitle(
  definitionId: unknown,
  cardPresentationsById?: PublicCardPresentationsById,
): string | null {
  return isCardDefinitionId(definitionId)
    ? (publicCardTitle(definitionId, cardPresentationsById) ?? null)
    : null;
}

export function localizedActionCardTitle(
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
): string | null {
  for (const key of [
    "cardTitle",
    "sourceCardTitle",
    "targetCardTitle",
    "agendaTitle",
  ] as const) {
    const value = action.payload?.[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  for (const key of [
    "cardDefinitionId",
    "sourceCardDefinitionId",
    "targetCardDefinitionId",
    "agendaDefinitionId",
  ] as const) {
    const definitionId = action.payload?.[key];
    if (!isCardDefinitionId(definitionId)) continue;
    const title = publicCardTitle(definitionId, cardPresentationsById);
    if (title) return title;
  }
  return null;
}

export function localizedActionCreditAmount(
  action: LegalAction,
): number | null {
  for (const value of [
    action.payload?.gainCreditsAmount,
    action.payload?.gainedCredits,
    action.payload?.takeCreditsAmount,
  ]) {
    const amount = Number(value);
    if (Number.isFinite(amount) && amount > 0) return amount;
  }
  return null;
}

export function stripActionSourcePrefix(
  label: string,
  locale: AppLocale = "de",
): string {
  const prefix = label.split(":", 1)[0]?.trim();
  if (
    prefix === actionPresentationText(locale, "actionEnterMaintenance") ||
    (locale === "de" && prefix === "Überlastung")
  )
    return label;
  const stripped = /^[^:]+:\s*(.+)$/.exec(label.trim())?.[1] ?? label;
  return locale === "de" ? normalizeVisibleTerms(stripped) : stripped;
}

export function stripTrailingActionSourceParenthetical(label: string): string {
  return normalizeVisibleTerms(label.replace(/\s+\([^)]*\)\s*$/u, "").trim());
}

export function targetTitleFromDefinition(
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
): string | null {
  const explicitTitle = action.payload?.targetCardTitle;
  if (typeof explicitTitle === "string") return explicitTitle;
  const targetDefinitionId = isCardDefinitionId(
    action.payload?.targetCardDefinitionId,
  )
    ? action.payload.targetCardDefinitionId
    : undefined;
  return targetDefinitionId
    ? (publicCardTitle(targetDefinitionId, cardPresentationsById) ?? null)
    : null;
}

export function shellTradersTargetTitle(
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
): string | null {
  const titleFromDefinition = targetTitleFromDefinition(
    action,
    cardPresentationsById,
  );
  if (titleFromDefinition) return titleFromDefinition;
  if (actionHasAbility(action, "set_aside_from_grip")) {
    const labelTarget =
      /^The Shell Traders:\s*(.+?)\s+(?:vorbereiten|beiseitelegen|zur Seite legen)$/i
        .exec(action.label.trim())?.[1]
        ?.trim();
    if (labelTarget) return normalizeVisibleTerms(labelTarget);
  }
  return null;
}

export function normalizeVisibleTerms(value: string): string {
  const cardPrefix = /^(?!(?:R&D|Archives?):)[^:\n]+: /u.exec(value)?.[0] ?? "";
  const zoneLabel = value
    .slice(cardPrefix.length)
    .replace(/\bR&D\b/g, "F&E")
    .replace(/\bArchives?\b/g, "Archiv");
  return (cardPrefix + zoneLabel)
    .replace(/\bKarte accessen\b/gi, "Zugriff auf Karte")
    .replace(/\bWeiter accessen\b/gi, "Weiter zugreifen")
    .replace(/\bAccess abschließen\b/g, "Zugriff abschließen")
    .replace(/\bApproach\b/g, "Annäherung")
    .replace(/\bEncounter\b/g, "Begegnung")
    .replace(/\bBreach\b/g, "Zugriffsphase")
    .replace(/\bBreak\b/g, "Brechen");
}
