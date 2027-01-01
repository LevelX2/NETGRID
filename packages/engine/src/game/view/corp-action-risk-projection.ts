import {
  CORP_ACTION_RISK_VERSION,
  type CorpActionRiskProjection,
  type CorpAgendaRiskContinuation,
  type CorpRunnerWindowRiskProjection,
  type CorpPublicReserveTradeWindow,
  type CorpTurnCompletionQuote,
  type GameState,
  type LegalAction,
  type PlayerView,
  type VisibleCard,
} from "@netgrid/shared";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { isConcealedRunnerResource } from "../../mechanics/concealed-runner-resource-state";
import { runnerInstalledCardIds } from "../../mechanics/runner-installed-cards";
import { applyAction } from "../apply-action";
import { getLegalActions, quoteSingleHqIcePlacement } from "../legal-actions";
import { projectCorpIcePostInstallState } from "./visible-post-rez-run-quote";
import { publicCardReferences } from "./public-card-references";
import { visibleCorpRestrictedCreditBankQuote } from "./visible-corp-restricted-credit-bank-quote";
import { runnerTraceCounterEffectDefinitions } from "../trace/runner-counter-effects";
import { cardCounter } from "../state/turn-flags-counters";
import { RESERVE_TRADE_CHOICE, reserveTradeBinding } from "../install/reserve-trade-state";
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
    options.includeAgendaContinuations ? "agenda" : "risk",
  );
}

export function quoteCorpTurnCompletion(
  state: GameState,
  action: LegalAction,
  payoutActionId?: string,
): CorpTurnCompletionQuote {
  const exit = projectTurnExit(state, action);
  if (!payoutActionId || exit.transition !== "runner_turn_start") return exit;
  const payoutOnly = projectPayoutsUntilExit(state, payoutActionId, exit);
  return payoutOnly ? { ...exit, payoutOnly } : exit;
}

// Temporary credits expire before the Runner start effects. Do not query
// any later Runner choice. A new option, even one first
// unlocked by a later counter, prevents this narrow statement.
function projectPayoutsUntilExit(
  state: GameState,
  payoutActionId: string,
  exit: Pick<CorpTurnCompletionQuote, "actionId"> & { creditsPaid: number },
): CorpTurnCompletionQuote["payoutOnly"] {
  const actions = getLegalActions(state, "corp");
  const head = actions.find((a) => a.actionId === payoutActionId);
  if (
    !head?.abilityRef || actions.length !== 2 ||
    !actions.some((a) => a.actionId === exit.actionId && a.type === "end_turn") ||
    !state.cardInstances[head.source]?.rezzed
  ) return;
  const bank = visibleCorpRestrictedCreditBankQuote(state, head.source);
  if (!bank || !bank.advancementCounters) return;

  let current = state;
  let payout: LegalAction | undefined = head;
  for (let remaining = bank.advancementCounters; remaining > 0; remaining--) {
    if (
      payout?.type !== "activated_card_ability" ||
      payout.source !== head.source ||
      payout.abilityRef?.sourceAbilityId !== head.abilityRef.sourceAbilityId ||
      payout.payload?.restrictedCreditGainComplete !== true ||
      payout.payload.restrictedCreditGainAmount !== bank.creditsPerCounter ||
      payout.payload.cardImplementationAdvancementCounterCost !== bank.payoutCounterCost ||
      payout.targetRequirements.length || payout.choiceRequirements?.length
    ) return;
    const result = applyAction(current, {
      matchId: current.matchId,
      side: "corp",
      actionId: payout.actionId,
      clientKnownStateVersion: current.stateVersion,
    }, { publicEventsMode: "latest" });
    if (!result.ok) throw Error("native_restricted_payout_rejected:" + result.error.code);
    current = result.state;
    if (
      current.winner || current.pendingChoice || current.pendingCorpCreditGainReplacement ||
      current.activeSide !== "corp" || current.timingPoint !== "corp_action.main" ||
      current.corp.clicks !== 0 || current.randomCounter !== state.randomCounter ||
      current.cardInstances[head.source]?.advancementCounters !== remaining - 1 ||
      !sameOrder(current.corp.rd, state.corp.rd) ||
      !sameOrder(current.runner.grip, state.runner.grip) ||
      !sameOrder(current.runner.stack, state.runner.stack)
    ) return;
    const options = getLegalActions(current, "corp");
    const end = options.find((a) => a.type === "end_turn" && a.source === "game_rule");
    if (!end || options.length !== (remaining === 1 ? 1 : 2)) return;
    const projected = projectTurnExit(current, end);
    if (projected.transition !== "runner_turn_start" || projected.creditsPaid !== exit.creditsPaid)
      return;
    payout = options.find((a) => a !== end);
  }
  return {
    actionId: head.actionId,
    source: head.source,
    ability: head.abilityRef.sourceAbilityId,
    counters: bank.advancementCounters,
    creditsPerCounter: bank.creditsPerCounter,
  };
}

