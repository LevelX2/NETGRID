import { isRemoteServerId } from "@netgrid/shared";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import {
  CorpRemoteOccupancyClaim,
  CorpRemoteProjectNeed,
  CorpRemoteProjectSignal,
  type CorpRemoteSiteObservation,
  STRATEGIC_SCORE_REMOTE_PROJECT_ID,
  ScoreConsumer,
  ScoreConsumerSupportState,
} from "./scoring-remote-types";

import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

import {
  compareRemoteProtectionPaths,
  type CorpRemoteMaturityAssessment,
} from "../../runtime/corp-remote-maturity-assessment";

import type { RemoteDoctrineProfile } from "../../remote-doctrine-profile";

import { isCorpOpeningTurnSerial } from "../../runtime/corp-opening-rush";

import { planInstanceIdForProposal } from "../../plans/plan-instance";

import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";

export function buildCorpScoringRemoteProjectSignals(
  params: Readonly<{
    input: AiDecisionInput;
    previous?: ResidentPlanPortfolio;
    remoteDoctrine?: RemoteDoctrineProfile;
    alternativeSite?: string;
    earlyFort?: true;
    observeSites?: (value: CorpRemoteSiteObservation) => void;
    scoreProjects: readonly ScoreConsumer[];
    remoteOccupancyClaims?: readonly CorpRemoteOccupancyClaim[];
    assessMaturityForServer: (
      serverId: string,
      targetBand: RemoteDoctrineProfile["protectionTarget"],
    ) => CorpRemoteMaturityAssessment | undefined;
  }>,
): CorpRemoteProjectSignal[] {
  const doctrine =
    params.remoteDoctrine ??
    (params.input as AiDecisionInputWithDeckCapabilities)
      .ownRemoteDoctrineProfile;
  if (
    !doctrine ||
    (isCorpOpeningTurnSerial(params.input.playerView.turnSerial) &&
      !(params.earlyFort && doctrine.buildTiming === "prebuild"))
  ) {
    params.observeSites?.({ gate: doctrine ? "opening" : "no_doctrine" });
    return [];
  }
  const scoreConsumers = params.scoreProjects.map((project) => ({
    project,
    support: scoreConsumerSupportState(
      project,
      params.input.playerView.stateVersion,
    ),
  }));
  if (!remoteDoctrineAllowsResidentScoreRemote(doctrine, scoreConsumers)) {
    params.observeSites?.({ gate: "no_demand" });
    return [];
  }
  const supportEligibleScoreProjects = scoreConsumers
    .filter(({ support }) => support.kind !== "replan_required")
    .map(({ project }) => project);
  const previousSignal = previousRemoteSignal(params.previous);
  const claims = params.remoteOccupancyClaims ?? [];
  const reboundServerId = reboundServerAfterNewRemoteIceInstall(
    params.input,
    params.previous,
  );
  const previousServerId =
    previousSignal?.target.status === "bound"
      ? previousSignal.target.serverId
      : undefined;
  const previousAvailability =
    reboundServerId === undefined && previousServerId !== undefined
      ? targetServerAvailability(
          params.input,
          previousServerId,
          claims,
          supportEligibleScoreProjects,
        )
      : "unavailable";
  const retainedServerId =
    reboundServerId ??
    (previousAvailability === "unavailable" ? undefined : previousServerId);
  const scoreSites = scoreConsumers.flatMap(({ project, support }) => {
    const { serverId, agendaInstanceId } = project;
    if (
      !serverId ||
      !agendaInstanceId ||
      !isRemoteServerId(serverId) ||
      support.kind === "replan_required" ||
      !params.input.playerView.servers.some((s) => s.id === serverId) ||
      claims.some((c) => c.serverId === serverId && c.owner !== "score")
    )
      return [];
    return [
      {
        project: project.projectId,
        agenda: agendaInstanceId,
        server: serverId,
        version: params.input.playerView.stateVersion,
        support,
      },
    ];
  });
  const scoreLeaseServerId = supportEligibleScoreProjects
    .map((project) => project.serverId)
    .filter(
      (serverId): serverId is string =>
        serverId !== undefined &&
        serverId !== "new_remote" &&
        params.input.playerView.servers.some(
          (server) => server.id === serverId && isRemoteServerId(serverId),
        ),
    )
    .sort()[0];
  const maturityByServer = new Map<string, CorpRemoteMaturityAssessment>();
  const maturityFor = (serverId: string): CorpRemoteMaturityAssessment => {
    const cached = maturityByServer.get(serverId);
    if (cached) return cached;
    const maturity = params.assessMaturityForServer(
      serverId,
      doctrine.protectionTarget,
    ) ?? {
      knowledge: "unknown",
      observedAtStateVersion: params.input.playerView.stateVersion,
      unknownReasons: ["target_path_quote_missing"],
    };
    maturityByServer.set(serverId, maturity);
    return maturity;
  };
  // A new comparison can reconsider an idle site, never a lease,
  // unresolved placement, or the fort just created by the previous ICE.
  const site = params.alternativeSite;
  if (
    site !== undefined &&
    (reboundServerId ||
      scoreLeaseServerId ||
      previousAvailability === "unknown" ||
      (site !== "new_remote" &&
        targetServerAvailability(
          params.input,
          site,
          claims,
          supportEligibleScoreProjects,
        ) !== "available"))
  )
    return [];
  const targetServerId =
    site ??
    retainedServerId ??
    scoreLeaseServerId ??
    preferredReusableRemote(
      params.input,
      claims,
      supportEligibleScoreProjects,
      maturityFor,
    ) ??
    "new_remote";
  const targetStatus = targetServerId === "new_remote" ? "unbound" : "bound";
  const bindingChanged =
    previousSignal !== undefined &&
    (previousSignal.target.status !== targetStatus ||
      previousSignal.serverId !== targetServerId);
  const targetBindingRevision =
    (previousSignal?.target.targetBindingRevision ?? 0) +
    (bindingChanged ? 1 : 0);
  const placementUnknown = previousAvailability === "unknown";
  const maturity: CorpRemoteMaturityAssessment = placementUnknown
    ? {
        knowledge: "unknown",
        observedAtStateVersion: params.input.playerView.stateVersion,
        unknownReasons: ["agenda_root_placement_quote_missing_or_invalid"],
      }
    : maturityFor(targetServerId);
  const leasedConsumer = scoreConsumers.find(
    ({ project, support }) =>
      support.kind !== "replan_required" &&
      targetServerId !== "new_remote" &&
      project.serverId === targetServerId &&
      (project.agendaInstanceId !== undefined ||
        project.protectionNeed !== undefined),
  );
  const leased = leasedConsumer !== undefined;
  const scoreLeaseId = leasedConsumer
    ? scoreLeaseIdentity(
        leasedConsumer.project,
        leasedConsumer.support,
        targetServerId,
        targetBindingRevision,
      )
    : undefined;
  const phase = leased
    ? "leased_to_score_project"
    : maturity.knowledge === "unknown"
      ? "assessment_unknown"
      : maturity.fundedTargetReached
        ? "payload_ready"
        : maturity.rezSearchIncomplete
          ? "assessment_unknown"
          : maturity.stagedTargetReached
            ? "fund_rez_path"
            : "harden_to_protection_target";
  const cadence = remoteCadence(
    params.input,
    params.previous,
    previousSignal,
    doctrine.investmentBudget.backgroundActionsPerTurn,
  );
  const need = cadence.open
    ? remoteNeed({
        phase,
        serverId: targetServerId,
        targetBindingRevision,
        observedAtStateVersion: params.input.playerView.stateVersion,
        maturity,
        ...(leasedConsumer ? { consumerSupport: leasedConsumer.support } : {}),
      })
    : undefined;
  const feasible = need !== undefined;
  // Inspect the same placement and maturity facts for alternatives skipped
  // by the short circuit. No extra assessment in live play.
  if (params.observeSites) {
    const remotes = params.input.playerView.servers.filter((s) =>
      isRemoteServerId(s.id),
    );
    params.observeSites({
      gate: "open",
      target: targetServerId,
      lease: leasedConsumer?.project.projectId ?? null,
      need: need?.needId ?? null,
      policy: retainedServerId
        ? "retained"
        : scoreLeaseServerId
          ? "lease"
          : targetServerId === "new_remote"
            ? "new"
            : "reuse",
      cadenceOpen: cadence.open,
      band: doctrine.protectionTarget,
      sites: [...remotes.map((s) => s.id), "new_remote"].map((server) => {
        const leaseProjects = supportEligibleScoreProjects
          .filter((p) => p.serverId === server && server !== "new_remote")
          .map((p) => p.projectId);
        const placement =
          server === "new_remote"
            ? "new"
            : leaseProjects.length
              ? "lease"
              : claims.some((c) => c.serverId === server)
                ? "occupied"
                : targetServerAvailability(
                      params.input,
                      server,
                      claims,
                      supportEligibleScoreProjects,
                    ) === "available"
                  ? "reusable"
                  : "uncertified";
        return {
          server,
          leaseProjects,
          retained: server === retainedServerId,
          placement,
          maturity:
            server === targetServerId
              ? maturity
              : placement === "occupied" || placement === "uncertified"
                ? null
                : maturityFor(server),
        };
      }),
    });
  }
  return [
    {
      projectId: STRATEGIC_SCORE_REMOTE_PROJECT_ID,
      purpose: "scoring_remote",
      purposes: [...doctrine.purposes],
      target: {
        status: targetStatus,
        serverId: targetServerId,
        targetBindingRevision,
      },
      serverId: targetServerId,
      protectionTarget: doctrine.protectionTarget,
      buildTiming: doctrine.buildTiming,
      targetRecoveryTurns: doctrine.investmentBudget.targetRecoveryTurns,
      phase,
      maturity,
      ...(need ? { need } : {}),
      ...(leasedConsumer ? { consumerSupport: leasedConsumer.support } : {}),
      ...(scoreLeaseId ? { scoreLeaseId } : {}),
      ...(scoreSites.length ? { scoreSites } : {}),
      cadence,
      feasible,
      value: remoteOptionsValue(doctrine!, phase, targetServerId),
      evidenceCode:
        phase === "harden_to_protection_target"
          ? `remote_protection_below_target:${targetServerId}`
          : phase === "fund_rez_path"
            ? `remote_staged_path_requires_funding:${targetServerId}`
            : phase === "payload_ready"
              ? `remote_payload_ready:${targetServerId}`
              : phase === "leased_to_score_project"
                ? `remote_leased_to_score_project:${targetServerId}`
                : `remote_protection_assessment_unknown:${targetServerId}`,
    },
  ];
}

