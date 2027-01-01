import {
  accessNoticeText,
  accessOverview,
  type AccessNotice,
} from "./access-review-text";
import type { AccessOrigin } from "./access-review-derivation";
import { accessRevealStatusLabel } from "../../app/action-board/access";
import {
  optionPresentation,
  type SelectionId,
} from "../../lib/presented-player-view";
import { Award as AgendaIcon, Check, Eye, Trash2 } from "lucide-react";
import { useRef } from "react";
import { useModalFocus } from "../app-shell/useModalFocus";
import { DialogCloseButton } from "../app-shell/DialogCloseButton";
import type {
  AccessProgress,
  CardDefinitionId,
  MatchEventId,
  Side,
} from "@netgrid/shared";
import type {
  LegalAction,
  VisibleChoiceRequest,
} from "../../lib/presented-player-view";
import type { DamageImpactCue } from "../../app/action-cues";
import { useLocale, useTranslations } from "use-intl/react";
import type { AccessPresentationOutcome } from "../../app/access-presentation";

import {
  type AccessPresentationId,
  accessDecisionDisplayLabel,
  accessDecisionLabel,
  accessRevealActionGroups,
  shouldKeepAccessRevealOpen,
} from "../../app/access-reveal-ui";
import {
  choiceOptionPresentationLabel,
  interactionAmbienceClassName,
} from "../../app/action-board-ui";
import { CardView } from "../cards/CardView";
import type { DisplayVisibleCard } from "../cards/card-view-model";
import type { CardDisplayMode } from "../settings/settings-model";
import { CostChips } from "./ActionControls";
import { DamageImpactMeter } from "./DamageImpactMeter";
import { WindowEventIcon } from "./WindowEventIcon";
import { AccessProgressSummary } from "./AccessProgressSummary";
import {
  useCardDisplayPresentations,
  useCardDisplayTextResolver,
} from "../cards/card-display-settings";

const reviewCardPreviewStyle = {
  justifySelf: "center",
  width: "min(156px, 100%)",
} as const;

export type EventWindowSourceCard = {
  definitionId: CardDefinitionId;
  title: string;
};

export type AccessReveal = {
  eventId: AccessPresentationId;
  kind:
    | "access"
    | "archives_reveal"
    | "gypsy_rd_reveal"
    | "hq_agenda_reveal"
    | "security_purge_reveal";
  actorSide: Side;
  viewerSide: Side;
  serverLabel: string;
  accessOrigin?: AccessOrigin | null;
  archivesRevealCount?: number;
  description?: {
    kind: "hq_agendas" | "rd_cards" | "gypsy_rd";
    source: EventWindowSourceCard;
    count: number;
  };
  accessProgress?: AccessProgress;
  hasMoreAccesses?: boolean;
  card?: DisplayVisibleCard;
  revealedCards?: DisplayVisibleCard[];
  actions: LegalAction[];
  status?: AccessNotice | undefined;
  followupNotices?: AccessNotice[];
  outcome?: AccessPresentationOutcome;
  sourceCardDisposition?: "revealed" | "trashed";
  dismissLabel?: "finishViewing" | "seen";
  choice?: VisibleChoiceRequest;
  choiceAction?: LegalAction;
};

export type ExposeReview = {
  eventId: MatchEventId;
  actorSide: Side;
  viewerSide: Side;
  cards: DisplayVisibleCard[];
  serverLabels: string[];
  title: string;
  description: string;
  outermostIce?: {
    stateVersion: number;
    source: EventWindowSourceCard;
    serverIds: string[];
    positionKeys: string[];
  };
};

