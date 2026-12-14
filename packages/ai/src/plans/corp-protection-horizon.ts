import {
  visibleRunnerNextTurnPreparationCreditGain,
  visibleRunnerPreparationIncomePerClick,
} from "@netgrid/engine";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { visibleRunnerHeapBreakerPreparations } from "../runtime/corp-public-heap-breaker-preparation";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";

// Conditional on the first attempt having used only its action. This describes
// capacity, not a second LegalAction, a breaker in grip or a probability.
// The second run and a normal installation each take one basic action.
export function runnerRetryBudget(
  clicks: number,
  credits: number,
  rig: readonly VisibleCard[],
) {
  if (![clicks, credits].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw Error("corp_project:retry_budget");
  const income = (slots: number) =>
    visibleRunnerNextTurnPreparationCreditGain(
      rig,
      slots,
      visibleRunnerPreparationIncomePerClick(rig),
    );
  const preparationClicks = clicks > 0 ? clicks - 1 : null;
  return {
    clicks,
    credits,
    preparationClicks,
    beforeRetry:
      preparationClicks === null ? null : credits + income(preparationClicks),
    withInstall:
      preparationClicks === null || preparationClicks < 1
        ? null
        : credits + income(preparationClicks - 1),
  };
}

// Compare a separately supplied, observed price with an ordinary retry.
// No run-only credit can fund the install. This retrospective probe never
// contributes an observed price to a Corp decision.
export function canFundRunnerRetry(
  budget: ReturnType<typeof runnerRetryBudget>,
  install: number,
  run: number,
  runOnly: number,
) {
  if (![install, run, runOnly].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw Error("corp_project:retry_price");
  return (
    budget.withInstall !== null &&
    budget.withInstall >= install + Math.max(0, run - runOnly)
  );
}

export function readCorpProtectionHorizon(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  afterIce: boolean,
) {
  const v = input.playerView;
  if (
    !afterIce &&
    project.sameTurnCloseout &&
    project.sameTurnConversionProof === "engine_quoted_path"
  )
    return { scope: "before_response" as const };
  // A protected band can still allow access. Only the exact zero-access
  // assessment counts as a stop. The delegated ICE path was checked by Progress.
  if (!afterIce) {
    const a = project.protectionNeed?.agendaInstallProtection?.assessment;
    if (
      a?.knowledge !== "known" ||
      a.rezSearchIncomplete ||
      !a.fundedProtection ||
      !a.protection.protectsScore ||
      a.protection.runnerAccessSuccessProbability.numerator !== 0
    )
      return { scope: "no_exact_stop" as const };
  }
  const clicks = v.runnerNextTurnBasicClicks;
  const remaining = v.runnerNextTurnCreditClicks;
  if (clicks === undefined || remaining === undefined || !v.opponent.rig)
    return { scope: "unknown" as const };
  if (
    !Number.isSafeInteger(clicks) ||
    clicks < 0 ||
    remaining !== Math.max(0, clicks - 1)
  )
    throw Error("corp_project:runner_horizon");
  const budget = runnerRetryBudget(
    remaining,
    v.opponent.credits,
    v.opponent.rig,
  );
  const publicPreparations =
    budget.preparationClicks === null
      ? 0
      : visibleRunnerHeapBreakerPreparations(input, budget.preparationClicks)
          .length;
  return {
    scope:
      clicks > 1
        ? ("repeat_open" as const)
        : ("single_attempt_at_most" as const),
    basicClicks: clicks,
    afterStop: clicks > 0 ? budget : null,
    // A card could also be drawn before installing it. Its usefulness is unknown.
    unseenInstallPossible:
      budget.withInstall !== null &&
      (v.opponent.handCount > 0 ||
        (v.opponent.deckCount > 0 && budget.preparationClicks! >= 2)),
    publicPreparations,
  };
}

export type CorpProtectionHorizon = ReturnType<
  typeof readCorpProtectionHorizon
>;
export function protectionSupportsWindow(h: CorpProtectionHorizon) {
  return h.scope === "before_response" || h.scope === "single_attempt_at_most";
}