function remoteDoctrineAllowsResidentScoreRemote(
  doctrine: RemoteDoctrineProfile,
  scoreConsumers: readonly { support: ScoreConsumerSupportState }[],
): boolean {
  if (
    doctrine.source.plannerEffect !== "plan_portfolio" ||
    doctrine.dependency === "none" ||
    doctrine.protectionTarget === "none" ||
    doctrine.investmentBudget.backgroundActionsPerTurn <= 0 ||
    !doctrine.purposes.some(
      (purpose) => purpose === "scoreline" || purpose === "mixed",
    )
  ) {
    return false;
  }
  if (doctrine.buildTiming === "prebuild") return true;
  if (doctrine.buildTiming === "payload_first")
    return scoreConsumers.some(
      ({ support }) => support.kind !== "replan_required",
    );
  return scoreConsumers.some(
    ({ support }) =>
      support.kind === "awaiting_remote_protection" ||
      support.kind === "awaiting_funding",
  );
}

export function scoreConsumerSupportState(
  project: ScoreConsumer,
  observedAtStateVersion?: number,
): ScoreConsumerSupportState {
  if (project.feasible === true) return { kind: "executable" };
  const { protectionNeed } = project;
  if (
    project.agendaInstanceId &&
    project.serverId &&
    project.serverId !== "new_remote" &&
    protectionNeed?.parentProjectId === project.projectId &&
    protectionNeed.needId.length > 0 &&
    protectionNeed.targetServerId === project.serverId &&
    (observedAtStateVersion === undefined ||
      protectionNeed.observedAtStateVersion === observedAtStateVersion)
  ) {
    return {
      kind: "awaiting_remote_protection",
      agendaInstanceId: project.agendaInstanceId,
      targetServerId: project.serverId,
      protectionNeedId: protectionNeed.needId,
    };
  }
  if (
    Number.isSafeInteger(project.fundingGap) &&
    (project.fundingGap ?? 0) > 0 &&
    Number.isSafeInteger(project.fundingMilestone?.targetCredits) &&
    (project.fundingMilestone?.targetCredits ?? 0) > 0
  ) {
    return {
      kind: "awaiting_funding",
      parentNeedId: `score-support:${project.projectId}`,
      targetCredits: project.fundingMilestone!.targetCredits!,
    };
  }
  return {
    kind: "replan_required",
    reasonCode: "score_consumer_has_no_executable_or_supportable_step",
  };
}

