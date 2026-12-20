import type { AiDecisionInput } from "@netgrid/shared";
import { runnerRunProjectionPreservesNormalAccess } from "../../actions/run-action-projection";
import {
  INFORMATION_PROBE_KNOWN_PATH_CREDIT_BUDGET,
  runnerCentralProbeLiquidCost,
} from "../../plans/runner-run-purpose";
import { mergedPublicHistory } from "../../public-event-history";
import { scoreForPayoff } from "../../run-analysis/access-payoff-value";
import type { RunnerRunTargetEvaluation } from "../../runner-run-target-evaluation";

export function centralRunMarginalValue(
  target: RunnerRunTargetEvaluation,
  benefit = target.score,
) {
  return target.recommendation === "run_now" ? benefit : Math.min(60, benefit);
}

/** Compare fresh, directly paid central probes on the same access scale.
 * No assumed agenda identity, probability of stealing, or terminal priority. */
export function centralInformationValue(
  input: AiDecisionInput,
  target: RunnerRunTargetEvaluation,
) {
  const liquid = runnerCentralProbeLiquidCost(target);
  const view = input.playerView;
  if (
    liquid === undefined ||
    // Matchpoint can admit a more expensive route on its own merits.
    liquid > INFORMATION_PROBE_KNOWN_PATH_CREDIT_BUDGET ||
    target.knownAccessState !== "unknown" ||
    !runnerRunProjectionPreservesNormalAccess(
      input,
      target.runActionProjection,
    ) ||
    target.creditsAfterRun !== view.own.credits - liquid ||
    target.score <= 0 ||
    target.multiaccessAvailable
  )
    return undefined;
  const hq = target.targetServerId === "hq";
  const novelty = hq
    ? target.hqAccess?.informationChance
    : target.accessNoveltyRatio;
  if (!novelty || (hq && view.opponent.handCount === 0)) return undefined;

  const unit = scoreForPayoff("unknown");
  const unknown = target.routeQuote!.unknownIceCount;
  // A second use of the same pools is unavailable this turn. More hidden
  // layers raise exposure even when the visible path consumes no cash.
  const risk = Math.round((unit * unknown) / (unknown + 1));
  const spent = target.routeQuote!.restrictedCreditsSpent ?? 0;
  const cost =
    liquid * 20 + (view.own.clicks > 1 ? Math.min(unit, spent * 5) : 0);

  // A recent score demonstrates current conversion capacity. A full, fresh
  // HQ can be used or installed next turn, before another look is possible.
  const turn = view.turnSerial;
  const recentScore =
    hq &&
    turn !== undefined &&
    mergedPublicHistory(input).some(
      (event) =>
        event.turnSerial === turn - 1 &&
        event.publicPayload.actor === "corp" &&
        event.type === "score_agenda",
    );
  const urgency =
    Math.min(view.own.agendaPoints, view.opponent.agendaPoints) /
    view.agendaPointsToWin;
  const handShare =
    view.opponent.handCount / Math.max(1, view.opponent.maxHandSize);
  const pressure = recentScore
    ? Math.round(
        unit * Math.min(1, 2 * urgency) * Math.min(1, handShare) * novelty,
      )
    : 0;
  const benefit = Math.round(target.score * novelty) - risk - cost;
  // An immediate window after scoring warrants a direct comparison with
  // fresh R&D. Ordinary free probes retain the owner's speculative ceiling.
  const value = pressure > 0
    ? benefit + pressure
    : centralRunMarginalValue(target, benefit);
  return {
    value,
    evidenceCode: `runner_central_information:${target.targetServerId}:liquid_${liquid}:restricted_${spent}:risk_${risk}:pressure_${pressure}`,
  };
}
