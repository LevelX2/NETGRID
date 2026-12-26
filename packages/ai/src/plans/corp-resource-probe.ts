import type { AiDecisionInput } from "@netgrid/shared";
import { observeDefenseScoreCosts } from "./corp-defense-score-costs";
import {
  observeIncome,
  observeOfferSteps,
  type FundingSources,
} from "./corp-offer-facts";
import type { CorpAllocationOffers } from "../corp/defense/corp-allocation-offers";
import type { PlanInstance } from "./plan-kernel-types";
import type { PlanActionDisposition } from "./plan-early-end-turn";
import type { CorpGlobalDefenseInstallRouteAssessment } from "../corp/defense/corp-defense-domain-signals";
import type {
  CampaignCheck,
  IncomeRefusal,
} from "../corp/economy/campaign-review";
import type { CorpEconomyNeedSignal } from "../corp/economy/economy-types";
import type { CorpFundedIceInstallRouteProjection } from "../runtime/corp-funded-score-protection";
import type { CorpDefenseSignal } from "./corp-defense-contracts";
import type { CorpScorePressure } from "../corp/score/score-agenda-window-comparison";
import { corpGenericDefensePriorityClass } from "./corp-defense-funding-contract";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";

// The observer copies results of the real scans. It never requests another
// projection, supplies an offer, or reconstructs a cost from later play.
function protectionBudget(p: CorpFundedIceInstallRouteProjection) {
  if (p.knowledge === "unknown")
    return {
      knowledge: p.knowledge,
      reason: p.unknownReason,
      quoteFailure: p.quoteFailure ?? null,
    };
  return {
    knowledge: p.knowledge,
    effect: p.effect,
    accessAfter: { ...p.after.protection.runnerAccessSuccessProbability },
    funded: p.funded,
    installCredits: p.installCredits,
    installClicks: p.installClicks,
    rezCredits: p.selectedRezCosts.reduce(
      (total, row) => total + row.credits,
      0,
    ),
    preservesCredits: p.preservesScoreCreditReserve,
    preservesClicks: p.preservesHardClickReserve,
    creditsLeft: p.creditsAfterDefense,
    clicksLeft: p.clicksAfterDefense,
    creditGap: p.after.minimumAdditionalCreditsToSatisfy ?? null,
    clickGap: p.after.minimumAdditionalClicksToSatisfy ?? null,
  };
}

function installationResult(a: CorpGlobalDefenseInstallRouteAssessment) {
  if (a.knowledge === "unknown" || a.disposition === "effect_missing")
    return {
      status: a.knowledge === "unknown" ? ("unknown" as const) : a.disposition,
      reason: a.evidenceCode,
      ...(a.knowledge === "unknown" && a.quoteFailure
        ? { quoteFailure: a.quoteFailure }
        : {}),
    };
  return {
    status: a.disposition,
    progress: a.progressKind,
    rezGap: a.rezFundingGap,
    budget: protectionBudget(a.projection),
  };
}

export function fundingClaims(needs: readonly CorpEconomyNeedSignal[]) {
  return needs.flatMap((n) => {
    if (n.kind !== "parent_funding" && n.kind !== "reserve") return [];
    const r = n.fundingRouteAssessment;
    const parent = n.kind === "parent_funding" ? n : undefined;
    return [
      {
        id: n.needId,
        parent: parent?.parentPlanInstanceId ?? null,
        owner: parent?.parentPlanModuleId ?? null,
        need: parent?.parentNeedId ?? null,
        kind: n.kind,
        gap: n.gap,
        actions: [...n.actionIds],
        basis: parent?.scoreFundingMilestone?.basis.kind ?? null,
        target:
          n.kind === "reserve"
            ? n.targetCredits
            : (n.scoreFundingMilestone?.targetCredits ??
              n.incrementalDefenseReserve?.targetCredits ??
              null),
        restricted: !!parent?.restrictedCreditFunding,
        status: r?.status ?? null,
        missedDeadline:
          r?.evidence.includes(
            "corp_score_funding_hard_deadline_unreachable",
          ) === true,
        head: r?.headActionId ?? null,
        progress: r?.fundingProgress ? { ...r.fundingProgress } : null,
      },
    ];
  });
}

export function supportClaims(signals: readonly CorpDefenseSignal[]) {
  return signals.flatMap((s) =>
    s.kind === "generic"
      ? []
      : [
          {
            project: s.parentProjectId,
            need: s.parentNeedId,
            actionId: s.actionId,
            fort: s.serverId,
            kind: s.kind,
            priority: s.delegatedPriorityClass,
          },
        ],
  );
}

