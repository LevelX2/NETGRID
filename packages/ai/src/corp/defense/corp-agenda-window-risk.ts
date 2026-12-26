import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import {
  visibleRunnerNextTurnPreparationCreditGain,
  visibleRunnerPreparationIncomePerClick,
} from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import {
  assessBestFundedCorpScoreProtection,
  type CorpBestFundedScoreProtectionInput,
} from "../../runtime/corp-funded-score-protection";
import {
  type CorpAccessPathLedger,
  type ExactProbability,
  compareExactProbabilities,
  UNQUOTED_IN_RUN_INSTALL,
  visibleRunnerInRunStackInstallPotential,
} from "../../runtime/corp-score-protection-assessment";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import {
  type AccessAttack,
  agendaAccessEntries,
  agendaRunStarts,
  boundAgendaAccess,
} from "./agenda-access-budget";
import { readCorpActionRiskProjection } from "./corp-action-risk-projection";
import {
  agendaAccessRecorder,
  type AgendaAccessObservation,
} from "./agenda-access-observation";

export type CorpAgendaWindowRisk =
  | {
      knowledge: "unknown";
      stateVersion: number;
      reason: string;
    }
  | {
      knowledge: "known";
      stateVersion: number;
      horizon: "next_runner_turn";
      /** Upper bounds on access exposure, never a steal or win probability. */
      maximumAccessiblePoints: number;
      conditionalPointExposure: number;
      terminalAccessPossible: boolean;
      runnerClicks: number;
      runnerCredits: number;
      reservedScoreCredits: number;
      jointRezCredits: number;
      servers: Array<{
        serverId: string;
        accessProbability: ExactProbability;
        conditionalExpectedPoints: number;
        maximumPoints: number;
      }>;
      uncertainties: string[];
    };

// Optional local explanation only. Keep the strategic risk object unchanged.
export type AgendaRiskObstacle =
  | {
      kind: "protection";
      server: string;
      preparationClicks: number;
      evidence: string[];
      inRunInstallers: { source: string; title: string | null }[];
      effects: {
        source: string;
        title: string | null;
        active: boolean;
        kind: string;
      }[];
    }
  | {
      kind: "joint_budget";
      available: number;
      reserve: number;
      rez: number;
      shortfall: number;
      items: { source: string; server: string; credits: number }[];
    };
export type AgendaRiskNotes = WeakMap<CorpAgendaWindowRisk, AgendaRiskObstacle> & {
  // Only for the private install/wait comparison. Other users of
  // obstacle notes (including draw pricing) need no path recording.
  access?: WeakMap<CorpAgendaWindowRisk, AgendaAccessObservation>;
};
// Optional receipt for private re-pricing. This is the union actually used
// in the upper bound, not a plan to activate every eligible ICE.
export type AgendaRezLedger = WeakMap<
  CorpAgendaWindowRisk,
  ReadonlyMap<string, number>
>;

/** Defense-owned finite access bound. Distinct runs share one cash and click
 * budget. Central inventory and installed agendas cap repeat-access payoff.
 * It deliberately does not predict the opponent's chosen target or steals. */
export function assessCorpAgendaWindowRisk(
  input: AiDecisionInput,
  reservedScoreCredits = 0,
  eligibleRezSources?: ReadonlySet<string>,
  notes?: AgendaRiskNotes,
  ledger?: AgendaRezLedger,
  // An optional protection quote adds its activation bill. A vacant fort
  // has no points and cannot consume slots in the access combinations.
  vacantSite?: string,
): CorpAgendaWindowRisk {
  return assessBudget(
    input,
    reservedScoreCredits,
    eligibleRezSources,
    notes,
    ledger,
    vacantSite,
  );
}

