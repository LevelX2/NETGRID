import { numberValue, stringValue, positiveIntegerValue } from "./payload";
import {
  cardCountText,
  creditText,
  joinChronicleParts,
  creditLabel,
} from "./wording";
import type { PublicCardPresentationsById } from "../../cards/public-card-presentation";
import type { CardDefinitionId } from "@netgrid/shared";
import {
  cardDefinitionIdValue,
  cardDefinitionIdsFromCsv,
} from "../../cards/card-definition-id";
import { titleForDefinitionId } from "./card-titles";
import { displayServerLabel } from "./locations";
import { GYPSY_SCHEDULE_ANALYZER_ID } from "./card-ids";

export function highlighterAccessExplanation(
  payload: Record<string, unknown>,
): {
  counterCount: number;
  accessNumber: number;
  totalAccesses: number;
} | null {
  const highlighterCounterCount =
    numberValue(payload.highlighterCounterCount) ?? 0;
  const highlighterAccessBonus =
    numberValue(payload.highlighterAccessBonus) ??
    Math.max(0, highlighterCounterCount - 1);
  const accessIndex = numberValue(payload.accessIndex);
  const baseAccessCount = numberValue(payload.baseAccessCount) ?? 1;
  const effectiveAccessCount = numberValue(payload.effectiveAccessCount);
  if (
    highlighterCounterCount <= 1 ||
    highlighterAccessBonus <= 0 ||
    accessIndex === undefined ||
    effectiveAccessCount === undefined ||
    accessIndex < Math.max(1, baseAccessCount)
  )
    return null;
  return {
    counterCount: highlighterCounterCount,
    accessNumber: accessIndex + 1,
    totalAccesses: Math.max(accessIndex + 1, effectiveAccessCount),
  };
}

export function freeAccessTrashSourceLabel(
  payload: Record<string, unknown>,
): string | null {
  if (payload.freeAccessTrash !== true) return null;
  const counterType = stringValue(
    payload.proteusRunnerVirusFreeTrashCounterType,
  );
  if (counterType === "garbage") return "Garbage In";
  if (counterType === "crumble") return "Crumble";
  return "Gratis-Trash";
}

export function privateLookActionText(
  payload: Record<string, unknown>,
): string {
  const zone = stringValue(payload.privateLookZone);
  const count = numberValue(payload.privateLookCount) ?? 1;
  if (zone === "runner_grip") return `${cardCountText(count)} der Runnerhand privat angesehen`;
  if (zone === "runner_stack")
    return count === 1
      ? "die oberste Stack-Karte privat angesehen"
      : "den leeren Stack angesehen";
  if (zone === "rd")
    return count === 1
      ? "die oberste F&E-Karte angesehen"
      : `die obersten ${count} F&E-Karten angesehen`;
  if (zone === "hq")
    return count === 1
      ? "eine HQ-Karte angesehen"
      : `${count} HQ-Karten angesehen`;
  return `${cardCountText(count)} angesehen`;
}

export function privateLookChips(payload: Record<string, unknown>): string[] {
  const zone = stringValue(payload.privateLookZone);
  const count = numberValue(payload.privateLookCount) ?? 1;
  const zoneChip =
    zone === "rd"
      ? "F&E"
      : zone === "hq"
        ? "HQ"
        : zone === "runner_stack"
          ? "Stack"
          : zone === "runner_grip"
            ? "Runnerhand"
            : "Private Look";
  return [zoneChip, `${count} angesehen`];
}

export function accessReplacementEffectParts(
  creditLoss: number,
  tagsAdded: number,
  corpDrawnCount: number,
  gainedCredits = 0,
): string[] {
  const parts: string[] = [];
  if (creditLoss > 0) parts.push(`Korp verliert ${creditText(creditLoss)}`);
  if (tagsAdded > 0)
    parts.push(`Runner erhält ${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`);
  if (gainedCredits > 0)
    parts.push(`Runner erhält ${creditText(gainedCredits)}`);
  if (corpDrawnCount > 0)
    parts.push(`Korp zieht ${cardCountText(corpDrawnCount)}`);
  return parts.length > 0 ? parts : ["der Zugriff wird ersetzt"];
}

