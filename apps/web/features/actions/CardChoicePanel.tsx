"use client";

import {
  optionPresentation,
  visibleServerCards,
  type SelectionId,
} from "../../lib/presented-player-view";
import {
  Check,
  Clipboard,
  Eye,
  Info,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { isCardDefinitionId, type VisibleCard } from "@netgrid/shared";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { useLocale, useTranslations } from "use-intl/react";
import { actionPresentationText } from "../../i18n/action-presentation";

import {
  cardChoiceIsReadonlyPrivateLook,
  cardChoiceReadonlyConfirmationOptionId,
  cardChoiceUsesOrderedSelection,
  cardChoiceUsesReadableCards,
  cardSearchZone,
  choiceInteractionAmbience,
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
  interactionAmbienceClassName,
  isDataFortReclamationHqChoice,
  isDataFortReclamationRezChoice,
  isRevealedStackProgramReview,
  newBloodReorderTargetSequenceHint,
  runnerProgramInstallTrashChoiceInfo,
  SECURITY_PURGE_CARD_DEFINITION_ID,
} from "../../app/action-board-ui";
import { CardView } from "../cards/CardView";
import { type DisplayVisibleCard } from "../cards/card-view-model";
import { type CardDisplayMode } from "../settings/settings-model";
import {
  cardChoiceHeapPositionBadge,
  cardChoiceHeapPositionHint,
  cardChoiceOrderBadge,
  cardChoiceReadonlyPositionBadge,
  cardChoiceReadonlyPositionHint,
  isRunnerStackTopChooseOneArrangeRestChoice,
} from "./card-choice-order-badge";
import { WindowEventIcon } from "./WindowEventIcon";
import { useChoiceInspection } from "./useChoiceInspection";
import { windowEventIconKindForChoice } from "./window-event-icon-kind";
import {
  publicCardTitle,
  requirePublicCardTitle,
  type PublicCardPresentationsById,
} from "../../app/public-card-presentation";
import {
  useCardDisplayPresentations,
  useCardDisplayTextResolver,
} from "../cards/card-display-settings";

type VisibleChoice = NonNullable<PlayerView["pendingChoice"]>;
type VisibleChoiceOption = VisibleChoice["options"][number];

export function enrichVisibleChoiceCardsFromView(
  choice: VisibleChoice,
  view: PlayerView,
): VisibleChoice {
  // These private offers already identify the printed cards. Recall groups
  // copies by definition, so its preview must not reference a stack instance.
  const recall = choice.presentationKey === "runner_stack_recall";
  if (recall || choice.presentationKey === "corp_paid_rd_maintenance_search") {
    const options = choice.options.map((option) => {
      const definitionId = recall
        ? option.value
        : option.metadata?.targetDefinitionId;
      const instanceId = recall
        ? `recall-preview-${choice.choiceId}-${option.id}`
        : option.value;
      if (!isCardDefinitionId(definitionId) || typeof instanceId !== "string")
        throw Error("private_search_card_binding_missing");
      return {
        ...option,
        card: { known: true, instanceId, definitionId, title: option.label },
      };
    });
    return { ...choice, options };
  }
  if (
    choice.options.every(
      (option) => option.card || typeof option.value !== "string",
    )
  )
    return choice;
  const visibleCards = visibleCardsByInstanceId(view);
  let changed = false;
  const options = choice.options.map((option) => {
    if (option.card || typeof option.value !== "string") return option;
    const card = visibleCards.get(option.value);
    if (!card?.known) return option;
    changed = true;
    return { ...option, card };
  });
  return changed ? { ...choice, options } : choice;
}

export function CardChoicePanel({
  choice,
  action,
  view,
  disabled,
  highlighted,
  enrichCard,
  onChoiceOptions,
}: {
  choice: VisibleChoice;
  action: LegalAction;
  view: PlayerView;
  disabled: boolean;
  highlighted: boolean;
  enrichCard(card: VisibleCard): DisplayVisibleCard;
  onChoiceOptions(
    action: LegalAction,
    choiceId: SelectionId,
    selectedOptionIds: SelectionId[],
  ): void;
}) {
  const translate = useTranslations("Actions.cardChoice");
  const locale = useLocale();
  const cardPresentationsById = useCardDisplayPresentations();
  const t = cardChoiceTranslator(translate, cardPresentationsById);
  const displayText = useCardDisplayTextResolver();
  const visibleCardTitle = (card: VisibleCard | undefined) =>
    card?.known
      ? displayText(card.definitionId, card.title ?? "").title
      : undefined;
  const mixedIceReserve =
    choice.presentationKey === "ice_reserve_prepare_hq_or_archives";
  const showOptionLabel =
    mixedIceReserve ||
    choice.presentationKey === "runner_stack_recall" ||
    choice.presentationKey === "corp_paid_rd_maintenance_search";
  const optionTitle = (option: VisibleChoiceOption) =>
    option.runnerInstallAction || showOptionLabel
      ? choiceOptionPresentationLabel(
          choice,
          option,
          locale,
          cardPresentationsById,
          view,
        )
      : (visibleCardTitle(option.card) ?? option.label);
  const [selected, setSelected] = useState<SelectionId[]>([]);
  const [showOnlySelectable, setShowOnlySelectable] = useState(false);
  const minSelections = Math.max(0, Math.floor(choice.minSelections));
  const maxSelections = Math.max(
    minSelections,
    Math.floor(choice.maxSelections),
  );
  const readonlyPrivateLook = cardChoiceIsReadonlyPrivateLook(choice);
  const readonlyConfirmationOptionId = readonlyPrivateLook
    ? cardChoiceReadonlyConfirmationOptionId(choice)
    : null;
  const requiredInstall =
    choice.presentationKey === "runner_grip_install_required";
  const installChoice =
    requiredInstall || choice.presentationKey === "runner_draw_install";
  const hasDisplayOnlyOptions =
    !installChoice &&
    !readonlyPrivateLook &&
    choice.options.some((option) => option.selectable === false);
  const { visibleOptions, skipInstall } = cardChoiceDisplayOptions(
    choice,
    showOnlySelectable,
  );
  const readableCards = cardChoiceUsesReadableCards(choice);
  const rows =
    readableCards && visibleOptions.length > 0
      ? [visibleOptions]
      : cardChoiceRows(visibleOptions);
  const selectedOptions = selected
    .map((optionId) => choice.options.find((option) => option.id === optionId))
    .filter((option): option is VisibleChoiceOption => Boolean(option));
  const programInstallTrashInfo = runnerProgramInstallTrashChoiceInfo(
    choice,
    view,
    selected,
    locale,
    cardPresentationsById,
  );
  const canSubmit =
    readonlyPrivateLook && readonlyConfirmationOptionId
      ? true
      : selected.length >= minSelections &&
        selected.length <= maxSelections &&
        (programInstallTrashInfo?.canSubmit ?? true);
  const singleSelection = maxSelections === 1;
  const title =
    programInstallTrashInfo?.title ??
    cardChoiceReadonlyPrivateLookTitle(choice, view, t, visibleCardTitle) ??
    cardChoiceTitle(choice, t);
  const sourceCard = choice.sourceCardInstanceId
    ? visibleCardsByInstanceId(view).get(choice.sourceCardInstanceId)
    : undefined;
  const sourceTitle = sourceCard?.known
    ? visibleCardTitle(sourceCard)
    : publicCardTitle(choice.sourceCardDefinitionId, cardPresentationsById);
  const prompt = choicePromptPresentationLabel(
    choice,
    locale,
    cardPresentationsById,
  ).trim();
  const effectHint =
    programInstallTrashInfo?.effectHint ??
    (readonlyPrivateLook ? cardChoiceReadonlyPositionHint(choice) : null) ??
    cardChoiceEffectHint(choice, t);
  const orderedSelection = cardChoiceUsesOrderedSelection(choice);
  const ambience = choiceInteractionAmbience(choice, action);
  const ambienceClass = interactionAmbienceClassName(ambience);

  useEffect(() => {
    setSelected([]);
    setShowOnlySelectable(false);
  }, [choice.choiceId]);

  const toggleOption = (optionId: SelectionId) => {
    const option = choice.options.find(
      (candidate) => candidate.id === optionId,
    );
    if (!option || !cardChoiceOptionSelectable(option)) return;
    setSelected((current) => {
      if (current.includes(optionId))
        return current.filter((id) => id !== optionId);
      if (choice.source === "scoped_exposure.choose_one_per_fort") {
        const fort = option.metadata?.targetServerId;
        if (fort) {
          const otherForts = current.filter(
            (id) =>
              choice.options.find((candidate) => candidate.id === id)?.metadata
                ?.targetServerId !== fort,
          );
          if (otherForts.length < maxSelections)
            return [...otherForts, optionId];
        }
        return current;
      }
      if (current.length >= maxSelections)
        return singleSelection ? [optionId] : current;
      return [...current, optionId];
    });
  };

  const inspection = useChoiceInspection(choice.choiceId, title);
  if (typeof document === "undefined") return null;
  const dialog = (content: ReactNode) => (
    <section
      className="cardChoiceOverlay"
      hidden={inspection.minimized}
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-choice-source card-choice-title"
      aria-describedby="card-choice-context"
      data-testid="card-choice-panel"
    >
      <div
        className={`cardChoiceDialog ${ambienceClass} ${highlighted ? "cueHighlight" : ""}${readableCards ? " readableCards" : ""}${orderedSelection ? " orderedChoice" : ""}${installChoice && choice.options.length === 1 ? " singleInstall" : ""}`}
      >
        <header className="cardChoiceHeader">
          <div className="cardChoiceHeading">
            <p className="cardChoiceSource">
              <span>{t("sourceLabel")}</span>
              <strong id="card-choice-source">
                {sourceTitle ?? t("baseRule")}
              </strong>
            </p>
            <h2 id="card-choice-title">
              {installChoice ? <Plus size={17} /> : <Search size={17} />}
              {title}
            </h2>
            <div id="card-choice-context" className="cardChoiceInstruction">
              <Info size={18} aria-hidden="true" />
              <div>
                {prompt && prompt !== title ? (
                  <p className="meta">{prompt}</p>
                ) : null}
                {effectHint ? (
                  <p className="meta cardChoiceEffectHint">{effectHint}</p>
                ) : null}
              </div>
            </div>
          </div>
          <div className="cardChoiceHeaderControls">
            {inspection.controls}
            <WindowEventIcon
              side={choice.side}
              kind={windowEventIconKindForChoice({
                ambience,
                source: choice.source,
                title,
              })}
            />
            {hasDisplayOnlyOptions ? (
              <div
                className="cardChoiceViewToggle"
                aria-label={t("cardDisplay")}
              >
                <button
                  className={!showOnlySelectable ? "active" : ""}
                  onClick={() => setShowOnlySelectable(false)}
                  type="button"
                  aria-pressed={!showOnlySelectable}
                >
                  {t("all")}
                </button>
                <button
                  className={showOnlySelectable ? "active" : ""}
                  onClick={() => setShowOnlySelectable(true)}
                  type="button"
                  aria-pressed={showOnlySelectable}
                >
                  {t("selectable")}
                </button>
              </div>
            ) : null}
            {readonlyPrivateLook || installChoice ? null : (
              <span className="cardChoiceCounter">
                {cardChoiceCounterLabel(
                  choice,
                  minSelections,
                  maxSelections,
                  t,
                )}
              </span>
            )}
          </div>
        </header>
        {content}
      </div>
    </section>
  );

  if (installChoice) {
    if (
      choice.minSelections !== (requiredInstall ? 1 : 0) ||
      choice.maxSelections !== 1 ||
      (requiredInstall && !choice.options.length)
    )
      throw Error("runner_draw_install_choice_invalid");
    const singleTarget = choice.options.every(
      (option) =>
        option.card?.instanceId === choice.options[0]!.card?.instanceId,
    );
    const keep = (
      <button
        className="button"
        type="button"
        disabled={disabled}
        onClick={() => onChoiceOptions(action, choice.choiceId, [])}
        data-testid="card-choice-keep"
      >
        {t(
          choice.options.length > 0 && singleTarget
            ? "submit.keepInHand"
            : "submit.skipInstall",
        )}
      </button>
    );
    const routes = (
      <>
        <div className="cardChoiceRows" key={choice.choiceId}>
          <div className="cardChoiceOverlapRow">
            {choice.options.map((option, index) => {
              if (!option.card?.known || !option.runnerInstallAction)
                throw Error("runner_draw_install_presentation_binding_missing");
              const card = enrichCard(option.card);
              const routeId = `card-choice-install-${index}`;
              return (
                <div className="cardChoiceOptionSlot" key={option.id}>
                  <CardView
                    card={card}
                    displayMode={card.imageUrl ? "placeholder" : "text-card"}
                  />
                  <div className="cardChoiceInstallActions">
                    <p
                      className="cardChoiceQuestion"
                      id={routeId}
                      data-testid="card-choice-install-route"
                    >
                      {optionTitle(option)}
                    </p>
                    <button
                      className="button primary"
                      type="button"
                      aria-describedby={routeId}
                      disabled={disabled || !cardChoiceOptionSelectable(option)}
                      onClick={() =>
                        onChoiceOptions(action, choice.choiceId, [option.id])
                      }
                      data-testid="card-choice-install"
                    >
                      <Check size={15} />
                      {t("submit.installNow")}
                    </button>
                    {!requiredInstall && choice.options.length === 1
                      ? keep
                      : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        {!requiredInstall && choice.options.length !== 1 ? (
          <footer className="cardChoiceFooter">{keep}</footer>
        ) : null}
      </>
    );
    return createPortal(dialog(routes), document.body);
  }

  return createPortal(
    dialog(
      <>
        <div className="cardChoiceRows">
          {rows.map((row, rowIndex) => (
            <div
              className="cardChoiceOverlapRow"
              key={`choice-row-${rowIndex}`}
            >
              {row.map((option) => {
                const active = selected.includes(option.id);
                const selectionIndex = selected.indexOf(option.id);
                const selectable =
                  cardChoiceOptionSelectable(option) &&
                  (active ||
                    choice.cardSearchPresentation?.distinctTitleLimit ===
                      undefined ||
                    !selectedOptions.some(
                      (o) => o.card?.title === option.card?.title,
                    ));
                const card = option.card ? enrichCard(option.card) : null;
                const cardChoiceDisplayMode: CardDisplayMode = card?.imageUrl
                  ? "placeholder"
                  : "text-card";
                const sourceLabelId =
                  showOptionLabel && card
                    ? `choice-label-${option.id}`
                    : undefined;
                const orderBadge =
                  orderedSelection && selectionIndex >= 0
                    ? cardChoiceOrderBadge(choice, selectionIndex, t)
                    : null;
                const readonlyPositionBadge = readonlyPrivateLook
                  ? cardChoiceReadonlyPositionBadge(choice, option.id)
                  : null;
                const heapPositionBadge = cardChoiceHeapPositionBadge(
                  choice,
                  option.id,
                );
                const visibleOrderBadge =
                  heapPositionBadge ?? orderBadge ?? readonlyPositionBadge;
                return (
                  <div
                    className={`cardChoiceOptionSlot ${active ? "selected" : ""}${selectable ? "" : " displayOnly"}`}
                    key={option.id}
                  >
                    {visibleOrderBadge ? (
                      <span
                        className="cardChoiceOrderBadge"
                        aria-label={visibleOrderBadge.ariaLabel}
                        title={visibleOrderBadge.ariaLabel}
                      >
                        {visibleOrderBadge.label}
                      </span>
                    ) : null}
                    {card ? (
                      <CardView
                        card={card}
                        displayMode={cardChoiceDisplayMode}
                        choiceSelected={active}
                        allowTooltipPinOnSelect
                        {...(selectable
                          ? { onSelect: () => toggleOption(option.id) }
                          : {})}
                      />
                    ) : (
                      <button
                        className={`button actionButton cardChoiceFallback ${active ? "primary" : ""}`}
                        onClick={() => toggleOption(option.id)}
                        disabled={disabled || !selectable}
                        type="button"
                      >
                        {active ? <Check size={15} /> : <Clipboard size={15} />}
                        <span className="actionButtonLabel">
                          {choiceOptionPresentationLabel(
                            choice,
                            option,
                            locale,
                            cardPresentationsById,
                            view,
                          )}
                        </span>
                      </button>
                    )}
                    {sourceLabelId ? (
                      <p
                        className="meta"
                        id={sourceLabelId}
                        data-testid={
                          mixedIceReserve
                            ? "card-choice-ice-reserve-source"
                            : undefined
                        }
                      >
                        {optionTitle(option)}
                      </p>
                    ) : null}
                    {option.runnerInstallAction ? (
                      <p
                        className="meta"
                        data-testid="card-choice-install-route"
                      >
                        {optionTitle(option)}
                      </p>
                    ) : null}
                    {readonlyPrivateLook ? null : (
                      <button
                        className={`button cardChoiceSelectButton ${active ? "primary" : ""}`}
                        onClick={() => toggleOption(option.id)}
                        disabled={disabled || !selectable}
                        type="button"
                        aria-label={
                          selectable
                            ? active
                              ? t("removeSelection")
                              : t("selectCard")
                            : t("viewOnly")
                        }
                        title={
                          selectable
                            ? active
                              ? t("removeSelection")
                              : t("selectCard")
                            : t("viewOnly")
                        }
                        aria-pressed={active}
                        aria-describedby={sourceLabelId}
                        data-testid="card-choice-option"
                      >
                        {selectable ? (
                          active ? (
                            <Check size={14} />
                          ) : (
                            <Plus size={14} />
                          )
                        ) : (
                          <Eye size={14} />
                        )}
                        <span className="srOnly">
                          {selectable
                            ? active
                              ? t("selected")
                              : t("select")
                            : t("viewOnly")}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <footer className="cardChoiceFooter">
          <div className="cardChoiceFooterText">
            <p className="cardChoiceQuestion">
              {readonlyPrivateLook
                ? cardChoiceReadonlyQuestion(choice, t)
                : (programInstallTrashInfo?.question ??
                  cardChoiceQuestion(choice, selectedOptions, t, optionTitle))}
            </p>
          </div>
          <div className="cardChoiceFooterActions">
            {skipInstall ? (
              <button
                type="button"
                className="button"
                disabled={disabled}
                onClick={() =>
                  onChoiceOptions(action, choice.choiceId, [skipInstall.id])
                }
              >
                {choiceOptionPresentationLabel(
                  choice,
                  skipInstall,
                  locale,
                  cardPresentationsById,
                  view,
                )}
              </button>
            ) : null}
            {orderedSelection && selected.length > 0 ? (
              <button
                className="button"
                type="button"
                onClick={() => setSelected([])}
                disabled={disabled}
              >
                <RotateCcw size={15} />
                {t("resetOrder")}
              </button>
            ) : null}
            <button
              className="button primary cardChoiceSubmit"
              onClick={() =>
                onChoiceOptions(
                  action,
                  choice.choiceId,
                  readonlyPrivateLook && readonlyConfirmationOptionId
                    ? [readonlyConfirmationOptionId]
                    : selected,
                )
              }
              disabled={disabled || !canSubmit}
              type="button"
              data-testid="card-choice-submit"
            >
              <Check size={15} />
              {mixedIceReserve && selected.length === 0
                ? actionPresentationText(locale, "choiceDeclineIceReservePrepare")
                : readonlyPrivateLook
                  ? cardChoiceReadonlySubmitLabel(choice, t)
                  : (programInstallTrashInfo?.submitLabel ??
                    cardChoiceSubmitLabel(choice, selected.length, t))}
            </button>
          </div>
        </footer>
      </>,
    ),
    document.body,
  );
}

type CardChoiceTranslator = (key: any, values?: any) => string;

// Older card-specific headers and instructions already disclose these identities.
const CARD_CHOICE_MESSAGE_CARD_IDS: Readonly<Record<string, number>> = {
  "title.dataFortOrder": 409,
  "title.dataFortRez": 409,
  "title.herman": 118,
  "title.newBlood": 506,
  "readonly.securityPurgeTitle": SECURITY_PURGE_CARD_DEFINITION_ID,
  "readonly.mysteryBoxTitle": 255,
  "readonly.securityPurgeQuestion": SECURITY_PURGE_CARD_DEFINITION_ID,
  "readonly.mysteryBoxQuestion": 255,
  "question.useSource": 322,
  "effect.dataFortRez": 409,
  "effect.sneakFreeMu": 322,
};

export function cardChoiceTranslator(
  translate: CardChoiceTranslator,
  cardPresentationsById: PublicCardPresentationsById,
): CardChoiceTranslator {
  return (key, values) => {
    const definitionId = CARD_CHOICE_MESSAGE_CARD_IDS[key];
    return definitionId === undefined
      ? translate(key, values)
      : translate(key, {
          ...values,
          card: requirePublicCardTitle(definitionId, cardPresentationsById),
        });
  };
}

export function cardChoiceTitle(
  choice: VisibleChoice,
  t: CardChoiceTranslator,
): string {
  if (
    choice.presentationKey === "runner_draw_install" ||
    choice.presentationKey === "runner_grip_install_required"
  )
    return t("title.install");
  if (choice.presentationKey === "corp_draw_extra_then_bottom_one")
    return t("title.bottomRd");
  if (choice.deckTopOrderPresentation?.deck === "rd")
    return t("title.arrangeRd");
  if (isDataFortReclamationHqChoice(choice)) return t("title.dataFortOrder");
  if (isDataFortReclamationRezChoice(choice)) return t("title.dataFortRez");
  const zone = cardSearchZone(choice);
  if (zone === "heap") return t("title.searchHeap");
  if (zone === "stack") return t("title.searchStack");
  if (zone === "rd") return t("title.searchRd");
  if (isRunnerStackTopChooseOneArrangeRestChoice(choice))
    return t("title.chooseStackTop");
  if (choice.source.startsWith("corp.start_of_run_redirect.herman_reorder"))
    return t("title.herman");
  if (choice.source.startsWith("p3_58.new_blood_reorder"))
    return t("title.newBlood");
  if (choice.source.includes("corp_rd_arrange")) return t("title.arrangeRd");
  if (choice.source.includes("self_modifying_code_free_mu"))
    return t("title.freeMu");
  if (choice.source.includes("sneak_preview_source"))
    return t("title.chooseSource");
  if (choice.source.includes("sneak_preview_heap_install"))
    return t("title.searchHeap");
  if (choice.source.includes("sneak_preview_free_mu")) return t("title.freeMu");
  if (choice.source.includes("arrange_stack")) return t("title.arrangeCards");
  if (cardChoiceUsesOrderedSelection(choice)) return t("title.arrangeCards");
  return t("title.chooseCards");
}

function visibleCardsByInstanceId(view: PlayerView): Map<string, VisibleCard> {
  const cards = [
    view.own.identity,
    ...view.own.gripOrHq,
    ...view.own.heapOrArchives,
    ...view.own.scoreArea,
    ...(view.own.rig ?? []),
    view.opponent.identity,
    ...(view.opponent.discardCards ?? []),
    ...view.opponent.scoreArea,
    ...(view.opponent.rig ?? []),
    ...view.servers.flatMap(visibleServerCards),
    ...(view.specialZones?.setAside ?? []),
    ...(view.specialZones?.removedFromGame ?? []),
    ...(view.run?.approachedIce ? [view.run.approachedIce] : []),
    ...(view.run?.encounteredIce ? [view.run.encounteredIce] : []),
    ...(view.run?.accessedCard ? [view.run.accessedCard] : []),
  ];
  return new Map(cards.map((card) => [card.instanceId, card]));
}

export function cardChoiceDisplayOptions(
  choice: VisibleChoice,
  onlySelectable: boolean,
) {
  const confirmationId = cardChoiceReadonlyConfirmationOptionId(choice);
  const skipInstall =
    choice.cardSearchPresentation?.destination === "install_hardware"
      ? choice.options.find((option) => option.value === "decline")
      : undefined;
  const visibleOptions = choice.options.filter((option) =>
    confirmationId !== null
      ? option.id !== confirmationId
      : option !== skipInstall &&
        (!onlySelectable || cardChoiceOptionSelectable(option)),
  );
  return { visibleOptions, skipInstall };
}

function cardChoiceOptionSelectable(option: VisibleChoiceOption): boolean {
  return option.selectable !== false;
}

function cardChoiceRows(
  options: VisibleChoiceOption[],
): VisibleChoiceOption[][] {
  const rowCount = options.length > 18 ? 3 : options.length > 7 ? 2 : 1;
  const rowSize = Math.max(1, Math.ceil(options.length / rowCount));
  const rows: VisibleChoiceOption[][] = [];
  for (let index = 0; index < options.length; index += rowSize)
    rows.push(options.slice(index, index + rowSize));
  return rows;
}

function cardChoiceReadonlyPrivateLookTitle(
  choice: VisibleChoice,
  view: PlayerView,
  t: CardChoiceTranslator,
  cardTitle: (card: VisibleCard | undefined) => string | undefined,
): string | null {
  if (!cardChoiceIsReadonlyPrivateLook(choice)) return null;
  if (
    choice.source.startsWith("card_implementation.agenda_purge_runner_review:")
  ) {
    const shownCards = choice.options.filter(
      (option) => optionPresentation(option) !== "done",
    ).length;
    return t("readonly.securityPurgeTitle", { count: shownCards });
  }
  if (isRevealedStackProgramReview(choice)) {
    const shownCards = choice.options.filter(
      (option) => optionPresentation(option) !== "done",
    ).length;
    return t("readonly.mysteryBoxTitle", { count: shownCards });
  }
  const [, , sourceCardId, zone] = choice.source.split(":");
  const sourceTitle = sourceCardId
    ? cardTitle(visibleCardsByInstanceId(view).get(sourceCardId))
    : null;
  const shownCards = choice.options.filter(
    (option) => optionPresentation(option) !== "done",
  ).length;
  const zoneLabel =
    zone === "rd"
      ? shownCards === 1
        ? t("readonly.topRdCard")
        : t("readonly.viewRdCards")
      : zone === "hq"
        ? t("readonly.viewHqCards")
        : t("readonly.viewCards");
  return sourceTitle ? `${sourceTitle}: ${zoneLabel}` : zoneLabel;
}

function cardChoiceReadonlyQuestion(
  choice: VisibleChoice,
  t: CardChoiceTranslator,
): string {
  if (
    choice.source.startsWith("card_implementation.agenda_purge_runner_review:")
  ) {
    return t("readonly.securityPurgeQuestion");
  }
  if (isRevealedStackProgramReview(choice)) {
    return t("readonly.mysteryBoxQuestion");
  }
  return t("readonly.privateQuestion");
}

function cardChoiceReadonlySubmitLabel(
  choice: VisibleChoice,
  t: CardChoiceTranslator,
): string {
  return choice.source.startsWith(
    "card_implementation.agenda_purge_runner_review:",
  )
    ? t("readonly.finishViewing")
    : t("done");
}

export function cardChoiceQuestion(
  choice: VisibleChoice,
  selectedOptions: VisibleChoiceOption[],
  t: CardChoiceTranslator,
  optionTitle: (option: VisibleChoiceOption) => string = (option) =>
    option.card?.title ?? option.label,
): string {
  if (choice.presentationKey === "corp_draw_extra_then_bottom_one") {
    const selected = selectedOptions[0];
    return selected
      ? t("question.bottomRd", { title: optionTitle(selected) })
      : t("question.chooseBottomRd");
  }
  if (isDataFortReclamationRezChoice(choice)) {
    if (selectedOptions.length === 0) return t("question.skipRez");
    const title = optionTitle(selectedOptions[0]!);
    return t("question.rezNow", { title });
  }
  if (selectedOptions.length === 0)
    return choice.source.includes("sneak_preview_source")
      ? t("question.noSource")
      : t("question.noCard");
  if (choice.source.includes("sneak_preview_source"))
    return t("question.useSource");
  if (isRunnerStackTopChooseOneArrangeRestChoice(choice)) {
    const firstTitle = optionTitle(selectedOptions[0]!);
    if (selectedOptions.length < choice.maxSelections)
      return t("question.toGrip", { title: firstTitle });
    return t("question.toGripArrange", { title: firstTitle });
  }
  if (choice.source.startsWith("corp.start_of_run_redirect.herman_reorder"))
    return t("question.iceOrder", { count: selectedOptions.length });
  if (choice.source.startsWith("p3_58.new_blood_reorder"))
    return t("question.iceTargetOrder", { count: selectedOptions.length });
  if (cardChoiceUsesOrderedSelection(choice))
    return t("question.cardOrder", { count: selectedOptions.length });
  if (cardSearchZone(choice)) {
    return selectedOptions.length === 1
      ? t("question.searchSelection")
      : t("question.searchCards", { count: selectedOptions.length });
  }
  return selectedOptions.length === 1
    ? t("question.acceptSelection")
    : t("question.acceptCards", { count: selectedOptions.length });
}

export function cardChoiceSubmitLabel(
  choice: VisibleChoice,
  selectedCount: number,
  t: CardChoiceTranslator,
): string {
  if (choice.presentationKey === "corp_draw_extra_then_bottom_one")
    return t("submit.bottomRd");
  if (isDataFortReclamationRezChoice(choice))
    return selectedCount === 1 ? t("submit.rez") : t("submit.doNotRez");
  if (isDataFortReclamationHqChoice(choice)) return t("submit.buildFort");
  if (isRunnerStackTopChooseOneArrangeRestChoice(choice))
    return t("submit.takeArrange");
  if (cardChoiceUsesOrderedSelection(choice)) return t("submit.acceptOrder");
  if (selectedCount <= 1) return t("submit.acceptSelection");
  return t("submit.acceptCards", { count: selectedCount });
}

function cardChoiceEffectHint(
  choice: VisibleChoice,
  t: CardChoiceTranslator,
): string | null {
  const deckOrder = choice.deckTopOrderPresentation;
  if (deckOrder) {
    const positionHint = t(
      deckOrder.placement === "bottom"
        ? "effect.deckBottomOrder"
        : "effect.deckTopOrder",
      {
        deck: t(`order.deck.${deckOrder.deck}`),
        count: choice.maxSelections,
      },
    );
    return deckOrder.drawCount > 0
      ? `${positionHint} ${t("effect.drawAfterOrder", { count: deckOrder.drawCount })}`
      : positionHint;
  }
  if (isDataFortReclamationHqChoice(choice)) return t("effect.dataFortOrder");
  if (isDataFortReclamationRezChoice(choice)) return t("effect.dataFortRez");
  const newBloodHint = newBloodReorderTargetSequenceHint(choice);
  if (newBloodHint) return newBloodHint;
  const presentation = choice.cardSearchPresentation;
  const resolution = presentation ?? choice.stackSearchResolution;
  if (isRevealedStackProgramReview(choice)) {
    return t("effect.mysteryBox");
  }
  if (
    choice.source.startsWith("card_implementation.agenda_purge_runner_review:")
  ) {
    return t("effect.securityPurge");
  }
  if (isRunnerStackTopChooseOneArrangeRestChoice(choice)) {
    return t("effect.stackTopOrder");
  }
  if (choice.source.includes("self_modifying_code_free_mu")) {
    return t("effect.freeMu");
  }
  if (choice.source.includes("sneak_preview_source"))
    return t("effect.chooseSource");
  if (choice.source.includes("sneak_preview_heap_install"))
    return t("effect.sneakInstall");
  if (choice.source.includes("sneak_preview_free_mu")) {
    return t("effect.sneakFreeMu");
  }
  const heapPositionHint = cardChoiceHeapPositionHint(choice);
  if (presentation?.destination === "install_resource")
    return t("effect.installTemporaryConnection");
  if (resolution?.destination === "install_program") {
    return t("effect.installProgram", {
      position: heapPositionHint ? `${heapPositionHint} ` : "",
      reveal: resolution.reveal === "public" ? t("effect.revealed") : "",
      shuffle: resolution.shuffleAfter ? t("effect.shuffle") : "",
      return:
        presentation?.temporaryReturnAtEndOfTurn ||
        choice.source.includes("sneak_preview")
          ? t("effect.returnToGrip")
          : "",
    });
  }
  if (presentation?.selectableFilter === "cyberpunk_resource")
    return t("effect.cyberpunkSearch", { count: choice.maxSelections });
  if (resolution?.destination === "grip") {
    const movement = t("effect.toGrip", {
      position: heapPositionHint ? `${heapPositionHint} ` : "",
      reveal: resolution.reveal === "public" ? t("effect.revealed") : "",
      shuffle: resolution.shuffleAfter ? t("effect.shuffle") : "",
    });
    return presentation?.costPerTaken === undefined
      ? movement
      : `${movement} ${t("effect.acquisitionPrice", { cost: presentation.costPerTaken })}`;
  }
  if (choice.source.startsWith("corp.start_of_run_redirect.herman_reorder"))
    return t("effect.herman");
  if (choice.source.includes("corp_rd_arrange")) return t("effect.arrangeRd");
  if (choice.source.includes("arrange_stack")) return t("effect.arrangeStack");
  if (choice.source.includes("search_trash")) return t("effect.heapToGrip");
  return null;
}

export function cardChoiceCounterLabel(
  choice: VisibleChoice,
  minSelections: number,
  maxSelections: number,
  t: CardChoiceTranslator,
): string {
  if (isDataFortReclamationRezChoice(choice)) return t("rezWindow");
  if (minSelections === maxSelections)
    return t(
      cardChoiceUsesOrderedSelection(choice)
        ? "selection.order"
        : "selection.exact",
      { count: maxSelections },
    );
  if (minSelections === 0) return t("selection.upTo", { count: maxSelections });
  return t("selection.range", { min: minSelections, max: maxSelections });
}
