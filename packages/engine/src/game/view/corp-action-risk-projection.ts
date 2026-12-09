import {
  CORP_ACTION_RISK_VERSION,
  type CorpActionRiskProjection,
  type CorpAgendaRiskContinuation,
  type CorpRunnerWindowRiskProjection,
  type CorpTurnCompletionQuote,
  type GameState,
  type LegalAction,
  type PlayerView,
  type VisibleCard,
} from "@netgrid/shared";
import { applyAction } from "../apply-action";
import { activeEndTurnTagSourceIds } from "../turn/end-turn-tag-continuation";
import {
  projectCurrentPlayerView,
  selectCurrentPlayerView,
} from "../player-view";

/** Mechanical fact composition outside LegalAction enumeration. */
export function quoteCorpActionRisk(
  state: GameState,
  action: LegalAction,
  options: { includeAgendaContinuations?: boolean } = {},
): CorpActionRiskProjection | undefined {
  return projectCorpActionRisk(
    state,
    action,
    options.includeAgendaContinuations,
  );
}

/** Quote only the public exit and completed Corp payment, before further choices. */
export function quoteCorpTurnCompletion(
  state: GameState,
  action: LegalAction,
): CorpTurnCompletionQuote {
  if (
    action.side !== "corp" ||
    action.type !== "end_turn" ||
    action.source !== "game_rule" ||
    action.timingPoint !== "corp_action.main" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    state.corp.clicks !== 0
  ) {
    throw new Error("invalid_corp_turn_completion_quote_binding");
  }
  const binding = {
    actionId: action.actionId,
    stateVersion: state.stateVersion,
  };
  // Stop before any possible reaction. The quote must not reveal whether the
  // Runner actually has a prevention response.
  if (
    state.runnerTurnFlags?.runnerReceivedTagThisTurn === true &&
    activeEndTurnTagSourceIds(state).length > 0
  ) {
    return { ...binding, transition: "engine_continuation" };
  }
  const result = applyAction(
    state,
    {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    },
    { publicEventsMode: "latest" },
  );
  if (!result.ok) {
    throw new Error(
      `native_corp_turn_completion_rejected:${result.error.code}`,
    );
  }
  const after = result.state;
  const payment = result.event.publicPayload.obligationDebtPaymentPaid;
  const creditsPaid = typeof payment === "number" ? payment : 0;
  if (result.event.publicPayload.obligationDebtPaymentFailed === true)
    return { ...binding, transition: "obligation_debt_unpaid", creditsPaid };
  if (after.phase === "corp_discard_phase")
    return { ...binding, transition: "corp_discard", creditsPaid };
  if (after.activeSide === "runner")
    return { ...binding, transition: "runner_turn_start", creditsPaid };
  return { ...binding, transition: "engine_continuation" };
}

