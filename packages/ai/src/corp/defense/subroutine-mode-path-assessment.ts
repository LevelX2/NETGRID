import type {
  AiDecisionInput,
  ChoiceOption,
  CorpPrintedModeFollowupRoute,
  VisiblePrintedTraceResponse,
} from "@netgrid/shared";
import {
  assessCorpScoreProtection,
  compareExactProbabilities,
  corpVisibleSingleSubroutineIsUnbreakable,
  type KnownCorpScoreProtectionAssessment,
} from "../../runtime/corp-score-protection-assessment";
import { visibleRunnerPreparationIncomePerClick } from "@netgrid/engine";
import { visibleRunnerRunOnlyCredits } from "../../run-analysis/visible-run-credit-budget";
import {
  conditionalModeTagPressure,
  modeResponseMaterialPressure,
  modeSourceRestorationBurden,
  runnerRigAfterModeResponse,
} from "./subroutine-mode-value";

type ModeQuote = NonNullable<ChoiceOption["subroutineModeQuote"]>;
export type ModeContinuationAssessment = {
  quote: ModeQuote;
  route: CorpPrintedModeFollowupRoute;
  response?: VisiblePrintedTraceResponse;
  protection: KnownCorpScoreProtectionAssessment;
  value: number;
  conditionalTagPressure: number;
  restorationBurden: number;
};

/** Lower access probability first; financial/conditional purpose only breaks
 * an equal protection result. This comparison belongs to the Defense owner. */
export function compareModeContinuations(
  left: ModeContinuationAssessment,
  right: ModeContinuationAssessment,
): -1 | 0 | 1 {
  const access = compareExactProbabilities(
    left.protection.runnerAccessSuccessProbability,
    right.protection.runnerAccessSuccessProbability,
  );
  if (access === undefined) throw Error("corp_mode_access_probability_invalid");
  if (access !== 0) return access;
  return left.value > right.value ? -1 : left.value < right.value ? 1 : 0;
}

function stopped(credits: number): KnownCorpScoreProtectionAssessment {
  return {
    knowledge: "known",
    protectsScore: true,
    runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    requiredRandomBreakSuccesses: 0,
    randomBreaks: [],
    runnerCreditsRemainingOnBestAccessPath: credits,
    evidence: ["engine_current_mode_stops_run"],
  };
}

/** One complete conditional route, starting AFTER the actual current mode or
 * quoted trace reply. Future modes keep their printed breaker identity. */
export function assessModeContinuation(
  input: AiDecisionInput,
  quote: ModeQuote,
  route: CorpPrintedModeFollowupRoute,
  response?: VisiblePrintedTraceResponse,
): ModeContinuationAssessment | undefined {
  const initialRig = input.playerView.opponent.rig;
  if (!initialRig) return undefined;
  const rig = runnerRigAfterModeResponse(initialRig, response);
  const sub = quote.subroutine;
  let credits = input.playerView.opponent.credits;
  let runOnly = visibleRunnerRunOnlyCredits(input.playerView.run);
  let immediateStop = false;
  let actionPressure = 0;
  if (sub.type === "runner_lose_credits")
    credits = Math.max(0, credits - sub.amount!);
  else if (sub.type === "runner_lose_actions") {
    const lost = quote.outcomeQuote?.runnerActionsLost;
    if (lost === undefined) throw Error("corp_mode_action_loss_quote_missing");
    actionPressure = lost * visibleRunnerPreparationIncomePerClick(rig);
  } else if (sub.type === "end_the_run") immediateStop = true;
  else if (sub.type === "end_the_run_unless_runner_pays") {
    if (quote.runnerCanPay === undefined) return undefined;
    immediateStop = !quote.runnerCanPay;
    if (!immediateStop) {
      const restricted = Math.min(runOnly, sub.amount!);
      runOnly -= restricted;
      credits -= sub.amount! - restricted;
      if (credits < 0) return undefined;
    }
  } else if (sub.type === "initiate_trace") {
    if (!response) throw Error("corp_mode_current_trace_response_missing");
    credits = response.remainingRunnerGeneralCredits;
  } else return undefined;
  const serverIce = route.encounters
    .slice()
    .reverse()
    .map((ice) => ({
      instanceId: ice.instanceId,
      definitionId: ice.definitionId,
      known: true,
      rezzed: true,
      strength: ice.strength,
      subtypes: ice.subtypes,
      effectiveRunQuote: ice.effectiveRunQuote,
      ...(ice.mode
        ? {
            selectedPrintedMode: {
              subroutineIndex: ice.mode.subroutineIndex,
              modeId: ice.mode.id,
            },
          }
        : {}),
    }));
  // Income/source-cost branches that require a later overload are not a
  // certified continuation if the Runner can break that printed routine.
  // Giving every such encounter the entire starting cash is optimistic for
  // the Runner and cannot invent an unbreakability proof.
  for (const [index, encounter] of route.encounters.entries()) {
    const laterConditionalRez = route.encounters
      .slice(index + 1)
      .some((next) => next.rez === "conditional_rez");
    const changesPassageBudget =
      encounter.mode !== undefined ||
      encounter.effectiveRunQuote.subroutines.some(
        (effect) =>
          effect.type === "runner_lose_credits" ||
          effect.type === "end_the_run_unless_runner_pays",
      );
    if (
      !encounter.mode?.sourceMaintenance &&
      !(laterConditionalRez && changesPassageBudget)
    )
      continue;
    const ice = serverIce.find(
      (candidate) => candidate.instanceId === encounter.instanceId,
    )!;
    if (
      !corpVisibleSingleSubroutineIsUnbreakable({
        ice,
        runnerRig: rig,
        runnerCredits: credits + runOnly,
      })
    )
      return undefined;
  }
  const protection = immediateStop
    ? stopped(credits)
    : assessCorpScoreProtection({
        serverIce,
        runnerRig: rig,
        runnerCredits: credits,
        runnerRunOnlyCredits: runOnly,
        maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      });
  if (protection.knowledge !== "known") return undefined;
  const material = modeResponseMaterialPressure(input, response);
  if (material === undefined) return undefined;
  const tags = response?.tagsAdded ?? 0;
  const tagPressure = conditionalModeTagPressure(
    input,
    tags,
    route.regularCreditsAfterRoute,
    rig,
  );
  const restorationBurden = modeSourceRestorationBurden(input, route, rig);
  const restricted = route.remainingRestrictedSources.reduce(
    (sum, source) => sum + source.available,
    0,
  );
  const value =
    route.regularCreditsAfterRoute +
    restricted -
    restorationBurden +
    input.playerView.opponent.credits -
    protection.runnerCreditsRemainingOnBestAccessPath +
    material +
    actionPressure +
    tagPressure;
  return {
    quote,
    route,
    ...(response ? { response } : {}),
    protection,
    value,
    conditionalTagPressure: tagPressure,
    restorationBurden,
  };
}
