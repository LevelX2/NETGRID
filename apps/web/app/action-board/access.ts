import {
  actionPresentationText as text,
  actionPresentationNoun,
  normalizeActionPresentationLocale,
} from "../../i18n/action-presentation";
import type { LegalAction } from "../../lib/presented-player-view";
import { positiveInteger } from "./costs";
import { normalizeVisibleTerms } from "./terminology";
import type { VisibleCard, Side } from "@netgrid/shared";
import { serverDisplayLabel, localizedServerDisplayLabel } from "./servers";

export function stealCostPaymentLabel(
  payload: LegalAction["payload"] | undefined,
  locale = "de",
): string | null {
  const additionalCost =
    positiveInteger(payload?.stealAdditionalCost) ||
    positiveInteger(payload?.stealCost);
  if (additionalCost <= 0) return null;
  return text(locale, "accessPay", {
    amount: additionalCost,
    credits: actionPresentationNoun(locale, "credit", additionalCost),
    source: stealCostSourceLabel(payload?.stealCostSourceTitles, locale),
  });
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
  locale = "de",
): string {
  const fromArchives = serverDisplayLabel(serverLabel) === "Archiv";
  const withServer = (status: string) =>
    text(locale, "accessWithServer", {
      server: localizedServerDisplayLabel(
        serverLabel,
        normalizeActionPresentationLocale(locale),
      ),
      status,
    });
  if (actorSide !== viewerSide) {
    const actor = text(
      locale,
      actorSide === "corp" ? "accessActorCorp" : "accessActorRunner",
    );
    const trashable = card.type === "asset" || card.type === "upgrade";
    const key =
      card.type === "agenda"
        ? "accessObservedAgenda"
        : fromArchives && trashable
          ? "accessObservedArchives"
          : trashable && typeof card.trashCost === "number"
            ? "accessObservedTrash"
            : "accessObservedDone";
    return withServer(text(locale, key, { actor }));
  }
  if (
    actions.some(
      (a) => a.payload?.agendaAccessReplacement === "install_as_runner_program",
    )
  )
    return withServer(text(locale, "accessProgramStatus"));
  const stealCostStatus = accessRevealStealCostStatus(actions, locale);
  if (stealCostStatus) return withServer(stealCostStatus);
  if (actions.some((action) => action.type === "steal_agenda"))
    return withServer(text(locale, "accessStealable"));
  if (fromArchives && (card.type === "asset" || card.type === "upgrade"))
    return withServer(text(locale, "accessSawArchive"));
  const freeTrashSource = accessFreeTrashSourceLabel(actions, locale);
  if (freeTrashSource)
    return withServer(
      text(locale, "accessCanFreeTrash", { source: freeTrashSource }),
    );
  if (actions.some((action) => action.type === "trash_accessed_card"))
    return withServer(text(locale, "accessCanTrash"));
  if (actions.some((action) => action.type === "access_card"))
    return withServer(text(locale, "accessCanContinue"));
  if (actions.length === 0)
    return withServer(
      text(
        locale,
        serverDisplayLabel(serverLabel) === "F&E"
          ? "accessRdShown"
          : "accessShown",
      ),
    );
  if (card.type === "asset" || card.type === "upgrade")
    return withServer(text(locale, "accessCannotTrash"));
  return withServer(
    text(
      locale,
      actions.some((a) => a.type === "decline_trash")
        ? "accessNoCost"
        : "accessComplete",
    ),
  );
}

function accessFreeTrashSourceLabel(
  actions: LegalAction[],
  locale: string,
): string | null {
  const freeTrashAction = actions.find(
    (action) =>
      action.type === "trash_accessed_card" &&
      action.payload?.freeAccessTrash === true,
  );
  const counterType =
    freeTrashAction?.payload?.proteusRunnerVirusFreeTrashCounterType;
  if (counterType === "garbage") return "Garbage In";
  if (counterType === "crumble") return "Crumble";
  if (freeTrashAction) return text(locale, "accessFreeSource");
  return null;
}

function accessRevealStealCostStatus(
  actions: LegalAction[],
  locale: string,
): string | null {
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

  const costSummary = text(locale, "accessStealCost", {
    source: stealCostSourceLabel(
      sourceAction.payload?.stealCostSourceTitles,
      locale,
    ),
    amount: additionalCost,
    credits: actionPresentationNoun(locale, "credit", additionalCost),
  });
  return (
    costSummary +
    " " +
    text(
      locale,
      blockedAction && !stealAction ? "accessCannotSteal" : "accessStealable",
    )
  );
}

function stealCostSourceLabel(value: unknown, locale: string): string {
  const titles =
    typeof value === "string"
      ? value
          .split(",")
          .map((title) =>
            locale === "de"
              ? normalizeVisibleTerms(title.trim())
              : title.trim(),
          )
          .filter(Boolean)
      : [];
  if (!titles.length) return text(locale, "accessStealSource");
  if (titles.length === 1) return titles[0]!;
  return text(locale, "accessAnd", {
    first: titles.slice(0, -1).join(", "),
    last: titles.at(-1)!,
  });
}
