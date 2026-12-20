import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import { compareOpening } from "./corp-opening-choice";
import { protectionOrder } from "./corp-protection-order";
import { isFundedTerminalClosure } from "../corp/defense/corp-defense-staging-policy";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { readScoreInstallTiming } from "./corp-score-install-timing";
import { isCorpOpeningTurnSerial } from "../runtime/corp-opening-rush";
import { readCorpCentralAgendaExposure } from "../corp/defense/corp-central-defense-facts-adapter";
import type { CorpCentralDefenseAllocation } from "../corp/defense/corp-central-defense-allocation";
import type { KnownCorpFundedIceInstallRouteProjection } from "../runtime/corp-funded-score-protection";
import type {
  CorpGenericDefenseSignal,
  CorpDefenseSignal,
  CorpScoreProtectionInstallSignal,
  CorpScoreProtectionDrawSignal,
  CorpTerminalProtectionInstallSignal,
  CorpScoreProtectionStagingInstallSignal,
} from "./corp-defense-contracts";
import type { CorpCorePlanDomain } from "./corp-core-plan-contracts";
import type {
  CorpScoreProjectSignal,
  CorpScorePriorityClass,
} from "./corp-score-contracts";
import type {
  PlanSchedulerContext,
  PlanMaterialization,
} from "./plan-scheduler";
import { ordinaryProtectionReference } from "./corp-allocation-evaluation";

export type SelectedScoreProtectionRoute = {
  signal:
    | CorpScoreProtectionInstallSignal
    | CorpScoreProtectionStagingInstallSignal
    | CorpTerminalProtectionInstallSignal
    | CorpScoreProtectionDrawSignal;
  candidate: ActionSemanticCandidate;
};

type DefenseOffer = Readonly<{
  eligibleSignals: readonly CorpGenericDefenseSignal[];
  priorityClass: "P2" | "P3" | "P5" | "P6";
  candidates: PlanMaterialization["candidates"];
  centralRoutes: readonly {
    signal: CorpGenericDefenseSignal;
    projection: KnownCorpFundedIceInstallRouteProjection;
  }[];
}>;

export function isDefensePlacementPhase(
  phase: CorpDefenseSignal["phase"],
): boolean {
  return (
    phase === "install_ice" ||
    phase === "install_defense_support" ||
    phase === "prepare_access_protection" ||
    phase === "repair_ice_counters" ||
    phase === "prepare_maintenance" ||
    phase === "repair_ice_maintenance" ||
    phase === "resolve_install_targets"
  );
}

// The module supplies executability, including an exact support route.
// Respect Engine near ties and keep every funded terminal response.
export function planCorpCentralPlacement(
  signals: readonly CorpGenericDefenseSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
  actionable: (signal: CorpGenericDefenseSignal) => boolean,
): readonly CorpGenericDefenseSignal[] {
  if (
    allocation?.status !== "known" ||
    allocation.canonicalNearTieCandidateServerIds.length === 2
  ) {
    return signals;
  }
  const selectedPlacementSignals = signals.filter(
    (signal) =>
      isDefensePlacementPhase(signal.phase) &&
      signal.serverId === allocation.selectedServerId,
  );
  const selectedPlacementActionable = selectedPlacementSignals.some(actionable);
  if (!selectedPlacementActionable) return signals;
  return signals.filter(
    (signal) =>
      !isDefensePlacementPhase(signal.phase) ||
      (signal.serverId !== "hq" && signal.serverId !== "rd") ||
      signal.serverId === allocation.selectedServerId ||
      isFundedTerminalClosure(signal),
  );
}

type ProtectionConflict = {
  defense: DefenseOffer["priorityClass"];
  score: CorpScorePriorityClass;
  repeatedAccess: boolean;
  hqExposure: boolean;
  scoreWinsTie: boolean;
  opening: boolean;
  safeCentrals: boolean;
  fundedStop: boolean;
  deadline: ReturnType<typeof openingDeadline>;
};