/** Quote only the public exit and completed Corp payment, before further choices. */
function projectTurnExit(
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
  if (turnExitMayTriggerResponse(state)) {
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
  if (
    after.activeSide === "runner" &&
    after.turnSerial !== state.turnSerial &&
    !after.corpTemporaryInstallRezCredits
  ) return { ...binding, transition: "runner_turn_start", creditsPaid };
  return { ...binding, transition: "engine_continuation" };
}

function turnExitMayTriggerResponse(state: GameState) {
  return (
    !!state.deferredRunnerDamage?.debts.length ||
    (state.runnerTurnFlags?.runnerReceivedTagThisTurn === true &&
      activeEndTurnTagSourceIds(state).length > 0) ||
    runnerTraceCounterEffectDefinitions().some(
      (e) => e.startOfRunnerTurn?.kind === "add_tags" &&
        cardCounter(state, state.runner.identity, e.counterType) > 0,
    )
  );
}

// A private response and even the absence of one are unknown before play.
// Classify the public trigger, never the capabilities of a concealed card.
function privateResponsePossible(state: GameState, action: LegalAction) {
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
  return rule?.abilities?.some((a) => {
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
    ) return false;
    return a.effects.some(
      (e) =>
        e.kind === "damage" ||
        (concealed &&
          (e.kind === "add_tags" ||
            e.kind === "expose_concealed_runner_resource")),
    );
  });
}

