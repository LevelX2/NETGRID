import type { AiDecisionInput } from "@netgrid/shared";
import { hasVirusDrawRescue } from "../corp/virus-pressure/virus-pressure-signals";
import type { CorpCentralDefenseAllocation } from "../corp/defense/corp-central-defense-allocation";
import type { CorpDefenseSignal } from "./corp-defense-contracts";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";
import type { CorpScorePressure } from "../corp/score/score-agenda-window-comparison";
import {
  corpScorePriorityBasis,
  corpScorePriorityByBasis,
} from "../corp/score/corp-score-priority";
import type { ScoreSelection } from "../corp/score/score-project-origins";
import type { TurnPlanningHeadCandidate } from "./turn-planning-contracts";
import {
  compareTurnLinePriorities,
  type TurnRemainderSearchResult,
} from "./turn-remainder-search";

type DefensePortfolio = ReturnType<
  typeof import("../corp/defense/defense-plan-module").corpDefensePlanningPortfolio
>;

/** The placement order precedes preparation and expansion of central options.
 * Neither membership in the band nor its first choice proves execution.
 */
export function observeDefenseBand({
  band,
  actions,
  signals,
}: DefensePortfolio) {
  const order = band.kind === "generic" ? band.placement : undefined;
  const eligible = band.eligibleSignals;
  return {
    kind: band.kind,
    priority: band.priorityClass,
    ...(band.decision ? { decision: structuredClone(band.decision) } : {}),
    actions: [...actions],
    project: band.kind === "score" ? band.route.signal.parentProjectId : null,
    need: band.kind === "score" ? band.route.signal.parentNeedId : null,
    eligible: eligible.map((s) => s.defenseId),
    services: signals.map((s) => s.defenseId),
    placement: order
      ? {
          basis: order.basis,
          ranked: order.ranked.map((route) => ({
            action: route.candidate.actionId,
            value: route.stepValue,
            // A step value alone orders support, but not exact placements.
            // Funding, effect and price belong to the same service's quote.
            ...("projection" in route
              ? {
                  exact: {
                    service: route.signal.defenseId,
                    urgency: route.urgency,
                    runnerCredits:
                      route.projection.after.protection
                        .runnerCreditsRemainingOnBestAccessPath,
                  },
                }
              : {}),
          })),
          selected: order.selected.map(({ candidate }) => candidate.actionId),
        }
      : null,
  };
}

export type CorpStrategyProbe = {
  independentActions?: {
    legal: {
      actionId: string;
      type: string;
      source: string;
      target?: string;
      placement?: string;
      cost: { clicks: number; credits: number };
      completion?: ReturnType<typeof import("./corp-turn-completion").corpCompletionWindow>;
    }[];
    reviews: {
      actionId: string;
      owner: string;
      status: "existing" | "bound_alternative" | "unknown";
      reason: string;
    }[];
  };
  sites?: import("../corp/scoring-remote/scoring-remote-types").CorpRemoteSiteObservation;
  discovered?: (ReturnType<typeof observeScoreClaims>[number] & {
    selection: ScoreSelection;
  })[];
  band?: ReturnType<typeof observeDefenseBand>;
  admission?: ReturnType<
    typeof import("./corp-resource-probe").observeCorpAdmission
  >;
  resources?: import("./corp-resource-probe").CorpResourceTrace;
  binding?: {
    interruption?: {
      candidate: string;
      service: string;
      fort: string;
      credits: number;
      clicks: number;
    };
    previous: string | null;
    current: string;
    predecessor: string | null;
    node: string;
  };
  legalIce?: ReturnType<typeof observeLegalIce>;
  protection?: ReturnType<typeof observeIceClaims>;
  exclusions?: ({ actionId: string } & (
    | {
        reason: "no_install_projection";
        staging: import("./corp-defense-contracts").CorpIceStagingReview;
        remote?: {
          source: string;
          need: import("../corp/scoring-remote/scoring-remote-types").CorpRemoteProjectNeed;
          parent: "liquidity" | "executable_score" | "score" | "remote" | "none";
        };
      }
    | {
        reason:
          | "score_precedes_layer"
          | "score_precedes_capacity"
          | "stalled_funding"
          | "funded_search_first"
          | "protected_opening_first"
          | "existing_stop"
          | "other_remote_target"
          | "last_click_income";
      }
  ))[];
  central?: ReturnType<typeof observeCentralAllocation>;
  direct?: ReturnType<typeof observeScoreClaims>;
  reconciled?: ReturnType<typeof observeScoreClaims>;
  final?: ReturnType<typeof observeScoreClaims>;
  defense?: ReturnType<typeof observeIceClaims>;
  search?: ReturnType<typeof observeStrategySearch>;
};