export function AccessRevealModal({
  reveal,
  displayMode,
  disabled,
  damageImpact = null,
  onAction,
  onChoiceOption,
  onDamageDismiss,
  onDismiss,
}: {
  reveal: AccessReveal;
  displayMode: CardDisplayMode;
  disabled: boolean;
  damageImpact?: DamageImpactCue | null;
  onAction(action: LegalAction): boolean | void;
  onChoiceOption?: (
    action: LegalAction,
    choiceId: SelectionId,
    selectedOptionId: SelectionId,
  ) => void;
  onDamageDismiss?(): void;
  onDismiss(): void;
}) {
  const locale = useLocale();
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useModalFocus({
    dialogRef,
    initialFocusRef: closeRef,
    ...(!damageImpact ? { onDismiss } : {}),
  });
  const displayText = useCardDisplayTextResolver();
  const cardPresentationsById = useCardDisplayPresentations();
  const t = useTranslations("Actions.access");
  const { primaryActions, declineAction } = accessRevealActionGroups(
    reveal.actions,
  );
  const hasTrashDecision = primaryActions.some(
    (action) =>
      action.type === "trash_accessed_card" || action.type === "trash_resource",
  );
  const accessAmbienceClass = [
    interactionAmbienceClassName("access"),
    damageImpact
      ? interactionAmbienceClassName("damage")
      : hasTrashDecision || reveal.outcome?.kind === "trashed"
        ? interactionAmbienceClassName("trash")
        : "",
  ]
    .filter(Boolean)
    .join(" ");
  const runAction = (action: LegalAction) => {
    const submitted = onAction(action);
    if (
      submitted === false ||
      shouldKeepAccessRevealOpen(action, reveal.hasMoreAccesses)
    )
      return;
    onDismiss();
  };
  const runChoiceOption = (selectedOptionId: SelectionId) => {
    if (!reveal.choice || !reveal.choiceAction || !onChoiceOption) return;
    onChoiceOption(
      reveal.choiceAction,
      reveal.choice.choiceId,
      selectedOptionId,
    );
  };
  const isArchivesReveal = reveal.kind === "archives_reveal";
  const isGypsyReveal = reveal.kind === "gypsy_rd_reveal";
  const isHqAgendaReveal = reveal.kind === "hq_agenda_reveal";
  const isSecurityPurgeReveal = reveal.kind === "security_purge_reveal";
  const overview = accessOverview(reveal, locale, t);
  const sourceDescription = reveal.description;
  const sourceTitle = sourceDescription
    ? displayText(
        sourceDescription.source.definitionId,
        sourceDescription.source.title,
      ).title
    : undefined;
  if ((isGypsyReveal || isSecurityPurgeReveal) && !sourceTitle)
    throw new Error("access_reveal_source_card_missing");
  const description = sourceDescription
    ? t(`sourceDescription.${sourceDescription.kind}`, {
        source: sourceTitle!,
        count: sourceDescription.count,
        actor:
          reveal.actorSide === reveal.viewerSide ? "you" : reveal.actorSide,
      })
    : overview.description;
  if (reveal.sourceCardDisposition && !sourceTitle)
    throw new Error("access_reveal_disposition_source_missing");
  const revealedCardStatus = reveal.sourceCardDisposition
    ? t(
        reveal.sourceCardDisposition === "trashed"
          ? "cardTrashedBy"
          : "cardRevealedBy",
        { source: sourceTitle! },
      )
    : isHqAgendaReveal
      ? t("review.revealedHq")
      : undefined;
  const rdRevealLabel = t("review.rdReveal");
  const title = isGypsyReveal
    ? sourceTitle
    : isArchivesReveal
      ? t("archivesRevealed")
      : isHqAgendaReveal
        ? t("hqAgendasRevealed")
        : isSecurityPurgeReveal
          ? sourceTitle
          : t("accessTo", {
              server: overview.title,
            });
  const progress = reveal.accessProgress;
  const progressGroup =
    progress?.currentAccessGroup === "installed_upgrades"
      ? "installed_upgrades"
      : progress?.serverCardOrigin;
  const eyebrow = isGypsyReveal
    ? rdRevealLabel
    : isArchivesReveal
      ? t("archives")
      : isHqAgendaReveal
        ? t("review.hqReveal")
        : isSecurityPurgeReveal
          ? rdRevealLabel
          : progress && progressGroup
            ? t(`progress.current.${progressGroup}`, {
                current:
                  progress.currentAccessGroup === "installed_upgrades"
                    ? progress.installedUpgradesAccessed
                    : progress.serverCardsAccessed,
                total:
                  progress.currentAccessGroup === "installed_upgrades"
                    ? progress.installedUpgradesTotal
                    : progress.serverCardsTotal,
              })
            : t("access");
  const visibleRevealedCards = reveal.revealedCards ?? [];
  const singleRevealedCard =
    visibleRevealedCards.length === 1 ? visibleRevealedCards[0] : null;
  const revealedCardsTestId = isGypsyReveal
    ? "gypsy-rd-reveal-cards"
    : isSecurityPurgeReveal
      ? "security-purge-reveal-cards"
      : "archives-reveal-cards";
  const outcome = reveal.outcome;
  if (outcome && (!reveal.card?.known || !reveal.card.definitionId))
    throw new Error("access_outcome_visible_card_missing");
  const statusText = outcome
    ? t(`outcome.${outcome.kind}`, {
        card: displayText(reveal.card!.definitionId, reveal.card!.title ?? "")
          .title,
        actor:
          outcome.actorSide === reveal.viewerSide ? "you" : outcome.actorSide,
      })
    : reveal.status
      ? accessNoticeText(t, reveal.status)
      : reveal.card
        ? accessRevealStatusLabel(
            reveal.card,
            reveal.actions,
            reveal.actorSide,
            reveal.viewerSide,
            overview.server,
            locale,
          )
        : null;
  const decisionContext = {
    cardType: reveal.card?.type,
    cardTitle:
      reveal.card?.known && reveal.card.title
        ? displayText(reveal.card.definitionId, reveal.card.title).title
        : undefined,
    hasMoreAccesses: reveal.hasMoreAccesses,
    locale,
  };
  const choiceOptions =
    reveal.choice && reveal.choiceAction
      ? reveal.choice.options.filter((option) => option.selectable !== false)
      : [];

  return (
    <div
      className="accessRevealOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="access-reveal-title"
    >
      <div className="accessRevealBackdrop" aria-hidden="true" />
      <section
        ref={dialogRef}
        tabIndex={-1}
        className={`accessRevealPanel ${accessAmbienceClass}`}
      >
        <div className="accessRevealHeader">
          <div className="accessRevealHeadingText">
            <p className="eyebrow">{eyebrow}</p>
            <h2 id="access-reveal-title">{title}</h2>
            {!progress && overview.source ? (
              <p className="accessRevealSource">{overview.source}</p>
            ) : null}
            <p>{description}</p>
          </div>
          <div className="accessRevealHeaderActions">
            {damageImpact ? null : (
              <DialogCloseButton
                buttonRef={closeRef}
                label={t("closeWindow")}
                onDismiss={onDismiss}
              />
            )}
          </div>
        </div>
        {progress ? <AccessProgressSummary progress={progress} /> : null}
        {visibleRevealedCards.length > 1 ? (
          <div className="exposeReviewCards" data-testid={revealedCardsTestId}>
            {visibleRevealedCards.map((card, index) => (
              <div
                className="exposeReviewCard"
                key={`${reveal.eventId}-${card.definitionId ?? card.instanceId}-${index}`}
              >
                <div style={reviewCardPreviewStyle}>
                  <CardView card={card} displayMode={displayMode} preview />
                </div>
                <div className="exposeReviewCardText">
                  <strong>
                    {card.known
                      ? displayText(card.definitionId, card.title ?? "").title
                      : null}
                  </strong>
                  <span>
                    {isGypsyReveal
                      ? gypsyRevealCardStatus(card.type, index, t)
                      : (revealedCardStatus ?? t("nowFaceupArchives"))}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : null}
        <div
          className={`accessRevealBody${singleRevealedCard ? " hasSingleRevealedCard" : ""}${damageImpact ? " hasDamageImpact" : ""}`}
        >
          {reveal.card ? (
            <div className="accessRevealCard">
              <CardView card={reveal.card} displayMode={displayMode} preview />
            </div>
          ) : singleRevealedCard ? (
            <div
              className="accessRevealCard accessRevealSingleRevealedCard"
              data-testid={revealedCardsTestId}
            >
              <CardView
                card={singleRevealedCard}
                displayMode={displayMode}
                preview
              />
              <div className="exposeReviewCardText">
                <strong>
                  {singleRevealedCard.known
                    ? displayText(
                        singleRevealedCard.definitionId,
                        singleRevealedCard.title ?? "",
                      ).title
                    : null}
                </strong>
                <span>
                  {isGypsyReveal
                    ? gypsyRevealCardStatus(singleRevealedCard.type, 0, t)
                    : (revealedCardStatus ?? t("nowFaceupArchives"))}
                </span>
              </div>
            </div>
          ) : null}
          <div className="accessRevealDecision">
            {damageImpact ? (
              <AccessDamageStage
                cue={damageImpact}
                {...(reveal.card?.known && reveal.card.title
                  ? {
                      sourceTitle: displayText(
                        reveal.card.definitionId,
                        reveal.card.title,
                      ).title,
                    }
                  : {})}
              />
            ) : (
              <>
                <WindowEventIcon
                  side={reveal.actorSide}
                  kind={
                    outcome?.kind === "trashed"
                      ? "trash"
                      : outcome?.kind === "stolen"
                        ? "agenda"
                        : "access"
                  }
                />
                {reveal.followupNotices?.map(notice => (
                  <p key={notice.kind} className="accessRevealStatus">
                    {accessNoticeText(t, notice)}
                  </p>
                ))}
                <p className="accessRevealStatus">{statusText}</p>
                <div className="accessRevealActions">
                  {choiceOptions.length > 0
                    ? choiceOptions.map((option) => (
                        <button
                          className="button accessRevealActionButton primary"
                          key={option.id}
                          onClick={() => runChoiceOption(option.id)}
                          disabled={disabled || !onChoiceOption}
                          type="button"
                          data-testid={`gypsy-rd-reveal-choice-${option.id}`}
                        >
                          {optionPresentation(option) === "reveal_next" ? (
                            <Eye size={15} />
                          ) : (
                            <Check size={15} />
                          )}
                          <span className="accessRevealActionLabel">
                            {choiceOptionPresentationLabel(
                              reveal.choice!,
                              option,
                              locale,
                              cardPresentationsById,
                            )}
                          </span>
                        </button>
                      ))
                    : primaryActions.map((action) => {
                        const label = accessDecisionLabel(
                          action,
                          overview.server,
                          decisionContext,
                        );
                        const displayLabel = accessDecisionDisplayLabel(
                          action,
                          overview.server,
                          decisionContext,
                        );
                        return (
                          <button
                            className={`button accessRevealActionButton primary ${action.type === "trash_accessed_card" || action.type === "trash_resource" ? "dangerButton" : ""}`}
                            key={action.actionId}
                            onClick={() => runAction(action)}
                            disabled={disabled}
                            aria-label={label}
                            title={label}
                          >
                            {action.type === "trash_accessed_card" ||
                            action.type === "trash_resource" ? (
                              <Trash2 size={15} />
                            ) : (
                              <AgendaIcon size={15} />
                            )}
                            <span className="accessRevealActionLabel">
                              {displayLabel}
                            </span>
                            <CostChips action={action} />
                          </button>
                        );
                      })}
                  {choiceOptions.length === 0 && declineAction ? (
                    <button
                      className="button accessRevealActionButton"
                      onClick={() => runAction(declineAction)}
                      disabled={disabled}
                    >
                      <Check size={15} />
                      <span className="accessRevealActionLabel">
                        {accessDecisionLabel(
                          declineAction,
                          overview.server,
                          decisionContext,
                        )}
                      </span>
                    </button>
                  ) : null}
                  {choiceOptions.length === 0 && reveal.actions.length === 0 ? (
                    <button
                      className="button accessRevealActionButton"
                      onClick={onDismiss}
                    >
                      <Check size={15} />
                      <span className="accessRevealActionLabel">
                        {outcome?.kind === "stolen"
                          ? t("confirmAgenda")
                          : reveal.dismissLabel
                            ? t(`review.${reveal.dismissLabel}`)
                            : "OK"}
                      </span>
                    </button>
                  ) : null}
                </div>
              </>
            )}
          </div>
        </div>
        {damageImpact ? (
          <div className="accessDamageFooter">
            <button
              ref={closeRef}
              className="button primary accessDamageContinue"
              onClick={onDamageDismiss}
              disabled={!onDamageDismiss}
              type="button"
            >
              <Check size={15} />
              {t("continue")}
            </button>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function AccessDamageStage({
  cue,
  sourceTitle,
}: {
  cue: DamageImpactCue;
  sourceTitle?: string;
}) {
  const t = useTranslations("Actions.access");
  const damageT = useTranslations("Actions.damage");
  const displayText = useCardDisplayTextResolver();
  const typeLabel = t(`damageType.${cue.damageType}`);
  const sourceLabel = cue.sourceDefinitionId
    ? displayText(cue.sourceDefinitionId, cue.sourceLabel).title
    : (sourceTitle ?? cue.sourceLabel);
  const gripLabel =
    cue.runnerGripBefore !== undefined && cue.runnerGripAfter !== undefined
      ? t("gripTransition", {
          before: cue.runnerGripBefore,
          after: cue.runnerGripAfter,
        })
      : cue.runnerGripAfter !== undefined
        ? damageT("gripNow", { value: cue.runnerGripAfter })
        : damageT("gripPool");
  const damageSentence = t("damageSentence", {
    amount: cue.amount,
    type: typeLabel,
    source: `${sourceLabel}${/[.!?]$/.test(sourceLabel.trim()) ? "" : "."}`,
  });
  return (
    <div
      className={`accessDamageStage damage-${cue.damageType}${cue.flatline ? " is-flatline" : ""}`}
      data-testid="access-damage-stage"
    >
      <WindowEventIcon kind={`${cue.damageType}-damage`} side="runner" />
      <strong className="accessDamageTitle">
        {cue.flatline ? damageT("flatline") : typeLabel}
      </strong>
      <p className="accessRevealStatus">{damageSentence}</p>
      <DamageImpactMeter cue={cue} ariaLabel={gripLabel} compact />
      <div className="accessDamageStats">
        {cue.runnerGripBefore !== undefined &&
        cue.runnerGripAfter !== undefined ? (
          <span>
            {t("gripTransition", {
              before: cue.runnerGripBefore,
              after: cue.runnerGripAfter,
            })}
          </span>
        ) : null}
        <span>{t("damageAmount", { amount: cue.amount })}</span>
        {cue.damageType === "core" && cue.coreDamageAfter !== undefined ? (
          <span>{t("coreDamageAmount", { amount: cue.coreDamageAfter })}</span>
        ) : null}
      </div>
    </div>
  );
}

function gypsyRevealCardStatus(
  cardType: DisplayVisibleCard["type"],
  index: number,
  t: (key: any, values?: any) => string,
): string {
  if (cardType === "agenda") return t("gypsyAgenda", { position: index + 1 });
  return t("gypsyRevealed", { position: index + 1 });
}

export function ExposeReviewModal({
  review,
  displayMode,
  onDismiss,
}: {
  review: ExposeReview;
  displayMode: CardDisplayMode;
  onDismiss(): void;
}) {
  const t = useTranslations("Actions.access");
  const displayText = useCardDisplayTextResolver();
  const outermostIce = review.outermostIce;
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useModalFocus({
    dialogRef,
    initialFocusRef: closeRef,
    ...(!outermostIce ? { onDismiss } : {}),
  });
  return (
    <div
      className="accessRevealOverlay exposeReviewOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expose-review-title"
    >
      <div className="accessRevealBackdrop" aria-hidden="true" />
      <section
        ref={dialogRef}
        tabIndex={-1}
        className={`accessRevealPanel exposeReviewPanel ${outermostIce ? "outermostIceReviewPanel " : ""}${interactionAmbienceClassName("access")}`}
      >
        <div className="accessRevealHeader">
          <div>
            <p className="eyebrow">
              {outermostIce
                ? displayText(
                    outermostIce.source.definitionId,
                    outermostIce.source.title,
                  ).title
                : t("view")}
            </p>
            <h2 id="expose-review-title">
              {outermostIce
                ? t("outermostIceExposed", { count: review.cards.length })
                : review.title}
            </h2>
            {outermostIce ? null : <p>{review.description}</p>}
          </div>
          <div className="accessRevealHeaderActions">
            <WindowEventIcon kind="access" side={review.actorSide} />
            {outermostIce ? null : (
              <DialogCloseButton
                buttonRef={closeRef}
                label={t("closeView")}
                onDismiss={onDismiss}
              />
            )}
          </div>
        </div>
        <div className="exposeReviewCards" data-testid="expose-review-cards">
          {review.cards.map((card, index) => (
            <div
              className="exposeReviewCard"
              key={`${review.eventId}-${card.definitionId ?? card.instanceId}-${index}`}
            >
              <div style={reviewCardPreviewStyle}>
                <CardView card={card} displayMode={displayMode} preview />
              </div>
              <div className="exposeReviewCardText">
                <strong>
                  {card.known
                    ? displayText(card.definitionId, card.title ?? "").title
                    : null}
                </strong>
                {review.serverLabels[index] ? (
                  <span>{review.serverLabels[index]}</span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
        <div className="accessRevealActions exposeReviewActions">
          <button
            className="button primary"
            onClick={onDismiss}
            autoFocus={Boolean(outermostIce)}
            type="button"
            data-testid="expose-review-dismiss"
          >
            <Check size={15} />
            {t("seen")}
          </button>
        </div>
      </section>
    </div>
  );
}
