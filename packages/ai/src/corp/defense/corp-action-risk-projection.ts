import {
  CORP_ACTION_RISK_VERSION,
  type AiDecisionInput,
  type CorpActionRiskProjection,
  type CorpRunnerWindowRiskProjection,
  type PlayerView,
  type LegalAction,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

/** Keep only the conditional result linked to a visible, still installed
 * agenda in this particular after-frame. Used at both input boundaries. */
export function freeScoreOutcomes(
  quote: Extract<CorpActionRiskProjection, { complete: true }>,
  fail: () => never = () => {
    throw Error("corp_free_score_binding_invalid");
  },
) {
  const outcomes = quote.freeScoreOutcomes;
  if (outcomes === undefined) return;
  if (!Array.isArray(outcomes) || !outcomes.length) return fail();
  const seen = new Set<string>();
  return outcomes.map((outcome) => {
    if (!outcome) return fail();
    const { agendaCardId, creditsAfter } = outcome;
    if (
      typeof agendaCardId !== "string" ||
      seen.has(agendaCardId) ||
      typeof creditsAfter !== "number" ||
      !Number.isSafeInteger(creditsAfter) ||
      creditsAfter < 0 ||
      !quote.projectedView.servers.some((s) =>
        s.root.some(
          (c) =>
            c.known && c.type === "agenda" && c.instanceId === agendaCardId,
        ),
      )
    )
      return fail();
    seen.add(agendaCardId);
    return { agendaCardId, creditsAfter };
  });
}

// A projected review binds both independent action lists to the same
// request. Only the exact action objects from that review can read it.
export const reviewRisks = Symbol("corp plan review risks");
type RiskInput = AiDecisionInput & {
  [reviewRisks]?: WeakMap<LegalAction, () => string>;
};

export function hasCorpActionRiskProjection(
  input: RiskInput,
  action: LegalAction,
) {
  return (
    action.payload?.corpActionRiskProjectionJson !== undefined ||
    input[reviewRisks]?.has(action) === true
  );
}

export function projectedNextRunnerWindow(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (!hasCorpActionRiskProjection(input, action)) return undefined;
  const quote = readCorpActionRiskProjection(input, action);
  const view = quote.complete ? quote.projectedView : undefined;
  return view?.activeSide === "runner" &&
    view.turnSerial === (input.playerView.turnSerial ?? 0) + 1 &&
    view.timingPoint === "runner_action.main"
    ? view
    : undefined;
}

export function readCorpActionRiskProjection(
  input: RiskInput,
  action: LegalAction,
): CorpActionRiskProjection {
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "rules_contract",
      removalCondition:
        "Provide a native Corp risk projection for this current action and state.",
    });
  };
  if (
    input.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.timingPoint !== "corp_action.main"
  )
    return fail();
  const read = input[reviewRisks]?.get(action);
  const json = read ? read() : action.payload?.corpActionRiskProjectionJson;
  if (typeof json !== "string") return fail();
  let quote: CorpActionRiskProjection;
  try {
    quote = JSON.parse(json);
  } catch {
    return fail();
  }
  if (
    !quote ||
    quote.schemaVersion !== CORP_ACTION_RISK_VERSION ||
    quote.actionId !== action.actionId ||
    quote.stateVersion !== input.playerView.stateVersion ||
    typeof quote.complete !== "boolean" ||
    (!quote.complete && quote.runnerWindow !== undefined &&
      (action.type !== "end_turn" || quote.reason !== "pending_resolution" ||
        quote.runnerWindow.complete !== false ||
        quote.runnerWindow.publicReserveTrade === undefined ||
        !corpRunnerWindowProjectionIsBound(quote.runnerWindow, quote.stateVersion, input.playerView))) ||
    (quote.complete &&
      (quote.projectedView?.side !== "corp" ||
        quote.projectedView.stateVersion !== quote.stateVersion + 1 ||
        !corpRunnerWindowProjectionIsBound(
          quote.runnerWindow,
          quote.stateVersion + 1,
          quote.projectedView,
        )))
  )
    return fail();
  if (
    quote.complete &&
    quote.agendaInstallContinuations?.some(
      (continuation) =>
        typeof continuation.agendaCardId !== "string" ||
        typeof continuation.targetServerId !== "string" ||
        !Number.isSafeInteger(continuation.clickCost) ||
        continuation.clickCost < 0 ||
        !Number.isSafeInteger(continuation.creditCost) ||
        continuation.creditCost < 0 ||
        (continuation.complete &&
          (continuation.projectedView?.side !== "corp" ||
            continuation.projectedView.stateVersion !==
              quote.stateVersion + 2 ||
            !corpRunnerWindowProjectionIsBound(
              continuation.runnerWindow,
              quote.stateVersion + 2,
              continuation.projectedView,
            ))),
    )
  )
    return fail();
  if (quote.complete) {
    const outcomes = freeScoreOutcomes(quote, fail);
    if (outcomes) return { ...quote, freeScoreOutcomes: outcomes };
  }
  return quote;
}