export function observeLegalIce(input: AiDecisionInput) {
  return input.legalActions.flatMap((a) => {
    if (a.type !== "install_card" || a.payload?.placement !== "ice") return [];
    if (
      a.side !== "corp" ||
      a.expiresAtStateVersion !== input.playerView.stateVersion ||
      !a.source ||
      typeof a.payload.serverId !== "string"
    )
      throw Error("corp_strategy:stale_ice_offer");
    return [{ actionId: a.actionId, ice: a.source, fort: a.payload.serverId }];
  });
}

export function observeCentralAllocation(value: CorpCentralDefenseAllocation) {
  if (value.status === "unknown")
    return { status: value.status, reason: value.reason };
  function facts(id: "hq" | "rd") {
    if (value.status !== "known") throw Error("corp_strategy:central_binding");
    const f = value.evidence[id];
    return {
      threat: f.threat,
      ...(f.guaranteedTerminalAccess !== undefined
        ? { guaranteedTerminalAccess: f.guaranteedTerminalAccess }
        : {}),
      ice: f.installedIceCount,
      access: f.accessibleCardCount,
      multiaccess: f.isMultiaccess,
      recentRunsOrAccesses: f.recentRunOrAccessEvents,
      successfulTurns: f.recentSuccessfulAccessRunnerTurns,
      expectedAgendaLoss: {
        numerator: f.expectedAgendaLoss.numerator,
        denominator: f.expectedAgendaLoss.denominator,
      },
    };
  }
  return {
    status: value.status,
    target: value.selectedServerId,
    nearTie: [...value.canonicalNearTieCandidateServerIds],
    hq: facts("hq"),
    rd: facts("rd"),
  };
}

export function observeScoreClaims(
  projects: readonly CorpScoreProjectSignal[],
  version: number,
  pressure?: ReadonlyMap<string, CorpScorePressure>,
) {
  return projects.map((p) => {
    const cost = p.sameTurnConversionResourceCost;
    if (cost && cost.stateVersion !== version)
      throw Error("corp_offers:conversion_binding");
    const need = p.protectionNeed;
    const install = need?.agendaInstallProtection?.assessment;
    if (
      need &&
      (need.observedAtStateVersion !== version ||
        need.parentProjectId !== p.projectId ||
        need.targetServerId !== p.serverId)
    )
      throw Error("corp_strategy:score_need_binding");
    const causes =
      pressure && p.deadlinePressure
        ? (p.actionIds ?? []).flatMap((action) => {
            const cause = pressure.get(action);
            return cause?.project === p.projectId ? [{ action, ...cause }] : [];
          })
        : [];
    const basis = pressure && corpScorePriorityBasis(p);
    const setup = p.setupNeed;
    return {
      project: p.projectId,
      ...(setup ? { setup: {
        action: setup.actionId,
        need: setup.needId,
        source: setup.sourceCardInstanceId,
      } } : {}),
      ...(basis
        ? {
            urgency: {
              version,
              priority: corpScorePriorityByBasis[basis],
              basis,
              causes,
            },
          }
        : {}),
      actions: [...(p.actionIds ?? [])],
      points: p.agendaPoints,
      sameTurn: cost ? { credits: cost.credits, clicks: cost.clicks } : null,
      deadline: p.fundingMilestone?.deadline ?? null,
      pressure: p.deadlinePressure ?? null,
      fort: p.serverId ?? null,
      agenda: p.agendaInstanceId ?? null,
      phase: p.phase,
      installStatus: install?.knowledge ?? null,
      installUnknown:
        install?.knowledge === "unknown" ? install.unknownReason : null,
      advanceClicks: p.conversion?.remainingAdvancementClicks ?? null,
      scoreCredits: p.conversion?.remainingScoreCredits ?? null,
      milestone: p.fundingMilestone
        ? {
            basis: p.fundingMilestone.basis.kind,
            remaining: p.fundingMilestone.remainingGap,
            target: p.fundingMilestone.targetCredits,
          }
        : null,
      feasible: p.feasible,
      disposition: p.routeAssessment ?? null,
      closeout: p.sameTurnCloseout,
      fundingGap: p.fundingGap ?? null,
      creditsUntilNextTurn:
        p.continuationReserve?.requiredCreditsBeforeNextCorpTurn ?? null,
      protection: need
        ? {
            id: need.needId,
            credits: need.baseline.totalScoreReserveCredits,
            clicks: need.scoreReserve.hardClickReserve,
            funded: need.baseline.fundedProtection,
            knowledge: need.baseline.knowledge,
            unknown:
              need.baseline.knowledge === "unknown"
                ? need.baseline.unknownReason
                : null,
          }
        : null,
    };
  });
}