export function successfulRunCreditLossChronicleSummary(
  payload: Record<string, unknown>,
  fallbackCardTitle: string | undefined,
  cardPresentationsById?: PublicCardPresentationsById,
): {
  title: string;
  description: string;
  chips: string[];
  cardDefinitionId: CardDefinitionId;
  sourceTitle: string;
  serverLabel: string;
} | null {
  if (
    stringValue(payload.accessReplacement) !== "corp_lose_credits" ||
    payload.runSuccessful !== true ||
    payload.accessSkipped !== true
  )
    return null;
  const sourceDefinitionId = cardDefinitionIdValue(payload.sourceDefinitionId);
  if (!sourceDefinitionId) return null;
  const sourceTitle =
    titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
    stringValue(payload.sourceTitle) ??
    fallbackCardTitle ??
    "Run-Effekt";
  const serverLabel =
    displayServerLabel(stringValue(payload.serverLabel)) ??
    displayServerLabel(stringValue(payload.serverId)) ??
    "HQ";
  const creditLoss = Math.max(0, numberValue(payload.creditLoss) ?? 0);
  const tagsAdded = Math.max(0, numberValue(payload.tagsAdded) ?? 0);
  const corpDrawnCount = Math.max(0, numberValue(payload.corpDrawnCount) ?? 0);
  const gainedCredits = Math.max(0, numberValue(payload.gainedCredits) ?? 0);
  const otherEffects = [
    ...(tagsAdded > 0
      ? [`Runner erhält ${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`]
      : []),
    ...(gainedCredits > 0
      ? [`Runner erhält ${creditText(gainedCredits)}`]
      : []),
    ...(corpDrawnCount > 0
      ? [`Korp zieht ${cardCountText(corpDrawnCount)}`]
      : []),
  ];
  return {
    title: `mit ${sourceTitle} einen erfolgreichen ${serverLabel}-Run abgeschlossen: Korp verliert ${creditText(creditLoss)}, kein Karten-Access auf ${serverLabel}${otherEffects.length > 0 ? `, ${otherEffects.join(", ")}` : ""}`,
    description: `Der erfolgreiche Run ersetzt den normalen Zugriff auf ${serverLabel}; es werden keine verdeckten Karten aufgedeckt.`,
    chips: [
      sourceTitle,
      `Erfolgreicher ${serverLabel}-Run`,
      `Korp -${creditLoss}`,
      `Kein ${serverLabel}-Access`,
      ...(tagsAdded > 0
        ? [`+${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`]
        : []),
      ...(gainedCredits > 0 ? [`Runner +${gainedCredits}`] : []),
      ...(corpDrawnCount > 0 ? [`Korp zieht ${corpDrawnCount}`] : []),
    ],
    cardDefinitionId: sourceDefinitionId,
    sourceTitle,
    serverLabel,
  };
}

