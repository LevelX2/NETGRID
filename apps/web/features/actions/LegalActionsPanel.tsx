"use client";

import { useContext, type ReactNode } from "react";
import { useBoardLayout } from "../game-board/BoardLayout";
import {
  optionPresentation,
  type SelectionId,
} from "../../lib/presented-player-view";
import {
  Building2,
  Check,
  Fingerprint,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import type { Side, VisibleCard } from "@netgrid/shared";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { useLocale, useTranslations } from "use-intl/react";

import {
  actionContextTitle,
  choiceOptionPresentationLabel,
  choiceOptionPresentationTooltip,
  choicePromptPresentationLabel,
  actionButtonTone,
  actionSlotDisplay,
  actionsInteractionAmbience,
  choiceInteractionAmbience,
  isHandDiscardChoice,
  isSingleInstalledCorpExposeChoice,
  interactionAmbienceClassName,
  runAwareActionButtonLabel,
  serverDisplayLabel,
  serverTargetIdForChoiceOption,
  shouldShowEmptyLegalActionMessage,
  shouldUseCardChoicePanel,
  shouldUseFieldCardChoice,
  type ActionContext,
} from "../../app/action-board-ui";
import { ActionSlotMeter } from "../game-board/ResourceStrip";
import { actionSlotSideForView } from "../game-board/board-view-helpers";
import {
  ActionPanelFloatButton,
  OverflowAwareActionButton,
  PriorityWindowHoldToggle,
} from "./ActionControls";
import {
  CardChoicePanel,
  cardChoiceTitle,
  cardChoiceTranslator,
  enrichVisibleChoiceCardsFromView,
} from "./CardChoicePanel";
import { DiscardChoicePanel, FieldCardChoicePanel } from "./ChoicePanels";
import { TurnStartOrderChoicePanel } from "./TurnStartOrderChoicePanel";
import { isTurnStartOrderChoice } from "./turn-start-order";
import { TracePaymentChoice } from "./TracePaymentChoice";
import { IceRezPaymentChoice } from "./IceRezPaymentChoice";
import { printedSubroutineModeOptionPresentation } from "./printed-subroutine-mode-presentation";
import {
  SecurityPurgeChoicePanel,
  isSecurityPurgeInstallTargetChoice,
} from "./SecurityPurgeChoicePanel";
import { type DisplayVisibleCard } from "../cards/card-view-model";
import { useCardDisplayPresentations } from "../cards/card-display-settings";
import { actionPresentationText } from "../../i18n/action-presentation";
import { publicCardTitle } from "../../app/public-card-presentation";
import {
  IceCounterRepairSelectionContext,
  IceCounterRepairSelectionPanel,
} from "./IceCounterRepairSelection";
import {
  iceCounterRepairGroupKey,
  iceCounterRepairMenuActions,
} from "./ice-counter-repair-selection";

import { TraceChoiceContext, traceForChoice } from "./TraceChoiceContext";
import { ChoiceSourceCard, type ChoiceCardPreview } from "./ChoiceSourceCard";

export function LegalActionsPanel({
  cardPreview,
  view,
  primaryActions,
  contextualActions,
  selectedContext,
  hasHiddenContextActions,
  cardContextActive = false,
  hiddenContextHint = null,
  actionCapacities,
  priorityWindowHoldEnabled,
  activeAiSide,
  disabled,
  highlighted = false,
  selectedDiscardOptionIds,
  selectedFieldCardChoiceOptionIds,
  onAction,
  onChoiceOption,
  onChoiceOptions,
  onDiscardChoiceToggle,
  onFieldCardChoiceClear,
  onFieldCardChoiceToggle,
  onPriorityWindowHoldEnabled,
  onFloatPanel,
  enrichCard,
  connection,
  onClearContext,
}: {
  cardPreview: ChoiceCardPreview;
  view: PlayerView;
  primaryActions: LegalAction[];
  contextualActions: LegalAction[];
  selectedContext: ActionContext | null;
  hasHiddenContextActions: boolean;
  cardContextActive?: boolean;
  hiddenContextHint?: string | null;
  actionCapacities: Record<Side, number>;
  priorityWindowHoldEnabled: boolean;
  activeAiSide?: Side;
  disabled: boolean;
  highlighted?: boolean;
  selectedDiscardOptionIds: SelectionId[];
  selectedFieldCardChoiceOptionIds: SelectionId[];
  onAction(action: LegalAction): void;
  onChoiceOption(
    action: LegalAction,
    choiceId: SelectionId,
    selectedOptionId: SelectionId,
  ): void;
  onChoiceOptions(
    action: LegalAction,
    choiceId: SelectionId,
    selectedOptionIds: SelectionId[],
    options?: { selectedOptionAmounts?: number[] },
  ): void;
  onDiscardChoiceToggle(optionId: SelectionId): void;
  onFieldCardChoiceClear(): void;
  onFieldCardChoiceToggle?(optionIds: SelectionId[]): void;
  onPriorityWindowHoldEnabled(enabled: boolean): void;
  onFloatPanel?: (() => void) | undefined;
  enrichCard(card: VisibleCard): DisplayVisibleCard;
  connection: "offline" | "connecting" | "online";
  onClearContext(): void;
}) {
  const t = useTranslations("Actions.panel");
  const locale = useLocale();
  const cardChoiceT = useTranslations("Actions.cardChoice");
  const cardPresentationsById = useCardDisplayPresentations();
  const iceRepairSelection = useContext(IceCounterRepairSelectionContext);
  if (iceRepairSelection?.active)
    return (
      <IceCounterRepairSelectionPanel
        selection={iceRepairSelection}
        view={view}
        disabled={disabled}
      />
    );
  const menuActions = (actions: LegalAction[]) =>
    iceRepairSelection ? iceCounterRepairMenuActions(actions) : actions;
  const actionLabel = (action: LegalAction) =>
    iceRepairSelection && iceCounterRepairGroupKey(action) !== null
      ? actionPresentationText(locale, "actionRepairIce")
      : runAwareActionButtonLabel(view, action, cardPresentationsById, locale);
  const selectAction = (action: LegalAction) => {
    if (iceRepairSelection && iceCounterRepairGroupKey(action) !== null)
      iceRepairSelection.begin(action);
    else onAction(action);
  };
  const setupChoice =
    view.pendingChoice?.source === "setup.mulligan"
      ? view.pendingChoice
      : undefined;
  const setupAction = setupChoice
    ? primaryActions.find((action) => action.type === "resolve_choice")
    : undefined;
  if (setupChoice && setupAction) {
    return (
      <section
        className={`section setupPanel ${highlighted ? "cueHighlight" : ""}`}
        data-testid="setup-mulligan-panel"
      >
        <h2>
          {view.side === "runner" ? (
            <Fingerprint size={16} />
          ) : (
            <Building2 size={16} />
          )}
          {t("setup")}
        </h2>
        <p className="meta">
          {choicePromptPresentationLabel(setupChoice, locale)}
        </p>
        <div className="actions setupActions">
          {setupChoice.options.map((option) => (
            <button
              className="button actionButton primary"
              key={option.id}
              onClick={() =>
                onChoiceOption(setupAction, setupChoice.choiceId, option.id)
              }
              disabled={disabled}
              data-testid="setup-choice-button"
            >
              {optionPresentation(option) === "keep" ? (
                <Check size={15} />
              ) : (
                <RotateCcw size={15} />
              )}
              <span className="actionButtonLabel">
                {choiceOptionPresentationLabel(
                  setupChoice,
                  option,
                  locale,
                  cardPresentationsById,
                )}
              </span>
            </button>
          ))}
        </div>
      </section>
    );
  }
  const discardChoice =
    view.pendingChoice && isHandDiscardChoice(view.pendingChoice)
      ? view.pendingChoice
      : undefined;
  const discardAction = discardChoice
    ? primaryActions.find((action) => action.type === "resolve_choice")
    : undefined;
  if (discardChoice && discardAction) {
    return (
      <DiscardChoicePanel
        choice={discardChoice}
        action={discardAction}
        selected={selectedDiscardOptionIds}
        disabled={disabled}
        highlighted={highlighted}
        onToggle={onDiscardChoiceToggle}
        onChoiceOptions={onChoiceOptions}
      />
    );
  }
  const genericChoice = view.pendingChoice;
  const genericChoiceAction = genericChoice
    ? primaryActions.find((action) => action.type === "resolve_choice")
    : undefined;
  if (genericChoice && genericChoiceAction) {
    if (isTurnStartOrderChoice(genericChoice)) {
      return (
        <TurnStartOrderChoicePanel
          choice={genericChoice}
          action={genericChoiceAction}
          selected={selectedFieldCardChoiceOptionIds}
          disabled={disabled}
          highlighted={highlighted}
          onChoiceOptions={onChoiceOptions}
        />
      );
    }
    const genericChoiceAmbience = choiceInteractionAmbience(
      genericChoice,
      genericChoiceAction,
    );
    const genericChoiceAmbienceClass = interactionAmbienceClassName(
      genericChoiceAmbience,
    );
    if (isSecurityPurgeInstallTargetChoice(genericChoice)) {
      return (
        <SecurityPurgeChoicePanel
          choice={genericChoice}
          action={genericChoiceAction}
          disabled={disabled}
          highlighted={highlighted}
          enrichCard={enrichCard}
          onChoiceOptions={onChoiceOptions}
        />
      );
    }
    if (shouldUseFieldCardChoice(genericChoice, view)) {
      if (isSingleInstalledCorpExposeChoice(genericChoice)) return null;
      return (
        <FieldCardChoicePanel
          view={view}
          choice={genericChoice}
          action={genericChoiceAction}
          selected={selectedFieldCardChoiceOptionIds}
          disabled={disabled}
          highlighted={highlighted}
          onClear={onFieldCardChoiceClear}
          onToggle={onFieldCardChoiceToggle}
          onChoiceOptions={onChoiceOptions}
        />
      );
    }
    if (shouldUseCardChoicePanel(genericChoice)) {
      const cardChoice = enrichVisibleChoiceCardsFromView(genericChoice, view);
      if (connection !== "online") {
        return (
          <section
            className={`section setupPanel ${genericChoiceAmbienceClass} ${highlighted ? "cueHighlight" : ""}`}
            data-testid="card-choice-paused-panel"
          >
            <h2>
              <Search size={16} />
              {cardChoiceTitle(
                cardChoice,
                cardChoiceTranslator(cardChoiceT, cardPresentationsById),
              )}
            </h2>
            <p className="meta">
              {choicePromptPresentationLabel(
                cardChoice,
                locale,
                cardPresentationsById,
              )}
            </p>
            <p className="meta">{t("choicePaused")}</p>
          </section>
        );
      }
      return (
        <CardChoicePanel
          choice={cardChoice}
          action={genericChoiceAction}
          view={view}
          disabled={disabled}
          highlighted={highlighted}
          enrichCard={enrichCard}
          onChoiceOptions={onChoiceOptions}
        />
      );
    }
    const trace = traceForChoice(view);
    const sourceTitle = publicCardTitle(
      genericChoice.sourceCardDefinitionId,
      cardPresentationsById,
    );
    if (genericChoice.sourceCardDefinitionId !== undefined && !sourceTitle)
      throw Error("choice_source_card_presentation_missing");
    return (
      <section
        className={`section setupPanel genericChoicePanel ${genericChoiceAmbienceClass} ${highlighted ? "cueHighlight" : ""}`}
        data-testid="generic-choice-panel"
      >
        {genericChoiceAmbience === "trace" ? (
          <TurnActionHeader
            view={view}
            actionCapacities={actionCapacities}
            priorityWindowHoldEnabled={priorityWindowHoldEnabled}
            activeAiSide={activeAiSide}
            onPriorityWindowHoldEnabled={onPriorityWindowHoldEnabled}
            onFloatPanel={onFloatPanel}
          />
        ) : null}
        <h2>
          <Check size={16} />
          {t("sideDecision", { side: t(`side.${genericChoice.side}`) })}
        </h2>
        {sourceTitle && genericChoice.sourceCardDefinitionId !== undefined ? (
          <ChoiceSourceCard
            key={genericChoice.choiceId}
            definitionId={genericChoice.sourceCardDefinitionId}
            title={sourceTitle}
            preview={cardPreview}
          />
        ) : null}
        {trace ? <TraceChoiceContext trace={trace} /> : null}
        <p className="meta genericChoicePrompt">
          {choicePromptPresentationLabel(
            genericChoice,
            locale,
            cardPresentationsById,
          )}
        </p>
        {genericChoice.corpIceRezPayment ? (
          <IceRezPaymentChoice
            key={`${genericChoice.choiceId}:${genericChoice.stateVersion}`}
            choice={genericChoice}
            disabled={disabled || connection !== "online"}
            onSubmit={(ids, amounts) =>
              onChoiceOptions(
                genericChoiceAction,
                genericChoice.choiceId,
                ids,
                { selectedOptionAmounts: amounts },
              )
            }
          />
        ) : genericChoice.traceCorpPayment ? (
          <TracePaymentChoice
            key={`${genericChoice.choiceId}:${genericChoice.stateVersion}`}
            choice={genericChoice}
            payment={genericChoice.traceCorpPayment}
            disabled={disabled || connection !== "online"}
            onSubmit={(ids, amounts) =>
              onChoiceOptions(
                genericChoiceAction,
                genericChoice.choiceId,
                ids,
                {
                  selectedOptionAmounts: amounts,
                },
              )
            }
          />
        ) : (
          <div
            className={`actions setupActions${genericChoice.kind === "bid_amount" ? " numericChoiceGrid" : ""}${genericChoice.presentationKey === "printed_subroutine_mode" ? " subroutineModeChoice" : ""}`}
          >
            {genericChoice.options.map((option) => {
              const mode = printedSubroutineModeOptionPresentation(
                genericChoice,
                option,
                locale,
              );
              const tooltip =
                mode?.tooltip ??
                choiceOptionPresentationTooltip(genericChoice, option, locale);
              const targetServerId = serverTargetIdForChoiceOption(
                option,
                view.servers.map((server) => server.id),
              );
              const label = choiceOptionPresentationLabel(
                genericChoice,
                option,
                locale,
                cardPresentationsById,
              );
              return (
                <OverflowAwareActionButton
                  action={genericChoiceAction}
                  className={`button actionButton primary${mode?.overload ? " overloadModeButton" : ""}`}
                  key={option.id}
                  label={tooltip ? `${label}. ${tooltip}` : label}
                  displayLabel={label}
                  {...(tooltip ? { tooltipLabel: tooltip } : {})}
                  serverTargetId={targetServerId}
                  onClick={() =>
                    onChoiceOption(
                      genericChoiceAction,
                      genericChoice.choiceId,
                      option.id,
                    )
                  }
                  disabled={disabled}
                  data-testid="generic-choice-button"
                />
              );
            })}
          </div>
        )}
      </section>
    );
  }
  if (view.phase === "setup") {
    return (
      <section
        className={`section setupPanel ${highlighted ? "cueHighlight" : ""}`}
        data-testid="setup-waiting-panel"
      >
        <h2>{t("setup")}</h2>
        <p className="meta">{t(setupWaitingKey(view))}</p>
      </section>
    );
  }
  const actionPanelAmbienceClass = interactionAmbienceClassName(
    actionsInteractionAmbience([...primaryActions, ...contextualActions]),
  );
  return (
    <section
      className={`section ${actionPanelAmbienceClass} ${highlighted ? "cueHighlight" : ""}`}
      data-testid="legal-actions"
    >
      <TurnActionHeader
        view={view}
        actionCapacities={actionCapacities}
        priorityWindowHoldEnabled={priorityWindowHoldEnabled}
        activeAiSide={activeAiSide}
        onPriorityWindowHoldEnabled={onPriorityWindowHoldEnabled}
        onFloatPanel={onFloatPanel}
      />
      <div className="actions">
        {menuActions(primaryActions).map((action) => {
          const label = actionLabel(action);
          return (
            <OverflowAwareActionButton
              action={action}
              className="button actionButton primary"
              key={action.actionId}
              label={label}
              tone={actionButtonTone(view, action)}
              onClick={() => selectAction(action)}
              disabled={disabled}
              data-testid="action-button"
              data-action-type={action.type}
            />
          );
        })}
        {selectedContext ? (
          <div className="actionGroup selectedActionGroup">
            <div className="selectedActionTitle">
              <span>{actionContextTitle(selectedContext, locale)}</span>
              <button
                className="button iconOnly"
                onClick={onClearContext}
                type="button"
                aria-label={t("clearSelection")}
                title={t("clearSelection")}
              >
                <X size={14} />
              </button>
            </div>
            {menuActions(contextualActions).map((action) => {
              const label = actionLabel(action);
              return (
                <OverflowAwareActionButton
                  action={action}
                  className="button actionButton"
                  key={action.actionId}
                  label={label}
                  tone={actionButtonTone(view, action)}
                  onClick={() => selectAction(action)}
                  disabled={disabled}
                  data-testid="action-button"
                  data-action-type={action.type}
                />
              );
            })}
            {contextualActions.length === 0 ? (
              <p className="meta">{t("noActionForSelection")}</p>
            ) : null}
          </div>
        ) : hasHiddenContextActions ? (
          <p className="meta">{hiddenContextHint ?? t("chooseActionHint")}</p>
        ) : null}
        {shouldShowEmptyLegalActionMessage({
          primaryActionCount: primaryActions.length,
          hasSelectedContext: selectedContext !== null,
          cardContextActive,
          hasHiddenContextActions,
        }) ? (
          <p className="meta">{t("noAction")}</p>
        ) : null}
      </div>
    </section>
  );
}

export function ReadOnlyTurnActionPanel({
  view,
  actionCapacities,
}: {
  view: PlayerView;
  actionCapacities: Record<Side, number>;
}) {
  return (
    <section className="section" data-testid="replay-action-status">
      <TurnActionHeader
        view={view}
        actionCapacities={actionCapacities}
        priorityWindowHoldEnabled={false}
        activeAiSide={undefined}
        onPriorityWindowHoldEnabled={() => undefined}
        onFloatPanel={undefined}
        showControls={false}
      />
    </section>
  );
}

function TurnActionHeader({
  view,
  actionCapacities,
  priorityWindowHoldEnabled,
  activeAiSide,
  onPriorityWindowHoldEnabled,
  onFloatPanel,
  showControls = true,
}: {
  view: PlayerView;
  actionCapacities: Record<Side, number>;
  priorityWindowHoldEnabled: boolean;
  activeAiSide: Side | undefined;
  onPriorityWindowHoldEnabled(enabled: boolean): void;
  onFloatPanel: (() => void) | undefined;
  showControls?: boolean;
}) {
  const { playerBars } = useBoardLayout();
  if (playerBars)
    return showControls && onFloatPanel ? (
      <div className={`turnActionTools side-${actionSlotSideForView(view)}`}>
        <ActionPanelFloatButton onFloat={onFloatPanel} />
      </div>
    ) : null;
  const controls = showControls ? (
    <>
      <PriorityWindowHoldToggle
        enabled={priorityWindowHoldEnabled}
        onToggle={onPriorityWindowHoldEnabled}
      />
      {onFloatPanel && <ActionPanelFloatButton onFloat={onFloatPanel} />}
    </>
  ) : null;
  return (
    <TurnActionSummary
      view={view}
      actionCapacities={actionCapacities}
      activeAiSide={activeAiSide}
    >
      {controls}
    </TurnActionSummary>
  );
}

export function TurnActionSummary({
  view,
  actionCapacities,
  activeAiSide,
  children,
}: {
  view: PlayerView;
  actionCapacities: Record<Side, number>;
  activeAiSide?: Side | undefined;
  children?: ReactNode;
}) {
  const t = useTranslations("Actions.panel");
  const { playerBars } = useBoardLayout();
  const currentTurnSide = actionSlotSideForView(view);
  const currentTurnClicks =
    currentTurnSide === view.side ? view.own.clicks : view.opponent.clicks;
  const currentTurnCapacity = actionCapacities[currentTurnSide];
  const currentTurnDisplay = actionSlotDisplay(
    currentTurnSide,
    currentTurnClicks,
    currentTurnCapacity,
    true,
  );

  return (
    <div className={`turnActionHeader side-${currentTurnSide}`}>
      <div className="turnActionHeaderTop">
        <h2>
          {playerBars
            ? t("barTurn", { turn: currentTurnNumberForView(view) })
            : t("turnActions", {
                turn: currentTurnNumberForView(view),
                actor: t(
                  activeAiSide === currentTurnSide
                    ? `sideAi.${currentTurnSide}`
                    : `side.${currentTurnSide}`,
                ),
              })}
        </h2>
        {children}
      </div>
      <div
        className={`actionAvailability side-${currentTurnSide}`}
        data-testid="action-availability"
      >
        <span className="actionAvailabilityCount">
          {t("remainingActions", { count: currentTurnDisplay.available })}
        </span>
        <ActionSlotMeter
          side={currentTurnSide}
          currentClicks={currentTurnClicks}
          displayCapacity={currentTurnCapacity}
          active
          compact
          slotsOnly
        />
      </div>
    </div>
  );
}

function currentTurnNumberForView(view: PlayerView): number {
  let activeSide: Side = "corp";
  let activeTurnNumber = 1;

  for (const event of view.publicEvents) {
    const actionType =
      typeof event.publicPayload.actionType === "string"
        ? event.publicPayload.actionType
        : event.type;
    const actor = sideFromPublicPayload(event.publicPayload.actor);
    if (!actor) continue;

    if (actionType === "mandatory_draw" && actor === "corp") {
      if (activeSide !== "corp") {
        activeSide = "corp";
        activeTurnNumber += 1;
      }
      continue;
    }

    if (actionType === "end_turn") {
      const nextSide: Side = actor === "corp" ? "runner" : "corp";
      if (activeSide !== nextSide) {
        activeSide = nextSide;
        if (nextSide === "corp") activeTurnNumber += 1;
      }
    }
  }

  return activeTurnNumber;
}

function sideFromPublicPayload(value: unknown): Side | null {
  return value === "corp" || value === "runner" ? value : null;
}

function setupWaitingKey(
  view: PlayerView,
): "runnerMulligan" | "corpMulligan" | "setupRunning" {
  if (view.timingPoint === "setup.mulligan.runner") return "runnerMulligan";
  if (view.timingPoint === "setup.mulligan.corp") return "corpMulligan";
  return "setupRunning";
}