function projectCorpActionRisk(
  state: GameState,
  action: LegalAction,
  includeAgendaContinuations?: boolean,
  sourceKnowledge?: ReadonlyMap<string, VisibleCard["definitionId"]>,
): CorpActionRiskProjection | undefined {
  if (action.side !== "corp" || action.timingPoint !== "corp_action.main")
    return undefined;
  const binding = {
    schemaVersion: CORP_ACTION_RISK_VERSION,
    stateVersion: state.stateVersion,
    actionId: action.actionId,
  };
  if (action.expiresAtStateVersion !== state.stateVersion)
    return { ...binding, complete: false, reason: "invalid_action_binding" };
  const result = applyAction(
    state,
    {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    },
    { publicEventsMode: "latest" },
  );
  if (!result.ok)
    return { ...binding, complete: false, reason: "native_action_rejected" };
  const after = result.state;
  if (
    after.randomCounter !== state.randomCounter ||
    !sameOrder(after.corp.rd, state.corp.rd) ||
    !sameOrder(after.runner.grip, state.runner.grip) ||
    !sameOrder(after.runner.stack, state.runner.stack)
  )
    return { ...binding, complete: false, reason: "information_boundary" };
  if (after.pendingChoice || after.pendingCorpCreditGainReplacement)
    return { ...binding, complete: false, reason: "pending_resolution" };
  // This branch owns its new state. Its continuations use the actions and knowledge below.
  const {
    legalActions: _actions,
    publicEvents: _events,
    ...projectedView
  } = projectCurrentPlayerView(after, "corp", { publicEventLimit: 0 });
  const knownBefore =
    sourceKnowledge ??
    selectCurrentPlayerView(state, "corp", { publicEventLimit: 0 }, knownCards);
  const knownAfter = new Map<string, VisibleCard["definitionId"]>();
  for (const card of visibleCards(projectedView)) {
    if (!card.known) continue;
    if (knownBefore.get(card.instanceId) !== card.definitionId)
      return { ...binding, complete: false, reason: "information_boundary" };
    knownAfter.set(card.instanceId, card.definitionId);
  }
  const agendaInstallContinuations: CorpAgendaRiskContinuation[] = [];
  let runnerWindow: CorpRunnerWindowRiskProjection;
  if (action.type === "end_turn") {
    runnerWindow =
      after.activeSide === "runner" &&
      after.timingPoint === "runner_action.main"
        ? { complete: true, additionalActions: 0, projectedView }
        : { complete: false, reason: "runner_window_not_reached" };
  } else {
    const end = _actions.find((item) => item.type === "end_turn");
    const closing = end
      ? projectCorpActionRisk(after, end, false, knownAfter)
      : undefined;
    runnerWindow =
      closing?.complete && closing.runnerWindow.complete
        ? {
            complete: true,
            additionalActions: 1,
            projectedView: closing.runnerWindow.projectedView,
          }
        : {
            complete: false,
            reason:
              closing?.complete === false
                ? closing.reason
                : closing?.complete
                  ? closing.runnerWindow.complete === false
                    ? closing.runnerWindow.reason
                    : "runner_window_not_reached"
                  : "no_native_end_turn",
          };
  }
  const preparationIce =
    action.type === "install_card" && action.payload?.placement === "ice";
  const preparedServer = preparationIce
    ? projectedView.servers.find((server) =>
        server.ice.some((card) => card.instanceId === action.source),
      )
    : undefined;
  const fundingPrefix = projectedView.own.credits > state.corp.credits;
  if (includeAgendaContinuations && (preparationIce || fundingPrefix)) {
    for (const followup of _actions) {
      if (
        followup.type !== "install_card" ||
        followup.payload?.placement !== "root" ||
        (preparedServer && followup.payload.serverId !== preparedServer.id) ||
        !projectedView.own.gripOrHq.some(
          (card) =>
            card.instanceId === followup.source && card.type === "agenda",
        )
      )
        continue;
      const continuation = projectCorpActionRisk(
        after, followup, false, knownAfter,
      );
      if (!continuation)
        throw new Error("native_corp_risk_continuation_missing");
      const costs = {
        agendaCardId: followup.source,
        targetServerId: String(followup.payload.serverId),
        clickCost: followup.costs.reduce(
          (sum, cost) => sum + (cost.clicks ?? 0),
          0,
        ),
        creditCost: followup.costs.reduce(
          (sum, cost) => sum + (cost.credits ?? 0),
          0,
        ),
      };
      if (
        continuation.complete &&
        continuation.runnerWindow.complete &&
        !continuation.runnerWindow.projectedView.servers.some((server) =>
          server.root.some((card) => card.instanceId === followup.source),
        )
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
  }
  return {
    ...binding,
    complete: true,
    projectedView,
    runnerWindow,
    ...(includeAgendaContinuations
      ? { agendaInstallContinuations }
      : {}),
  };
}

function sameOrder(left: readonly string[], right: readonly string[]) {
  return (
    left.length === right.length &&
    left.every((id, index) => id === right[index])
  );
}

function knownCards(view: PlayerView) {
  return new Map(
    visibleCards(view)
      .filter((card) => card.known)
      .map((card) => [card.instanceId, card.definitionId]),
  );
}

function visibleCards(
  view: Omit<PlayerView, "legalActions" | "publicEvents">,
): VisibleCard[] {
  return [
    view.own.identity,
    view.opponent.identity,
    ...view.own.gripOrHq,
    ...view.own.heapOrArchives,
    ...view.own.scoreArea,
    ...(view.own.rig ?? []),
    ...view.opponent.scoreArea,
    ...(view.opponent.rig ?? []),
    ...(view.opponent.discardCards ?? []),
    ...view.servers.flatMap((server) => [...server.ice, ...server.root]),
    ...(view.specialZones?.setAside ?? []),
    ...(view.specialZones?.removedFromGame ?? []),
  ];
}
