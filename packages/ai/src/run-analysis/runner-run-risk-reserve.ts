import type { RunnerPrerunReserveQuote } from "./runner-run-target-types";
import { runnerRunResourcePolicy } from "./runner-run-resource-policy";
import type {
  AiDecisionInput,
  VisibleCard,
  VisibleEffectiveSubroutine,
} from "@netgrid/shared";

export function requiredHandBufferForExposedUnknownIce(
  coverage: RunnerPrerunReserveQuote["visibleCoverage"],
  tolerance: RunnerPrerunReserveQuote["riskTolerance"],
): number {
  if (
    tolerance === "matchpoint_with_stable_universal_coverage" ||
    coverage === "stable_universal"
  ) {
    return 2;
  }
  return coverage === "risky_universal" ? 4 : 3;
}

/** An unbroken lock can force the next encounter without usable breakers. */
export function requiredHandBufferAfterUnbrokenNextEncounterLock(
  input: AiDecisionInput,
  targetServerId: string,
  nextIce: VisibleCard | undefined,
  unbrokenEffect: VisibleEffectiveSubroutine["unbrokenRunEffect"],
): number | undefined {
  if (
    unbrokenEffect?.preventsFutureBreaking !== true ||
    unbrokenEffect.preventsJackOut !== true ||
    nextIce?.known !== false ||
    nextIce.rezzed === true
  ) {
    return undefined;
  }
  const rezExposure =
    input.playerView.opponent.credits > 0 ||
    input.playerView.servers
      .find((server) => server.id === targetServerId)
      ?.statuses?.some(
        (status) => status.kind === "during_run_ice_rez_support",
      );
  return rezExposure
    ? requiredHandBufferForExposedUnknownIce("none", "standard")
    : undefined;
}