type Route = ReturnType<typeof protectionBudget>;
type Project = CorpScoreProjectSignal;
type Funding = ReturnType<typeof fundingClaims>;
export function serviceClaims(signals: readonly CorpDefenseSignal[]) {
  return signals.map((s) => ({
    id: s.defenseId,
    fort: s.serverId,
    kind: s.kind,
    phase: s.phase,
    ...(s.kind === "generic"
      ? {
          urgency: {
            priority: corpGenericDefensePriorityClass([s]),
            pressure: s.centralPressure ?? null,
            terminal: !!s.blocksCurrentTerminalSteal,
            urgent: s.urgent,
            horizon: s.handArchiveDrawHorizon
              ? { ...s.handArchiveDrawHorizon }
              : null,
            ...(s.iceInstallCostSupportActionId
              ? {
                  preparation: {
                    install: s.iceInstallCostSupportActionId,
                    ice: s.followupIceInstanceId,
                  },
                }
              : {}),
            support: !!s.immediateInstallSupport && s.parentKind !== "remote",
            tax:
              s.installRoute?.progressKind ===
              "scoreline_central_tax_allocation",
          },
        }
      : {}),
    project: s.parentProjectId ?? null,
    need: s.parentNeedId ?? null,
    actions: s.kind === "generic" ? [...(s.actionIds ?? [])] : [s.actionId],
    budget:
      s.kind === "generic" && s.installRoute
        ? protectionBudget(s.installRoute.projection)
        : null,
    gap: s.kind === "generic" ? (s.rezReserveNeed?.fundingGap ?? null) : null,
  }));
}
export type CorpResourceTrace = {
  services: ReturnType<typeof serviceClaims>;
  steps: ReturnType<typeof observeOfferSteps>;
  campaigns: CampaignCheck[];
  refusals: IncomeRefusal[];
  payment: {
    version: number;
    free: number;
    restricted: number;
    due: number;
  } | null;
  income: ReturnType<typeof observeIncome>;
  admittedIncome: ReturnType<typeof observeIncome>;
  initialCenters: CorpResourceTrace["installations"];
  scoreDefense: ReturnType<typeof observeDefenseScoreCosts>;
  allocation: CorpAllocationOffers;
  installations: Array<{
    actionId: string;
    fort: string;
    source: string;
    version: number;
    assessment: ReturnType<typeof installationResult>;
  }>;
  scans: Array<{
    project: string;
    need: string;
    routes: { actionId: string; budget: Route }[];
    selection:
      | "earlier_protection_request"
      | "resident_project"
      | "direct_install_only"
      | "examined";
    status: string;
    gap: number | null;
  }>;
  selected: ReturnType<typeof supportClaims>;
  finalSupport: ReturnType<typeof supportClaims>;
  offers: Funding;
  assessed: Funding;
  finalFunding: Funding;
};

