import type { LegalAction } from "../../lib/presented-player-view";
import { positiveInteger } from "./costs";
import { normalizeVisibleTerms } from "./terminology";
import type { VisibleCard, Side } from "@netgrid/shared";
import { serverDisplayLabel } from "./servers";

export function stealCostPaymentLabel(
  payload: LegalAction["payload"] | undefined,
): string | null {
  const additionalCost =
    positiveInteger(payload?.stealAdditionalCost) ||
    positiveInteger(payload?.stealCost);
  if (additionalCost <= 0) return null;
  const sourceLabel = stealCostSourceLabel(payload?.stealCostSourceTitles);
  return `${additionalCost} ${additionalCost === 1 ? "Credit" : "Credits"} wegen ${sourceLabel} bezahlen`;
}

export function stealAgendaActionButtonLabel(action: LegalAction): string {
  const paymentLabel = stealCostPaymentLabel(action.payload);
  if (!paymentLabel) return normalizeVisibleTerms(action.label);
  const agendaTitle = accessedAgendaTitleFromStealActionLabel(action.label);
  return `${paymentLabel} und ${agendaTitle ? `${agendaTitle} stehlen` : "Agenda stehlen"}`;
}

function accessedAgendaTitleFromStealActionLabel(label: string): string | null {
  const title = normalizeVisibleTerms(label)
    .match(/^(.+?)\s+stehlen$/i)?.[1]
    ?.trim();
  if (!title || /^(agenda|eine agenda)$/i.test(title)) return null;
  return title;
}

export function accessRevealStatusLabel(
  card: Pick<VisibleCard, "type" | "trashCost">,
  actions: LegalAction[],
  actorSide: Side,
  viewerSide: Side,
  serverLabel: string,
): string {
  const fromArchives = serverDisplayLabel(serverLabel) === "Archiv";
  const withServer = (status: string) =>
    `${accessServerStatusPrefix(serverLabel)}: ${status}`;
  if (actorSide !== viewerSide)
    return withServer(observedAccessStatusLabel(card, actorSide, fromArchives));
  const stealCostStatus = accessRevealStealCostStatus(actions);
  if (stealCostStatus) return withServer(stealCostStatus);
  if (actions.some((action) => action.type === "steal_agenda"))
    return withServer("Diese Agenda kann jetzt gestohlen werden.");
  if (fromArchives && (card.type === "asset" || card.type === "upgrade")) {
    return withServer(
      "Du hast diese Karte im Archiv gesehen. Du kannst weiter zugreifen oder den Zugriff abschließen.",
    );
  }
  const freeTrashSource = accessFreeTrashSourceLabel(actions);
  if (freeTrashSource)
    return withServer(
      `${freeTrashSource}: Du kannst diese Karte kostenlos trashen, auch wenn sie normalerweise keine Trashkosten hat.`,
    );
  if (actions.some((action) => action.type === "trash_accessed_card"))
    return withServer(
      "Du kannst diese Karte jetzt trashen oder den Zugriff abschließen.",
    );
  if (actions.some((action) => action.type === "access_card"))
    return withServer(
      "Der Zugriff auf diese Karte ist abgeschlossen. Du kannst direkt zur nächsten Karte weitergehen.",
    );
  if (actions.length === 0) {
    if (serverDisplayLabel(serverLabel) === "F&E")
      return withServer("Angezeigte Karte aus F&E.");
    return withServer("Angezeigte Karte. Du kannst das Fenster schließen.");
  }
  if (card.type === "asset" || card.type === "upgrade")
    return withServer(
      "Du hast aktuell nicht genug Credits, um die Trashkosten zu bezahlen. Du kannst den Zugriff abschließen.",
    );
  if (actions.some((action) => action.type === "decline_trash"))
    return withServer(
      "Diese Karte hat keine Trashkosten. Du kannst den Zugriff abschließen.",
    );
  return withServer(
    "Diese Karte hat keine Trashkosten. Der Zugriff ist abgeschlossen.",
  );
}

function accessServerStatusPrefix(serverLabel: string): string {
  const label = serverDisplayLabel(serverLabel);
  return `${label}-Zugriff`;
}

function accessFreeTrashSourceLabel(actions: LegalAction[]): string | null {
  const freeTrashAction = actions.find(
    (action) =>
      action.type === "trash_accessed_card" &&
      action.payload?.freeAccessTrash === true,
  );
  const counterType =
    freeTrashAction?.payload?.proteusRunnerVirusFreeTrashCounterType;
  if (counterType === "garbage") return "Garbage In";
  if (counterType === "crumble") return "Crumble";
  if (freeTrashAction) return "Gratis trashen";
  return null;
}

function accessRevealStealCostStatus(actions: LegalAction[]): string | null {
  const stealAction = actions.find((action) => action.type === "steal_agenda");
  const blockedAction = actions.find(
    (action) =>
      action.type === "decline_trash" &&
      action.payload?.stealBlockedByCost === true,
  );
  const sourceAction = stealAction ?? blockedAction;
  if (!sourceAction) return null;
  const additionalCost =
    positiveInteger(sourceAction.payload?.stealAdditionalCost) ||
    positiveInteger(sourceAction.payload?.stealCost);
  if (additionalCost <= 0) return null;
  const sourceLabel = stealCostSourceLabel(
    sourceAction.payload?.stealCostSourceTitles,
  );
  const costSummary = `${sourceLabel}: ${additionalCost} ${additionalCost === 1 ? "Credit" : "Credits"} zusätzliche Stehlkosten.`;
  if (blockedAction && !stealAction)
    return `${costSummary} Du hast nicht genug Credits, um diese Agenda zu stehlen.`;
  return `${costSummary} Diese Agenda kann jetzt gestohlen werden.`;
}

function stealCostSourceLabel(value: unknown): string {
  if (typeof value !== "string") return "Stehlkosten";
  const titles = value
    .split(",")
    .map((title) => normalizeVisibleTerms(title.trim()))
    .filter(Boolean);
  if (titles.length === 0) return "Stehlkosten";
  if (titles.length === 1) return titles[0]!;
  return titles.slice(0, -1).join(", ") + " und " + titles.at(-1);
}

function observedAccessStatusLabel(
  card: Pick<VisibleCard, "type" | "trashCost">,
  actorSide: Side,
  fromArchives: boolean,
): string {
  const subject = actorSide === "corp" ? "Die Korp" : "Der Runner";
  if (card.type === "agenda")
    return `${subject} kann diese Agenda jetzt stehlen.`;
  if (fromArchives && (card.type === "asset" || card.type === "upgrade"))
    return `${subject} hat diese Karte im Archiv gesehen.`;
  if (
    (card.type === "asset" || card.type === "upgrade") &&
    typeof card.trashCost === "number"
  )
    return `${subject} entscheidet jetzt, ob diese Karte getrasht oder liegen gelassen wird.`;
  return `${subject} hat diese Karte gesehen; der Zugriff ist abgeschlossen.`;
}
