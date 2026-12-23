import type { AiDecisionInput } from "@netgrid/shared";
import { validateInitialPoolInstallQuote } from "../../actions/initial-pool-install-quote";
import { inputWithRunContinuationBoard } from "../../actions/runner-run-continuation-board";
import { getStructuredBreakerProfileForCard } from "../../breaker-ontology-consumer";
import { actionCreditCost, actionClickCost } from "../../runtime/action-cost";
import { runnerRestrictedRunCreditProfile } from "../../runtime/runner-canonical-card-facts";
import { minimumCreditFloorForPersistentInstall } from "./runner-persistent-install-evaluation";
import type {
  EvaluateRunnerHandDevelopmentParams,
  RunnerHandDevelopmentEvaluation,
} from "./runner-hand-development-types";

/** Development owns the actual installation. The Run owner requotes its route
 * after full native payment; neither a future action nor access is promised. */
export function applyRunAccessInstallationEvaluations(
  params: EvaluateRunnerHandDevelopmentParams,
  evaluations: RunnerHandDevelopmentEvaluation[],
): RunnerHandDevelopmentEvaluation[] {
  const { input, runAccessInstallations: access } = params;
  if (
    !access ||
    input.side !== "runner" ||
    input.playerView.run ||
    input.playerView.pendingChoice ||
    input.playerView.timingPoint !== "runner_action.main"
  )
    return evaluations;
  const hand = input.playerView.own.gripOrHq;
  return evaluations.map((evaluation) => {
    const source = hand.find((c) => c.instanceId === evaluation.cardInstanceId);
    if (!source?.known || !source.definitionId) return evaluation;
    const restricted = runnerRestrictedRunCreditProfile(source.definitionId);
    const crew =
      source.type === "resource" && source.subtypes?.includes("cyberpunk");
    if ((!restricted && !crew) || (crew && !access.routes.some((r) => r.crew)))
      return evaluation;
    const action = input.legalActions.find(
      (a) =>
        a.actionId === evaluation.legalActionId &&
        a.type === "install_card" &&
        a.side === "runner" &&
        a.source === source.instanceId &&
        a.expiresAtStateVersion === input.playerView.stateVersion,
    );
    if (!action || evaluation.availability !== "legal_now") return evaluation;
    const quote = validateInitialPoolInstallQuote(action);
    if (!quote?.complete) return evaluation;
    if (
      !crew &&
      !quote.after.own.rig?.some(
        (c) =>
          (getStructuredBreakerProfileForCard(c.definitionId)?.coverage
            ?.length ?? 0) > 0,
      )
    )
      return evaluation;
    const clicks = input.playerView.own.clicks - actionClickCost(action);
    if (
      clicks < 1 ||
      quote.after.own.credits < minimumCreditFloorForPersistentInstall(input)
    )
      return evaluation;
    const projected: AiDecisionInput = inputWithRunContinuationBoard(
      input,
      quote.after,
    );
    projected.playerView = {
      ...projected.playerView,
      own: {
        ...projected.playerView.own,
        clicks,
        gripOrHq: hand.filter((c) => c.instanceId !== source.instanceId),
      },
    };
    const opportunities = access.routes
      .flatMap((route) => {
        if (crew && !route.crew) return [];
        const before = access.assess(input, route);
        const after = access.assess(projected, route);
        if (
          !before ||
          !after ||
          !after.admitted ||
          before.actionId !== route.actionId ||
          after.actionId !== route.actionId ||
          before.stateVersion !== input.playerView.stateVersion ||
          after.stateVersion !== input.playerView.stateVersion ||
          before.targetServerId !== route.targetServerId ||
          after.targetServerId !== route.targetServerId
        )
          return [];
        const run = input.legalActions.find(
          (a) => a.actionId === route.actionId,
        );
        if (!run || clicks < actionClickCost(run)) return [];
        if (crew) {
          const previous = before.crew;
          const next = after.crew;
          if (
            !previous ||
            !next ||
            (next.extraAccess <= previous.extraAccess &&
              next.soloTrashes <= previous.soloTrashes)
          )
            return [];
          // A Unique replacement is not an extra member. The native after-board
          // must improve the actual event, not merely have a matching subtype.
          if (after.score <= before.score) return [];
        } else {
          // Cash alone cannot pay a restricted breaker. Installation must change
          // this exact blocked path or strictly improve its paid access value.
          if (before.reachable && after.score <= before.score) return [];
        }
        const value =
          after.score -
          Math.max(0, before.score) -
          actionCreditCost(action) * 20 -
          actionClickCost(action) * 20;
        if (value <= 0) return [];
        return [{ value, route, after }];
      })
      .sort(
        (a, b) =>
          b.value - a.value || a.route.actionId.localeCompare(b.route.actionId),
      );
    const best = opportunities[0];
    if (!best) return evaluation;
    const value = best.value;
    const { fundingNeed: _funding, ...base } = evaluation;
    return {
      ...base,
      developmentRole: crew ? "access_payoff" : "breaker_or_rig_piece",
      currentNeed: "useful_now",
      deferReason: "none",
      liquidityTiming: "none",
      strategicFit: "strong",
      priority: Math.max(evaluation.priority, value),
      installPreparation: {
        kind: "run_access",
        actionId: action.actionId,
        receiverCardIds: crew
          ? [
              input.legalActions.find(
                (a) => a.actionId === best.route.actionId,
              )!.source,
            ]
          : (quote.after.own.rig ?? [])
              .filter(
                (c) =>
                  (getStructuredBreakerProfileForCard(c.definitionId)?.coverage
                    ?.length ?? 0) > 0,
              )
              .map((c) => c.instanceId),
        priorityClass: "P4",
        value,
      },
      ...(evaluation.persistentInstallEvaluation
        ? {
            persistentInstallEvaluation: {
              ...evaluation.persistentInstallEvaluation,
              capabilityDelta: "cost_upgrade",
              duplicateRole: "none",
              marginalUtilityScore: value,
              finalInstallFit: value,
            },
          }
        : {}),
      evidence: [
        `runner_install_opens_bound_access:${best.route.targetServerId}:${best.route.actionId}`,
        crew
          ? "runner_install_breach_crew"
          : "runner_install_restricted_breaker_credits",
        "runner_install_access_native_post_payment_board",
        ...evaluation.evidence,
      ],
    };
  });
}
