"use client";

import { useContext, type ReactNode } from "react";
import {
  groupAmountActions,
  isAmountChoice,
} from "../../app/action-board/amount-actions";
import { AmountActions } from "./AmountActions";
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
import { normalAdvanceActionPresentation } from "../../app/normal-advance-actions";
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
import {
  actionSlotSideForView,
  currentTurnNumberForView,
} from "../game-board/board-view-helpers";
import {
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
import { useWindowHoldControls } from "../settings/WindowHoldControls";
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
  statusProvided = false,
  botControlVisible = false,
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
  enrichCard,
  connection,
  onClearContext,
}: {
  cardPreview: ChoiceCardPreview;
  view: PlayerView;
  statusProvided?: boolean;
  botControlVisible?: boolean;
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
  onPriorityWindowHoldEnabled?: ((enabled: boolean) => void) | undefined;
  enrichCard(card: VisibleCard): DisplayVisibleCard;
  connection: "offline" | "connecting" | "online";
  onClearContext(): void;
}) {
  const t = useTranslations("Actions.panel");
  const locale = useLocale();
  const cardChoiceT = useTranslations("Actions.cardChoice");
  const cardPresentationsById = useCardDisplayPresentations();
  const windowHold = useWindowHoldControls();
  const iceRepairSelection = useContext(IceCounterRepairSelectionContext);
  const { playerBars } = useBoardLayout();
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
  const actionLabels = (action: LegalAction) => {
    // A preference change is confirmed without replacing the current offer.
    if (
      windowHold?.mode === "reinforced" &&
      action.side === "runner" &&
      action.type === "end_turn" &&
      action.source === "game_rule" &&
      action.payload?.runnerEndTurnFinal !== true
    )
      return { label: actionPresentationText(locale, "actionBeginTurnEnd") };
    const advance = normalAdvanceActionPresentation(
      action,
      cardPresentationsById,
      locale,
    );
    if (advance)
      return {
        label: advance.tooltip,
        displayLabel: advance.label,
        tooltipLabel: advance.tooltip,
      };
    return {
      label:
        iceRepairSelection && iceCounterRepairGroupKey(action) !== null
          ? actionPresentationText(locale, "actionRepairIce")
          : runAwareActionButtonLabel(
              view,
              action,
              cardPresentationsById,
              locale,
            ),
    };
  };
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
    const numeric = isAmountChoice(genericChoice);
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
            showTurnTitle={!statusProvided}
            actionCapacities={actionCapacities}
            priorityWindowHoldEnabled={priorityWindowHoldEnabled}
            activeAiSide={activeAiSide}
            onPriorityWindowHoldEnabled={onPriorityWindowHoldEnabled}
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
        {genericChoice.presentationKey === "corp_scored_ice_install" &&
          genericChoice.minSelections === 0 && (
            <button
              type="button"
              className="button wide"
              data-testid="decline-scored-ice-install"
              disabled={disabled || connection !== "online"}
              onClick={() =>
                onChoiceOptions(genericChoiceAction, genericChoice.choiceId, [])
              }
            >
              <X size={15} />
              {actionPresentationText(locale, "choiceDeclineScoredIceInstall")}
            </button>
          )}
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
            className={`actions setupActions${numeric || genericChoice.kind === "bid_amount" ? " numericChoiceGrid" : ""}${genericChoice.presentationKey === "printed_subroutine_mode" ? " subroutineModeChoice" : ""}`}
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
                view,
              );
              return (
                <OverflowAwareActionButton
                  action={genericChoiceAction}
                  className={`button actionButton primary${mode?.overload ? " overloadModeButton" : ""}`}
                  key={option.id}
                  label={tooltip ? `${label}. ${tooltip}` : label}
                  displayLabel={numeric ? String(option.value) : label}
                  {...(tooltip ? { tooltipLabel: tooltip } : {})}
                  serverTargetId={targetServerId}
                  onClick={() =>
                    onChoiceOption(
                      genericChoiceAction,
                      genericChoice.choiceId,
                      option.id,
                    )
                  }
                  disabled={disabled || option.selectable === false}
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
  const renderActions = (actions: LegalAction[], primary: boolean) =>
    groupAmountActions(menuActions(actions)).map((entry) => {
      if (entry.kind === "amount") {
        const first = entry.options[0]!.action;
        return (
          <AmountActions
            key={first.actionId}
            group={entry}
            view={view}
            surface="list"
            sourceInHeading={
              !primary &&
              selectedContext?.kind === "card" &&
              selectedContext.id === first.source
            }
            onAction={selectAction}
            disabled={disabled}
          />
        );
      }
      const { action } = entry;
      return (
        <OverflowAwareActionButton
          action={action}
          className={
            primary ? "button actionButton primary" : "button actionButton"
          }
          key={action.actionId}
          {...actionLabels(action)}
          tone={actionButtonTone(view, action)}
          onClick={() => selectAction(action)}
          disabled={disabled}
          data-testid="action-button"
          data-action-type={action.type}
        />
      );
    });
  const empty = shouldShowEmptyLegalActionMessage({
    primaryActionCount: primaryActions.length,
    hasSelectedContext: selectedContext !== null,
    cardContextActive,
    hasHiddenContextActions,
  });
  if (botControlVisible && empty && playerBars) return null;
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
        showTurnTitle={!statusProvided}
        actionCapacities={actionCapacities}
        priorityWindowHoldEnabled={priorityWindowHoldEnabled}
        activeAiSide={activeAiSide}
        onPriorityWindowHoldEnabled={onPriorityWindowHoldEnabled}
      />
      <div className="actions">
        {renderActions(primaryActions, true)}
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
            {renderActions(contextualActions, false)}
            {contextualActions.length === 0 ? (
              <p className="meta">{t("noActionForSelection")}</p>
            ) : null}
          </div>
        ) : hasHiddenContextActions ? (
          <p className="meta">{hiddenContextHint ?? t("chooseActionHint")}</p>
        ) : null}
        {!botControlVisible && empty ? (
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
      />
    </section>
  );
}