function scoreLeaseIdentity(
  project: ScoreConsumer,
  support: ScoreConsumerSupportState,
  targetServerId: string,
  targetBindingRevision: number,
): string | undefined {
  if (!project.agendaInstanceId) return undefined;
  const requirement =
    support.kind === "awaiting_remote_protection"
      ? support.protectionNeedId
      : support.kind === "awaiting_funding"
        ? support.parentNeedId
        : support.kind;
  return [
    "score-remote-lease",
    project.agendaInstanceId,
    targetServerId,
    targetBindingRevision,
    requirement,
  ].join(":");
}

function remoteNeed(
  params: Readonly<{
    phase: CorpRemoteProjectSignal["phase"];
    serverId: string;
    targetBindingRevision: number;
    observedAtStateVersion: number;
    maturity: CorpRemoteMaturityAssessment;
    consumerSupport?: ScoreConsumerSupportState;
  }>,
): CorpRemoteProjectNeed | undefined {
  const prefix = `remote-hardening:${STRATEGIC_SCORE_REMOTE_PROJECT_ID}:${params.targetBindingRevision}`;
  if (
    params.phase === "harden_to_protection_target" ||
    (params.phase === "leased_to_score_project" &&
      params.consumerSupport?.kind === "awaiting_remote_protection")
  ) {
    return {
      needId: prefix,
      parentProjectId: STRATEGIC_SCORE_REMOTE_PROJECT_ID,
      targetServerId: params.serverId,
      observedAtStateVersion: params.observedAtStateVersion,
      capability: "improve_remote_protection_path",
      minimum: 1,
    };
  }
  if (
    params.phase === "fund_rez_path" &&
    params.maturity.knowledge === "known"
  ) {
    const minimum = params.maturity.minimumRezFundingGap;
    if (minimum === undefined || minimum <= 0) return undefined;
    return {
      needId: `${prefix}:funding`,
      parentProjectId: STRATEGIC_SCORE_REMOTE_PROJECT_ID,
      targetServerId: params.serverId,
      observedAtStateVersion: params.observedAtStateVersion,
      capability: "credits",
      minimum,
    };
  }
  return undefined;
}