// A single plan decision before the scheduler binds Defense to one parent.
// Only the ordinary, discretionary band has a reference preference.
export function compareCorpProtection(
  c: ProtectionConflict,
  ordinary = ordinaryProtectionReference,
) {
  const result = <T extends string>(kind: "score" | "generic", reason: T) => ({
    kind,
    reason,
  });
  if (c.repeatedAccess) return result("generic", "repeated_access");
  if (c.hqExposure) return result("generic", "hq_exposure");
  const d = c.deadline;
  if (
    c.defense !== "P2" &&
    c.opening &&
    c.safeCentrals &&
    c.fundedStop &&
    d &&
    d.clicksAfterAgendaInstall >= 0 &&
    d.advancesNeeded <= d.advancesNow + d.advancesNext
  )
    return result("score", "funded_opening");
  if (c.score === "P4" && (c.defense === "P5" || c.defense === "P6")) {
    const values = ordinary();
    if (!Number.isFinite(values.score) || !Number.isFinite(values.central))
      throw Error("corp_protection:invalid_values");
    return result(
      values.score >= values.central ? "score" : "generic",
      "ordinary_reference",
    );
  }
  if (c.score === c.defense)
    return result(c.scoreWinsTie ? "score" : "generic", "same_priority");
  return result(c.score < c.defense ? "score" : "generic", "priority");
}

function placement(p: KnownCorpFundedIceInstallRouteProjection) {
  return {
    action: p.actionId,
    ice: p.sourceCardInstanceId,
    fort: p.targetServerId,
    installClicks: p.installClicks,
    installCredits: p.installCredits,
    rezCredits: p.after.totalSelectedRezCost,
    reserveCredits: p.after.totalScoreReserveCredits,
    reserveClicks: p.after.hardClickReserve,
  };
}

// Bind each quoted action to its owner. Only prices and effects cross the
// evaluator boundary, including the cost of the selected ICE after install.
function protectionQuote(
  context: PlanSchedulerContext,
  id: string,
  ice: ReturnType<typeof placement> | null,
) {
  const { input } = context;
  const a = input.legalActions.find((x) => x.actionId === id);
  if (
    !a ||
    a.side !== "corp" ||
    a.expiresAtStateVersion !== input.playerView.stateVersion ||
    a.timingPoint !== input.playerView.timingPoint ||
    (ice &&
      (ice.action !== id ||
        a.source !== ice.ice ||
        a.payload?.serverId !== ice.fort))
  )
    throw Error("corp_protection:binding");
  return {
    use: a.type,
    clicks: actionClickCost(a),
    credits: actionCreditCost(a),
    layer: ice
      ? {
          installClicks: ice.installClicks,
          installCredits: ice.installCredits,
          rezCredits: ice.rezCredits,
          reserveCredits: ice.reserveCredits,
          reserveClicks: ice.reserveClicks,
        }
      : null,
  };
}

type ProtectionQuote = ReturnType<typeof protectionQuote>;
type TaskQuotes = { score: ProtectionQuote; defense: ProtectionQuote[] };
export type ProtectionEvaluator = (
  input: TaskQuotes,
) => ReturnType<typeof ordinaryProtectionReference>;
export type ProtectionTaskTrial = {
  index: number;
  version: number;
  decisionId: string;
  evaluate: ProtectionEvaluator;
  result?: {
    binding: string;
    values: ReturnType<typeof ordinaryProtectionReference>;
  };
};

export function compareProtectionTasks(
  conflict: ProtectionConflict,
  offers: TaskQuotes,
  evaluate: ProtectionEvaluator,
) {
  // Support-only funding is not an executable rival. No scorer is called
  // on either a priority decision or two descriptions of the same step.
  return compareCorpProtection(conflict, () =>
    offers.defense.length
      ? evaluate(structuredClone(offers))
      : ordinaryProtectionReference(),
  );
}

