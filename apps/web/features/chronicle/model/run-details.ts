import type { ChronicleViewer } from "./types";
import type { Side } from "@netgrid/shared";
import { creditText, phrase, subjectFor } from "./wording";
import { lowercaseInitial } from "../../../i18n/format";
import { numberValue, definitionIdFromRecord } from "./payload";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { PLAYFUL_AI_ID } from "./card-ids";

export function socialEngineeringGuessTitle(
  side: ChronicleViewer,
  corpIsAi: boolean,
  hiddenAmount: number | undefined,
  guessAmount: number | undefined,
  correct: boolean,
): string {
  const runnerChoice =
    hiddenAmount !== undefined
      ? `für Social Engineering ${creditText(hiddenAmount)} gewählt`
      : "für Social Engineering einen Betrag gewählt";
  const corpGuess =
    guessAmount !== undefined
      ? `${creditText(guessAmount)} gewählt und ${correct ? "richtig" : "falsch"} geraten`
      : `${correct ? "richtig" : "falsch"} geraten`;
  const runnerClause = phrase(subjectFor("runner", side, false), runnerChoice);
  const corpClause = phrase(subjectFor("corp", side, corpIsAi), corpGuess);
  return `${runnerClause} und ${lowercaseInitial(corpClause, "de")}`;
}

export function hqCardCountText(amount: number): string {
  if (amount === 0) return "keine HQ-Karten";
  return `${amount} HQ-Karte${amount === 1 ? "" : "n"}`;
}

export function breakSubroutineLabel(
  payload: Record<string, unknown>,
  fallbackCount: number,
): string {
  if (payload.breakAllMatchingSubroutines === true) return "alle Subroutinen";
  const rawIndex = numberValue(payload.subroutineIndex);
  if (rawIndex !== undefined && Number.isInteger(rawIndex) && rawIndex >= 0)
    return `Subroutine ${rawIndex + 1}`;
  const indexes = payload.subroutineIndexes;
  if (
    Array.isArray(indexes) &&
    indexes.length > 0 &&
    [...indexes].every((value) => Number.isSafeInteger(value) && value >= 0)
  )
    return `Subroutinen ${indexes.map((index) => index + 1).join(", ")}`;
  return fallbackCount === 1
    ? "eine Subroutine"
    : `${fallbackCount} Subroutinen`;
}

export function dieText(amount: number): string {
  return amount === 1 ? "Würfel" : "Würfel";
}

export function isPlayfulAiDiceLoopPayload(
  payload: Record<string, unknown>,
  abilityId: string | null,
): boolean {
  if (abilityId === "playful_ai_dice_loop") return true;
  const sourceDefinitionId =
    cardDefinitionIdValue(payload.sourceDefinitionId) ??
    cardDefinitionIdValue(payload.cardDefinitionId) ??
    definitionIdFromRecord(payload.targets, "sourceDefinitionId");
  return (
    sourceDefinitionId === PLAYFUL_AI_ID && abilityId === "random_dice_loop"
  );
}

export function playfulAiRollChips(
  dieRolls: number[],
  fallbackRoll: number | undefined,
): string[] {
  if (dieRolls.length > 1) return [`Würfe ${dieRolls.join(", ")}`];
  const roll = dieRolls[0] ?? fallbackRoll;
  return roll !== undefined ? [`Wurf ${roll}`] : [];
}

export function playfulAiResolveDescription(
  dieRolls: number[],
  queuedBeforeRolls: number | undefined,
  remainingDice: number | undefined,
  choiceOpened: boolean,
  complete: boolean,
): string | undefined {
  const parts: string[] = [];
  if (dieRolls.length > 0) {
    const verb = dieRolls.length === 1 ? "wurde" : "wurden";
    const diceText =
      queuedBeforeRolls && queuedBeforeRolls > dieRolls.length
        ? `${dieRolls.length} von ${queuedBeforeRolls} beiseitegelegten Würfeln`
        : dieRolls.length === 1
          ? "ein beiseitegelegter Würfel"
          : `${dieRolls.length} beiseitegelegte Würfel`;
    parts.push(`Danach ${verb} ${diceText} geworfen: ${dieRolls.join(", ")}.`);
  }
  if (choiceOpened) {
    parts.push(
      remainingDice && remainingDice > 0
        ? `Der letzte Wurf öffnet eine weitere Entscheidung; ${remainingDice === 1 ? "ein Würfel bleibt" : `${remainingDice} Würfel bleiben`} danach noch offen.`
        : "Der letzte Wurf öffnet eine weitere Entscheidung.",
    );
  } else if (complete) {
    parts.push("Die Playful-AI-Schleife ist abgeschlossen.");
  }
  return parts.join(" ") || undefined;
}

export function vacuumLinkTitleOutcome(
  dieRoll: number,
  rewindApplied: boolean,
  rewindBack: number | undefined,
): string {
  if (!rewindApplied) return ": kein Zurücksetzen";
  const back = rewindBack ?? dieRoll;
  const backText = back === 1 ? "1 gerezztes ICE" : `${back} gerezzte ICE`;
  return `: ${backText} zurück, sonst zum ersten ICE; Runner darf den Run abbrechen`;
}

export function vacuumLinkDescription(
  dieRoll: number,
  rewindApplied: boolean,
  rewindBack: number | undefined,
  targetIcePosition: number | undefined,
): string {
  if (!rewindApplied)
    return `Wurf ${dieRoll}: Kein Zurücksetzen; der Run läuft weiter.`;
  const back = rewindBack ?? dieRoll;
  const backText = back === 1 ? "1 gerezztes ICE" : `${back} gerezzte ICE`;
  const targetText =
    targetIcePosition !== undefined
      ? ` Ziel ist ICE ${targetIcePosition}.`
      : "";
  return `Wurf ${dieRoll}: Runner wird um ${backText} zurückgesetzt oder darf den Run abbrechen; wenn nicht so viele ICE vorhanden sind, geht es zum ersten ICE.${targetText}`;
}

export function traceParticipantLabel(
  participant: Side,
  viewer: ChronicleViewer,
): string {
  if (participant === viewer) return "Du";
  return participant === "corp" ? "Korp" : "Runner";
}

export function traceStartTitle(
  subject: string,
  cardTitle: string | undefined,
  traceLimit: number | undefined,
): string {
  return phrase(
    subject,
    `${cardTitle ? `mit ${cardTitle} ` : ""}einen Trace${traceLimit !== undefined ? ` mit Limit ${traceLimit}` : ""} ausgelöst`,
  );
}