// Read only explicit current install projections. A legal target on its own
// does not certify funding, and a staged install does not certify protection.
export function observeIceClaims(
  input: AiDecisionInput,
  signals: readonly CorpDefenseSignal[],
) {
  return signals.flatMap((s) => {
    const central =
      s.kind === "generic" && (s.serverId === "hq" || s.serverId === "rd");
    const route = central
      ? s.installRoute?.projection
      : s.kind === "score_protection_install"
        ? s.projection
        : undefined;
    if (!route) return [];
    const action = input.legalActions.find(
      (a) => a.actionId === route.actionId,
    );
    if (
      !action ||
      action.side !== "corp" ||
      action.type !== "install_card" ||
      action.expiresAtStateVersion !== input.playerView.stateVersion ||
      action.timingPoint !== input.playerView.timingPoint ||
      action.source !== route.sourceCardInstanceId ||
      action.payload?.serverId !== s.serverId ||
      route.targetServerId !== s.serverId ||
      (s.kind === "generic"
        ? !s.actionIds?.includes(action.actionId)
        : s.actionId !== action.actionId)
    )
      throw Error("corp_strategy:ice_binding");
    return [
      {
        actionId: route.actionId,
        ice: route.sourceCardInstanceId,
        fort: s.serverId,
        project:
          s.kind === "score_protection_install" ? s.parentProjectId : null,
        need: s.kind === "score_protection_install" ? s.parentNeedId : null,
        purpose: central ? ("central" as const) : ("score" as const),
        installCredits: route.installCredits,
        installClicks: route.installClicks,
        rezCredits: route.selectedRezCosts.reduce((n, r) => n + r.credits, 0),
        ...(s.kind === "generic" && s.centralPair
          ? { centralPair: s.centralPair }
          : {}),
        funded: route.funded,
        preserves: route.preservesReserves,
        effect: route.effect,
        disposition:
          s.kind === "generic"
            ? s.installRoute!.disposition
            : ("protection" as const),
      },
    ];
  });
}