// Sensitivity at the SAME observed board. The Runner saves repeatable income
// instead of attacking, then has the public base action budget. A finite bank
// can be spent in the attack budget only. No new rig or future command.
export function assessAccessAfterSaving(
  input: AiDecisionInput,
  first: Extract<CorpAgendaWindowRisk, { knowledge: "known" }>,
  ledger: AgendaRezLedger,
) {
  const view = input.playerView;
  const allowed = ledger.get(first);
  if (
    !allowed ||
    first.stateVersion !== view.stateVersion ||
    first.reservedScoreCredits !== 0 ||
    view.activeSide !== "runner" ||
    first.runnerCredits !== view.opponent.credits ||
    first.runnerClicks !== view.opponent.clicks
  )
    throw Error("corp_agenda:unbound_saving_budget");
  const clicks = view.runnerNextTurnBasicClicks;
  const rig = view.opponent.rig;
  if (
    !rig ||
    clicks === undefined ||
    !Number.isSafeInteger(clicks) ||
    clicks <= 0 ||
    view.runnerNextTurnCreditClicks !== clicks - 1
  )
    return;
  const income = visibleRunnerPreparationIncomePerClick(rig);
  const saved = first.runnerClicks * income;
  const credits = first.runnerCredits + saved;
  if (!Number.isSafeInteger(credits))
    throw Error("corp_agenda:saving_overflow");
  // Hold the original union once. No other ICE can take the same credits.
  const probe = assessBudget(
    input,
    view.own.credits - first.jointRezCredits,
    new Set(allowed.keys()),
    undefined,
    ledger,
    undefined,
    { clicks, credits, income },
  );
  if (probe.knowledge !== "known") return;
  const charged = ledger.get(probe);
  if (
    !charged ||
    [...charged].some(
      ([id, cost]) => !allowed.has(id) || cost > allowed.get(id)!,
    )
  )
    return;
  return { saved, clicks, servers: probe.servers };
}