function TurnActionHeader({
  view,
  showTurnTitle = true,
  actionCapacities,
  priorityWindowHoldEnabled,
  activeAiSide,
  onPriorityWindowHoldEnabled,
}: {
  view: PlayerView;
  actionCapacities: Record<Side, number>;
  priorityWindowHoldEnabled: boolean;
  activeAiSide: Side | undefined;
  showTurnTitle?: boolean;
  onPriorityWindowHoldEnabled?: ((enabled: boolean) => void) | undefined;
}) {
  const { playerBars } = useBoardLayout();
  if (playerBars) return null;
  return (
    <TurnActionSummary
      view={view}
      showTurnTitle={showTurnTitle}
      actionCapacities={actionCapacities}
      activeAiSide={activeAiSide}
    >
      {onPriorityWindowHoldEnabled && (
        <PriorityWindowHoldToggle
          enabled={priorityWindowHoldEnabled}
          onToggle={onPriorityWindowHoldEnabled}
        />
      )}
    </TurnActionSummary>
  );
}

export function TurnActionSummary({
  view,
  showTurnTitle = true,
  actionCapacities,
  activeAiSide,
  children,
}: {
  view: PlayerView;
  actionCapacities: Record<Side, number>;
  activeAiSide?: Side | undefined;
  showTurnTitle?: boolean;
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
      {!playerBars && (showTurnTitle || children) && (
        <div className="turnActionHeaderTop">
          {showTurnTitle && (
            <h2>
              {t("turnActions", {
                turn: currentTurnNumberForView(view),
                actor: t(
                  activeAiSide === currentTurnSide
                    ? `sideAi.${currentTurnSide}`
                    : `side.${currentTurnSide}`,
                ),
              })}
            </h2>
          )}
          {children}
        </div>
      )}
      <div
        className={`actionAvailability side-${currentTurnSide}`}
        data-testid="action-availability"
      >
        <span className="actionAvailabilityCount">
          {t(playerBars ? "barActions" : "remainingActions", {
            count: currentTurnDisplay.available,
          })}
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

function setupWaitingKey(
  view: PlayerView,
): "runnerMulligan" | "corpMulligan" | "setupRunning" {
  if (view.timingPoint === "setup.mulligan.runner") return "runnerMulligan";
  if (view.timingPoint === "setup.mulligan.corp") return "corpMulligan";
  return "setupRunning";
}
