import type { OptionContext } from "./option-context";
import { actionPresentationText } from "../../i18n/action-presentation";
import { localizedServerDisplayLabel } from "./servers";
import { optionPresentation } from "../../lib/presented-player-view";
import { isCardDefinitionId } from "@netgrid/shared";
import { publicCardTitle } from "../public-card-presentation";
import { boardCardActionLabel } from "./card-menu";
import { installAgendaPointCostChip } from "./costs";

export function corpInstallOption({
  choice,
  metadata,
  locale,
  cardTitle,
  normalizedLocale,
  creditLabel,
  option,
}: OptionContext): string | undefined {
  if (
    choice.presentationKey === "corp_score_draw_or_install" &&
    metadata?.optionKind === "draw"
  ) {
    const amount = metadata.amount;
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 1
    )
      throw Error("score_build_draw_presentation_missing");
    return actionPresentationText(locale, "choiceDrawCards", { amount });
  }
  const cost = metadata?.creditCost;
  if (
    cardTitle &&
    metadata?.targetServerId &&
    typeof cost === "number" &&
    Number.isSafeInteger(cost) &&
    cost >= 0
  ) {
    const server =
      metadata.targetServerId === "new_remote"
        ? actionPresentationText(locale, "choiceInstallLocationNewRemote")
        : localizedServerDisplayLabel(
            metadata.targetServerId,
            normalizedLocale,
          );
    const label = actionPresentationText(
      locale,
      "choiceInstallCardAtServerForCredits",
      {
        card: cardTitle,
        server,
        amount: cost,
        credits: creditLabel(cost),
      },
    );
    if (metadata.iceInstallIndex !== undefined)
      return (
        label +
        actionPresentationText(locale, "choiceInstallIcePosition", {
          position: metadata.iceInstallIndex + 1,
        })
      );
    return choice.presentationKey !== "corp_hq_upgrade_install" &&
      choice.presentationKey !== "corp_upgrade_exchange" &&
      metadata?.secondaryAmount !== undefined
      ? label +
          actionPresentationText(locale, "choiceReplaceRootPosition", {
            position: metadata.secondaryAmount,
          })
      : label;
  }
  return `[missing choice option: corp_scored_ice_install/${option.id}]`;
}

export function corpArchivesRootRezOption({
  option,
  locale,
  metadata,
  cardTitle,
  creditLabel,
}: OptionContext): string | undefined {
  if (optionPresentation(option) === "decline")
    return actionPresentationText(locale, "choiceDoNotRez");
  const cost = metadata?.creditCost;
  if (
    optionPresentation(option) === "rez" &&
    cardTitle &&
    typeof cost === "number" &&
    Number.isSafeInteger(cost) &&
    cost >= 0
  )
    return actionPresentationText(locale, "choiceRezCardForCredits", {
      card: cardTitle,
      amount: cost,
      credits: creditLabel(cost),
    });
  return `[missing choice option: corp_archives_root_rez/${option.id}]`;
}

export function iceReserveOption({
  choice,
  option,
  locale,
  metadata,
  cardTitle,
  normalizedLocale,
}: OptionContext): string | undefined {
  if (optionPresentation(option) === "decline" || option.value === "decline")
    return actionPresentationText(locale, "choicePass");
  const credits = metadata?.creditCost,
    server = metadata?.targetServerId;
  if (
    !cardTitle ||
    typeof credits !== "number" ||
    !Number.isSafeInteger(credits) ||
    credits < 0 ||
    typeof server !== "string"
  )
    throw Error("ice_reserve_choice_binding_missing");
  if (choice.presentationKey === "ice_reserve_turn") {
    const index = metadata?.iceInstallIndex;
    if (!Number.isSafeInteger(index) || index! < 0)
      throw Error("ice_reserve_position_missing");
    return actionPresentationText(locale, "choiceInstallTurnIceReserve", {
      card: cardTitle,
      server: localizedServerDisplayLabel(server, normalizedLocale),
      position: index! + 1,
      credits,
    });
  }
  return actionPresentationText(locale, "choiceInstallIceReserve", {
    card: cardTitle,
    server: localizedServerDisplayLabel(server, normalizedLocale),
    credits,
  });
}

