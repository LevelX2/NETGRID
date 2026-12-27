import type { Side } from "@netgrid/shared";
import type {
  ChronicleTranslate,
  ChronicleCategory,
  EffectSummary,
  ChronicleViewer,
} from "./types";
import { stringValue } from "./payload";

/** AI decision metadata belongs only to the public action's actual actor.
 * The other side can receive an automatic effect without being computer-controlled. */
export function computerSourceForActor(
  payload: Record<string, unknown>,
  actor: Side | undefined,
): boolean {
  return (
    actor !== undefined &&
    payload.actor === actor &&
    Boolean(
      stringValue(payload.aiExplanation) || stringValue(payload.aiReasonCode),
    )
  );
}

export function semanticChroniclePossessive(
  actor: Side,
  viewer: ChronicleViewer,
  isAi: boolean,
  translate: ChronicleTranslate,
): string {
  return translate(
    actor === viewer
      ? "actor.possessiveYou"
      : isAi
        ? "actor.possessiveBot"
        : actor === "corp"
          ? "actor.possessiveCorp"
          : "actor.possessiveRunner",
  );
}

export function semanticChronicleSubject(
  actor: Side | undefined,
  viewerSide: ChronicleViewer,
  isAi: boolean,
  translate: ChronicleTranslate,
): string {
  if (!actor) return translate("actor.game");
  if (actor === viewerSide) return translate("actor.you");
  if (actor === "corp") return translate(isAi ? "actor.corpAi" : "actor.corp");
  return translate(isAi ? "actor.runnerAi" : "actor.runner");
}

export function categoryFor(actionType: string): ChronicleCategory {
  if (["mandatory_draw", "end_turn"].includes(actionType)) return "turn";
  if (["gain_credit"].includes(actionType)) return "economy";
  if (
    [
      "start_run",
      "rez_ice",
      "decline_rez",
      "pump_breaker",
      "break_subroutine",
      "continue_run",
      "jack_out",
      "access_card",
      "decline_trash",
    ].includes(actionType)
  )
    return "run";
  if (["score_agenda", "steal_agenda"].includes(actionType)) return "agenda";
  if (["remove_tag"].includes(actionType)) return "danger";
  if (["game_created"].includes(actionType)) return "system";
  return "card";
}

export function subjectFor(
  actor: Side | undefined,
  side: ChronicleViewer,
  isAi: boolean,
): string {
  if (!actor) return "Das Spiel";
  if (actor === side) return "Du";
  if (actor === "corp") return isAi ? "Der Korp-Bot" : "Die Korp";
  return isAi ? "Der Runner-Bot" : "Der Runner";
}

/** German fallback grammar follows the actual role, never a translated label
 * or a person's name. Bots are masculine; the human Corp role is feminine. */
export function possessiveFor(
  actor: Side | undefined,
  viewer: ChronicleViewer,
  isAi: boolean,
): string {
  if (!actor) return "die";
  if (actor === viewer) return "deine";
  return actor === "corp" && !isAi ? "ihre" : "seine";
}

export function phrase(subject: string, action: string): string {
  return `${subject} ${subject === "Du" ? "hast" : "hat"} ${action}`;
}

export function baseChips(actor: Side | undefined, isAi: boolean): string[] {
  const chips: string[] = [];
  if (actor) chips.push(actor === "corp" ? "Korp" : "Runner");
  if (isAi) chips.push("Computer");
  return chips;
}

export function joinChronicleParts(parts: string[]): string | undefined {
  if (parts.length === 0) return undefined;
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} und ${parts[parts.length - 1]}`;
}

export function actionCountText(amount: number): string {
  return `${amount} Aktion${amount === 1 ? "" : "en"}`;
}

export function rezSuffix(
  cardType: string | null | undefined,
  effect: EffectSummary,
): string {
  if (effect.suffix) return ` und ${effect.suffix}`;
  if (cardType === "ice") return ". Die Begegnung beginnt";
  return "";
}

export function creditText(amount: number): string {
  return `${amount} ${creditLabel(amount)}`;
}

export function creditLabel(amount: number): string {
  return amount === 1 ? "Credit" : "Credits";
}

export function subtypeLabelListFromPayload(
  value: unknown,
): string | undefined {
  const raw = stringValue(value);
  if (!raw) return undefined;
  const labels = raw
    .split(",")
    .map((subtype) => subtypeLabel(subtype.trim()))
    .filter(Boolean);
  return labels.length > 0 ? labels.join(" / ") : undefined;
}

function subtypeLabel(value: string): string {
  const normalized = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  switch (normalized) {
    case "code_gate":
      return "Code Gate";
    case "wall":
      return "Wall";
    case "sentry":
      return "Sentry";
    default:
      return value
        .replace(/[_-]+/g, " ")
        .split(" ")
        .filter(Boolean)
        .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
        .join(" ");
  }
}

export function cardCountText(amount: number): string {
  return amount === 1 ? "eine Karte" : `${amount} Karten`;
}

export function openArchivesCardCountText(amount: number): string {
  return amount === 1
    ? "eine offene Archivkarte"
    : `${amount} offene Archivkarten`;
}

export function damageTypeLabel(damageType: string | undefined): string {
  if (damageType === "net") return "Net Damage";
  if (damageType === "meat") return "Meat Damage";
  if (damageType === "core") return "Core Damage";
  return "Damage";
}

export function agendaRevealCountText(amount: number): string {
  return amount === 1 ? "eine Agenda" : `${amount} Agenden`;
}

export function abilityTextFromLabel(
  label: string | undefined,
  cardTitle: string | undefined,
): string {
  if (!label || !cardTitle) return "";
  const escapedTitle = cardTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = label.match(new RegExp(`^${escapedTitle}:\\s*(.+)$`, "i"));
  const abilityText = match?.[1]?.trim();
  return abilityText ? `: ${abilityText}` : "";
}

export function isGenericCardLabel(value: string): boolean {
  return /^(karte|eine karte|agenda|corp|runner|run|nicht)$/i.test(value);
}

export function runPhaseLabel(phase: string): string {
  const labels: Record<string, string> = {
    approach_ice: "Annäherung",
    encounter_ice: "Begegnung",
    break: "Brechen",
    access: "Zugriff",
    complete: "Abschluss",
  };
  return labels[phase] ?? phase;
}

export function safeLabel(label: string): string {
  return label.replace(/\b[a-z]+_[a-z0-9_.-]+/gi, "Aktion");
}

export function ensurePeriod(value: string): string {
  return /[.!?]$/.test(value) ? value : `${value}.`;
}

export function actionWithOutcomes(
  t: ChronicleTranslate, action: string, outcomes: readonly string[],
): string {
  return ensurePeriod(t("details.actionWithOutcomes", {
    action: action.replace(/\.$/u, ""),
    outcomes: outcomes.map(part => part.replace(/\.$/u, "")).join(" · "),
  }));
}

export function uniqueChips(chips: string[]): string[] {
  return Array.from(new Set(chips));
}

export function sideLabel(side: Side | undefined): string {
  if (side === "corp") return "Korp";
  if (side === "runner") return "Runner";
  return "Eine Seite";
}