export function corpRunnerWindowProjectionIsBound(
  value: unknown,
  baseVersion: number,
  before?: Omit<PlayerView, "legalActions" | "publicEvents">,
): boolean {
  if (!value || typeof value !== "object") return false;
  const quote =
    value as import("@netgrid/shared").CorpRunnerWindowRiskProjection;
  if (quote.complete === false) {
    if (typeof quote.reason !== "string") return false;
    if (quote.publicReserveTrade === undefined) return true;
    const reserve = quote.publicReserveTrade;
    if (
      quote.reason !== "pending_resolution" ||
      !reserve || reserve.additionalActions !== 2 ||
      reserve.choiceStateVersion !== baseVersion + 1 ||
      !Number.isSafeInteger(reserve.turnSerial) ||
      !Number.isSafeInteger(reserve.preparedTurnSerial) ||
      reserve.preparedTurnSerial < 0 ||
      reserve.preparedTurnSerial >= reserve.turnSerial ||
      typeof reserve.sourceId !== "string" || !reserve.sourceId ||
      reserve.targetId !== "hs0" ||
      !/^installed-position-v2:[1-9]\d*$/.test(reserve.sourceId) ||
      reserve.sourceId === reserve.targetId ||
      typeof reserve.installedTargetId !== "string" || !/^installed-position-v2:[1-9]\d*$/.test(reserve.installedTargetId) ||
      reserve.installedTargetId === reserve.sourceId || reserve.installedTargetId === reserve.targetId ||
      !Number.isSafeInteger(reserve.sourceDefinitionId) ||
      !Number.isSafeInteger(reserve.targetDefinitionId) ||
      !Array.isArray(reserve.alternatives) ||
      reserve.alternatives.length !== 2 ||
      reserve.alternatives[0]?.kind !== "keep" ||
      reserve.alternatives[1]?.kind !== "install"
    ) return false;
    const sourceKnown = (view: Omit<PlayerView, "legalActions" | "publicEvents">) =>
      view.opponent?.rig?.some((card) =>
        card.known && card.faceup && card.instanceId === reserve.sourceId &&
        card.definitionId === reserve.sourceDefinitionId
      );
    const retained = (view: Omit<PlayerView, "legalActions" | "publicEvents">) =>
      view.specialZones?.setAsideCount === 1 &&
      view.specialZones.setAside?.length === 1 &&
      view.specialZones.setAside?.some((card) =>
        card.known && card.faceup && card.type === "hardware" &&
        card.instanceId === reserve.targetId &&
        card.definitionId === reserve.targetDefinitionId &&
        card.programReserve?.sourceCardId === reserve.sourceId &&
        card.programReserve.preparedTurnSerial === reserve.preparedTurnSerial
      ) &&
      !view.opponent?.rig?.some((card) => card.instanceId === reserve.targetId || card.instanceId === reserve.installedTargetId);
    const rigIds = (view: Omit<PlayerView, "legalActions" | "publicEvents"> | undefined) => {
      const rig = view?.opponent?.rig;
      if (!Array.isArray(rig) || rig.some((card) => !card.known || !card.faceup ||
        typeof card.instanceId !== "string" || !Number.isSafeInteger(card.definitionId)))
        return undefined;
      const ids = rig.map((card) => card.instanceId + ":" + card.definitionId).sort();
      return new Set(rig.map((card) => card.instanceId)).size === rig.length ? ids : undefined;
    };
    const kept = rigIds(reserve.alternatives[0].projectedView);
    const installed = rigIds(reserve.alternatives[1].projectedView);
    if (!kept || !installed ||
      JSON.stringify([...kept, reserve.installedTargetId + ":" + reserve.targetDefinitionId].sort()) !== JSON.stringify(installed))
      return false;
    if (before && (
      before.side !== "corp" || before.activeSide !== "corp" ||
      reserve.turnSerial !== (before.turnSerial ?? 0) + 1 ||
      !sourceKnown(before) || !retained(before) ||
      JSON.stringify(rigIds(before)) !== JSON.stringify(kept)
    )) return false;
    return reserve.alternatives.every(({kind, projectedView: view}) =>
      view?.side === "corp" && view.activeSide === "runner" &&
      view.stateVersion === baseVersion + 2 && view.turnSerial === reserve.turnSerial &&
      view.timingPoint === "runner_action.main" && !view.pendingChoice && !view.winner &&
      sourceKnown(view) &&
      (kind === "keep" ? retained(view) :
        view.opponent?.rig?.some((card) =>
          card.known && card.faceup && card.type === "hardware" &&
          card.instanceId === reserve.installedTargetId &&
          card.definitionId === reserve.targetDefinitionId && !card.programReserve
        ) && (view.specialZones?.setAsideCount ?? 0) === 0 &&
          (view.specialZones?.setAside?.length ?? 0) === 0)
    );
  }
  if (!before || "plannedDiscardCount" in quote) return false;
  if (quote.additionalActions === 2) {
    const ids = quote.equivalentNonAgendaDiscards;
    const hand = before.own?.gripOrHq,
      after = quote.projectedView?.own;
    if (
      !Array.isArray(ids) ||
      !Array.isArray(hand) ||
      ids.length !== hand.length ||
      ids.length !== before.own.maxHandSize + 1 ||
      ids.length < 1 ||
      new Set(ids).size !== ids.length ||
      !hand.every(
        (c, i) =>
          c.known && c.type && c.type !== "agenda" && ids[i] === c.instanceId,
      ) ||
      after?.gripOrHq?.length !== ids.length - 1 ||
      !after.gripOrHq.every(
        (c, i) =>
          c.instanceId === ids[i + 1] &&
          c.known &&
          c.definitionId === hand[i + 1]?.definitionId &&
          c.type === hand[i + 1]?.type,
      ) ||
      !after.heapOrArchives?.some(
        (c) =>
          c.instanceId === ids[0] &&
          c.known &&
          c.definitionId === hand[0]?.definitionId &&
          c.type === hand[0]?.type,
      )
    )
      return false;
  } else if ("equivalentNonAgendaDiscards" in quote) return false;
  return boundRunnerTurn(quote, baseVersion);
}

