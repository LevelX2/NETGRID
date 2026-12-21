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
  type ExactProbability,
  UNQUOTED_IN_RUN_INSTALL,
  visibleRunnerInRunStackInstallPotential,
} from "../../runtime/corp-score-protection-assessment";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { corpServerAgendaExposure } from "./corp-server-protection-reserve";
import { readCorpCentralAgendaPointTotal } from "./corp-central-defense-facts-adapter";
import { readCorpActionRiskProjection } from "./corp-action-risk-projection";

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
export type AgendaRiskNotes = WeakMap<CorpAgendaWindowRisk, AgendaRiskObstacle>;
// Optional receipt for private re-pricing. This is the union actually used
// in the upper bound, not a plan to activate every eligible ICE.
export type AgendaRezLedger = WeakMap<
  CorpAgendaWindowRisk,
  ReadonlyMap<string, number>
>;

type AccessAttack = {
  serverId: string;
  cost: number;
  maximumPoints: number;
  pointExposure: number;
  inventoryTotal: number;
  repeatable: boolean;
};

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
  const creditClicks = Math.max(
    0,
    (saving ? saving.clicks : view.opponent.clicks) - 1,
  );
  if (
    input.side !== "corp" ||
    !Number.isSafeInteger(creditClicks) ||
    creditClicks! < 0 ||
    !Number.isSafeInteger(reservedScoreCredits) ||
    reservedScoreCredits < 0 ||
    reservedScoreCredits > view.own.credits ||
    !view.opponent.rig
  )
    return unknown("invalid_window_budget");
  const targets = [];
  for (const server of view.servers) {
    const exposure = corpServerAgendaExposure(input, server.id);
    if (!exposure) return unknown(`missing_agenda_exposure:${server.id}`);
    if (exposure.maximumPoints === 0 && server.id !== vacantSite) continue;
    const inventoryTotal =
      server.id === "hq" || server.id === "rd"
        ? readCorpCentralAgendaPointTotal(input, server.id)
        : exposure.maximumPoints;
    if (inventoryTotal === undefined)
      return unknown(`missing_inventory:${server.id}`);
    targets.push({ server, exposure, inventoryTotal });
  }
  const runnerClicks = creditClicks! + 1;
  const rig = view.opponent.rig;
  const publicPreparations = visibleRunnerHeapBreakerPreparations(
    input,
    creditClicks,
    { atRunnerTurnStart: true },
  );
  // Finite pools and prepared installs are included by each single-run quote.
  // Their cross-run state is deliberately relaxed to a zero cash lower bound;
  // this can increase the exposure bound, never certify additional protection.
  const relaxedCashCost =
    publicPreparations.length > 0 ||
    rig.some((card) =>
      card.counterDisplays?.some((display) => display.creditPool !== undefined),
    );
  const rezCosts = new Map<string, number>();
  const serverFacts = new Map<
    string,
    Extract<CorpAgendaWindowRisk, { knowledge: "known" }>["servers"][number]
  >();
  let maximumAccessiblePoints = 0;
  let conditionalPointExposure = 0;
  for (
    let preparationClicks = 0;
    preparationClicks < runnerClicks;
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
    const attacks: AccessAttack[] = [];
    for (const { server, exposure, inventoryTotal } of targets) {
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
        runnerCredits: cash,
        runnerRunOnlyCredits: view.runnerNextRunBadPublicityCredits ?? 0,
        runnerCreditPoolHorizon: saving ? "next_runner_turn" : "current",
        runnerPublicPreparedBreakers: visibleRunnerHeapBreakerPreparations(
          input,
          preparationClicks,
          { atRunnerTurnStart: true },
        ),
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
      const previous = serverFacts.get(server.id);
      if (
        !previous ||
        probability.numerator / probability.denominator >
          previous.accessProbability.numerator /
            previous.accessProbability.denominator
      )
        serverFacts.set(server.id, {
          serverId: server.id,
          accessProbability: probability,
          conditionalExpectedPoints: exposure.expectedPoints,
          maximumPoints: exposure.maximumPoints,
        });
      if (probability.numerator === 0 || exposure.maximumPoints === 0) continue;
      const remaining = quote.protection.runnerCreditsRemainingOnBestAccessPath;
      if (!Number.isSafeInteger(remaining) || remaining < 0)
        return unknown("invalid_runner_path_balance");
      attacks.push({
        serverId: server.id,
        cost:
          relaxedCashCost || probability.numerator !== probability.denominator
            ? 0
            : Math.max(0, cash - remaining),
        maximumPoints: exposure.maximumPoints,
        pointExposure:
          (exposure.expectedPoints * probability.numerator) /
          probability.denominator,
        inventoryTotal,
        repeatable: server.id === "hq" || server.id === "rd",
      });
    }
    let visited = 0;
    const visit = (
      index: number,
      slots: number,
      credits: number,
      points: number,
      conditional: number,
    ) => {
      visited += 1;
      if (visited > 4096) return;
      maximumAccessiblePoints = Math.max(maximumAccessiblePoints, points);
      conditionalPointExposure = Math.max(
        conditionalPointExposure,
        conditional,
      );
      if (slots === 0 || index === attacks.length) return;
      const attack = attacks[index]!;
      visit(index + 1, slots, credits, points, conditional);
      for (
        let count = 1;
        count <= (attack.repeatable ? slots : Math.min(1, slots));
        count += 1
      ) {
        if (attack.cost * count > credits) break;
        const gain = Math.min(
          attack.maximumPoints * count,
          attack.inventoryTotal,
        );
        visit(
          index + 1,
          slots - count,
          credits - attack.cost * count,
          points + gain,
          conditional + Math.min(gain, attack.pointExposure * count),
        );
      }
    };
    visit(0, runSlots, cash, 0, 0);
    if (visited > 4096)
      return unknown("access_combination_search_bound_exceeded");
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
      ...(relaxedCashCost
        ? ["cross_run_pools_and_preparation_cash_cost_relaxed"]
        : []),
    ],
  };
  ledger?.set(result, rezCosts);
  return result;
}
