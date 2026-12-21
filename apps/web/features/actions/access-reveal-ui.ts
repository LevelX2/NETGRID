import {
  actionPresentationText,
  normalizeActionPresentationLocale,
} from "../../i18n/action-presentation";
import type { MatchEventId, PublicGameEvent } from "@netgrid/shared";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import {
  localizedServerDisplayLabel,
  stealCostPaymentLabel,
} from "../../app/action-board-ui";

export type AccessRevealActionGroups = {
  primaryActions: LegalAction[];
  declineAction: LegalAction | null;
};

export function accessRevealActionGroups(
  actions: LegalAction[],
): AccessRevealActionGroups {
  return {
    primaryActions: actions.filter((action) => action.type !== "decline_trash"),
    declineAction:
      actions.find((action) => action.type === "decline_trash") ?? null,
  };
}

export type AccessDecisionContext = {
  cardTitle?: string | undefined;
  cardType?: string | undefined;
  hasMoreAccesses?: boolean | undefined;
  locale?: string | undefined;
};

export type AccessPresentationId =
  | MatchEventId
  | `current-access:${number}:${string}`
  | `gypsy-rd-reveal:${number}:${string}`;

export type AccessPresentationIdentity =
  | Pick<PublicGameEvent, "eventId" | "stateHashAfter">
  | { eventId: Exclude<AccessPresentationId, MatchEventId> };

export type PendingAccessContinuation = {
  access: AccessPresentationIdentity;
  breachId: string;
  fromStateVersion: number;
  nextAccessSubmitted: boolean;
};

export function accessDecisionLabel(
  action: LegalAction,
  serverLabel?: string,
  context: AccessDecisionContext = {},
): string {
  const locale = normalizeActionPresentationLocale(context.locale ?? "de");
  const server = serverLabel
    ? localizedServerDisplayLabel(serverLabel, locale)
    : "";
  const replacement = action.payload?.agendaAccessReplacement;
  if (
    replacement === "install_as_runner_program" ||
    replacement === "declined_install_as_runner_program"
  ) {
    if (!context.cardTitle) throw Error("access_program_title_missing");
    return actionPresentationText(
      locale,
      replacement === "install_as_runner_program"
        ? "accessInstallProgram"
        : "accessDeclineInstall",
      { card: context.cardTitle },
    );
  }
  if (action.type === "access_card")
    return actionPresentationText(
      locale,
      server ? "accessNextServer" : "accessNext",
      { server },
    );
  if (action.type === "steal_agenda") {
    const payment = stealCostPaymentLabel(action.payload, locale);
    const label = actionPresentationText(
      locale,
      server ? "accessStealServer" : "actionStealAgenda",
      { server },
    );
    return payment
      ? actionPresentationText(locale, "accessPaidSteal", {
          payment,
          action: label,
        })
      : label;
  }
  if (action.type === "trash_accessed_card") {
    const reward = action.payload?.runnerTrashRewardOfferCredits;
    if (
      typeof reward === "number" &&
      Number.isSafeInteger(reward) &&
      reward > 0
    )
      return actionPresentationText(
        locale,
        action.payload?.freeAccessTrash === true
          ? "actionAccessFreeTrashReward"
          : "actionAccessTrashReward",
        { reward },
      );

    if (action.payload?.freeAccessTrash === true)
      return actionPresentationText(
        locale,
        server ? "accessFreeTrashServer" : "accessFreeTrash",
        { server },
      );
    return actionPresentationText(
      locale,
      server ? "accessTrashServer" : "actionTrash",
      { server },
    );
  }
  if (action.type === "trash_resource")
    return actionPresentationText(locale, "accessTrashResource");
  if (action.type === "decline_trash") {
    const key =
      action.payload?.stealCost !== undefined
        ? "accessDontSteal"
        : context.cardType === "asset" || context.cardType === "upgrade"
          ? "accessDontTrash"
          : "accessContinue";
    const choice = actionPresentationText(locale, key);
    if (context.hasMoreAccesses === true)
      return actionPresentationText(locale, "accessDeclineNext", { choice });
    if (context.hasMoreAccesses === false)
      return actionPresentationText(
        locale,
        key === "accessContinue" ? "accessEnd" : "accessDeclineEnd",
        { choice },
      );
    if (key === "accessContinue")
      return actionPresentationText(locale, "accessFinish");
    return choice;
  }
  throw Error("unsupported_access_decision");
}

export function accessDecisionDisplayLabel(
  action: LegalAction,
  serverLabel?: string,
  context: AccessDecisionContext = {},
): string {
  if (action.type === "steal_agenda" && stealCostPaymentLabel(action.payload))
    return actionPresentationText(context.locale ?? "de", "accessPaySteal");
  return accessDecisionLabel(action, serverLabel, context);
}

export function shouldKeepAccessRevealOpen(
  action: LegalAction,
  hasMoreAccesses: boolean | undefined,
): boolean {
  return (
    hasMoreAccesses === true &&
    (action.type === "decline_trash" ||
      action.type === "trash_accessed_card" ||
      action.type === "steal_agenda")
  );
}

export function confirmedNextAccessAction(
  continuation: PendingAccessContinuation,
  view: PlayerView,
  legalActions: LegalAction[],
): LegalAction | null {
  if (view.stateVersion <= continuation.fromStateVersion) return null;
  if (view.pendingChoice) return null;
  if (view.run?.breach?.breachId !== continuation.breachId) return null;
  if (legalActions.length !== 1 || legalActions[0]?.type !== "access_card")
    return null;
  return legalActions[0];
}
