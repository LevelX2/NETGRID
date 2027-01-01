import { isRemoteServerId } from "@netgrid/shared";
import type { AiDecisionInput } from "@netgrid/shared";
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
import { remoteCapacity } from "./scoring-remote-sites";
import { visibleAgendaInstallations } from "../../runtime/visible-agenda-facts";

import { planInstanceIdForProposal } from "../../plans/plan-instance";

import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";

type ScoreSite = NonNullable<CorpRemoteProjectSignal["scoreSites"]>[number];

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
  const previousSignal = previousRemoteSignal(params.previous);
  const claims = params.remoteOccupancyClaims ?? [];
  const scoreSites: ScoreSite[] = scoreConsumers.flatMap(
    ({ project, support }) => {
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
    },
  );
  const receipt = appliedRemoteSupportReceipt(params.input, params.previous);
  const reboundServerId = reboundServerAfterNewRemoteIceInstall(receipt);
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
          scoreSites,
        )
      : "unavailable";
  const retainedServerId =
    reboundServerId ??
    (previousAvailability === "unavailable" ? undefined : previousServerId);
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
  const selection = selectScoreSite(
    scoreSites,
    retainedServerId,
    previousSignal,
    params.input,
    maturityFor,
  );
  const scoreLeaseServerId = selection?.server;
  const leasedConsumer = selection?.consumer;
  // A new comparison can reconsider an idle site, never a lease,
  // unresolved placement, or the fort just created by the previous ICE.
  const site = params.alternativeSite;
  if (
    site !== undefined &&
    (reboundServerId ||
      scoreSites.length ||
      previousAvailability === "unknown" ||
      (site !== "new_remote" &&
        targetServerAvailability(params.input, site, claims, scoreSites) !==
          "available"))
  )
    return [];
  const targetServerId =
    site ??
    retainedServerId ??
    scoreLeaseServerId ??
    preferredReusableRemote(params.input, claims, maturityFor) ??
    "new_remote";
  const targetStatus =
    targetServerId === "new_remote" ||
    selection?.competing?.some((s) => s.server !== targetServerId)
      ? "unbound"
      : "bound";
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
  const scoreLeaseId = leasedConsumer
    ? scoreLeaseIdentity(leasedConsumer, targetBindingRevision)
    : undefined;
  const phase = leasedConsumer
    ? "leased_to_score_project"
    : selection
      ? "competing_score_projects"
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
    receipt,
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
        ...(scoreLeaseId ? { scoreLeaseId } : {}),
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
      lease: leasedConsumer?.project ?? null,
      need: need?.needId ?? null,
      capability: need?.capability ?? null,
      policy: selection?.competing
        ? "competing"
        : retainedServerId
          ? "retained"
          : scoreLeaseServerId
            ? "lease"
            : targetServerId === "new_remote"
              ? "new"
              : "reuse",
      cadenceOpen: cadence.open,
      band: doctrine.protectionTarget,
      sites: [...remotes, undefined].map((fort) => {
        const server = fort ? fort.id : "new_remote";
        const capacity = fort
          ? remoteCapacity(params.input.playerView, fort)
          : "new";
        const leaseProjects = scoreSites
          .filter((p) => p.server === server)
          .map((p) => p.project);
        const placement =
          server === "new_remote"
            ? "new"
            : leaseProjects.length
              ? "lease"
              : claims.some((c) => c.serverId === server) ||
                  capacity === "blocked" ||
                  (capacity === "replace" &&
                    !visibleAgendaInstallations(params.input).hasAgenda)
                ? "occupied"
                : targetServerAvailability(
                      params.input,
                      server,
                      claims,
                      scoreSites,
                    ) === "available"
                  ? "reusable"
                  : "uncertified";
        return {
          server,
          capacity,
          leaseProjects,
          ...(selection?.competing
            ? {
                competingProjects: selection.competing
                  .filter((s) => s.server === server)
                  .map((s) => s.project),
              }
            : {}),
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
      value: remoteOptionsValue(doctrine, phase, targetServerId),
      evidenceCode:
        phase === "harden_to_protection_target"
          ? `remote_protection_below_target:${targetServerId}`
          : phase === "fund_rez_path"
            ? `remote_staged_path_requires_funding:${targetServerId}`
            : phase === "payload_ready"
              ? `remote_payload_ready:${targetServerId}`
              : phase === "leased_to_score_project"
                ? `remote_leased_to_score_project:${targetServerId}`
                : phase === "competing_score_projects"
                  ? `remote_competing_score_projects:${targetServerId}`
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
  { agenda, server, support }: ScoreSite,
  targetBindingRevision: number,
): string {
  const requirement =
    support.kind === "awaiting_remote_protection"
      ? support.protectionNeedId
      : support.kind === "awaiting_funding"
        ? support.parentNeedId
        : support.kind;
  return [
    "score-remote-lease",
    agenda,
    server,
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
    scoreLeaseId?: string;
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
      needId: params.scoreLeaseId
        ? `remote-hardening:${STRATEGIC_SCORE_REMOTE_PROJECT_ID}:${params.scoreLeaseId}`
        : prefix,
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

type MaturityFor = (server: string) => CorpRemoteMaturityAssessment;

function compareMaturity(
  a: CorpRemoteMaturityAssessment,
  b: CorpRemoteMaturityAssessment,
) {
  if (a.knowledge !== "known" || b.knowledge !== "known")
    return Number(b.knowledge === "known") - Number(a.knowledge === "known");
  return (
    Number(b.fundedTargetReached) - Number(a.fundedTargetReached) ||
    compareRemoteProtectionPaths(a.fundedPath, b.fundedPath) ||
    Number(b.stagedTargetReached) - Number(a.stagedTargetReached) ||
    Number(b.minimumRezFundingGap !== undefined) -
      Number(a.minimumRezFundingGap !== undefined) ||
    (a.minimumRezFundingGap !== undefined &&
    b.minimumRezFundingGap !== undefined
      ? a.minimumRezFundingGap - b.minimumRezFundingGap
      : 0) ||
    compareRemoteProtectionPaths(a.stagedPath, b.stagedPath)
  );
}

// Score keeps all its alternatives. Only an unambiguous consumer can request
// exclusive background protection. A previous lease must still match in full.
function selectScoreSite(
  sites: readonly ScoreSite[],
  retained: string | undefined,
  previous: CorpRemoteProjectSignal | undefined,
  input: AiDecisionInput,
  maturityFor: MaturityFor,
):
  | { server: string; consumer?: ScoreSite; competing?: readonly ScoreSite[] }
  | undefined {
  const options = retained ? sites.filter((s) => s.server === retained) : sites;
  if (!options.length) return;
  if (retained && previous?.scoreLeaseId) {
    const active = options.find(
      (s) =>
        scoreLeaseIdentity(s, previous.target.targetBindingRevision) ===
        previous.scoreLeaseId,
    );
    if (active) return { server: active.server, consumer: active };
  }
  if (options.length === 1)
    return { server: options[0]!.server, consumer: options[0]! };
  const { replacements } = visibleAgendaInstallations(input);
  const compare = (a: ScoreSite, b: ScoreSite) =>
    Number(b.support.kind === "executable") -
      Number(a.support.kind === "executable") ||
    (a.server === b.server
      ? 0
      : compareMaturity(maturityFor(a.server), maturityFor(b.server)) ||
        Number(replacements.has(a.server)) -
          Number(replacements.has(b.server)));
  const ranked = [...options].sort(
    (a, b) => compare(a, b) || a.server.localeCompare(b.server),
  );
  const top = ranked[0]!;
  // A tie across sites has a display order but no binding. If only the
  // recipient is open, the physical fort can still be retained.
  const competing = ranked.filter((s) => compare(top, s) === 0);
  return competing.length > 1
    ? { server: top.server, competing }
    : { server: top.server, consumer: top };
}

function preferredReusableRemote(
  input: AiDecisionInput,
  claims: readonly CorpRemoteOccupancyClaim[],
  maturityFor: MaturityFor,
): string | undefined {
  const { hasAgenda, targets, replacements } =
    visibleAgendaInstallations(input);
  const ranked = input.playerView.servers.flatMap((server) => {
    if (
      !isRemoteServerId(server.id) ||
      claims.some((c) => c.serverId === server.id) ||
      !(hasAgenda
        ? targets.has(server.id)
        : remoteCapacity(input.playerView, server) === "vacant")
    )
      return [];
    const maturity = maturityFor(server.id);
    // Without a payload, a funded fort can wait. Do not commit to paying for
    // an unfunded layer just because a later installation might be possible.
    if (
      !hasAgenda &&
      !(maturity.knowledge === "known" && maturity.fundedTargetReached)
    )
      return [];
    return [{ server, maturity }];
  });
  return ranked.sort(
    (a, b) =>
      compareMaturity(a.maturity, b.maturity) ||
      Number(replacements.has(a.server.id)) -
        Number(replacements.has(b.server.id)) ||
      b.server.ice.length - a.server.ice.length ||
      a.server.id.localeCompare(b.server.id),
  )[0]?.server.id;
}

function targetServerAvailability(
  input: AiDecisionInput,
  serverId: string,
  claims: readonly CorpRemoteOccupancyClaim[],
  scoreSites: readonly ScoreSite[],
): "available" | "unavailable" | "unknown" {
  const server = input.playerView.servers.find(
    (entry) => entry.id === serverId,
  );
  if (!server || !isRemoteServerId(server.id)) return "unavailable";
  if (scoreSites.some((site) => site.server === serverId)) return "available";
  if (claims.some((claim) => claim.serverId === serverId)) return "unavailable";

  const capacity = remoteCapacity(input.playerView, server);
  if (capacity === "vacant") return "available";
  if (capacity === "blocked") return "unavailable";
  // A concrete agenda can consider a replacement. Without one, the
  // incumbent asset has not released the slot to the prebuild project.
  const offers = visibleAgendaInstallations(input);
  if (capacity === "replace")
    return offers.hasAgenda ? "available" : "unavailable";
  return offers.targets.has(serverId) ? "available" : "unknown";
}

type RemoteSupportReceipt = ReturnType<typeof appliedRemoteSupportReceipt>;

function reboundServerAfterNewRemoteIceInstall(
  receipt: RemoteSupportReceipt,
): string | undefined {
  if (
    !receipt?.installedAt ||
    receipt.provider.moduleId !== "corp.defend_servers"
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
  return isRemoteServerId(receipt.installedAt)
    ? receipt.installedAt
    : undefined;
}

function remoteCadence(
  input: AiDecisionInput,
  receipt: RemoteSupportReceipt,
  previousSignal: CorpRemoteProjectSignal | undefined,
  maximumActions: number,
): CorpRemoteProjectSignal["cadence"] {
  const turnKey = `corp:${input.playerView.turnSerial ?? input.actionNumber}`;
  let actionsUsed =
    previousSignal?.cadence.turnKey === turnKey
      ? previousSignal.cadence.actionsUsed
      : 0;
  if (receipt) actionsUsed += 1;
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
  if (!event) return;
  let installedAt: string | undefined;
  if (
    lease.actionType === "install_card" &&
    event.publicPayload?.installPlacement === "ice"
  ) {
    const server = input.playerView.servers.find(
      (s) => s.id === event.publicPayload?.serverId,
    );
    if (
      !server?.ice.some(
        (ice) => ice.instanceId === node.invocation.sourceCardInstanceId,
      )
    )
      return;
    installedAt = server.id;
  }
  return { lease, node, provider, installedAt };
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
      : phase === "leased_to_score_project" ||
          phase === "competing_score_projects"
        ? 0
        : phase === "assessment_unknown"
          ? 0
          : 4;
  return dependencyValue + reuseValue + phaseValue;
}
