import type { VisibleCard, VisibleEffectiveSubroutine } from "@netgrid/shared";
import type { IceModifierBadgeView } from "../../app/action-board-ui";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../app/public-card-presentation";
import {
  actionPresentationNoun,
  actionPresentationText,
  normalizeActionPresentationLocale,
} from "../../i18n/action-presentation";
import { CounterHelpTooltipTrigger } from "../game-board/CounterHelpTooltip";
import { SubroutineIcon } from "./CardTextRendering";

function additionalSubroutineEffect(
  subroutine: VisibleEffectiveSubroutine,
  locale: string,
): string {
  if (subroutine.type === "end_the_run")
    return actionPresentationText(locale, "choicePrintedEndRun");
  if (subroutine.type === "end_the_run_unless_runner_pays") {
    const amount = subroutine.amount;
    if (amount === undefined || !Number.isSafeInteger(amount) || amount < 0)
      throw new Error("additional_ice_subroutine_badge_payment_invalid");
    return actionPresentationText(
      locale,
      "choicePrintedEndRunUnlessRunnerPays",
      {
        amount,
        credits: actionPresentationNoun(locale, "credit", amount),
      },
    ).replace(/\.$/, "");
  }
  throw new Error(
    `additional_ice_subroutine_badge_effect_unsupported:${subroutine.type}`,
  );
}

/** Additional run-ending subroutines from the current, attributed Engine quote. */
export function additionalIceEndRunBadgesForCard(
  card: VisibleCard,
  locale: string,
  presentationsById: PublicCardPresentationsById = {},
  existingBadges: readonly IceModifierBadgeView[] = [],
): IceModifierBadgeView[] {
  if (!card.known || card.type !== "ice" || !card.rezzed || card.maintenance)
    return [];
  const quote = card.effectiveRunQuote;
  if (!quote) return [];
  if (
    quote.iceInstanceId !== card.instanceId ||
    quote.iceDefinitionId !== card.definitionId
  )
    throw new Error("additional_ice_subroutine_badge_quote_binding_invalid");
  const representedSources = new Set(
    existingBadges.map((badge) => badge.sourceDefinitionId),
  );
  const groups = new Map<
    string,
    { source: string; effect: string; positions: number[] }
  >();
  quote.subroutines.forEach((subroutine, index) => {
    if (
      !subroutine.dynamicSourceKind ||
      (subroutine.type !== "end_the_run" &&
        subroutine.type !== "end_the_run_unless_runner_pays")
    )
      return;
    const { sourceDefinitionId, sourceTitle } = subroutine;
    if (sourceDefinitionId === undefined || !sourceTitle?.trim())
      throw new Error("additional_ice_subroutine_badge_source_missing");
    if (representedSources.has(sourceDefinitionId)) return;
    const key = `${sourceDefinitionId}:${subroutine.type}:${subroutine.amount ?? ""}`;
    const group = groups.get(key);
    if (group) {
      group.positions.push(index + 1);
      return;
    }
    groups.set(key, {
      source:
        publicCardTitle(
          sourceDefinitionId,
          presentationsById,
          normalizeActionPresentationLocale(locale),
        ) ?? sourceTitle,
      effect: additionalSubroutineEffect(subroutine, locale),
      positions: [index + 1],
    });
  });
  return Array.from(groups, ([key, group]) => {
    const amount = group.positions.length;
    const tooltip = actionPresentationText(
      locale,
      amount === 1
        ? "tooltipAdditionalSubroutine"
        : "tooltipAdditionalSubroutines",
      { ...group, amount, positions: group.positions.join(", ") },
    );
    return {
      key: `additional-subroutine:${key}`,
      shortLabel: `+${amount}`,
      ariaLabel: tooltip,
      tooltip,
      testId: "additional-ice-subroutine-badge",
    };
  });
}

export function AdditionalIceEndRunBadges({
  badges,
  onHelpTooltipVisibilityChange,
}: {
  badges: readonly IceModifierBadgeView[];
  onHelpTooltipVisibilityChange(visible: boolean): void;
}) {
  return badges.map((badge) => (
    <CounterHelpTooltipTrigger
      key={badge.key}
      className="variableSubroutineBadge"
      data-testid={badge.testId}
      ariaLabel={badge.ariaLabel}
      tooltip={badge.tooltip}
      onVisibilityChange={onHelpTooltipVisibilityChange}
    >
      <SubroutineIcon />
      <span>{badge.shortLabel}</span>
    </CounterHelpTooltipTrigger>
  ));
}