// Tactical owners do not appear in the reduced Score/Defense/Economy
// admission list. Keep a witness only for an exact current trigger.
function tacticalPriority(
  domain: import("./corp-tactical-plan-contracts").CorpPlanDomain | undefined,
  input: AiDecisionInput,
  h: TurnPlanningHeadCandidate,
) {
  if (!domain || !["P1", "P2", "P3"].includes(h.priorityClass)) return;
  const key = h.rootPlanDedupeKey;
  const action = h.currentBinding.actionId;
  const view = input.playerView;
  const base = {
    version: view.stateVersion,
    action,
    key,
    owner: h.rootPlanModuleId,
    priority: h.priorityClass,
  };
  switch (h.rootPlanModuleId) {
    case "corp.respond_to_virus_pressure": {
      const s = domain.virusPressure.find(
        (s) => s.pressureId === key && s.actionId === action,
      );
      if (s?.critical && s.stateVersion === base.version)
        return {
          ...base,
          reason: hasVirusDrawRescue(s) ? "virus_draw" : "virus_pressure",
        } as const;
      break;
    }
    case "corp.hand_and_agenda_management": {
      const s = domain.handManagement.find(
        (s) => s.handPlanId === key && s.actionIds.includes(action),
      );
      if (s?.phase !== "preserve_draw_horizon") break;
      const required = view.corpMandatoryGrossDrawCount;
      if (required !== undefined)
        return {
          ...base,
          reason:
            view.own.stackOrRdCount < required ? "restore_draw" : "draw_buffer",
        } as const;
      break;
    }
    case "corp.ambush_and_bluff": {
      const s = domain.ambushes.find(
        (s) => s.ambushId === key && s.actionIds.includes(action),
      );
      if (
        s?.emptyRdRecovery?.observedAtStateVersion === base.version &&
        view.own.stackOrRdCount === 0
      )
        return { ...base, reason: "empty_rd" } as const;
      if (
        s?.phase === "trigger" ||
        s?.phase === "trigger_support" ||
        s?.phase === "rez_support"
      )
        return { ...base, reason: "trigger_ambush" } as const;
      break;
    }
    case "corp.punish_campaign": {
      const matches = domain.punishCampaigns.filter(
        (s) => s.campaignId === key,
      );
      const s = matches.length === 1 ? matches[0] : undefined;
      const r = s?.routeContract;
      if (
        h.priorityClass !== "P1" ||
        s?.terminalCondition !== "runner_flatline" ||
        !s.visibleTerminalProjection ||
        r?.quoteStatus !== "complete" ||
        r.quoteStateVersion !== base.version ||
        h.executorParentPlanInstanceId !== h.rootPlanInstanceId
      )
        return;
      const execution =
        r.horizon === "execute" &&
        h.moduleId === "corp.execute_punish_sequence" &&
        r.executionNeedId === h.executorParentNeedId &&
        r.currentHeadActionId === action;
      const funding =
        r.horizon === "fund" &&
        h.moduleId === "corp.economy" &&
        r.fundingNeedId === h.executorParentNeedId &&
        r.fundingActionIds.includes(action);
      if (execution || funding)
        return {
          ...base,
          reason: "flatline",
          guarantee: s.guarantee,
          route: r.routeId,
          module: h.moduleId,
          need: execution ? r.executionNeedId : r.fundingNeedId,
        } as const;
    }
  }
}