function preferredReusableRemote(
  input: AiDecisionInput,
  claims: readonly CorpRemoteOccupancyClaim[],
  scoreProjects: readonly Readonly<{ serverId?: string }>[],
  maturityFor: (serverId: string) => CorpRemoteMaturityAssessment,
): string | undefined {
  const claimed = new Set(claims.map((claim) => claim.serverId));
  const scoreTargets = new Set(
    scoreProjects.flatMap((project) =>
      project.serverId && project.serverId !== "new_remote"
        ? [project.serverId]
        : [],
    ),
  );
  const servers = input.playerView.servers.filter(
    (server) =>
      isRemoteServerId(server.id) &&
      remoteHasEngineCertifiedVisibleAgendaTarget(input, server.id) &&
      !claimed.has(server.id) &&
      !scoreTargets.has(server.id),
  );
  const ranked = servers.map((server) => ({
    server,
    maturity: maturityFor(server.id),
  }));
  return ranked.sort((left, right) => {
    const a = left.maturity;
    const b = right.maturity;
    if (a.knowledge === "known" && b.knowledge === "known") {
      const comparison =
        Number(b.fundedTargetReached) - Number(a.fundedTargetReached) ||
        compareRemoteProtectionPaths(a.fundedPath, b.fundedPath) ||
        Number(b.stagedTargetReached) - Number(a.stagedTargetReached) ||
        Number(b.minimumRezFundingGap !== undefined) -
          Number(a.minimumRezFundingGap !== undefined) ||
        (a.minimumRezFundingGap !== undefined &&
        b.minimumRezFundingGap !== undefined
          ? a.minimumRezFundingGap - b.minimumRezFundingGap
          : 0) ||
        compareRemoteProtectionPaths(a.stagedPath, b.stagedPath);
      if (comparison) return comparison;
    } else if (a.knowledge !== b.knowledge) {
      return a.knowledge === "known" ? -1 : 1;
    }
    return (
      right.server.ice.length - left.server.ice.length ||
      left.server.id.localeCompare(right.server.id)
    );
  })[0]?.server.id;
}

