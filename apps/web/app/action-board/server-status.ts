import type {
  VisibleServerCostModifierStatus,
  VisibleServerStatus,
} from "@netgrid/shared";
import type { AppLocale } from "../../i18n/locale";
import type { ServerStatusChipView } from "./board-types";
import {
  actionPresentationText,
  actionPresentationNoun,
} from "../../i18n/action-presentation";

type CostModifierGroup = [
  VisibleServerCostModifierStatus,
  ...VisibleServerCostModifierStatus[],
];

type ServerStatusPresentation =
  | VisibleServerStatus
  | Pick<
      VisibleServerCostModifierStatus,
      "kind" | "operation" | "amount" | "sourceTitle"
    >;

function combinedServerCostModifier(
  modifiers: CostModifierGroup,
): ServerStatusPresentation {
  let amount = 0;
  const sourceCounts = new Map<string, number>();
  for (const modifier of modifiers) {
    amount += modifier.amount;
    const title = modifier.sourceTitle;
    sourceCounts.set(title, (sourceCounts.get(title) ?? 0) + 1);
  }
  const sources = Array.from(sourceCounts, ([title, count]) =>
    count === 1 ? title : `${count}× ${title}`,
  );
  return {
    kind: "cost_modifier",
    operation: modifiers[0].operation,
    amount,
    sourceTitle: sources.join(" + "),
  };
}

export function serverStatusChips(
  statuses: VisibleServerStatus[] | undefined,
  locale: AppLocale | string = "de",
): ServerStatusChipView[] {
  const groups = new Map<
    string,
    | Exclude<VisibleServerStatus, VisibleServerCostModifierStatus>
    | CostModifierGroup
  >();
  for (const status of statuses ?? []) {
    if (status.kind !== "cost_modifier") {
      groups.set(status.id, status);
      continue;
    }
    const key = `server_status:${status.targetServerId}:${status.costKind}:${status.operation}`;
    const group = groups.get(key);
    if (Array.isArray(group)) group.push(status);
    else groups.set(key, [status]);
  }
  return Array.from(groups, ([key, group]) => {
    const status = Array.isArray(group)
      ? combinedServerCostModifier(group)
      : group;
    const tooltip = serverStatusTooltip(status, locale);
    return {
      key,
      label: serverStatusLabel(status, locale),
      ariaLabel: tooltip,
      tooltip,
      tone: serverStatusTone(status),
    };
  });
}

export function serverStatusTooltip(
  status: ServerStatusPresentation,
  locale: AppLocale | string = "de",
): string {
  switch (status.kind) {
    case "run_prohibited":
      switch (status.reason) {
        case "different_fort_has_persistent_run_lock":
          return actionPresentationText(locale, "statusRunProhibitedByDestinationLock", {
            source: status.sourceTitle,
          });
        case "access_prohibition_until_turn_end":
          return actionPresentationText(
            locale,
            "statusRunProhibitedUntilTurnEnd",
            { source: status.sourceTitle },
          );
        case "required_corp_activity_during_latest_corp_turn_missing":
          return actionPresentationText(locale, "statusRunProhibited", {
            source: status.sourceTitle,
          });
      }
    case "cost_modifier":
      return actionPresentationText(
        locale,
        status.operation === "increase"
          ? "statusCostIncrease"
          : "statusCostReduction",
        {
          source: status.sourceTitle,
          amount: status.amount,
          credits: actionPresentationNoun(locale, "credit", status.amount),
        },
      );
    case "run_payment_restriction":
      return actionPresentationText(locale, "statusPaymentRestriction", {
        source: status.sourceTitle,
      });
    case "ice_strength_reduction_for_turn":
      return actionPresentationText(
        locale,
        "statusIceStrengthReductionForTurn",
        {
          source: status.sourceTitle,
          amount: status.amount,
        },
      );
    case "during_run_ice_rez_support":
      return actionPresentationText(locale, "statusRezSupport", {
        source: status.sourceTitle,
      });
  }
  return assertNeverServerStatus(status);
}

function serverStatusLabel(
  status: ServerStatusPresentation,
  locale: AppLocale | string = "de",
): string {
  switch (status.kind) {
    case "run_prohibited":
      return actionPresentationText(locale, "statusLabelRunProhibited");
    case "cost_modifier":
      return `ICE-Install ${status.operation === "increase" ? "+" : "−"}${status.amount}`;
    case "run_payment_restriction":
      return actionPresentationText(locale, "statusLabelStealthBlocked");
    case "ice_strength_reduction_for_turn":
      return actionPresentationText(locale, "statusLabelIceStrengthReduction", {
        amount: status.amount,
      });
    case "during_run_ice_rez_support":
      return "ICE-Rez ½";
  }
  return assertNeverServerStatus(status);
}

function serverStatusTone(
  status: ServerStatusPresentation,
): ServerStatusChipView["tone"] {
  switch (status.kind) {
    case "run_prohibited":
      return "blocking";
    case "cost_modifier":
      return status.operation === "increase"
        ? "cost_increase"
        : "cost_reduction";
    case "run_payment_restriction":
      return "payment_restriction";
    case "ice_strength_reduction_for_turn":
      return "cost_reduction";
    case "during_run_ice_rez_support":
      return "rez_support";
  }
  return assertNeverServerStatus(status);
}

function assertNeverServerStatus(status: never): never {
  throw new Error(`Unsupported server status: ${JSON.stringify(status)}`);
}