export function observeStrategySearch(
  records: readonly {
    head: TurnPlanningHeadCandidate;
    route: { step: { stepId: string }; instance: { instanceId: string } };
  }[],
  search: TurnRemainderSearchResult,
  input: AiDecisionInput,
  domain: import("./corp-tactical-plan-contracts").CorpPlanDomain | undefined,
  offers: readonly import("./turn-remainder-search").TurnRemainderSearchOffer[],
  scoreSites:
    | ReturnType<typeof import("./corp-score-site-costs").observeScoreSiteCosts>
    | undefined,
  centralOptions?: ReadonlyMap<
    string,
    import("../corp/defense/defense-plan-module").CentralInstallOption
  >,
  fundingOrders?: ReadonlyMap<
    string,
    import("./corp-funding-orders").CorpFundingOrder
  >,
  retainedBy?: "same_step" | "support_scope",
  scoreSupport?: NonNullable<
    ReturnType<
      typeof import("./corp-score-support-comparison").compareCorpScoreSupport
    >
  >["comparison"],
  projectTrial?: ReturnType<
    typeof import("./corp-project-comparison").compareCorpProjects
  >["receipt"],
  sequence?: ReturnType<
    typeof import("./corp-project-sequence").compareCorpScoreFollowUp
  >["receipt"],
  strategicChoice?: ReturnType<
    typeof import("./corp-strategy-choice").compareCorpStrategies
  >["receipt"] & {
    origins: ReturnType<
      typeof import("./corp-strategic-offers").strategicOrigins
    >;
  },
  freeScoreOrders?: NonNullable<
    ReturnType<
      typeof import("./corp-score-support-comparison").compareFreeScoreOrders
    >
  >["orders"],
) {
  const version = input.playerView.stateVersion;
  if (!scoreSites) throw Error("corp_strategy:missing_site_comparison");
  const starts = search.lines.map((line) => line.steps[0]?.candidateId);
  const selected = search.lines.find(
    (line) => line.lineId === search.selectedLineId,
  );
  const heads = records.map(({ head: h, route }) => {
    if (h.currentBinding.stateVersion !== version || h.side !== "corp")
      throw Error("corp_strategy:stale_head");
    // The search returns its surviving lines in comparison order. Keep the
    // first line per economic candidate, even for identical legal actions.
    const line =
      h.moduleId === "corp.economy"
        ? search.lines.find((l) => l.steps[0]?.candidateId === h.candidateId)
        : undefined;
    const tactical = tacticalPriority(domain, input, h);
    return {
      candidate: h.candidateId,
      ...(tactical ? { tactical } : {}),
      ...(fundingOrders?.has(h.candidateId)
        ? { fundingOrder: fundingOrders.get(h.candidateId)! }
        : {}),
      ...(centralOptions?.has(h.candidateId)
        ? {
            centralInstall: {
              ...centralOptions.get(h.candidateId)!,
              lines: search.lines
                .filter((l) => l.steps[0]?.candidateId === h.candidateId)
                .map((l) => l.steps.map((s) => s.candidateId)),
            },
          }
        : {}),
      ...(line
        ? {
            economyLine: {
              order: search.lines.indexOf(line),
              equalPriority:
                !!selected && compareTurnLinePriorities(selected, line) === 0,
              value: line.scalarValue,
              preference: line.moduleCandidatePreferenceRank,
              credits: line.projectedFrame.ownCredits.minimum,
              clicks:
                line.projectedFrame.actionCapacityLedger.unrestricted.minimum,
              stop: line.stopReason,
              steps: line.steps.map((s) => ({
                candidate: s.candidateId,
                rootPlan: s.rootPlanInstanceId,
                type: s.invocation.semanticActionType,
                source: s.invocation.sourceCardInstanceId ?? null,
                servers: s.invocation.boundTargets.flatMap((slot) =>
                  slot.values
                    .filter((t) => t.kind === "server")
                    .map((t) => t.id),
                ),
              })),
            },
          }
        : {}),
      plan: route.instance.instanceId,
      step: route.step.stepId,
      stepFingerprint: h.stepFingerprint,
      invocation: h.invocation.invocationKey,
      module: h.moduleId,
      root: h.rootPlanModuleId ?? null,
      rootPlan: h.rootPlanInstanceId,
      rootKey: h.rootPlanDedupeKey ?? null,
      parent: h.executorParentPlanInstanceId ?? null,
      need: h.executorParentNeedId ?? null,
      priority: h.priorityClass,
      actionId: h.currentBinding.actionId,
      searched: starts.includes(h.candidateId),
      equalToWinner:
        !!selected &&
        search.lines.some(
          (line) =>
            line.steps[0]?.candidateId === h.candidateId &&
            compareTurnLinePriorities(selected, line) === 0,
        ),
    };
  });
  // A missing final line does not prove a rejected first step. Exclude
  // prunes on extensions of a prefix and copy the actual obligations.
  const comparedIds = new Set(
    heads
      .filter(
        (h) =>
          h.module === "corp.score_agenda" ||
          h.module === "corp.defend_servers",
      )
      .map((h) => h.candidate),
  );
  const exclusions = search.pruneEvents
    .filter((e) => !e.prefixLineId && comparedIds.has(e.candidateId))
    .map((e) => ({
      candidate: e.candidateId,
      reason: e.reasonCode,
      violations: [
        ...new Set(
          offers
            .filter((o) => o.head.candidateId === e.candidateId)
            .flatMap((o) => o.priorityCoverage.violatedObligationIds),
        ),
      ],
    }));
  return {
    heads,
    scoreSites,
    ...(retainedBy ? { retainedBy } : {}),
    ...(scoreSupport ? { scoreSupport } : {}),
    ...(freeScoreOrders ? { freeScoreOrders } : {}),
    ...(projectTrial ? { projectTrial } : {}),
    ...(sequence ? { sequence } : {}),
    ...(strategicChoice ? { strategicChoice } : {}),
    selected: selected?.steps[0]?.candidateId ?? null,
    exclusions,
  };
}
