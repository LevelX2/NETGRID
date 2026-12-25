"use client";

import { type SelectionId } from "../../lib/presented-player-view";
import {
  Check,
  CheckCircle2,
  CircleHelp,
  FastForward,
  Hammer,
  Power,
  Shield,
  Flag,
  Crosshair,
  Route,
  Search,
  Sparkles,
  X,
  Move,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { isChoiceSourceOf, type Side } from "@netgrid/shared";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { useLocale, useTranslations } from "use-intl/react";

import {
  RUN_TIMELINE_STEPS,
  actionButtonTone,
  breakSubroutineActionTooltip,
  breachHighlighterAccessHint,
  breachProgressLabel,
  choiceOptionPresentationLabel,
  choiceOptionPresentationTooltip,
  choicePromptPresentationLabel,
  choiceOptionCostChips,
  currentRunTimelineStep,
  hasLegalAction,
  interactionAmbienceClassName,
  isAutomaticCorpRunPassAction,
  isCorpEncounterPassAction,
  normalizeVisibleTerms,
  isRunWindowChoice,
  runAwareActionButtonLabel,
  runBreakerActionHint,
  runWindowInteractionAmbience,
  runWindowActionButtonLabel,
  runWindowActionInstanceDetail,
  runWindowStatusLabel,
  runPhaseOpportunityKinds,
  runStepOpportunities,
  localizedServerDisplayLabel,
  serverTargetIdForChoiceOption,
  splitRunWindowActionsByServer,
} from "../../app/action-board-ui";
import {
  renderRuleTextSegments,
  rulesTextLines,
  SubroutineIcon,
} from "../cards/CardTextRendering";
import { enrichVisibleCard } from "../cards/card-view-model";
import { useCardTooltipSettings } from "../cards/card-display-settings";
import {
  useCardDisplayPresentations,
  useCardDisplayTextResolver,
} from "../cards/card-display-settings";
import { breakerIdFromAction } from "../../app/action-board/breakers";
import { OverflowAwareActionButton } from "../actions/ActionControls";
import {
  groupAmountActions,
  isAmountChoice,
} from "../../app/action-board/amount-actions";
import { AmountActions } from "../actions/AmountActions";
import { requirePublicCardTitle } from "../../app/public-card-presentation";
import { printedSubroutineModeOptionPresentation } from "../actions/printed-subroutine-mode-presentation";
import { cardRulesText } from "../../i18n/card-rule-translations";
import { normalizeAppLocale } from "../../i18n/locale";
import { actionPresentationText } from "../../i18n/action-presentation";
import { RUN_OVERLAY_POSITION_STORAGE_KEY } from "../../lib/storage-keys";
import { readLocalStorage } from "../../lib/local-storage";
import { RunTimelineHeading } from "./RunTimelineHeading";
import {
  clampOverlayPosition,
  parseOverlayPositionPreference,
  serializeOverlayPositionPreference,
  type OverlayPositionPreference,
} from "../../lib/overlay-position";

type CardDetailsById = Parameters<typeof enrichVisibleCard>[1];

export function RunTimelineOverlay({
  inline = false,
  portal = true,
  view,
  legalActions,
  runActions,
  cardDetailsById,
  actionDisabled,
  highlighted = false,
  corpRunAutoPassActive,
  onAction,
  onChoiceOption,
  onCorpRunAutoPassEnabled,
}: {
  inline?: boolean;
  portal?: boolean;
  view: PlayerView;
  legalActions: LegalAction[];
  runActions: LegalAction[];
  cardDetailsById: CardDetailsById;
  actionDisabled: boolean;
  highlighted?: boolean;
  corpRunAutoPassActive: boolean;
  onAction(action: LegalAction): void;
  onChoiceOption(
    action: LegalAction,
    choiceId: SelectionId,
    selectedOptionId: SelectionId,
  ): void;
  onCorpRunAutoPassEnabled(enabled: boolean): void;
}) {
  const t = useTranslations("Board.run");
  const windowHold = useWindowHoldControls();
  const reinforcedHold = windowHold?.mode === "reinforced";
  const cardPresentationsById = useCardDisplayPresentations();
  const displayText = useCardDisplayTextResolver();
  const locale = normalizeAppLocale(useLocale());
  const { language: tooltipLanguage } = useCardTooltipSettings();
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const dragOffsetRef = useRef<{ x: number; y: number } | null>(null);
  const [position, setPosition] = useState<OverlayPositionPreference>(() =>
    typeof window === "undefined"
      ? { kind: "default" }
      : parseOverlayPositionPreference(
          readLocalStorage(RUN_OVERLAY_POSITION_STORAGE_KEY),
        ),
  );
  useEffect(() => {
    if (inline) return;
    window.localStorage.setItem(
      RUN_OVERLAY_POSITION_STORAGE_KEY,
      serializeOverlayPositionPreference(position),
    );
  }, [position, inline]);
  const run = view.run;
  if (!run) return null;

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const rect = overlay.getBoundingClientRect();
    dragOffsetRef.current = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const dragOverlay = (event: ReactPointerEvent<HTMLDivElement>) => {
    const overlay = overlayRef.current;
    const offset = dragOffsetRef.current;
    if (!overlay || !offset) return;
    const rect = overlay.getBoundingClientRect();
    setPosition(
      clampOverlayPosition(
        ((event.clientX - offset.x) / window.innerWidth) * 100,
        ((event.clientY - offset.y) / window.innerHeight) * 100,
        window.innerWidth,
        window.innerHeight,
        rect.width,
        rect.height,
      ),
    );
  };
  const stopDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragOffsetRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const currentStep = currentRunTimelineStep(view, legalActions);
  if (!currentStep) return null;
  const ambienceClass = interactionAmbienceClassName(
    runWindowInteractionAmbience(view, runActions, currentStep),
  );
  const verticalSteps = [...RUN_TIMELINE_STEPS].reverse();
  const approachedIce = run.approachedIce
    ? enrichVisibleCard(run.approachedIce, cardDetailsById, view)
    : null;
  const encounteredIce = run.encounteredIce
    ? enrichVisibleCard(run.encounteredIce, cardDetailsById, view)
    : null;
  const encounteredIceForTooltip = encounteredIce?.rulesText
    ? {
        ...encounteredIce,
        rulesText: cardRulesText({
          definitionId: encounteredIce.definitionId,
          englishRulesText: encounteredIce.rulesText,
          locale: tooltipLanguage,
          localizations:
            encounteredIce.definitionId === undefined
              ? undefined
              : cardPresentationsById[encounteredIce.definitionId]
                  ?.localizations,
        }),
      }
    : encounteredIce;
  const runFocusIce = encounteredIce ?? approachedIce;
  const runFocusIceFallback = t(approachedIce ? "viewedIce" : "visibleIce");
  const runFocusIceText = displayText(
    runFocusIce?.known ? runFocusIce.definitionId : undefined,
    runFocusIce?.known ? (runFocusIce.title ?? runFocusIceFallback) : "",
    runFocusIce?.known ? (runFocusIce.rulesText ?? "") : "",
  );
  const jackOutAvailable = hasLegalAction(legalActions, "jack_out");
  const breachProgress = breachProgressLabel(view, locale);
  const breachHighlighterHint = breachHighlighterAccessHint(view);
  const headerStatus = runWindowStatusLabel(view, locale);
  const breakerHint = runBreakerActionHint(
    view,
    runActions,
    cardPresentationsById,
    locale,
  );
  const positionStyle: CSSProperties =
    position.kind === "custom"
      ? {
          left: `${position.xPercent}%`,
          top: `${position.yPercent}%`,
          transform: "none",
        }
      : {};
  const choiceAction = runActions.find((action) =>
    isRunWindowChoice(view, action),
  );
  const regularRunActions = choiceAction
    ? runActions.filter((action) => action.actionId !== choiceAction.actionId)
    : runActions;
  const encounterPassActions = regularRunActions.filter(
    isCorpEncounterPassAction,
  );
  const abilityRunActions = regularRunActions.filter(
    (action) => !isCorpEncounterPassAction(action),
  );
  const { currentServerActions, otherServerRezActions } =
    splitRunWindowActionsByServer(view, abilityRunActions);
  const canEnableCorpRunAutoPass =
    view.side === "corp" &&
    regularRunActions.some(isAutomaticCorpRunPassAction);
  const showCorpRunAutoPassControl =
    view.side === "corp" && (corpRunAutoPassActive || canEnableCorpRunAutoPass);
  const runChoice = choiceAction ? view.pendingChoice : null;
  const numericChoice = runChoice && isAmountChoice(runChoice);
  const choiceSource =
    numericChoice && runChoice.sourceCardDefinitionId !== undefined
      ? requirePublicCardTitle(
          runChoice.sourceCardDefinitionId,
          cardPresentationsById,
          locale,
        )
      : undefined;
  const runChoiceStatus = runChoice
    ? runChoiceStatusLabel(view, runChoice, {
        prompt: choicePromptPresentationLabel(
          runChoice,
          locale,
          cardPresentationsById,
        ),
        own: (amount) => t("ambushOwn", { amount }),
        other: (side, amount) =>
          t(side === "corp" ? "ambushCorp" : "ambushRunner", {
            side: t(`side.${side}`),
            amount,
          }),
        credits: (amount) =>
          amount ? t("creditCount", { count: amount }) : t("credits"),
      })
    : null;
  const overlay = (
    <div
      ref={overlayRef}
      className={`runTimelineOverlay ${position.kind === "custom" ? "custom" : ""}`}
      style={inline ? undefined : positionStyle}
      aria-live="polite"
      aria-atomic="true"
    >
      <div
        className={`runTimeline active overlay ${ambienceClass} ${highlighted ? "cueHighlight" : ""}`}
        data-testid="run-timeline"
        role="status"
      >
        <div
          className="runTimelineHead runTimelineDragHandle"
          onPointerDown={inline ? undefined : startDrag}
          onPointerMove={dragOverlay}
          onPointerUp={stopDrag}
          onPointerCancel={stopDrag}
          title={inline ? undefined : t("moveWindow")}
          aria-label={inline ? undefined : t("moveWindow")}
        >
          <Route size={18} />
          {!inline && <Move size={15} aria-hidden="true" />}
          <RunTimelineHeading
            view={view}
            serverLabel={localizedServerDisplayLabel(
              run.attackedServerId,
              locale,
            )}
            phaseLabel={t(`step.${currentStep}`)}
            hiddenIceLabel={t("hiddenIce")}
            statusLabel={headerStatus}
            cardPresentationsById={cardPresentationsById}
          />
        </div>
        <div className="runSteps">
          {verticalSteps.map((step) => {
            const current = currentStep === step.id;
            const opportunities = runStepOpportunities(
              step.id,
              currentStep,
              runActions,
            );
            return (
              <span className={current ? "current" : ""} key={step.id}>
                {t(`step.${step.id}`)}
                <small
                  className="runStepOpportunities"
                  data-testid="run-phase-opportunities"
                >
                  {opportunities.map(({ kind, active }) => {
                    const opportunity = RUN_PHASE_OPPORTUNITY_META[kind];
                    const Icon = opportunity.icon;
                    const label = t(
                      active ? "currentlyPossible" : "stagePossibility",
                      {
                        actions: t(`opportunity.${kind}`),
                      },
                    );
                    return (
                      <i
                        className={`runStepOpportunity ${kind}${active ? " available" : ""}`}
                        title={label}
                        aria-label={label}
                        role="img"
                        key={kind}
                      >
                        <Icon size={14} strokeWidth={2.2} aria-hidden="true" />
                      </i>
                    );
                  })}
                </small>
              </span>
            );
          })}
        </div>
        {runChoice && choiceAction ? (
          <div
            className={`runActionBar${numericChoice ? " amountRunChoice" : ""}${runChoice.presentationKey === "printed_subroutine_mode" ? " subroutineModeChoice" : ""}`}
            role="group"
            aria-label={choicePromptPresentationLabel(
              runChoice,
              locale,
              cardPresentationsById,
            )}
            data-testid="run-choice-action-bar"
          >
            {choiceSource && <strong>{choiceSource}</strong>}
            {runChoiceStatus ? (
              <p className="runChoiceHint">{runChoiceStatus}</p>
            ) : null}
            {runChoice.options.map((option) => {
              const mode = printedSubroutineModeOptionPresentation(
                runChoice,
                option,
                locale,
              );
              const tooltip =
                mode?.tooltip ??
                choiceOptionPresentationTooltip(runChoice, option, locale);
              const displayCostChips = choiceOptionCostChips(option, locale);
              const costLabel = displayCostChips[0]?.label;
              const optionLabel = choiceOptionPresentationLabel(
                runChoice,
                option,
                locale,
                cardPresentationsById,
                view,
              );
              const accessibleLabel = costLabel
                ? t("optionCost", { option: optionLabel, cost: costLabel })
                : optionLabel;
              return (
                <OverflowAwareActionButton
                  action={choiceAction}
                  className={`button primary actionButton runActionButton${mode?.overload ? " overloadModeButton" : ""}`}
                  key={option.id}
                  label={
                    tooltip ? `${accessibleLabel}. ${tooltip}` : accessibleLabel
                  }
                  displayLabel={
                    numericChoice ? String(option.value) : optionLabel
                  }
                  {...(tooltip ? { tooltipLabel: tooltip } : {})}
                  displayCostChips={
                    displayCostChips.length > 0 ? displayCostChips : undefined
                  }
                  onClick={() =>
                    onChoiceOption(choiceAction, runChoice.choiceId, option.id)
                  }
                  disabled={actionDisabled || option.selectable === false}
                  type="button"
                  data-testid="run-choice-button"
                  data-action-type={choiceAction.type}
                  iconSize={14}
                  serverTargetId={serverTargetIdForChoiceOption(
                    option,
                    view.servers.map((server) => server.id),
                  )}
                />
              );
            })}
          </div>
        ) : null}
        {abilityRunActions.length > 0 ? (
          <div
            className="runActionBar"
            aria-label={t("runActions")}
            data-testid="run-action-bar"
          >
            {groupAmountActions(currentServerActions).map((entry) => {
              if (entry.kind === "amount")
                return (
                  <AmountActions
                    key={entry.options[0]!.action.actionId}
                    group={entry}
                    surface="run"
                    view={view}
                    disabled={actionDisabled}
                    onAction={onAction}
                  />
                );
              const { action } = entry;
              const compactLabel = runWindowActionButtonLabel(
                view,
                action,
                cardPresentationsById,
                locale,
              );
              const baseFullLabel =
                locale === "de" &&
                compactLabel.startsWith("SMC:") &&
                action.label
                  ? normalizeVisibleTerms(action.label)
                  : runAwareActionButtonLabel(
                      view,
                      action,
                      cardPresentationsById,
                      locale,
                    );
              const instanceDetail = runWindowActionInstanceDetail(
                view,
                action,
              );
              const subroutineTooltip = breakSubroutineActionTooltip(
                action,
                encounteredIceForTooltip,
                tooltipLanguage,
                cardPresentationsById,
              );
              const tooltipDetail = [subroutineTooltip, instanceDetail]
                .filter((detail): detail is string => Boolean(detail))
                .join(" ");
              const fullLabel = tooltipDetail
                ? `${baseFullLabel}. ${tooltipDetail}`
                : baseFullLabel;
              const tone = actionButtonTone(view, action);
              const pumpAmount =
                action.payload?.pumpAmount ??
                action.payload?.pumpStrengthAmount;
              const pumpBreakerId =
                action.type === "pump_breaker" &&
                typeof pumpAmount === "number" &&
                pumpAmount > 0 &&
                view.side === "runner" &&
                action.payload?.iceId === run.encounteredIce?.instanceId
                  ? breakerIdFromAction(action)
                  : null;
              const mistypedPump =
                pumpBreakerId &&
                run.mismatchedPumpBreakerIds?.includes(pumpBreakerId);
              return (
                <OverflowAwareActionButton
                  action={action}
                  className="button primary actionButton runActionButton"
                  key={action.actionId}
                  label={fullLabel}
                  displayLabel={compactLabel}
                  {...(tooltipDetail ? { tooltipLabel: tooltipDetail } : {})}
                  tone={tone === "default" && mistypedPump ? "warning" : tone}
                  onClick={() => onAction(action)}
                  disabled={actionDisabled}
                  type="button"
                  data-testid="run-action-button"
                  data-action-type={action.type}
                  iconSize={14}
                />
              );
            })}
            {otherServerRezActions.length > 0 ? (
              <div
                className="runActionDivider"
                role="separator"
                aria-label={t("rezOtherServers")}
              >
                <span>{t("rezOtherServers")}</span>
              </div>
            ) : null}
            {otherServerRezActions.map((action) => {
              const compactLabel = runWindowActionButtonLabel(
                view,
                action,
                cardPresentationsById,
                locale,
              );
              return (
                <OverflowAwareActionButton
                  action={action}
                  className="button primary actionButton runActionButton otherServer"
                  key={action.actionId}
                  label={runAwareActionButtonLabel(
                    view,
                    action,
                    cardPresentationsById,
                    locale,
                  )}
                  displayLabel={compactLabel}
                  tone={actionButtonTone(view, action)}
                  onClick={() => onAction(action)}
                  disabled={actionDisabled}
                  type="button"
                  data-testid="run-action-button"
                  data-action-type={action.type}
                  iconSize={14}
                />
              );
            })}
          </div>
        ) : !runChoice && jackOutAvailable ? (
          <p className="runHint">{t("canJackOut")}</p>
        ) : null}
        {showCorpRunAutoPassControl ? (
          <div
            className={`runAutoPassControl ${corpRunAutoPassActive ? "active" : ""}`}
            data-testid="corp-run-auto-pass-control"
          >
            {corpRunAutoPassActive ? (
              <>
                <span className="runAutoPassStatus" role="status">
                  <CheckCircle2 size={15} aria-hidden="true" />
                  {t("autoPassActive")}
                </span>
                <button
                  className="button runAutoPassStopButton"
                  type="button"
                  onClick={() => onCorpRunAutoPassEnabled(false)}
                  disabled={actionDisabled}
                >
                  {t("stop")}
                </button>
              </>
            ) : (
              <button
                className="button runAutoPassButton"
                type="button"
                onClick={() => onCorpRunAutoPassEnabled(true)}
                disabled={
                  actionDisabled || reinforcedHold || !canEnableCorpRunAutoPass
                }
                title={
                  reinforcedHold ? t("autoPassBlockedByWindowHold") : undefined
                }
              >
                <FastForward size={15} aria-hidden="true" />
                <span>{t("autoPassRest")}</span>
              </button>
            )}
          </div>
        ) : null}
        {breachProgress ? <p className="runHint">{breachProgress}</p> : null}
        {breachHighlighterHint ? (
          <p className="runHint">{breachHighlighterHint}</p>
        ) : null}
        {breakerHint ? (
          <p className="runHint runBreakerHint">{breakerHint}</p>
        ) : null}
        {encounterPassActions.length > 0 ? (
          <div
            className="runContinuationBar"
            data-testid="run-continuation-bar"
          >
            {encounterPassActions.map((action) => {
              const label = runWindowActionButtonLabel(
                view,
                action,
                cardPresentationsById,
                locale,
              );
              const hint = actionPresentationText(
                locale,
                "actionCorpEncounterPassHint",
              );
              return (
                <OverflowAwareActionButton
                  action={action}
                  className="button actionButton runActionButton runPassButton"
                  key={action.actionId}
                  label={`${label}. ${hint}`}
                  displayLabel={label}
                  tooltipLabel={hint}
                  onClick={() => onAction(action)}
                  disabled={actionDisabled}
                  type="button"
                  data-testid="run-action-button"
                  data-action-type={action.type}
                  iconSize={14}
                />
              );
            })}
          </div>
        ) : null}
        {runFocusIce ? (
          <div className="encounterFocus">
            {runFocusIce.known ? (
              <div className="encounterFocusBody">
                <strong>{runFocusIceText.title}</strong>
                {runFocusIceText.rulesText ? (
                  <div className="encounterFocusRules">
                    {rulesTextLines(runFocusIceText.rulesText).map(
                      (line, index) => {
                        const subroutine = line.startsWith("[Subroutine]");
                        return (
                          <p
                            key={index}
                            className={
                              subroutine ? "subroutineLine" : undefined
                            }
                          >
                            {subroutine ? <SubroutineIcon /> : null}
                            <span>
                              {renderRuleTextSegments(
                                subroutine
                                  ? line
                                      .slice("[Subroutine]".length)
                                      .trimStart()
                                  : line,
                                `run-focus-rule-${index}`,
                              )}
                            </span>
                          </p>
                        );
                      },
                    )}
                  </div>
                ) : null}
              </div>
            ) : (
              <strong>{t("hiddenIce")}</strong>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );

  if (typeof document === "undefined") return null;
  return inline || !portal ? overlay : createPortal(overlay, document.body);
}

const RUN_PHASE_OPPORTUNITY_META: Record<
  ReturnType<typeof runPhaseOpportunityKinds>[number],
  { icon: LucideIcon }
> = {
  target: { icon: Crosshair },
  complete: { icon: Flag },
  choice: { icon: CircleHelp },
  ice_rez: { icon: Shield },
  card_rez: { icon: Power },
  breaker: { icon: Hammer },
  ability: { icon: Sparkles },
  access: { icon: Search },
  continue: { icon: Route },
  jack_out: { icon: X },
  pass: { icon: Check },
};

function runChoiceStatusLabel(
  view: PlayerView,
  choice: NonNullable<PlayerView["pendingChoice"]>,
  labels: {
    prompt: string;
    own(amount: string): string;
    other(side: Side, amount: string): string;
    credits(amount: number | null): string;
  },
): string | null {
  if (isChoiceSourceOf(choice.source, "p3_35.access_payment")) {
    const amount = accessAmbushChoiceAmount(choice);
    const amountText = labels.credits(amount);
    return choice.side === view.side
      ? labels.own(amountText)
      : labels.other(choice.side, amountText);
  }
  const prompt = normalizeVisibleTerms(labels.prompt.trim());
  if (!prompt) return null;
  return /[.!?…]$/u.test(prompt) ? prompt : `${prompt}.`;
}

function accessAmbushChoiceAmount(
  choice: NonNullable<PlayerView["pendingChoice"]>,
): number | null {
  for (const option of choice.options) {
    const amount = option.metadata?.creditCost;
    if (typeof amount === "number" && Number.isFinite(amount) && amount >= 0)
      return amount;
  }
  return null;
}
import { useWindowHoldControls } from "../settings/WindowHoldControls";