export function planCorpProtection(
  context: PlanSchedulerContext,
  route: SelectedScoreProtectionRoute,
  band: DefenseOffer,
  allocation: CorpCentralDefenseAllocation | undefined,
) {
  const { signal } = route;
  const install =
    signal.kind === "score_protection_install" ? signal : undefined;
  const conflict: ProtectionConflict = {
    defense: band.priorityClass,
    score: signal.delegatedPriorityClass,
    repeatedAccess:
      !!install &&
      install.effect === "progress" &&
      install.delegatedPriorityClass === "P3" &&
      band.priorityClass === "P3" &&
      (install.serverId === "new_remote" ||
        context.input.playerView.servers.some(
          (s) => s.id === install.serverId && s.root.length === 0,
        )) &&
      hasFundedDefenseAgainstRepeatedCentralAccess(
        allocation,
        band.eligibleSignals,
        band.candidates,
      ),
    hqExposure: betterFundedHqProtection(context, route, band, allocation),
    scoreWinsTie:
      signal.kind === "score_protection_terminal_install" ||
      !!install ||
      (signal.kind === "score_protection_staging_install" &&
        signal.developmentRisk !== "unmodeled_access_path"),
    opening: isCorpOpeningTurnSerial(context.input.playerView.turnSerial),
    safeCentrals:
      allocation?.status === "known" &&
      !Object.values(allocation.evidence).some(
        (e) => e.threat === "acute" || e.threat === "terminal",
      ),
    fundedStop:
      !!install &&
      install.effect === "satisfied" &&
      install.projection.funded &&
      install.projection.preservesReserves &&
      install.projection.after.protection.runnerAccessSuccessProbability
        .numerator === 0,
    deadline: openingDeadline(context, route),
  };
  // Keep the two purposes together until the allocation decision. Bindings
  // stay with Defense. An advertised route is not yet a playable turn line.
  const scoreInstall = install ? placement(install.projection) : null;
  const actions = band.candidates.map((c) => c.candidate.actionId);
  const centrals = band.centralRoutes.map(({ projection }) =>
    placement(projection),
  );
  const tasks = {
    score: {
      role: "score",
      priority: conflict.score,
      action: route.candidate.actionId,
      placement: scoreInstall,
      deadline: conflict.deadline,
    },
    defense: {
      role: "defense",
      priority: conflict.defense,
      actions,
      placements: centrals.filter((p) => actions.includes(p.action)),
    },
  } as const;
  const offers = {
    score: protectionQuote(context, tasks.score.action, scoreInstall),
    defense: tasks.defense.actions
      .filter((id) => id !== tasks.score.action)
      .map((id) =>
        protectionQuote(
          context,
          id,
          tasks.defense.placements.find((p) => p.action === id) ?? null,
        ),
      ),
  };
  const request = (
    context.domain as Pick<CorpCorePlanDomain, "protectionTrial"> | undefined
  )?.protectionTrial;
  // Early action disposition and the actual portfolio visit the same
  // comparison. A second visit must certify precisely the original pair.
  const reference = compareProtectionTasks(conflict, offers, (quotes) => {
    if (!request || !conflict.safeCentrals)
      return ordinaryProtectionReference();
    const { input } = context;
    if (
      input.decisionId !== request.decisionId ||
      input.actionNumber !== request.index ||
      input.playerView.stateVersion !== request.version ||
      input.side !== "corp" ||
      input.playerView.pendingChoice ||
      input.playerView.timingPoint !== "corp_action.main"
    )
      throw Error("corp_protection:trial_binding");
    const binding = JSON.stringify([
      tasks,
      quotes,
      signal.parentProjectId,
      signal.parentNeedId,
    ]);
    if (!request.result) {
      const values = request.evaluate(quotes);
      if (
        !values ||
        Object.keys(values).length !== 2 ||
        !Object.hasOwn(values, "central") ||
        !Object.hasOwn(values, "score")
      )
        throw Error("corp_protection:invalid_values");
      request.result = {
        binding,
        values: { central: values.central, score: values.score },
      };
    }
    if (request.result.binding !== binding)
      throw Error("corp_protection:changed_offers");
    return request.result.values;
  });
  const trial = (
    context.domain as Pick<CorpCorePlanDomain, "protectionOrders"> | undefined
  )?.protectionOrders;
  // Both actions still advance a P3 requirement. A selected score step,
  // urgent reply or forced opening never enters this comparison.
  const primary = band.candidates[0]?.candidate.actionId;
  const order =
    trial &&
    reference.reason === "same_priority" &&
    conflict.score === "P3" &&
    conflict.defense === "P3" &&
    !conflict.opening &&
    conflict.safeCentrals &&
    conflict.fundedStop &&
    conflict.deadline &&
    allocation?.status === "known" &&
    !allocation.canonicalNearTieCandidateServerIds.length &&
    allocation.hqHold.status === "ineligible" &&
    band.candidates.length === 1 &&
    primary &&
    band.centralRoutes.some(
      (z) =>
        z.projection.actionId === primary &&
        z.signal.serverId === allocation.selectedServerId,
    )
      ? protectionOrder(context.input, trial, {
          project: signal.parentProjectId,
          need: signal.parentNeedId,
          scoreAction: route.candidate.actionId,
          centralAction: primary,
          fort: allocation.selectedServerId,
        })
      : undefined;
  const opening = (
    context.domain as Pick<CorpCorePlanDomain, "openingChoice"> | undefined
  )?.openingChoice;
  // The opening already permits the score route despite central P3.
  // Never unlock a priority decision, a second copy or a support action.
  const compared =
    opening &&
    reference.reason === "funded_opening" &&
    conflict.score === "P4" &&
    conflict.defense === "P3" &&
    scoreInstall &&
    primary &&
    actions.length === 1 &&
    tasks.defense.placements.some(
      (p) => p.action === primary && p.ice === scoreInstall.ice,
    )
      ? compareOpening(context.input, opening, allocation, {
          ice: scoreInstall.ice,
          centralAction: primary,
          scoreAction: scoreInstall.action,
          project: signal.parentProjectId,
          need: signal.parentNeedId,
          fort: scoreInstall.fort,
        })
      : undefined;
  // In the private two-click trial, compare the two uses of the same
  // funded ICE here, before either plan is removed from the portfolio.
  const destination = (
    context.domain as Pick<CorpCorePlanDomain, "iceDestination"> | undefined
  )?.iceDestination;
  const project =
    destination && install
      ? boundDefenseScoreProject(context, install)
      : undefined;
  const iceDestination =
    destination &&
    reference.reason === "priority" &&
    conflict.defense === "P3" &&
    conflict.score === "P4" &&
    conflict.safeCentrals &&
    conflict.fundedStop &&
    allocation?.status === "known" &&
    !allocation.canonicalNearTieCandidateServerIds.length &&
    allocation.hqHold.status === "ineligible" &&
    project?.phase === "install_agenda" &&
    project.agendaInstanceId &&
    project.serverId === "new_remote" &&
    project.protectionNeed &&
    !project.sameTurnCloseout &&
    scoreInstall?.fort === "new_remote" &&
    primary &&
    actions.length === 1 &&
    tasks.defense.placements.some(
      (p) =>
        p.action === primary &&
        p.ice === scoreInstall.ice &&
        p.fort === allocation.selectedServerId,
    )
      ? destination.trial.compare(context.input, destination.offers, {
          centralAction: primary,
          scoreAction: scoreInstall.action,
          ice: scoreInstall.ice,
          agenda: project.agendaInstanceId,
          project: signal.parentProjectId,
          need: signal.parentNeedId,
          maximum:
            project.protectionNeed.objective
              .maximumRunnerAccessSuccessProbability,
        })
      : undefined;
  const decision =
    iceDestination?.status === "decided"
      ? {
          kind:
            iceDestination.choice === "fort"
              ? ("score" as const)
              : ("generic" as const),
          reason: "ice_destination" as const,
        }
      : order?.centralFirst
        ? { kind: "generic" as const, reason: "protected_order" as const }
        : (compared ?? reference);
  return {
    ...decision,
    ...(iceDestination ? { iceDestination } : {}),
    ...(order ? { order } : {}),
    ...conflict,
    version: context.input.playerView.stateVersion,
    project: signal.parentProjectId,
    need: signal.parentNeedId,
    scoreAction: route.candidate.actionId,
    tasks,
    offers,
    ...(request?.result ? { taskValues: request.result.values } : {}),
    scoreInstall,
    actions,
    centralTarget:
      allocation?.status === "known" ? allocation.selectedServerId : null,
    centrals,
  };
}
export type CorpProtectionDecision = ReturnType<typeof planCorpProtection>;

