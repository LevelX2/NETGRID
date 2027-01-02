import {
  CORP_ACTION_RISK_VERSION,
  type CorpActionRiskProjection,
  type CorpAgendaRiskContinuation,
  type CorpRunnerWindowRiskProjection,
  type GameState,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { actionClickCost, actionCreditCost } from "../../mechanics/action-cost";
import { isConcealedRunnerResource } from "../../mechanics/concealed-runner-resource-state";
import { getLegalActions } from "../legal-actions";
import {
  plannedDiscardRiskWindow,
  type ForecastDiscard,
  singleDiscardRiskWindow,
} from "./corp-discard-risk-window";
import {
  applyProjectedAction,
  cardsKnownToCorp,
  hiddenZonesUnchanged,
  projectCorpBoard,
  visibleCards,
  type CorpBoardView,
  type KnownCards,
} from "./corp-projection-support";
import { projectPublicReserveTradeWindow } from "./corp-reserve-trade-risk-window";
import type { AgendaInstallIce } from "./agenda-install-ice";
import { turnExitMayTriggerResponse } from "./corp-turn-completion-quote";

/** Mechanical fact composition outside LegalAction enumeration. */
export function quoteCorpActionRisk(
  state: GameState,
  action: LegalAction,
  options: { includeAgendaContinuations?: boolean } = {},
): CorpActionRiskProjection | undefined {
  return projectCorpActionRisk(
    state,
    action,
    options.includeAgendaContinuations ? "agenda" : "risk",
  );
}

type ProjectionPurpose = "risk" | "agenda" | "forecast" | "comparison";
type ProjectionObserver = (
  after: GameState,
  actions: readonly LegalAction[],
  known: KnownCards,
) => void;
/** Engine-private access to the projected states behind a quote. */
type ProjectionObservers = {
  agendaIce?: AgendaInstallIce;
  selectDiscard?: ForecastDiscard;
  transition?: ProjectionObserver;
  /** The state after the turn that follows the projected action has ended. */
  closing?: ProjectionObserver;
};

export function projectCorpActionRisk(
  state: GameState,
  action: LegalAction,
  purpose: ProjectionPurpose,
  sourceKnowledge?: KnownCards,
  observers: ProjectionObservers = {},
): CorpActionRiskProjection | undefined {
  if (action.side !== "corp" || action.timingPoint !== "corp_action.main")
    return undefined;
  // A forecast is a private planner view. Enriching a legal action's risk
  // payload here would also change the identity of unrelated plan candidates.
  const includeAgendaContinuations = purpose === "agenda";
  const placement = purpose === "forecast" || purpose === "comparison";
  const binding = {
    schemaVersion: CORP_ACTION_RISK_VERSION,
    stateVersion: state.stateVersion,
    actionId: action.actionId,
  };
  if (action.expiresAtStateVersion !== state.stateVersion)
    return { ...binding, complete: false, reason: "invalid_action_binding" };
  if (privateResponsePossible(state, action))
    return { ...binding, complete: false, reason: "information_boundary" };
  const result = applyProjectedAction(state, action, undefined, {
    reinforcedWindowHold: {},
  });
  if (!result.ok)
    return { ...binding, complete: false, reason: "native_action_rejected" };
  let after = result.state;
  if (!hiddenZonesUnchanged(state, after))
    return { ...binding, complete: false, reason: "information_boundary" };
  // Only private turn forecasts can include the forced second transition.
  // Leave the actual submitted command, choices and action quotes untouched.
  const choice = after.pendingChoice;
  if (
    placement &&
    action.type === "play_operation" &&
    choice?.side === "corp" &&
    choice.kind === "select_option" &&
    choice.sourceCardInstanceId === action.source &&
    choice.continuation?.family === "corp_advancement_counter" &&
    choice.continuation.mode === "place" &&
    choice.continuation.originActionId === action.actionId &&
    choice.continuation.createdAtStateVersion === after.stateVersion &&
    choice.stateVersion === after.stateVersion &&
    !after.pendingCorpCreditGainReplacement &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    choice.options.length === 1
  ) {
    const [resolve] = getLegalActions(after, "corp").filter(
      (a) => a.type === "resolve_choice",
    );
    const [requirement] = resolve?.choiceRequirements ?? [];
    const optionId = choice.options[0]!.id;
    if (
      resolve &&
      requirement?.choiceId === choice.choiceId &&
      requirement.optionIds.length === 1 &&
      requirement.optionIds[0] === optionId
    ) {
      const resolved = applyProjectedAction(after, resolve, {
        choiceId: choice.choiceId,
        optionId,
      });
      if (!resolved.ok)
        return {
          ...binding,
          complete: false,
          reason: "native_action_rejected",
        };
      after = resolved.state;
    }
  }
  if (!hiddenZonesUnchanged(state, after))
    return { ...binding, complete: false, reason: "information_boundary" };
  if (after.pendingChoice || after.pendingCorpCreditGainReplacement) {
    const runnerWindow =
      action.type === "end_turn"
        ? projectPublicReserveTradeWindow(state, after, sourceKnowledge)
        : undefined;
    return {
      ...binding,
      complete: false,
      reason: "pending_resolution",
      ...(runnerWindow ? { runnerWindow } : {}),
    };
  }
  // This branch owns its new state. Its continuations use the actions and knowledge below.
  // A risk board cannot offer another installation. Forecast observers
  // and explicit agenda continuations still need every placement.
  const { view: projectedView, actions } = projectCorpBoard(
    after,
    purpose === "risk" &&
      !observers.transition &&
      after.timingPoint === "corp_action.main"
      ? "risk"
      : placement,
    observers.agendaIce,
  );
  const knownBefore = sourceKnowledge ?? cardsKnownToCorp(state);
  const knownAfter = new Map<string, VisibleCard["definitionId"]>();
  for (const card of visibleCards(projectedView)) {
    if (!card.known) continue;
    if (knownBefore.get(card.instanceId) !== card.definitionId)
      return { ...binding, complete: false, reason: "information_boundary" };
    knownAfter.set(card.instanceId, card.definitionId);
  }
  let runnerWindow: CorpRunnerWindowRiskProjection;
  if (action.type === "end_turn") {
    runnerWindow =
      after.activeSide === "runner" &&
      after.timingPoint === "runner_action.main"
        ? { complete: true, additionalActions: 0, projectedView }
        : { complete: false, reason: "runner_window_not_reached" };
  } else if (
    purpose === "comparison" &&
    observers.selectDiscard &&
    !after.corp.clicks &&
    projectedView.own.gripOrHq.length > projectedView.own.maxHandSize &&
    projectedView.own.gripOrHq.some((c) => c.known && c.type === "agenda")
  ) {
    runnerWindow = plannedDiscardRiskWindow(
      after,
      actions,
      knownAfter,
      observers.selectDiscard,
    );
  } else if (
    projectedView.own.gripOrHq.length === projectedView.own.maxHandSize + 1 &&
    projectedView.own.gripOrHq.every(
      (c) => c.known && c.type && c.type !== "agenda",
    ) &&
    // The extended private forecast also needs the last money click or
    // installation by another owner. Never extrapolate a later discard
    // across unspent clicks or change the public action risk payload.
    ((purpose === "comparison" && after.corp.clicks === 0) ||
      ((action.type === "install_card" || action.type === "advance_card") &&
        projectedView.servers.some((s) =>
          s.root.some(
            (c) => c.instanceId === action.source && c.type === "agenda",
          ),
        )))
  ) {
    runnerWindow = singleDiscardRiskWindow(
      after,
      actions,
      knownAfter,
      placement,
    );
  } else {
    const end = actions.find(
      (item) => item.type === "end_turn" && item.source === "game_rule",
    );
    runnerWindow = windowAfterClosing(
      end &&
        projectCorpActionRisk(
          after,
          end,
          placement ? "forecast" : "risk",
          knownAfter,
          {
            ...(observers.closing ? { transition: observers.closing } : {}),
            ...(observers.agendaIce ? { agendaIce: observers.agendaIce } : {}),
          },
        ),
    );
  }
  const freeScoreOutcomes = includeAgendaContinuations
    ? projectFreeScoreOutcomes(action, after, actions, knownAfter)
    : undefined;
  observers.transition?.(after, actions, knownAfter);
  return {
    ...binding,
    complete: true,
    projectedView,
    runnerWindow,
    ...(includeAgendaContinuations
      ? {
          agendaInstallContinuations: projectAgendaInstallContinuations(
            state,
            action,
            after,
            projectedView,
            actions,
            knownAfter,
          ),
        }
      : {}),
    ...(action.type === "advance_card" &&
    actions.some((a) => a.type === "purge_runner_virus_counters") &&
    actions.some(
      (a) =>
        a.type === "score_agenda" &&
        a.source === action.source &&
        !a.costs.length &&
        !a.choiceRequirements?.length &&
        !a.payload?.corpScoreLosesOnBadPublicity,
    )
      ? { purgeAndScoreAvailable: true as const }
      : {}),
    ...(freeScoreOutcomes ? { freeScoreOutcomes } : {}),
  };
}

function windowAfterClosing(
  closing: CorpActionRiskProjection | undefined,
): CorpRunnerWindowRiskProjection {
  if (!closing) return { complete: false, reason: "no_native_end_turn" };
  if (!closing.complete)
    return closing.runnerWindow ?? { complete: false, reason: closing.reason };
  const window = closing.runnerWindow;
  return window.complete
    ? {
        complete: true,
        additionalActions: 1,
        projectedView: window.projectedView,
      }
    : { complete: false, reason: window.reason };
}

/** Agenda installations that only this protecting or paying action prepares. */
function projectAgendaInstallContinuations(
  state: GameState,
  action: LegalAction,
  after: GameState,
  projectedView: CorpBoardView,
  actions: readonly LegalAction[],
  knownAfter: KnownCards,
): CorpAgendaRiskContinuation[] {
  const preparationIce =
    action.type === "install_card" && action.payload?.placement === "ice";
  const preparedServer = preparationIce
    ? projectedView.servers.find((server) =>
        server.ice.some((card) => card.instanceId === action.source),
      )
    : undefined;
  const fundingPrefix = projectedView.own.credits > state.corp.credits;
  if (!preparationIce && !fundingPrefix) return [];
  const agendaInstallContinuations: CorpAgendaRiskContinuation[] = [];
  for (const followup of actions) {
    if (
      followup.type !== "install_card" ||
      followup.payload?.placement !== "root" ||
      (preparedServer && followup.payload.serverId !== preparedServer.id) ||
      !projectedView.own.gripOrHq.some(
        (card) => card.instanceId === followup.source && card.type === "agenda",
      )
    )
      continue;
    const continuation = projectCorpActionRisk(
      after,
      followup,
      "risk",
      knownAfter,
    );
    if (!continuation) throw new Error("native_corp_risk_continuation_missing");
    const costs = {
      agendaCardId: followup.source,
      targetServerId: String(followup.payload.serverId),
      clickCost: actionClickCost(followup),
      creditCost: actionCreditCost(followup),
    };
    if (
      continuation.complete &&
      riskWindowLosesAgenda(continuation.runnerWindow, followup.source)
    ) {
      agendaInstallContinuations.push({
        ...costs,
        complete: false,
        reason: "agenda_not_present_in_runner_window",
      });
      continue;
    }
    agendaInstallContinuations.push(
      continuation.complete
        ? {
            ...costs,
            complete: true,
            projectedView: continuation.projectedView,
            runnerWindow: continuation.runnerWindow,
          }
        : { ...costs, complete: false, reason: continuation.reason },
    );
  }
  return agendaInstallContinuations;
}

function riskWindowLosesAgenda(
  window: CorpRunnerWindowRiskProjection,
  agendaId: string,
) {
  const views = window.complete
    ? [window.projectedView]
    : window.publicReserveTrade?.alternatives.map(
        (alternative) => alternative.projectedView,
      );
  return (
    views?.some(
      (view) =>
        !view.servers.some((server) =>
          server.root.some((card) => card.instanceId === agendaId),
        ),
    ) ?? false
  );
}

/** Only re-offered, free scores can extend a private agenda projection.
 * A follow-up is an outcome of the exact transition, never a command. */
function projectFreeScoreOutcomes(
  action: LegalAction,
  after: GameState,
  actions: readonly LegalAction[],
  known: KnownCards,
) {
  const pair = action.type === "score_agenda";
  if (
    after.winner ||
    after.activeSide !== "corp" ||
    after.timingPoint !== "corp_action.main" ||
    (pair
      ? action.payload?.corpScoreCreditOutcomeQuoteComplete !== true
      : action.type !== "gain_credit" &&
        action.type !== "play_operation" &&
        action.type !== "activated_card_ability")
  )
    return;
  const scores = actions.filter((next) => next.type === "score_agenda");
  // Never branch into a permutation search for three or more scores.
  if (!scores.length || (pair && scores.length !== 1)) return;
  const outcomes = scores.flatMap((next) => {
    const p = next.payload;
    if (
      next.costs.length ||
      next.choiceRequirements?.length ||
      next.targetRequirements.length ||
      next.side !== "corp" ||
      next.timingPoint !== "corp_action.main" ||
      !known.has(next.source) ||
      p?.corpScoreCreditOutcomeQuoteComplete !== true ||
      typeof p.corpScoreCreditOutcomeQuoteCreditsAfter !== "number"
    )
      return [];
    if (pair) {
      // Check both native transitions for an intervening response, private
      // information or an interrupted resolution. Recursion ends here.
      const end = projectCorpActionRisk(after, next, "risk", known);
      if (
        !end?.complete ||
        end.projectedView.own.credits !==
          p.corpScoreCreditOutcomeQuoteCreditsAfter ||
        !end.projectedView.own.scoreArea.some(
          (c) => c.instanceId === next.source,
        )
      )
        return [];
    }
    return [
      {
        agendaCardId: next.source,
        creditsAfter: p.corpScoreCreditOutcomeQuoteCreditsAfter,
      },
    ];
  });
  return outcomes.length ? outcomes : undefined;
}

// A private response and even the absence of one are unknown before play.
// Classify the public trigger, never the capabilities of a concealed card.
function privateResponsePossible(
  state: GameState,
  action: LegalAction,
): boolean {
  // Special activations can use other LegalAction types (e.g. gain_credit).
  const runnerDamage = action.payload?.damageRecipient === "runner";
  if (
    !runnerDamage &&
    action.type !== "end_turn" &&
    action.type !== "play_operation" &&
    action.type !== "activated_card_ability"
  )
    return false;
  const concealed = state.runner.rig.resources.some((id) =>
    isConcealedRunnerResource(state, id),
  );
  // Damage can also open a reaction from the grip. Only its size is public.
  if (!concealed && state.runner.grip.length === 0) return false;
  if (runnerDamage) return true;
  if (action.type === "end_turn")
    return concealed
      ? turnExitMayTriggerResponse(state)
      : !!state.deferredRunnerDamage?.debts.length;
  const card = state.cardInstances[action.source];
  if (!card || card.controller !== "corp") return true;
  const rule = engineCardByDefinitionId(card.definitionId)?.engine;
  if (
    action.type === "play_operation" &&
    concealed &&
    rule?.corpUtility?.kind === "encounter_tag"
  )
    return true;
  return !!rule?.abilities?.some((a) => {
    if (a.kind === "activated") {
      if (
        action.type !== "activated_card_ability" ||
        a.capabilityKey !== action.payload?.cardImplementationAbilityKey
      )
        return false;
    } else if (
      a.kind !== "on_play" ||
      action.type !== "play_operation" ||
      (a.playSelection === "choose_one" &&
        a.capabilityKey !== action.payload?.cardImplementationAbilityKey)
    )
      return false;
    return a.effects.some(
      (e) =>
        e.kind === "damage" ||
        (concealed &&
          (e.kind === "add_tags" ||
            e.kind === "expose_concealed_runner_resource")),
    );
  });
}
