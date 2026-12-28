import {
  CORP_ACTION_RISK_VERSION,
  type AiDecisionInput,
  type CorpActionRiskProjection,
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

export function projectedNextRunnerWindow(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (!action.payload?.corpActionRiskProjectionJson) return undefined;
  const quote = readCorpActionRiskProjection(input, action);
  const view = quote.complete ? quote.projectedView : undefined;
  return view?.activeSide === "runner" &&
    view.turnSerial === (input.playerView.turnSerial ?? 0) + 1 &&
    view.timingPoint === "runner_action.main"
    ? view
    : undefined;
}

export function readCorpActionRiskProjection(
  input: AiDecisionInput,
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
    action.timingPoint !== "corp_action.main" ||
    typeof action.payload?.corpActionRiskProjectionJson !== "string"
  )
    return fail();
  let quote: CorpActionRiskProjection;
  try {
    quote = JSON.parse(action.payload.corpActionRiskProjectionJson);
  } catch {
    return fail();
  }
  if (
    !quote ||
    quote.schemaVersion !== CORP_ACTION_RISK_VERSION ||
    quote.actionId !== action.actionId ||
    quote.stateVersion !== input.playerView.stateVersion ||
    typeof quote.complete !== "boolean" ||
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
  before: Omit<
    import("@netgrid/shared").PlayerView,
    "legalActions" | "publicEvents"
  >,
): boolean {
  if (!value || typeof value !== "object") return false;
  const quote =
    value as import("@netgrid/shared").CorpRunnerWindowRiskProjection;
  if (quote.complete === false) return typeof quote.reason === "string";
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
  return (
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