function targetServerAvailability(
  input: AiDecisionInput,
  serverId: string,
  claims: readonly CorpRemoteOccupancyClaim[],
  scoreProjects: readonly Readonly<{ serverId?: string }>[],
): "available" | "unavailable" | "unknown" {
  const server = input.playerView.servers.find(
    (entry) => entry.id === serverId,
  );
  if (!server || !isRemoteServerId(server.id)) return "unavailable";
  if (scoreProjects.some((project) => project.serverId === serverId))
    return "available";
  if (claims.some((claim) => claim.serverId === serverId)) return "unavailable";

  const placement = server.corpAgendaRootPlacement;
  if (
    placement?.serverId === serverId &&
    placement.stateVersion === input.playerView.stateVersion &&
    typeof placement.canReceiveAgenda === "boolean"
  ) {
    return placement.canReceiveAgenda ? "available" : "unavailable";
  }

  return remoteHasEngineCertifiedVisibleAgendaTarget(input, serverId)
    ? "available"
    : "unknown";
}

function remoteHasEngineCertifiedVisibleAgendaTarget(
  input: AiDecisionInput,
  serverId: string,
): boolean {
  const agendaIds = new Set(visibleAgendaInstanceIds(input));
  if (agendaIds.size === 0) return false;
  return input.legalActions.some(
    (action) =>
      action.side === "corp" &&
      action.type === "install_card" &&
      action.expiresAtStateVersion === input.playerView.stateVersion &&
      typeof action.source === "string" &&
      agendaIds.has(action.source) &&
      action.payload?.placement === "root" &&
      action.payload.serverId === serverId,
  );
}

function visibleAgendaInstanceIds(input: AiDecisionInput): string[] {
  return input.playerView.own.gripOrHq.flatMap((card) =>
    card.known && card.type === "agenda" ? [card.instanceId] : [],
  );
}

function reboundServerAfterNewRemoteIceInstall(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
): string | undefined {
  const receipt = appliedRemoteSupportReceipt(input, previous);
  if (
    !receipt ||
    receipt.lease.actionType !== "install_card" ||
    receipt.provider.moduleId !== "corp.defend_servers" ||
    receipt.event.publicPayload?.installPlacement !== "ice"
  )
    return undefined;
  const { provider } = receipt;
  const state = provider.moduleState as {
    kind?: unknown;
    signals?: Array<{
      actionIds?: string[];
      actionId?: string;
      serverId?: string;
      sourceCardInstanceId?: string;
      parentKind?: string;
    }>;
  };
  const signal = state.signals?.find(
    (entry) =>
      (entry.actionIds?.includes(receipt.lease.currentBinding.actionId) ||
        entry.actionId === receipt.lease.currentBinding.actionId) &&
      entry.serverId === "new_remote" &&
      entry.parentKind === "remote",
  );
  if (
    !signal?.sourceCardInstanceId ||
    signal.sourceCardInstanceId !== receipt.node.invocation.sourceCardInstanceId
  )
    return undefined;
  return input.playerView.servers.find(
    (server) =>
      isRemoteServerId(server.id) &&
      server.id === receipt.event.publicPayload?.serverId &&
      server.ice.some(
        (ice: VisibleCard) => ice.instanceId === signal.sourceCardInstanceId,
      ),
  )?.id;
}