function boundDefenseScoreProject(
  context: PlanSchedulerContext,
  signal: CorpScoreProtectionInstallSignal,
): CorpScoreProjectSignal | undefined {
  // Early action disposition already carries the reconciled projects but
  // runs before the complete Corp domain (with hand and economy) exists.
  const projected = context.domain as
    | Pick<CorpCorePlanDomain, "scoreProjects">
    | undefined;
  if (!Array.isArray(projected?.scoreProjects)) return undefined;
  return projected.scoreProjects.find(
    (project) =>
      project.projectId === signal.parentProjectId &&
      project.protectionNeed?.needId === signal.parentNeedId &&
      project.protectionNeed.observedAtStateVersion ===
        context.input.playerView.stateVersion,
  );
}
/** Commit the first layer only for an exact, payable Agenda line that
 * can install this turn and finish by the next one under the quoted defense. */
function openingDeadline(
  context: PlanSchedulerContext,
  route: SelectedScoreProtectionRoute,
) {
  const { signal } = route;
  const { input } = context;
  if (
    signal.kind !== "score_protection_install" ||
    signal.projection.actionId !== route.candidate.actionId ||
    signal.projection.sourceCardInstanceId !== signal.sourceCardInstanceId ||
    signal.projection.targetServerId !== signal.serverId
  )
    return null;

  const server = input.playerView.servers.find(
    (entry) => entry.id === signal.serverId,
  );
  if (
    signal.serverId !== "new_remote" &&
    (!server || server.ice.length || server.root.length)
  )
    return null;
  const project = boundDefenseScoreProject(context, signal);
  if (
    project?.phase !== "install_agenda" ||
    !project.agendaInstanceId ||
    project.serverId !== signal.serverId ||
    project.protectionNeed?.targetServerId !== signal.serverId
  )
    return null;
  const offer = readScoreInstallTiming(input, project);
  if (!offer) return null;
  const { agenda, install, timing: t } = offer;
  if (t.advancesRequired > t.maximumNow + t.guaranteedNext) return null;
  const clicksAfterAgendaInstall =
    signal.projection.clicksAfterDefense - t.agendaClicks;
  return {
    agenda,
    install,
    clicksAfterAgendaInstall,
    advancesNeeded: t.advancesRequired,
    advancesNow: Math.min(Math.max(0, clicksAfterAgendaInstall), t.maximumNow),
    advancesNext: t.guaranteedNext,
  };
}