export function quoteRunnerRunRiskReserve(params: {
  purpose: RunnerPrerunReserveQuote["purpose"];
  riskTolerance: RunnerPrerunReserveQuote["riskTolerance"];
  visibleCoverage: RunnerPrerunReserveQuote["visibleCoverage"];
  knownPathCost: number;
  creditsAfterKnownPath: number;
  unknownIceCount: number;
  unknownIcePositions: number[];
  corpRezCredits: number;
  corpRezExposureActive: boolean;
  riskCreditBuffer: number;
  scoringRemoteTrashCredits?: number;
  runnerGripCount: number;
  requiredAccessHandBuffer: number;
  informationProbeAllowed: boolean;
  runnerRig: readonly VisibleCard[] | undefined;
}): RunnerPrerunReserveQuote {
  const terminalContest =
    runnerRunResourcePolicy(params) === "terminal_contest";
  const programs = params.runnerRig?.filter((card) => card.type === "program");
  const exposureKnown =
    programs !== undefined &&
    programs.every(
      (card) =>
        card.known &&
        Number.isSafeInteger(card.installCost) &&
        card.installCost! >= 0,
    );
  const programInvestmentCredits = exposureKnown
    ? programs!.reduce((sum, card) => sum + card.installCost!, 0)
    : undefined;
  // A policy reserve for the public investment at stake, not a quote of any
  // hidden ICE. Corp liquidity limits the exposure premium. Prior safe access
  // does not certify this newly exposed rig or the current rez budget.
  // A terminal contest spends its current run budget. Speculative cash and
  // Grip buffers must not turn its remaining chance into a hard veto. Known
  // path payments and concrete encounter/access requirements stay separate;
  // unknown ICE never become a certified reachable path.
  // With a funded scoring denial and a single blind encounter, insure
  // the largest individual installation as well as the normal ICE buffer.
  // The actual trash price and known path costs stay fully funded.
  const singleExposure =
    params.unknownIceCount === 1 &&
    params.scoringRemoteTrashCredits !== undefined &&
    params.scoringRemoteTrashCredits > 0 &&
    params.visibleCoverage !== "none" &&
    params.visibleCoverage !== "risky_universal";
  const programReserve =
    params.unknownIceCount > 0 &&
    params.corpRezExposureActive &&
    params.riskTolerance !== "matchpoint_with_stable_universal_coverage" &&
    !terminalContest &&
    programInvestmentCredits !== undefined
      ? Math.min(
          params.corpRezCredits,
          singleExposure
            ? Math.max(0, ...programs!.map((c) => c.installCost!))
            : programInvestmentCredits,
        )
      : 0;
  const baseRequiredCredits =
    params.unknownIceCount > 0 && params.corpRezExposureActive
      ? params.riskCreditBuffer
      : 0;
  const ordinaryRequiredCredits =
    terminalContest || baseRequiredCredits === 0
      ? 0
      : params.riskTolerance === "matchpoint_with_stable_universal_coverage"
        ? Math.max(1, baseRequiredCredits - 1)
        : baseRequiredCredits;
  const scoringRemoteTrashCredits = params.scoringRemoteTrashCredits ?? 0;
  const requiredCredits =
    Math.max(ordinaryRequiredCredits, programReserve) +
    scoringRemoteTrashCredits;
  const creditGap = Math.max(0, requiredCredits - params.creditsAfterKnownPath);
  const requiredIceHandBuffer =
    terminalContest ||
    params.unknownIceCount === 0 ||
    !params.corpRezExposureActive
      ? 0
      : requiredHandBufferForExposedUnknownIce(
          params.visibleCoverage,
          params.riskTolerance,
        );
  const requiredHandBuffer = Math.max(
    requiredIceHandBuffer,
    params.requiredAccessHandBuffer,
  );
  const handBufferGap = Math.max(
    0,
    requiredHandBuffer - params.runnerGripCount,
  );
  const status =
    scoringRemoteTrashCredits === 0 &&
    requiredHandBuffer === 0 &&
    (params.unknownIceCount === 0 || !params.corpRezExposureActive)
      ? ("not_required" as const)
      : params.unknownIceCount > 0 &&
          params.corpRezExposureActive &&
          !exposureKnown
        ? ("blocked" as const)
        : creditGap === 0 && handBufferGap === 0
          ? ("satisfied" as const)
          : params.informationProbeAllowed &&
              handBufferGap === 0 &&
              params.creditsAfterKnownPath >=
                programReserve + scoringRemoteTrashCredits
            ? ("information_probe_only" as const)
            : ("blocked" as const);
  return {
    purpose: params.purpose,
    status,
    riskTolerance: params.riskTolerance,
    knownPathCost: params.knownPathCost,
    creditsAfterKnownPath: params.creditsAfterKnownPath,
    unknownIceCount: params.unknownIceCount,
    unknownIcePositions: params.unknownIcePositions,
    corpRezCredits: params.corpRezCredits,
    visibleCoverage: params.visibleCoverage,
    requiredCredits,
    ...(scoringRemoteTrashCredits > 0 ? { scoringRemoteTrashCredits } : {}),
    creditGap,
    requiredHandBuffer,
    handBufferGap,
    evidence: [
      `prerun_reserve_purpose:${params.purpose}`,
      `prerun_reserve_status:${status}`,
      `prerun_reserve_risk_tolerance:${params.riskTolerance}`,
      `prerun_reserve_known_path_cost:${params.knownPathCost}`,
      `prerun_reserve_credits_after_known_path:${params.creditsAfterKnownPath}`,
      `prerun_reserve_unknown_ice_count:${params.unknownIceCount}`,
      `prerun_reserve_unknown_ice_positions:${params.unknownIcePositions.join("|") || "none"}`,
      `prerun_reserve_corp_rez_credits:${params.corpRezCredits}`,
      `prerun_reserve_corp_rez_exposure_active:${params.corpRezExposureActive}`,
      `prerun_reserve_visible_coverage:${params.visibleCoverage}`,
      `prerun_reserve_required_credits:${requiredCredits}`,
      ...(scoringRemoteTrashCredits > 0
        ? [`prerun_scoring_remote_trash_reserve:${scoringRemoteTrashCredits}`]
        : []),
      `prerun_reserve_credit_gap:${creditGap}`,
      `prerun_reserve_required_hand_buffer:${requiredHandBuffer}`,
      `prerun_reserve_required_access_hand_buffer:${params.requiredAccessHandBuffer}`,
      `prerun_reserve_hand_buffer_gap:${handBufferGap}`,
      `prerun_reserve_program_exposure_known:${exposureKnown}`,
      `prerun_reserve_program_count:${programs?.length ?? "unknown"}`,
      `prerun_reserve_program_install_investment_credits:${programInvestmentCredits ?? "unknown"}`,
      `prerun_reserve_program_investment_buffer:${programReserve}`,
      `prerun_reserve_terminal_contest_spends_speculative_buffer:${terminalContest}`,
      `prerun_reserve_unknown_ice_risk_credit_buffer:${baseRequiredCredits}`,
    ],
  };
}