function remoteCadence(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
  previousSignal: CorpRemoteProjectSignal | undefined,
  maximumActions: number,
): CorpRemoteProjectSignal["cadence"] {
  const turnKey = `corp:${input.playerView.turnSerial ?? input.actionNumber}`;
  let actionsUsed =
    previousSignal?.cadence.turnKey === turnKey
      ? previousSignal.cadence.actionsUsed
      : 0;
  const receipt = appliedRemoteSupportReceipt(input, previous);
  if (
    receipt &&
    (receipt.lease.actionType !== "install_card" ||
      receipt.event.publicPayload?.installPlacement !== "ice" ||
      input.playerView.servers.some(
        (server) =>
          server.id === receipt.event.publicPayload?.serverId &&
          server.ice.some(
            (ice) =>
              ice.instanceId === receipt.node.invocation.sourceCardInstanceId,
          ),
      ))
  ) {
    actionsUsed += 1;
  }
  return {
    turnKey,
    maximumActions,
    actionsUsed,
    open: actionsUsed < maximumActions,
  };
}

function appliedRemoteSupportReceipt(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
) {
  const lease = previous?.turnPlanExecutionLease;
  const commitment = previous?.turnPlanCommitment;
  const phase = commitment?.phases[commitment.cursor.phaseIndex];
  const node = phase?.nodes[commitment!.cursor.nodeIndex];
  const provider = previous?.instances.find(
    (instance) => instance.instanceId === previous.executorInstanceId,
  );
  const rootId = planInstanceIdForProposal({
    moduleId: "corp.establish_scoring_remote",
    dedupeKey: STRATEGIC_SCORE_REMOTE_PROJECT_ID,
  });
  if (
    !previous ||
    !lease ||
    !commitment ||
    !phase ||
    !node ||
    !provider ||
    previous.side !== "corp" ||
    input.side !== "corp" ||
    provider.parentInstanceId !== rootId ||
    phase.root.planInstanceId !== rootId ||
    lease.commitmentId !== commitment.commitmentId ||
    lease.sourcePlanId !== commitment.sourcePlanId ||
    lease.phaseId !== phase.phaseId ||
    lease.nodeId !== node.nodeId ||
    lease.routeKey !== node.invocation.routeKey ||
    lease.currentBinding.stateVersion !== previous.stateVersion ||
    lease.stateIdentity.stateVersion !== previous.stateVersion ||
    previous.stateVersion + 1 !== input.playerView.stateVersion
  )
    return undefined;
  const event = input.eventTail?.find(
    (event) =>
      event.stateVersionBefore === previous.stateVersion &&
      event.stateVersionAfter === input.playerView.stateVersion &&
      event.publicPayload?.actor === "corp" &&
      event.publicPayload.actionType === lease.actionType,
  );
  return event ? { lease, node, provider, event } : undefined;
}

function previousRemoteSignal(
  previous: ResidentPlanPortfolio | undefined,
): CorpRemoteProjectSignal | undefined {
  const instance = previous?.instances.find(
    (entry) =>
      entry.moduleId === "corp.establish_scoring_remote" &&
      entry.dedupeKey === STRATEGIC_SCORE_REMOTE_PROJECT_ID,
  );
  const state = instance?.moduleState as
    | { kind?: unknown; signal?: CorpRemoteProjectSignal }
    | undefined;
  return state?.kind === "remote" ? state.signal : undefined;
}

function remoteOptionsValue(
  doctrine: RemoteDoctrineProfile,
  phase: CorpRemoteProjectSignal["phase"],
  serverId: string,
): number {
  const dependencyValue =
    doctrine.dependency === "primary"
      ? 16
      : doctrine.dependency === "supporting"
        ? 10
        : 5;
  const reuseValue = serverId === "new_remote" ? 2 : 8;
  const phaseValue =
    phase === "payload_ready"
      ? 6
      : phase === "leased_to_score_project"
        ? 0
        : phase === "assessment_unknown"
          ? 0
          : 4;
  return dependencyValue + reuseValue + phaseValue;
}