export function observeCorpResources(
  input: AiDecisionInput,
  candidates: Parameters<typeof observeOfferSteps>[1],
) {
  const steps = observeOfferSteps(input, candidates);
  let examined = 0;
  const initialCenters: CorpResourceTrace["installations"] = [];
  const scoreDefense: CorpResourceTrace["scoreDefense"] = [];
  const campaigns: CampaignCheck[] = [];
  const refusals: IncomeRefusal[] = [];
  let payment: CorpResourceTrace["payment"] = null;
  let income: ReturnType<typeof observeIncome> | undefined;
  let fundingSources: FundingSources | undefined;
  const installations: CorpResourceTrace["installations"] = [],
    scans: CorpResourceTrace["scans"] = [];
  let allocation: CorpAllocationOffers | undefined;
  let offers: Funding | undefined,
    assessed: Funding | undefined,
    selected: CorpResourceTrace["selected"] | undefined;
  const pending = new Map<
    Project,
    CorpResourceTrace["scans"][number]["routes"]
  >();
  function verify(actionId: string, fort: string | undefined) {
    const a = input.legalActions.find((a) => a.actionId === actionId);
    if (
      !a ||
      a.side !== "corp" ||
      a.type !== "install_card" ||
      a.payload?.placement !== "ice" ||
      a.payload.serverId !== fort ||
      a.expiresAtStateVersion !== input.playerView.stateVersion ||
      a.timingPoint !== input.playerView.timingPoint
    )
      throw Error("corp_strategy:resource_binding");
    return a;
  }
  return {
    pressure: new Map<string, CorpScorePressure>(),
    campaigns,
    refusals,
    initialCenter(
      actionId: string,
      fort: string,
      assessment: CorpGlobalDefenseInstallRouteAssessment,
      projects: readonly Project[],
    ) {
      const install = verify(actionId, fort);
      scoreDefense.push(
        ...observeDefenseScoreCosts(input, projects, install, assessment),
      );
      initialCenters.push({
        actionId,
        fort,
        source: install.source,
        version: install.expiresAtStateVersion,
        assessment: installationResult(assessment),
      });
    },
    beforeSelection(offers: CorpAllocationOffers) {
      if (
        allocation ||
        selected ||
        offers.version !== input.playerView.stateVersion
      )
        throw Error("corp_allocation:observation_order");
      allocation = offers;
    },
    installation(
      actionId: string,
      fort: string,
      assessment: CorpGlobalDefenseInstallRouteAssessment,
    ) {
      const action = verify(actionId, fort);
      installations.push({
        actionId,
        fort,
        source: action.source,
        version: action.expiresAtStateVersion,
        assessment: installationResult(assessment),
      });
    },
    route(project: Project, p: CorpFundedIceInstallRouteProjection) {
      verify(p.actionId, project.serverId);
      const routes = pending.get(project) ?? [];
      routes.push({ actionId: p.actionId, budget: protectionBudget(p) });
      pending.set(project, routes);
    },
    scan(project: Project, status: string, gap: number | undefined) {
      if (
        !project.protectionNeed ||
        project.protectionNeed.observedAtStateVersion !==
          input.playerView.stateVersion
      )
        throw Error("corp_strategy:resource_project");
      scans.push({
        project: project.projectId,
        need: project.protectionNeed.needId,
        selection: "earlier_protection_request",
        routes: pending.get(project) ?? [],
        status,
        gap: gap ?? null,
      });
      pending.delete(project);
    },
    examine(
      project: Project,
      selection: Exclude<
        CorpResourceTrace["scans"][number]["selection"],
        "earlier_protection_request"
      >,
    ) {
      const current = scans[examined++];
      if (
        !current ||
        current.project !== project.projectId ||
        current.need !== project.protectionNeed?.needId
      )
        throw Error("corp_offers:scan_order");
      current.selection = selection;
    },
    select(signals: readonly CorpDefenseSignal[]) {
      selected = supportClaims(signals);
      if (
        examined < scans.length &&
        !selected.some((s) => s.kind !== "score_protection_terminal_install")
      )
        throw Error("corp_offers:unexplained_scan_cut");
    },
    funding(
      before: readonly CorpEconomyNeedSignal[],
      after: readonly CorpEconomyNeedSignal[],
      sources: FundingSources,
      balance: CorpResourceTrace["payment"],
    ) {
      payment = balance;
      offers = fundingClaims(before);
      fundingSources = sources;
      income = observeIncome(before, sources);
      assessed = fundingClaims(after);
    },
    finish(
      defense: readonly CorpDefenseSignal[],
      economy: readonly CorpEconomyNeedSignal[],
    ): CorpResourceTrace {
      if (
        pending.size ||
        !offers ||
        !assessed ||
        !selected ||
        !allocation ||
        !income ||
        !fundingSources
      )
        throw Error("corp_strategy:resource_phases");
      return {
        steps,
        initialCenters,
        scoreDefense,
        campaigns,
        refusals,
        payment,
        income,
        admittedIncome: observeIncome(economy, fundingSources),
        services: serviceClaims(defense),
        allocation,
        installations,
        scans,
        selected,
        offers,
        assessed,
        finalSupport: supportClaims(defense),
        finalFunding: fundingClaims(economy),
      };
    },
  };
}
export type CorpResourceObserver = ReturnType<typeof observeCorpResources>;

// Keep separate identities even when two parents need the same gain-credit
// action. A route added by a specialized planner is not a scheduler route.
export function observeCorpAdmission(
  instances: readonly PlanInstance[],
  dispositions: readonly PlanActionDisposition[],
  enumerated: readonly {
    instance: PlanInstance;
    candidate: { actionId: string };
  }[],
  routes: readonly {
    instance: PlanInstance;
    candidate: { actionId: string };
  }[],
  raw: readonly {
    route: { instance: PlanInstance };
    head: { currentBinding: { actionId: string } };
  }[],
  allModules = false,
) {
  const relevant = (owner: string) =>
    allModules ||
    [
      "corp.score_agenda",
      "corp.economy",
      "corp.defend_servers",
      "corp.establish_scoring_remote",
    ].includes(owner);
  return {
    excluded: dispositions
      .filter((d) => relevant(d.ownerModuleId))
      .map((d) => ({
        actionId: d.actionId,
        owner: d.ownerModuleId,
        status: d.disposition,
        reason: d.evidenceCode,
      })),
    plans: instances
      .filter((i) => relevant(i.moduleId))
      .map((i) => ({
        module: i.moduleId,
        plan: i.instanceId,
        key: i.dedupeKey,
        parent: i.parentInstanceId ?? null,
        need: i.parentNeedId ?? null,
        viability: i.viability,
        state: i.executionState,
        blockers: i.blockers.map((b) => b.code),
        enumerated: enumerated
          .filter((r) => r.instance.instanceId === i.instanceId)
          .map((r) => r.candidate.actionId),
        specialized: routes
          .filter((r) => r.instance.instanceId === i.instanceId)
          .map((r) => r.candidate.actionId),
        heads: raw
          .filter((r) => r.route.instance.instanceId === i.instanceId)
          .map((r) => r.head.currentBinding.actionId),
      })),
  };
}