export function advancementPlacementOption({
  metadata,
  cardPresentationsById,
  normalizedLocale,
  locale,
}: OptionContext): string | undefined {
  const placements = metadata?.placements ?? [];
  const placementTitle = (placement: (typeof placements)[number]) => {
    if (!isCardDefinitionId(placement.definitionId))
      throw new Error("choice_placement_presentation_missing_definition");
    const title =
      publicCardTitle(
        placement.definitionId,
        cardPresentationsById,
        normalizedLocale,
      ) ?? placement.title;
    return placement.serverId && placement.rootPosition
      ? `${title} (${localizedServerDisplayLabel(placement.serverId, normalizedLocale)} · ${placement.rootPosition})`
      : title;
  };
  if (placements.length === 0)
    return actionPresentationText(locale, "choiceNoAdvancementCounters");
  if (placements.length === 1)
    return actionPresentationText(locale, "choicePlaceAdvancementCounters", {
      amount: placements[0]!.amount,
      target: metadata?.targetServerId
        ? `${placementTitle(placements[0]!)} (${localizedServerDisplayLabel(metadata.targetServerId, normalizedLocale)})`
        : placementTitle(placements[0]!),
    });
  if (placements.length === 2)
    return actionPresentationText(
      locale,
      "choicePlaceAdvancementCountersSplit",
      {
        firstAmount: placements[0]!.amount,
        firstTarget: placementTitle(placements[0]!),
        secondAmount: placements[1]!.amount,
        secondTarget: placementTitle(placements[1]!),
      },
    );
  return placements
    .map((placement) =>
      actionPresentationText(locale, "choicePlaceAdvancementCounters", {
        amount: placement.amount,
        target: placementTitle(placement),
      }),
    )
    .join(", ");
}

export function advancementMoveOption({
  metadata,
  numericValue,
  locale,
  cardPresentationsById,
  normalizedLocale,
}: OptionContext): string | undefined {
  if (
    metadata?.sourceTitle &&
    metadata.targetTitle &&
    Number.isFinite(numericValue)
  ) {
    if (
      !isCardDefinitionId(metadata.sourceDefinitionId) ||
      !isCardDefinitionId(metadata.targetDefinitionId)
    )
      throw new Error(
        "choice_advancement_move_presentation_missing_definition",
      );
    return actionPresentationText(locale, "choiceMoveAdvancementCounters", {
      amount: numericValue,
      source:
        publicCardTitle(
          metadata.sourceDefinitionId,
          cardPresentationsById,
          normalizedLocale,
        ) ?? metadata.sourceTitle,
      target:
        publicCardTitle(
          metadata.targetDefinitionId,
          cardPresentationsById,
          normalizedLocale,
        ) ?? metadata.targetTitle,
    });
  }
  return actionPresentationText(locale, "choiceNoAdvancementCounters");
}

export function corpStartRezOption({
  option,
  locale,
  cardTitle,
  metadata,
  creditLabel,
}: OptionContext): string | undefined {
  if (optionPresentation(option) === "pass")
    return actionPresentationText(locale, "choiceDoNotRez");
  if (cardTitle) {
    const amount = Number(metadata?.creditCost);
    if (Number.isFinite(amount))
      return actionPresentationText(locale, "choiceRezCardForCredits", {
        card: cardTitle,
        amount,
        credits: creditLabel(amount),
      });
  }
  return undefined;
}

export function reserveTradeOption(data: OptionContext): string {
  const { cardTitle, option, locale } = data;
  if (!cardTitle) throw Error("reserve_trade_title_missing");
  if (option.metadata?.optionKind === "sell") {
    const credits = option.metadata.creditAmount;
    if (!Number.isSafeInteger(credits) || credits! < 0)
      throw Error("reserve_trade_sale_amount_missing");
    return actionPresentationText(locale, "choiceSellReserveTrade", {
      card: cardTitle,
      credits: credits!,
    });
  }
  if (option.metadata?.optionKind === "keep")
    return actionPresentationText(locale, "choiceKeepReserveTrade", {
      card: cardTitle,
    });
  if (option.metadata?.optionKind === "return")
    return actionPresentationText(locale, "choiceReturnReserveTrade", {
      card: cardTitle,
    });
  if (option.metadata?.optionKind !== "install")
    throw Error("reserve_trade_option_invalid");
  return runnerDrawInstallOption(data);
}