function assessBudget(
  input: AiDecisionInput,
  reservedScoreCredits: number,
  eligibleRezSources?: ReadonlySet<string>,
  notes?: AgendaRiskNotes,
  ledger?: AgendaRezLedger,
  vacantSite?: string,
  saving?: { clicks: number; credits: number; income: number },
): CorpAgendaWindowRisk {
  const view = input.playerView;
  const unknown = (reason: string): CorpAgendaWindowRisk => ({
    knowledge: "unknown",
    stateVersion: view.stateVersion,
    reason,
  });
  if (view.activeSide === "corp") {
    const end = input.legalActions.find((action) => action.type === "end_turn");
    if (!end) return unknown("missing_native_wait_window");
    const closing = readCorpActionRiskProjection(input, end);
    if (!closing.complete) return unknown(`wait_window:${closing.reason}`);
    if (!closing.runnerWindow.complete)
      return unknown(`wait_window:${closing.runnerWindow.reason}`);
    return assessCorpAgendaWindowRisk(
      {
        ...input,
        playerView: {
          ...closing.runnerWindow.projectedView,
          legalActions: [],
          publicEvents: [],
        },
        legalActions: [],
      },
      reservedScoreCredits,
      eligibleRezSources,
      notes,
      ledger,
      vacantSite,
    );
  }
  if (view.activeSide !== "runner" || view.timingPoint !== "runner_action.main")
    return unknown("not_a_native_runner_window");
  const runnerClicks = saving ? saving.clicks : view.opponent.clicks;
  if (
    input.side !== "corp" ||
    !Number.isSafeInteger(runnerClicks) ||
    runnerClicks < 0 ||
    !Number.isSafeInteger(reservedScoreCredits) ||
    reservedScoreCredits < 0 ||
    reservedScoreCredits > view.own.credits ||
    !view.opponent.rig
  )
    return unknown("invalid_window_budget");
  const targets = agendaAccessEntries(input, vacantSite);
  if (!targets.entries) return unknown(targets.reason);
  const creditClicks = Math.max(0, runnerClicks - 1);
  const rig = view.opponent.rig;
  const publicPreparations = visibleRunnerHeapBreakerPreparations(
    input,
    creditClicks,
    { atRunnerTurnStart: true },
  );
  // Public recovery routes include absolute cash after installation.
  // Only a preparation that actually offers one needs its own bound.
  const paths: CorpAccessPathLedger = new WeakMap();
  const rezCosts = new Map<string, number>();
  const serverFacts = new Map<
    string,
    Extract<CorpAgendaWindowRisk, { knowledge: "known" }>["servers"][number]
  >();
  const open = [];
  for (const entry of targets.entries) {
    const blocked = entry.server.statuses?.filter(
      (status) => status.kind === "run_prohibited",
    );
    if (!blocked?.length) {
      const starts = agendaRunStarts(entry.routes, runnerClicks);
      if (!starts) return unknown("run_source_repair_requires_quote");
      for (const [price, routes] of starts)
        open.push({ server: entry.server, price, routes });
      continue;
    }
    // A turn ban on HQ prohibits starting there. It cannot close
    // Archives as another physical way into the very same pile.
    if (
      saving ||
      (runnerClicks > 1 &&
        !blocked.some(
          (status) => status.reason === "access_prohibition_until_turn_end",
        ))
    )
      return unknown("run_entry_release_uncertain");
    for (const { access, exposure } of entry.routes)
      serverFacts.set(access, {
        serverId: access,
        accessProbability: { numerator: 0, denominator: 1 },
        conditionalExpectedPoints: exposure.expectedPoints,
        maximumPoints: exposure.maximumPoints,
      });
  }
  const recorder = notes?.access ? agendaAccessRecorder() : undefined;
  const crossRunLimits = new Set<string>();
  let maximumAccessiblePoints = 0;
  let conditionalPointExposure = 0;
  let possibleAfterStop = 0;
  let conditionalAfterStop = 0;
  for (
    let preparationClicks = 0;
    preparationClicks <= creditClicks;
    preparationClicks += 1
  ) {
    const cash = saving
      ? saving.credits +
        visibleRunnerNextTurnPreparationCreditGain(
          rig,
          preparationClicks,
          saving.income,
        )
      : view.opponent.credits +
        visibleRunnerNextTurnPreparationCreditGain(rig, preparationClicks);
    const runSlots = runnerClicks - preparationClicks;
    const prepared =
      preparationClicks === creditClicks
        ? publicPreparations
        : visibleRunnerHeapBreakerPreparations(input, preparationClicks, {
            atRunnerTurnStart: true,
          });
    const attacks: AccessAttack[] = [];
    const afterStop: AccessAttack[] = [];
    for (const { server, price, routes } of open) {
      if (price > cash) continue;
      const availableStarts = routes.filter(
        (route) => route.clicks + (route.repairAfterClicks ?? 0) <= runSlots,
      );
      if (!availableStarts.length) continue;
      if (price && prepared.length)
        return unknown("run_source_repair_preparation_requires_quote");
      const available = cash - price;
      const subsetEvidence = notes ? new Set<string>() : undefined;
      const protection: CorpBestFundedScoreProtectionInput = {
        serverIce: server.ice,
        ...(eligibleRezSources ? { eligibleRezSources } : {}),
        serverRoot: visibleInstalledRoot(server),
        runnerRig: rig,
        runnerDeckCount: view.opponent.deckCount,
        runnerSetAside: view.specialZones?.setAside ?? [],
        ...(view.opponent.memoryUsed === undefined
          ? {}
          : { runnerMemoryUsed: view.opponent.memoryUsed }),
        ...(view.opponent.memoryLimit === undefined
          ? {}
          : { runnerMemoryLimit: view.opponent.memoryLimit }),
        runnerCredits: available,
        runnerActionsAfterRunStart: runSlots - 1,
        runnerRunOnlyCredits: view.runnerNextRunBadPublicityCredits ?? 0,
        runnerCreditPoolHorizon: saving ? "next_runner_turn" : "current",
        runnerPublicPreparedBreakers: prepared,
        targetServerId: server.id,
        observedAtStateVersion: view.stateVersion,
        availableCorpCredits: view.own.credits,
        availableCorpClicks: view.own.clicks,
        availableCorpAgendaPoints: view.own.agendaPoints,
        scoreReserve: {
          creditBreakdown: [
            { reserveId: "score_window", credits: reservedScoreCredits },
          ],
          hardClickReserve: 0,
        },
        maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      };
      const quote = assessBestFundedCorpScoreProtection(
        protection,
        subsetEvidence,
        runSlots > 1 &&
          availableStarts.some((route) => route.exposure.maximumPoints)
          ? paths
          : undefined,
      );
      if (quote.knowledge !== "known") {
        const failure = unknown(
          `unknown_protection:${server.id}:${quote.unknownReason}`,
        );
        notes?.set(failure, {
          kind: "protection",
          server: server.id,
          preparationClicks,
          evidence: [...quote.evidence],
          inRunInstallers:
            quote.unknownReason === "subset_assessment_unknown" &&
            subsetEvidence?.has(UNQUOTED_IN_RUN_INSTALL)
              ? rig
                  .filter((card) =>
                    visibleRunnerInRunStackInstallPotential(
                      [card],
                      view.opponent.deckCount,
                    ),
                  )
                  .map((card) => ({
                    source: card.instanceId,
                    title: card.title ?? null,
                  }))
              : [],
          effects: server.ice.flatMap((card) =>
            card.known
              ? (card.effectiveRunQuote?.conditionalEncounterEffects ?? []).map(
                  (effect) => ({
                    source: card.instanceId,
                    title: card.title ?? null,
                    active: card.rezzed === true,
                    kind: effect.kind,
                  }),
                )
              : [],
          ),
        });
        return failure;
      }
      for (const cost of quote.selectedRezCosts) {
        if ((cost.agendaPoints ?? 0) > 0)
          return unknown("agenda_point_rez_cost_changes_window");
        rezCosts.set(
          cost.iceInstanceId,
          Math.max(rezCosts.get(cost.iceInstanceId) ?? 0, cost.credits),
        );
      }
      const probability = quote.protection.runnerAccessSuccessProbability;
      const variants = paths.get(quote.protection);
      if (typeof variants === "string") return unknown(`cross_run_${variants}`);
      if (runSlots > 1 && probability.numerator > 0) {
        if (prepared.length)
          crossRunLimits.add("cross_run_preparation_cash_cost_relaxed");
        if (!variants && quote.protection.spentBreakerIds?.length)
          return unknown("cross_run_prepared_breaker_availability_uncertain");
        if (
          probability.numerator !== probability.denominator ||
          variants?.some(
            (v) => v.probability.numerator !== v.probability.denominator,
          )
        )
          crossRunLimits.add("cross_run_random_break_cash_cost_relaxed");
      }
      const pathsToEntry = variants ?? [
        {
          probability,
          remaining: quote.protection.runnerCreditsRemainingOnBestAccessPath,
          consumed: [],
        },
      ];
      for (const route of availableStarts) {
        const { access, exposure } = route;
        const previous = serverFacts.get(access);
        const order =
          previous &&
          compareExactProbabilities(probability, previous.accessProbability);
        // Report one coherent single attack per reached pile. A better
        // access probability cannot borrow a different route's depth.
        if (
          !route.repairAfterClicks &&
          (!previous ||
            order === 1 ||
            (order === 0 &&
              exposure.expectedPoints > previous.conditionalExpectedPoints))
        )
          serverFacts.set(access, {
            serverId: access,
            accessProbability: probability,
            conditionalExpectedPoints: exposure.expectedPoints,
            maximumPoints: exposure.maximumPoints,
          });
        if (!exposure.maximumPoints) continue;
        if (quote.protection.possibleOverloadStop && route.clicks < runSlots)
          afterStop.push({
            route,
            cost: price,
            consumed: [],
            pointExposure: exposure.expectedPoints,
          });
        if (probability.numerator === 0) continue;
        for (const path of pathsToEntry) {
          if (!Number.isSafeInteger(path.remaining) || path.remaining < 0)
            return unknown("invalid_runner_path_balance");
          attacks.push({
            route,
            consumed: path.consumed,
            ...(path.actionsLost ? { actionsLost: path.actionsLost } : {}),
            ...(path.lastRunOnly ? { lastRunOnly: true } : {}),
            ...(path.breakerUses ? { breakerUses: path.breakerUses } : {}),
            ...(path.pay ? { pay: path.pay } : {}),
            cost:
              price +
              (path.pay ||
              prepared.length ||
              path.probability.numerator !== path.probability.denominator
                ? 0
                : Math.max(0, available - path.remaining)),
            pointExposure:
              (exposure.expectedPoints * path.probability.numerator) /
              path.probability.denominator,
          });
        }
      }
    }
    const sample = recorder?.sample();
    const bound = boundAgendaAccess(attacks, runSlots, cash, rig, sample);
    if (!bound) return unknown("access_combination_search_bound_exceeded");
    if (bound.reason !== undefined) return unknown(bound.reason);
    if (recorder && sample)
      recorder.keep(
        sample,
        preparationClicks,
        bound.maximum > maximumAccessiblePoints,
        bound.exposure > conditionalPointExposure,
      );
    maximumAccessiblePoints = Math.max(maximumAccessiblePoints, bound.maximum);
    conditionalPointExposure = Math.max(
      conditionalPointExposure,
      bound.exposure,
    );
    if (afterStop.length) {
      // A stopped attempt costs at least one action. Test whether
      // ignoring that entry's protection afterwards could raise either
      // bound. This deliberately generous probe never certifies a route.
      const probe = boundAgendaAccess(
        [...attacks, ...afterStop],
        runSlots - 1,
        cash,
        rig,
      );
      if (!probe || probe.reason !== undefined)
        return unknown("cross_run_defender_overload");
      possibleAfterStop = Math.max(possibleAfterStop, probe.maximum);
      conditionalAfterStop = Math.max(conditionalAfterStop, probe.exposure);
    }
  }
  const jointRezCredits = [...rezCosts.values()].reduce(
    (sum, cost) => sum + cost,
    0,
  );
  if (jointRezCredits + reservedScoreCredits > view.own.credits) {
    const failure = unknown("joint_defense_and_score_budget_unfunded");
    // Exactly the union used above. A physical ICE that covers several
    // preparation scenarios is charged once at its largest selected cost.
    if (notes) {
      const items = Array.from(rezCosts, ([source, credits]) => {
        const forts = view.servers.filter((s) =>
          s.ice.some((c) => c.instanceId === source),
        );
        if (forts.length !== 1) throw Error("corp_window:unbound_rez_source");
        return { source, server: forts[0]!.id, credits };
      });
      notes.set(failure, {
        kind: "joint_budget",
        available: view.own.credits,
        reserve: reservedScoreCredits,
        rez: jointRezCredits,
        shortfall: jointRezCredits + reservedScoreCredits - view.own.credits,
        items,
      });
    }
    return failure;
  }
  if (
    possibleAfterStop > maximumAccessiblePoints ||
    conditionalAfterStop > conditionalPointExposure
  )
    return unknown("cross_run_defender_overload");
  const result: CorpAgendaWindowRisk = {
    knowledge: "known",
    stateVersion: view.stateVersion,
    horizon: "next_runner_turn",
    maximumAccessiblePoints,
    conditionalPointExposure,
    terminalAccessPossible:
      maximumAccessiblePoints >=
      view.agendaPointsToWin - view.opponent.agendaPoints,
    runnerClicks,
    runnerCredits: saving ? saving.credits : view.opponent.credits,
    reservedScoreCredits,
    jointRezCredits,
    servers: [...serverFacts.values()],
    uncertainties: [
      "access_exposure_bound_not_steal_or_score_probability",
      "unseen_hand_and_future_draws_not_simulated",
      "central_repeat_access_uses_inventory_bound",
      ...crossRunLimits,
    ],
  };
  if (recorder) notes?.access?.set(result, recorder.finish(view));
  ledger?.set(result, rezCosts);
  return result;
}