/** When both placements consume the last click and the same piece of ICE,
 * compare the Agenda risk the first HQ layer can actually remove. */
function betterFundedHqProtection(
  context: PlanSchedulerContext,
  route: SelectedScoreProtectionRoute,
  genericBand: DefenseOffer,
  allocation: CorpCentralDefenseAllocation | undefined,
): boolean {
  const { signal } = route;
  if (
    signal.kind !== "score_protection_install" ||
    signal.delegatedPriorityClass === "P2" ||
    allocation?.status !== "known" ||
    allocation.selectedServerId !== "hq" ||
    !allocation.evidence.hq.isMultiaccess ||
    allocation.evidence.hq.installedIceCount !== 0 ||
    signal.projection.clicksAfterDefense !== 0
  )
    return false;
  const project = boundDefenseScoreProject(context, signal);
  if (!project || project.terminalScore) return false;

  const hqRisk = readCorpCentralAgendaExposure(
    context.input,
    "hq",
    signal.sourceCardInstanceId,
  );
  if (!hqRisk || hqRisk.expectedPoints <= project.agendaPoints) return false;
  return genericBand.eligibleSignals.some((candidate) => {
    const install = candidate.installRoute;
    return (
      candidate.serverId === "hq" &&
      install?.disposition === "productive" &&
      install.projection.sourceCardInstanceId === signal.sourceCardInstanceId &&
      install.projection.funded &&
      install.projection.preservesReserves &&
      install.projection.after.protection.runnerAccessSuccessProbability
        .numerator === 0 &&
      genericBand.candidates.some(
        ({ candidate }) => candidate.actionId === install.projection.actionId,
      )
    );
  });
}
function hasFundedDefenseAgainstRepeatedCentralAccess(
  allocation: CorpCentralDefenseAllocation | undefined,
  signals: readonly CorpGenericDefenseSignal[],
  candidates: PlanMaterialization["candidates"],
): boolean {
  if (allocation?.status !== "known") return false;
  const target = allocation.selectedServerId;
  const pressure = allocation.evidence[target];
  if (
    pressure.threat !== "acute" ||
    pressure.recentSuccessfulAccessRunnerTurns < 2 ||
    pressure.expectedAgendaLoss.numerator <= 0
  )
    return false;
  return signals.some((signal) => {
    const route = signal.installRoute;
    if (
      signal.serverId !== target ||
      signal.phase !== "install_ice" ||
      route?.disposition !== "productive" ||
      route.progressKind !== "engine_certified_access" ||
      route.rezFundingGap !== 0 ||
      !route.projection.preservesReserves ||
      !route.projection.selectedRezCosts.some(
        (cost) => cost.iceInstanceId === route.projection.sourceCardInstanceId,
      )
    )
      return false;
    return candidates.some(
      ({ candidate }) => candidate.actionId === route.projection.actionId,
    );
  });
}