export function runnerDrawInstallOption({
  view,
  option,
  cardTitle,
  cardPresentationsById,
  normalizedLocale,
  creditLabel,
}: OptionContext): string {
  if (!view || !option.runnerInstallAction || !cardTitle)
    throw Error("runner_draw_install_presentation_binding_missing");
  const action = option.runnerInstallAction;
  const label = boardCardActionLabel(
    view,
    action,
    cardPresentationsById,
    normalizedLocale,
  );
  const credits = action.costs.reduce((n, c) => n + (c.credits ?? 0), 0);
  const suffix =
    action.payload?.hardwareBundleUseDiscount === true
      ? ` · ${actionPresentationText(normalizedLocale, "choiceHardwareInstallBundleDiscount")}`
      : "";
  const agendaCost = installAgendaPointCostChip(action, normalizedLocale);
  const price = [`${credits} ${creditLabel(credits)}`, ...(agendaCost ? [agendaCost.label] : [])].join(" + ");
  return `${cardTitle}: ${label} · ${price}${suffix}`;
}

export function normalAdvanceRewardOption({
  cardTitle,
  metadata,
  locale,
  option,
  normalizedLocale,
  creditLabel,
}: OptionContext): string | undefined {
  if (
    !cardTitle ||
    !metadata?.targetServerId ||
    !Number.isSafeInteger(metadata.sourceRootPosition) ||
    !Number.isSafeInteger(metadata.amount) ||
    !Number.isSafeInteger(metadata.creditCost)
  )
    throw Error("choice_normal_advance_presentation_missing");
  return actionPresentationText(
    locale,
    optionPresentation(option) === "pay"
      ? "choiceNormalAdvancePay"
      : "choiceNormalAdvanceDecline",
    {
      card: cardTitle,
      server: localizedServerDisplayLabel(
        metadata.targetServerId,
        normalizedLocale,
      ),
      position: metadata.sourceRootPosition!,
      amount: metadata.amount!,
      cost: metadata.creditCost!,
      credits: creditLabel(metadata.creditCost!),
    },
  );
}

export function securityPurgeTargetsOption({
  metadata,
  locale,
  normalizedLocale,
}: OptionContext): string | undefined {
  if (metadata?.targetServerId) {
    const server =
      metadata.targetServerId === "archives"
        ? actionPresentationText(locale, "choiceInstallLocationArchives")
        : metadata.targetServerId === "new_remote"
          ? actionPresentationText(locale, "choiceInstallLocationNewRemote")
          : localizedServerDisplayLabel(
              metadata.targetServerId,
              normalizedLocale,
            );
    const variant = metadata.optionKind ?? "fixed";
    const amount = Number(variant.split(":")[1]);
    if (
      (variant.startsWith("x_strength:") ||
        variant.startsWith("x_counters:")) &&
      Number.isFinite(amount)
    )
      return actionPresentationText(locale, "choiceInstallIceAtServerWithX", {
        server,
        amount,
      });
    if (
      variant.startsWith("paid_end_the_run_subroutines:") &&
      Number.isFinite(amount)
    )
      return actionPresentationText(locale, "choiceInstallIceAtServerWithEtr", {
        server,
        amount,
      });
    if (variant.startsWith("alternate_subtype:") && metadata.targetTitle)
      return actionPresentationText(
        locale,
        "choiceInstallIceAtServerAsSubtype",
        {
          server,
          subtypes: metadata.targetTitle.replaceAll(",", "/"),
        },
      );
    return actionPresentationText(locale, "choiceInstallIceAtServer", {
      server,
    });
  }
  return undefined;
}