export function gypsyScheduleAnalyzerChronicleSummary(
  payload: Record<string, unknown>,
  fallbackCardTitle: string | undefined,
  cardPresentationsById?: PublicCardPresentationsById,
): {
  title: string;
  description: string;
  chips: string[];
  cardDefinitionId: CardDefinitionId;
  sourceTitle: string;
} {
  const sourceDefinitionId =
    cardDefinitionIdValue(payload.sourceDefinitionId) ??
    GYPSY_SCHEDULE_ANALYZER_ID;
  const sourceTitle =
    titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
    stringValue(payload.sourceTitle) ??
    fallbackCardTitle ??
    "Gypsy Schedule Analyzer";
  const revealedTitles = publicRevealTitlesFromPayload(
    payload,
    cardPresentationsById,
  );
  const revealedCount =
    numberValue(payload.revealedCount) ?? revealedTitles.length;
  const hiddenZoneAction = stringValue(payload.hiddenZoneAction);
  if (hiddenZoneAction === "gypsy_schedule_analyzer_reveal_choice_opened") {
    return {
      title: `${sourceTitle}: F&E-Reveal bereit`,
      description:
        "Der erfolgreiche Run ersetzt den normalen Zugriff. Der Runner deckt F&E jetzt Karte für Karte auf.",
      chips: [sourceTitle, "F&E Reveal", "Bereit"],
      cardDefinitionId: sourceDefinitionId,
      sourceTitle,
    };
  }
  if (hiddenZoneAction === "gypsy_schedule_analyzer_reveal_next") {
    const latestTitle =
      revealedTitles.at(-1) ??
      (revealedCount > 0 ? `Karte ${revealedCount}` : "eine Karte");
    const agendaRevealed =
      cardDefinitionIdsFromCsv(stringValue(payload.revealedAgendaDefinitionIds))
        .length > 0;
    return {
      title: `${sourceTitle}: ${latestTitle} aus F&E aufgedeckt`,
      description: agendaRevealed
        ? `Aufgedeckt: ${revealedTitles.join(", ")}. Eine Agenda wurde gefunden; nach Bestätigung wird sie in HQ gespeichert.`
        : revealedCount > 0
          ? `Aufgedeckt: ${revealedTitles.join(", ")}. Noch keine Agenda gefunden.`
          : "F&E war leer.",
      chips: [
        sourceTitle,
        "F&E Reveal",
        revealedCount > 0 ? `Karte ${revealedCount}` : "F&E leer",
        agendaRevealed ? "Agenda gefunden" : "Weiter",
      ],
      cardDefinitionId: sourceDefinitionId,
      sourceTitle,
    };
  }
  const storedAgendaDefinitionId =
    cardDefinitionIdValue(payload.storedAgendaDefinitionId) ??
    cardDefinitionIdsFromCsv(
      stringValue(payload.revealedAgendaDefinitionIds),
    )[0];
  const storedAgendaTitle = titleForDefinitionId(
    storedAgendaDefinitionId,
    cardPresentationsById,
  );
  const agendaStored =
    payload.agendaStoredInHq === true || Boolean(storedAgendaDefinitionId);
  const shuffledIntoRdCount =
    numberValue(payload.shuffledIntoRdCount) ??
    Math.max(0, revealedCount - (agendaStored ? 1 : 0));
  const revealDescription =
    revealedTitles.length > 0
      ? `Aufgedeckt: ${revealedTitles.join(", ")}.`
      : revealedCount > 0
        ? `${cardCountText(revealedCount)} aus F&E wurden aufgedeckt.`
        : "F&E war leer.";
  const shuffleDescription = agendaStored
    ? `${shuffledIntoRdCount} Nicht-Agenda-${shuffledIntoRdCount === 1 ? "Karte wurde" : "Karten wurden"} in F&E gemischt; es gab keinen normalen Zugriff.`
    : `${shuffledIntoRdCount} aufgedeckte ${shuffledIntoRdCount === 1 ? "Karte wurde" : "Karten wurden"} in F&E gemischt; es gab keinen normalen Zugriff.`;

  return {
    title: agendaStored
      ? `${sourceTitle} abgeschlossen: ${storedAgendaTitle ?? "eine Agenda"} gefunden und in HQ gespeichert`
      : `${sourceTitle} abgeschlossen: keine Agenda in F&E gefunden`,
    description: `${revealDescription} ${shuffleDescription}`,
    chips: [
      sourceTitle,
      "F&E Reveal",
      revealedCount > 0 ? `Top ${revealedCount}` : "F&E leer",
      agendaStored ? "Agenda nach HQ" : "Keine Agenda",
      `${shuffledIntoRdCount} gemischt`,
    ],
    cardDefinitionId: sourceDefinitionId,
    sourceTitle,
  };
}

export function publicRevealTitlesFromPayload(
  payload: Record<string, unknown>,
  cardPresentationsById?: PublicCardPresentationsById,
): string[] {
  const definitionIds = cardDefinitionIdsFromCsv(
    stringValue(payload.publicRevealDefinitionIds),
  );
  const fromIds = definitionIds
    .map((definitionId) =>
      titleForDefinitionId(definitionId, cardPresentationsById),
    )
    .filter((title): title is string => Boolean(title));
  const rawTitles = stringValue(payload.publicRevealTitles);
  if (!rawTitles || fromIds.length === definitionIds.length) return fromIds;
  const separator = rawTitles.includes("||")
    ? "||"
    : rawTitles.includes("|")
      ? "|"
      : ",";
  return rawTitles
    .split(separator)
    .map((title) => title.trim())
    .filter(Boolean);
}

export function agendaPointSuffix(points: number | null | undefined): string {
  return typeof points === "number"
    ? ` und ${points} Agenda-Punkte erhalten`
    : "";
}

export function agendaPointChips(points: number | null | undefined): string[] {
  return typeof points === "number" ? [`+${points} Agenda`] : [];
}

export function stealCostPaymentSuffix(
  payload: Record<string, unknown>,
): string {
  const amount =
    positiveIntegerValue(payload.stealAdditionalCost) ??
    positiveIntegerValue(payload.stealCost);
  if (!amount) return "";
  const source = joinChronicleParts(stealCostSourceTitles(payload));
  return ` und ${creditText(amount)}${source ? ` wegen ${source}` : ""} bezahlt`;
}

export function stealCostPaymentChips(
  payload: Record<string, unknown>,
): string[] {
  const amount =
    positiveIntegerValue(payload.stealAdditionalCost) ??
    positiveIntegerValue(payload.stealCost);
  if (!amount) return [];
  return [
    `${amount} ${creditLabel(amount)}`,
    ...stealCostSourceTitles(payload),
  ];
}

function stealCostSourceTitles(payload: Record<string, unknown>): string[] {
  return (
    stringValue(payload.stealCostSourceTitles)
      ?.split(",")
      .map((title) => title.trim())
      .filter(Boolean) ?? []
  );
}