function boundRunnerTurn(
  quote: Extract<import("@netgrid/shared").CorpRunnerWindowRiskProjection, { complete: true }>,
  baseVersion: number,
) {
  return (
    !("publicReserveTrade" in quote) &&
    quote.complete === true &&
    (quote.additionalActions === 0 ||
      quote.additionalActions === 1 ||
      quote.additionalActions === 2) &&
    quote.projectedView?.side === "corp" &&
    quote.projectedView.activeSide === "runner" &&
    quote.projectedView.timingPoint === "runner_action.main" &&
    quote.projectedView.stateVersion === baseVersion + quote.additionalActions
  );
}

/** A direct close needs no discard receipts or public trade source. */
export function directRunnerWindowIsBound(
  quote: import("@netgrid/shared").CorpRunnerWindowRiskProjection,
  version: number,
) {
  return quote?.complete === true && quote.additionalActions === 1 &&
    !("plannedDiscardCount" in quote) && !("equivalentNonAgendaDiscards" in quote) &&
    boundRunnerTurn(quote, version);
}

/** A single ordinary window or every validated, publicly bound alternative.
 * A consumer must independently prove its fact over every listed view. */
export function corpRunnerRiskWindowViews(
  window: CorpRunnerWindowRiskProjection | undefined,
): readonly Omit<PlayerView, "legalActions" | "publicEvents">[] {
  return !window ? [] : window.complete ? [window.projectedView]
    : window.publicReserveTrade?.alternatives.map((alternative) => alternative.projectedView) ?? [];
}