function projectCorpActionRisk(
  state: GameState,
  action: LegalAction,
  purpose: "risk" | "agenda" | "forecast" | "comparison",
  sourceKnowledge?: ReadonlyMap<string, VisibleCard["definitionId"]>,
  collect?: (
    after: GameState,
    actions: readonly LegalAction[],
    known: ReadonlyMap<string, VisibleCard["definitionId"]>,
  ) => void,
  collectClosingState?: (after: GameState) => void,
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
  const result = applyAction(
    state,
    {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    },
    { publicEventsMode: "latest", reinforcedWindowHold: {} },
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
  if (after.pendingChoice || after.pendingCorpCreditGainReplacement) {
    const runnerWindow = action.type === "end_turn"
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
  const {
    legalActions: _actions,
    publicEvents: _events,
    ...projectedView
  } = projectCurrentPlayerView(after, "corp", {
    publicEventLimit: 0,
    includeCorpRemotePlanning: placement && "placement",
  });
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
          s.root.some((c) => c.instanceId === action.source && c.type === "agenda"),
        )))
  ) {
    runnerWindow = singleDiscardRiskWindow(after, _actions, knownAfter, placement);
  } else {
    const end = _actions.find(
      (item) => item.type === "end_turn" && item.source === "game_rule",
    );
    const closing = end
      ? projectCorpActionRisk(
          after,
          end,
          placement ? "forecast" : "risk",
          knownAfter,
          collectClosingState,
        )
      : undefined;
    runnerWindow =
      closing?.complete && closing.runnerWindow.complete
        ? {
            complete: true,
            additionalActions: 1,
            projectedView: closing.runnerWindow.projectedView,
          }
        : closing?.complete === false && closing.runnerWindow
          ? closing.runnerWindow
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
        after,
        followup,
        "risk",
        knownAfter,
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
  }
  const freeScoreOutcomes = includeAgendaContinuations
    ? projectFreeScoreOutcomes(action, after, _actions, knownAfter)
    : undefined;
  collect?.(after, _actions, knownAfter);
  return {
    ...binding,
    complete: true,
    projectedView,
    runnerWindow,
    ...(includeAgendaContinuations ? { agendaInstallContinuations } : {}),
    ...(action.type === "advance_card" &&
    _actions.some((a) => a.type === "purge_runner_virus_counters") &&
    _actions.some(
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

/** Only an exhaustive public keep/install pair is quotable. The current
 * Corp end action remains unresolved; both native alternatives are risk facts,
 * not future commands. Unsupported options retain the ordinary boundary. */
function projectPublicReserveTradeWindow(
  before: GameState,
  opened: GameState,
  sourceKnowledge?: ReadonlyMap<string, VisibleCard["definitionId"]>,
): CorpPublicReserveTradeWindow | undefined {
  const choice = opened.pendingChoice;
  if (
    opened.winner ||
    opened.activeSide !== "runner" ||
    opened.pendingCorpCreditGainReplacement ||
    !opened.pendingRunnerReserveTrade ||
    choice?.source !== RESERVE_TRADE_CHOICE ||
    choice.side !== "runner" ||
    choice.visibility !== "public" ||
    choice.stateVersion !== opened.stateVersion ||
    opened.stateVersion !== before.stateVersion + 1 ||
    choice.minSelections !== 1 || choice.maxSelections !== 1 ||
    choice.options.length !== 2 ||
    !Number.isSafeInteger(opened.turnSerial) ||
    opened.turnSerial !== (before.turnSerial ?? 0) + 1 ||
    !sameOrder(before.corp.hq, opened.corp.hq)
  ) return;
  const { pending, source, rule } = reserveTradeBinding(opened);
  if (
    pending.stage !== "choosing" ||
    before.specialZones?.setAside.length !== 1 ||
    before.specialZones.setAside[0] !== pending.targetCardId ||
    opened.specialZones?.setAside.length !== 1 ||
    opened.specialZones.setAside[0] !== pending.targetCardId ||
    opened.runner.rig.resources.some((id) => isConcealedRunnerResource(opened, id)) ||
    choice.sourceCardInstanceId !== pending.sourceCardId ||
    choice.sourceCardDefinitionId !== pending.sourceDefinitionId ||
    pending.originActionId !== choice.choiceId ||
    rule.timing !== "owner_main_outside_run" ||
    rule.resolveAt !== "next_owner_turn_start" ||
    rule.visibility !== "public" || rule.fromZone !== "heap" ||
    rule.capacity !== 1 ||
    !Array.isArray(rule.target) || rule.target.length !== 1 ||
    rule.target[0] !== "hardware" ||
    rule.saleCredits !== null || rule.decline !== "keep" ||
    rule.installActions !== 0 ||
    !source.faceup ||
    !opened.cardInstances[pending.targetCardId]?.faceup
  ) return;
  const keep = choice.options.find((item) => item.id === "keep");
  const install = choice.options.find((item) => item.id.startsWith("install:"));
  const route = install?.runnerInstallAction;
  if (
    !keep || !install || !route ||
    keep.selectable === false || install.selectable === false ||
    keep.value !== pending.targetCardId || install.value !== pending.targetCardId ||
    keep.runnerInstallAction ||
    route.type !== "install_card" || route.side !== "runner" ||
    route.source !== pending.targetCardId ||
    route.expiresAtStateVersion !== opened.stateVersion ||
    route.payload?.cardId !== pending.targetCardId ||
    route.payload.programReserveSourceId !== pending.sourceCardId ||
    route.payload.programReserveSourceDefinitionId !== pending.sourceDefinitionId ||
    route.payload.programReservePreparedTurnSerial !== pending.preparedTurnSerial ||
    route.payload.reserveTradeOriginActionId !== pending.originActionId ||
    route.targetRequirements.length || route.choiceRequirements?.length ||
    route.costs.some((cost) =>
      Object.keys(cost).some((key) => key !== "clicks" && key !== "credits") ||
      (cost.clicks ?? 0) !== 0 ||
      !Number.isSafeInteger(cost.credits ?? 0) || (cost.credits ?? 0) < 0
    ) ||
    install.metadata?.installPoolCreditCost !== route.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)
  ) return;
  const commands = getLegalActions(opened, "runner");
  const resolve = commands.find((a) =>
    a.type === "resolve_choice" &&
    a.side === "runner" &&
    a.expiresAtStateVersion === opened.stateVersion &&
    a.choiceRequirements?.length === 1 &&
    a.choiceRequirements[0]?.choiceId === choice.choiceId &&
    a.choiceRequirements[0]?.minSelections === 1 &&
    a.choiceRequirements[0]?.maxSelections === 1 &&
    a.choiceRequirements[0]?.optionIds.length === 2 &&
    a.choiceRequirements[0]?.optionIds.includes(keep.id) &&
    a.choiceRequirements[0]?.optionIds.includes(install.id)
  );
  if (!resolve || commands.length !== 1) return;
  const known = sourceKnowledge ??
    selectCurrentPlayerView(before, "corp", { publicEventLimit: 0 }, knownCards);
  const oldRefs = publicCardReferences(before, "corp");
  const sourceId = oldRefs.get(pending.sourceCardId);
  const targetId = oldRefs.get(pending.targetCardId);
  const beforeRig = runnerInstalledCardIds(before).sort();
  if (
    !sourceId || !targetId ||
    known.get(sourceId) !== pending.sourceDefinitionId ||
    known.get(targetId) !== pending.targetDefinitionId ||
    new Set(beforeRig).size !== beforeRig.length ||
    beforeRig.includes(pending.targetCardId) ||
    beforeRig.some((id) => !before.cardInstances[id]?.faceup ||
      !oldRefs.has(id) || known.get(oldRefs.get(id)!) !== before.cardInstances[id]?.definitionId)
  ) return;
  function branch(optionId: string, installing: boolean) {
    const result = applyAction(opened, {
      matchId: opened.matchId,
      side: "runner",
      actionId: resolve!.actionId,
      clientKnownStateVersion: opened.stateVersion,
      selectedChoices: { choiceId: choice!.choiceId, selectedOptionIds: [optionId] },
    }, { publicEventsMode: "latest" });
    if (!result.ok) return;
    const after = result.state;
    const target = after.cardInstances[pending.targetCardId];
    if (
      after.winner || after.pendingChoice || after.pendingRunnerReserveTrade ||
      after.pendingCorpCreditGainReplacement ||
      after.activeSide !== "runner" ||
      after.timingPoint !== "runner_action.main" ||
      after.stateVersion !== opened.stateVersion + 1 ||
      after.turnSerial !== opened.turnSerial ||
      !sameOrder(installing ? [...beforeRig, pending.targetCardId].sort() : beforeRig,
        runnerInstalledCardIds(after).sort()) ||
      after.randomCounter !== before.randomCounter ||
      !sameOrder(before.runner.grip, after.runner.grip) ||
      !sameOrder(before.runner.stack, after.runner.stack) ||
      !sameOrder(before.corp.hq, after.corp.hq) ||
      !sameOrder(before.corp.rd, after.corp.rd) ||
      !target?.faceup ||
      (installing
        ? !after.runner.rig.hardware.includes(target.instanceId) || !!target.programReserve ||
          (after.specialZones?.setAside.length ?? 0) !== 0
        : after.specialZones?.setAside.length !== 1 ||
          after.specialZones.setAside[0] !== target.instanceId ||
          target.programReserve?.sourceCardId !== pending.sourceCardId)
    ) return;
    const { legalActions: _actions, publicEvents: _events, ...view } =
      projectCurrentPlayerView(after, "corp", { publicEventLimit: 0 });
    const refs = publicCardReferences(after, "corp");
    const projectedTargetId = refs.get(pending.targetCardId);
    const rawByRef = new Map(Array.from(refs, ([raw, ref]) => [ref, raw]));
    if (
      rawByRef.size !== refs.size ||
      !view.opponent.rig?.every((card) => card.known && card.faceup) ||
      !projectedTargetId || refs.get(pending.sourceCardId) !== sourceId ||
      (installing ? projectedTargetId === targetId || known.has(projectedTargetId)
        : projectedTargetId !== targetId) ||
      visibleCards(view).some((card) => {
        if (!card.known) return false;
        const raw = rawByRef.get(card.instanceId) ?? card.instanceId;
        const previousRef = oldRefs.get(raw) ?? raw;
        const movedSpare = installing && raw === pending.targetCardId &&
          card.instanceId === projectedTargetId && previousRef === targetId;
        return (!movedSpare && previousRef !== card.instanceId) ||
          known.get(previousRef) !== card.definitionId;
      })
    ) return;
    return { view, projectedTargetId };
  }
  const retained = branch(keep.id, false);
  const installed = branch(install.id, true);
  if (!retained || !installed) return;
  return {
    complete: false,
    reason: "pending_resolution",
    publicReserveTrade: {
      additionalActions: 2,
      choiceStateVersion: opened.stateVersion,
      turnSerial: pending.turnSerial,
      sourceId,
      sourceDefinitionId: pending.sourceDefinitionId,
      targetId,
      targetDefinitionId: pending.targetDefinitionId,
      installedTargetId: installed.projectedTargetId,
      preparedTurnSerial: pending.preparedTurnSerial,
      alternatives: [
        { kind: "keep", projectedView: retained.view },
        { kind: "install", projectedView: installed.view },
      ],
    },
  };
}

function riskWindowLosesAgenda(window: CorpRunnerWindowRiskProjection, agendaId: string) {
  const views = window.complete
    ? [window.projectedView]
    : window.publicReserveTrade?.alternatives.map((alternative) => alternative.projectedView);
  return views?.some((view) => !view.servers.some((server) =>
    server.root.some((card) => card.instanceId === agendaId)
  )) ?? false;
}

/** Only re-offered, free scores can extend a private agenda projection.
 * A follow-up is an outcome of the exact transition, never a command. */
function projectFreeScoreOutcomes(
  action: LegalAction,
  after: GameState,
  actions: readonly LegalAction[],
  known: ReadonlyMap<string, VisibleCard["definitionId"]>,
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

/** Only the location of one already known non-agenda may vary. Evaluate
 * every legal option via the native transition, including discard rewards.
 * The representative is for risk facts only and carries no future action. */
function singleDiscardRiskWindow(
  state: GameState,
  actions: readonly LegalAction[],
  known: ReadonlyMap<string, VisibleCard["definitionId"]>,
  placement: boolean,
): CorpRunnerWindowRiskProjection {
  const pending = { complete: false, reason: "pending_resolution" } as const;
  const boundary = { complete: false, reason: "information_boundary" } as const;
  const end = actions.find(
    (a) => a.type === "end_turn" && a.source === "game_rule",
  );
  if (!end || turnExitMayTriggerResponse(state)) return pending;
  const close = applyAction(
    state,
    {
      matchId: state.matchId,
      side: "corp",
      actionId: end.actionId,
      clientKnownStateVersion: state.stateVersion,
    },
    { publicEventsMode: "latest" },
  );
  if (!close.ok) return pending;
  const discard = close.state;
  const choice = discard.pendingChoice;
  if (
    discard.timingPoint !== "corp_discard.select_cards" ||
    choice?.source !== "discard_phase" ||
    choice.side !== "corp" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.stateVersion !== discard.stateVersion ||
    !sameOrder(state.corp.hq, discard.corp.hq) ||
    choice.options.length !== state.corp.hq.length ||
    choice.options.some((option, i) => option.value !== state.corp.hq[i])
  )
    return pending;
  const resolve = getLegalActions(discard, "corp").find(
    (a) => a.type === "resolve_choice",
  );
  if (!resolve) return pending;
  const unchanged = (s: GameState) =>
    s.randomCounter === state.randomCounter &&
    sameOrder(s.corp.rd, state.corp.rd) &&
    sameOrder(s.runner.grip, state.runner.grip) &&
    sameOrder(s.runner.stack, state.runner.stack);
  if (!unchanged(discard)) return boundary;
  let representative:
    | Omit<PlayerView, "legalActions" | "publicEvents">
    | undefined;
  let signature: string | undefined;
  for (const option of choice.options) {
    const result = applyAction(
      discard,
      {
        matchId: discard.matchId,
        side: "corp",
        actionId: resolve.actionId,
        clientKnownStateVersion: discard.stateVersion,
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: [option.id],
        },
      },
      { publicEventsMode: "latest" },
    );
    if (!result.ok) return pending;
    const s = result.state;
    if (!unchanged(s)) return boundary;
    if (
      s.activeSide !== "runner" ||
      s.timingPoint !== "runner_action.main" ||
      s.pendingChoice ||
      s.pendingCorpCreditGainReplacement ||
      !sameOrder(
        s.corp.hq,
        state.corp.hq.filter((id) => id !== option.value),
      )
    )
      return pending;
    const {
      legalActions: _actions,
      publicEvents: _events,
      ...view
    } = projectCurrentPlayerView(s, "corp", {
      publicEventLimit: 0,
      includeCorpRemotePlanning: placement && "placement",
    });
    if (
      visibleCards(view).some(
        (c) => c.known && known.get(c.instanceId) !== c.definitionId,
      )
    )
      return boundary;
    if (
      !view.own.heapOrArchives.some(
        (c) => c.instanceId === option.value && c.known && c.type !== "agenda",
      )
    )
      return pending;
    const retained = (c: VisibleCard) => c.instanceId !== option.value;
    const key = JSON.stringify({
      ...view,
      own: {
        ...view.own,
        gripOrHq: undefined,
        heapOrArchives: view.own.heapOrArchives.filter(retained),
      },
      servers: view.servers.map((server) =>
        server.id === "archives"
          ? { ...server, root: server.root.filter(retained) }
          : server,
      ),
    });
    if (signature !== undefined && key !== signature) return pending;
    representative ??= view;
    signature = key;
  }
  if (!representative) return pending;
  return {
    complete: true,
    additionalActions: 2,
    projectedView: representative,
    equivalentNonAgendaDiscards: [...state.corp.hq],
  };
}

// Branches stay inside the engine. A caller can inspect known consequences,
// but cannot obtain or dispatch a future command or read the hidden state.
type ForecastWindow = CorpRunnerWindowRiskProjection & {
  heldRdIce?: ReturnType<typeof heldRdIcePlacement>;
};

// Static sensitivity on a closed branch. No draw, turn transition, command,
// future legality or access to the Runner's hand. Keep the extra projection
// private to the turn forecast, outside PlayerView and action payloads.
function heldRdIcePlacement(
  state: GameState,
  view: Omit<PlayerView, "legalActions" | "publicEvents">,
) {
  const ice = view.own.gripOrHq.filter((c) => c.known && c.type === "ice");
  if (
    ice.length !== 1 ||
    !view.servers.some((s) =>
      s.root.some((c) => c.known && c.type === "agenda"),
    )
  )
    return;
  const source = ice[0]!.instanceId;
  const install = quoteSingleHqIcePlacement(state, source, "rd");
  if (install === undefined) return;
  const placed = projectCorpIcePostInstallState(state, source, "rd", "rd");
  if (!placed) throw Error("corp_turn_forecast:unbound_ice_placement");
  placed.corp.credits -= install;
  const {
    legalActions: _actions,
    publicEvents: _events,
    ...projectedView
  } = projectCurrentPlayerView(placed, "corp", { publicEventLimit: 0 });
  return { source, install, projectedView };
}

export type CorpTurnForecast = {
  version: number;
  wait: () => ForecastWindow;
  start: (id: string) => CorpTurnStep;
};
// The extended forecast can follow public counter removals and actual
// forfeitures. A preservation choice, like a hidden draw, ends the branch.
function virusStep(a: LegalAction) {
  return a.type === "purge_virus_counters" ||
    a.type === "purge_runner_virus_counters" ||
    a.type === "forgo_action" ||
    (a.type === "activated_card_ability" &&
      a.payload?.cardImplementationEffectKind === "remove_one_public_virus_counter");
}
// Execution and every dependent price still come from the native transition.
const ordinarySteps = new Set([
  "gain_credit",
  "advance_card",
  "score_agenda",
  "install_card",
  "play_operation",
  "rez_card",
]);
type Receipt = "payout" | "ice_sale";
function activation(state: GameState, a: LegalAction): Receipt | undefined {
  if (
    a.type !== "activated_card_ability" ||
    a.side !== "corp" ||
    a.timingPoint !== "corp_action.main" ||
    a.choiceRequirements?.length ||
    a.payload?.cardImplementationCapabilityBindingKind !==
      "card_spec_capability_key"
  )
    return;
  const src = state.cardInstances[a.source];
  if (
    !src?.rezzed ||
    src.zone.zone !== "serverRoot" ||
    src.controller !== "corp"
  )
    return;
  const ability = engineCardByDefinitionId(
    src.definitionId,
  )?.engine.abilities?.find(
    (x) => x.capabilityKey === a.payload?.cardImplementationAbilityKey,
  );
  if (
    ability?.kind !== "activated" ||
    ability.timing !== "corp_main" ||
    (ability.effects.length !== 1 &&
      !(
        ability.effects.length === 2 &&
        ability.effects[0]?.kind === "take_hosted_credits" &&
        ability.effects[1]?.kind === "trash_source_when_empty"
      )) ||
    ability.costs.length !== 1 ||
    ability.costs[0]?.kind !== "action" ||
    ability.costs[0].amount <= 0
  )
    return;
  const e = ability.effects[0];
  if (
    e?.kind === "trash_own_rezzed_ice_for_credits" &&
    typeof a.payload?.targetCardId === "string" &&
    a.payload.gainedCredits === e.gainCredits
  )
    return "ice_sale";
  if (
    (e?.kind === "take_hosted_credits" || e?.kind === "gain_credits") &&
    e.recipient === "controller" &&
    typeof a.payload?.gainCreditsAmount === "number" &&
    a.payload.gainCreditsAmount > 0
  )
    return "payout";
}

export type CorpTurnOption = {
  /** Stable only among this step's native continuations. Never an execution key. */
  ordinal?: number;
  activation?: Receipt;
  saleTarget?: string;
  type: LegalAction["type"];
  source: string;
  server: string | null;
  clicks: number;
  credits: number;
  /** Validate only a freshly offered command. The speculative ID stays private. */
  matches: (current: LegalAction) => boolean;
  project: () => CorpTurnStep;
};
export type CorpTurnStep =
  | { known: false; reason: string }
  | {
      known: true;
      view: Omit<PlayerView, "legalActions" | "publicEvents">;
      runnerWindow: ForecastWindow;
      activation?: Receipt;
      continuations: readonly CorpTurnOption[];
      terminal: boolean;
    };

export function createCorpTurnForecast(
  state: GameState,
  includeIncome = false,
  // Optional private index owned by the issuer of this forecast. Nothing on
  // a returned step, option or view grants access to the underlying state.
  positions?: WeakMap<CorpTurnStep, GameState>,
): CorpTurnForecast {
  const version = state.stateVersion;
  let roots: LegalAction[] | undefined;
  function current() {
    if (
      version !== state.stateVersion ||
      state.activeSide !== "corp" ||
      state.timingPoint !== "corp_action.main" ||
      state.pendingChoice
    )
      throw Error("corp_turn_forecast:stale_request");
    return (roots ??= getLegalActions(state, "corp"));
  }
  return {
    version,
    wait() {
      const end = current().find(
        (a) => a.type === "end_turn" && a.source === "game_rule",
      );
      if (!end) return { complete: false, reason: "no_native_end_turn" };
      const q = projectCorpActionRisk(state, end, "forecast");
      if (!q) throw Error("corp_turn_forecast:timing");
      return q.complete
        ? q.runnerWindow
        : q.runnerWindow ?? { complete: false, reason: q.reason };
    },
    start(id) {
      const roots = current();
      const action = roots.find((a) => a.actionId === id);
      if (!action) throw Error("corp_turn_forecast:unbound_head");
      return branch(state, action, 1, includeIncome, positions);
    },
  };
}

function branch(
  state: GameState,
  action: LegalAction,
  depth: number,
  includeIncome: boolean,
  positions: WeakMap<CorpTurnStep, GameState> | undefined,
  knowledge?: ReadonlyMap<string, VisibleCard["definitionId"]>,
  accelerated = false,
): CorpTurnStep {
  if (action.type === "draw_card")
    return { known: false, reason: "information_boundary" };
  const receipt = includeIncome ? activation(state, action) : undefined;
  if (
    !ordinarySteps.has(action.type) &&
    !receipt &&
    !(includeIncome && virusStep(action))
  )
    return { known: false, reason: "outside_forecast" };
  const continuations: CorpTurnOption[] = [];
  let position: GameState | undefined;
  let terminal = false;
  let closing: GameState | undefined;
  const q = projectCorpActionRisk(
    state,
    action,
    includeIncome ? "comparison" : "forecast",
    knowledge,
    (after, actions, known) => {
      terminal = after.winner !== null;
      if (
        !terminal &&
        after.activeSide === "corp" &&
        after.timingPoint === "corp_action.main"
      )
        position = after;
      // Only a real gain in this branch extends the normal horizon. At
      // five paid steps leave room exclusively for the free score.
      const extended = accelerated ||
        (action.type === "play_operation" && after.corp.clicks > state.corp.clicks);
      if (
        terminal ||
        depth >= (extended ? 6 : 4) ||
        after.activeSide !== "corp" ||
        after.timingPoint !== "corp_action.main"
      )
        return;
      const ordering: { id: string; option: CorpTurnOption }[] = [];
      for (const a of actions) {
        const removal = includeIncome && virusStep(a);
        if (
          a.side !== "corp" ||
          a.timingPoint !== "corp_action.main" ||
          (depth === 5 && a.type !== "score_agenda") ||
          (a.type !== "gain_credit" &&
            !(removal && a.type !== "activated_card_ability") &&
            !known.has(a.source))
        )
          continue;
        const next = includeIncome ? activation(after, a) : undefined;
        if (!ordinarySteps.has(a.type) && !next && !removal) continue;
        const target = a.payload?.targetCardId;
        if (
          next === "ice_sale" &&
          (typeof target !== "string" || !known.has(target))
        )
          continue;
        continuations.push({
          ...(next ? { activation: next } : {}),
          ...(next === "ice_sale" && typeof target === "string"
            ? { saleTarget: target }
            : {}),
          type: a.type,
          source: a.source,
          server:
            typeof a.payload?.serverId === "string" ? a.payload.serverId : null,
          clicks: a.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0),
          credits: a.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
          matches: (current) =>
            current.side === "corp" &&
            current.timingPoint === "corp_action.main" &&
            current.expiresAtStateVersion === a.expiresAtStateVersion &&
            current.actionId === a.actionId &&
            current.type === a.type &&
            current.source === a.source &&
            current.payload?.serverId === a.payload?.serverId &&
            current.payload?.placement === a.payload?.placement &&
            (!removal ||
              (current.abilityRef?.sourceAbilityId ===
                a.abilityRef?.sourceAbilityId &&
                current.payload?.virusCounterType ===
                  a.payload?.virusCounterType &&
                current.payload?.singleVirusCounterTargetScope ===
                  a.payload?.singleVirusCounterTargetScope &&
                current.payload?.singleVirusCounterTargetCount ===
                  a.payload?.singleVirusCounterTargetCount &&
                current.payload?.singleVirusCounterTargetServerId ===
                  a.payload?.singleVirusCounterTargetServerId &&
                current.payload?.singleVirusCounterTargetPosition ===
                  a.payload?.singleVirusCounterTargetPosition &&
                current.payload?.singleVirusCounterTargetCardId ===
                  a.payload?.singleVirusCounterTargetCardId)) &&
            (!next ||
              (current.payload?.targetCardId === target &&
                current.payload?.cardImplementationAbilityKey ===
                  a.payload?.cardImplementationAbilityKey &&
                current.payload?.cardImplementationAbilityId ===
                  a.payload?.cardImplementationAbilityId &&
                current.payload?.gainCreditsAmount ===
                  a.payload?.gainCreditsAmount &&
                current.payload?.gainedCredits === a.payload?.gainedCredits)) &&
            current.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0) ===
              a.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0) &&
            current.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0) ===
              a.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
          project: () =>
            branch(
              after,
              a,
              depth + 1,
              includeIncome,
              positions,
              known,
              extended,
            ),
        });
        ordering.push({ id: a.actionId, option: continuations.at(-1)! });
      }
      // Preserve the original offer order for existing callers. Only the
      // relative order of eligible steps leaves the engine, never future IDs.
      ordering.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      ordering.forEach(({ option }, ordinal) => {
        option.ordinal = ordinal;
      });
    },
    includeIncome
      ? (after) => {
          closing = after;
        }
      : undefined,
  );
  if (!q) throw Error("corp_turn_forecast:timing");
  if (!q.complete) return { known: false, reason: q.reason };
  const heldRdIce =
    closing && q.runnerWindow.complete && q.projectedView.own.clicks === 0
      ? heldRdIcePlacement(closing, q.runnerWindow.projectedView)
      : undefined;
  const step: CorpTurnStep = {
    known: true,
    ...(receipt ? { activation: receipt } : {}),
    view: q.projectedView,
    runnerWindow: heldRdIce ? { ...q.runnerWindow, heldRdIce } : q.runnerWindow,
    continuations,
    terminal,
  };
  if (position) positions?.set(step, position);
  return step;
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
