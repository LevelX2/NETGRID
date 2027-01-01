import { remoteCapacity } from "../scoring-remote/scoring-remote-sites";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import { isRemoteServerId } from "@netgrid/shared";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";

import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

export type CorpVisibleAgendaPredicate = (
  input: AiDecisionInput,
  card: VisibleCard,
) => boolean;

export type CorpResidentScoreDefenseBinding = Readonly<{
  projectId: string;
  agendaInstanceId: string;
  serverId: string;
}>;

export function corpScoreRouteIdentityKey(
  agendaId: string | number,
  serverId: string | undefined,
): string {
  return JSON.stringify([agendaId, serverId]);
}

/** Identity lookup only. Each campaign is re-assessed by Score after the
 * opponent's turn; a retained identity does not retain its old admission. */
export function corpResidentScoreProjectIdentities(
  previous: ResidentPlanPortfolio | undefined,
  input: AiDecisionInput,
): ReadonlyMap<string, string> {
  const projectsByRoute = new Map<string, Set<string>>();
  for (const campaign of previous?.campaigns ?? []) {
    const origin = campaign.origin;
    if (
      origin.moduleId !== "corp.score_agenda" ||
      campaign.status === "completed" ||
      campaign.status === "abandoned" ||
      !origin.targetCardInstanceId ||
      !origin.targetServerId ||
      !input.playerView.servers.some(
        (server) =>
          server.id === origin.targetServerId &&
          [...server.root, ...input.playerView.own.gripOrHq].some(
            (card) =>
              card.known &&
              card.type === "agenda" &&
              card.instanceId === origin.targetCardInstanceId,
          ),
      )
    )
      continue;
    const key = corpScoreRouteIdentityKey(
      origin.targetCardInstanceId,
      origin.targetServerId,
    );
    const projects = projectsByRoute.get(key) ?? new Set<string>();
    projects.add(campaign.identity.objectiveKey);
    projectsByRoute.set(key, projects);
  }
  const identities = new Map<string, string>();
  const binding = corpResidentScoreDefenseBinding(
    previous,
    input,
    (_input, card) => card.known && card.type === "agenda",
  );
  for (const [key, projects] of projectsByRoute) {
    // The executing Score root owns its exact agenda/fort binding. Other
    // draft campaigns are retired by campaign reconciliation after install.
    const boundProject =
      binding &&
      corpScoreRouteIdentityKey(binding.agendaInstanceId, binding.serverId) ===
        key &&
      projects.has(binding.projectId)
        ? binding.projectId
        : undefined;
    if (projects.size !== 1 && boundProject === undefined)
      throw new PlanResolutionFailure("invalid_plan_identity", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((action) => action.type),
        owner: "plan_module",
        removalCondition:
          "Bind a single score campaign identity or an exact resident Score owner to the visible agenda and fort.",
      });
    identities.set(key, boundProject ?? [...projects][0]!);
  }
  return identities;
}

/**
 * A concrete, empty remote with an Engine-quoted ICE interaction is never a
 * blank scoring target. The exact score-protection probability model may
 * deliberately leave conditional, damaging, taxing, or encounter-disrupting
 * subroutines unquantified, but cr must still preserve the
 * strictly better server topology instead of opening an empty sibling remote.
 *
 * This is intentionally a reuse/dominance fact, not a claim that the remote
 * already satisfies the score-protection threshold. An overwrite still requires
 * an explicit comparison. Upgrades can leave a scoring slot available.
 */
export function corpRemoteHasEngineQuotedReusableScoreFriction(
  input: AiDecisionInput,
  serverId: string,
  availableCredits?: number,
): boolean {
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === serverId && isRemoteServerId(candidate.id),
  );
  if (
    !server ||
    remoteCapacity(input.playerView, server) !== "vacant" ||
    server.ice.length === 0
  ) {
    return false;
  }
  function payable(ice: VisibleCard, cash: number) {
    const quote = corpInstalledIceInteractionRezQuote(input, ice, serverId);
    return !!quote && quote.finalCredits <= cash;
  }
  return server.ice.some((ice) =>
    ice.rezzed === true
      ? (ice.effectiveRunQuote?.subroutines.length ?? 0) > 0
      : availableCredits === undefined
        ? corpIceHasExactPostRezRunFriction(input, ice, serverId)
        : payable(ice, availableCredits),
  );
}

/**
 * Certifies that one exact unrezzed ICE in the bound remote has both an
 * Engine-quoted non-empty post-rez interaction and a currently fundable rez
 * route. This deliberately accepts taxing, damaging, tagging and encounter-
 * disrupting subroutines in addition to ETR; the score owner still performs
 * its separate rush-risk assessment before admitting the agenda install.
 */
export function corpRemoteHasEngineQuotedFundableScoreFriction(
  input: AiDecisionInput,
  serverId: string,
  maximumAdditionalRezCredits: number,
): boolean {
  if (
    !Number.isSafeInteger(maximumAdditionalRezCredits) ||
    maximumAdditionalRezCredits < 0
  ) {
    return false;
  }
  const server = input.playerView.servers.find(
    (candidate) =>
      candidate.id === serverId &&
      isRemoteServerId(candidate.id) &&
      remoteCapacity(input.playerView, candidate) === "vacant",
  );
  if (!server) return false;
  return server.ice.some((ice) => {
    const quote = corpInstalledIceInteractionRezQuote(input, ice, serverId);
    return (
      quote !== undefined &&
      Math.max(0, quote.finalCredits - input.playerView.own.credits) <=
        maximumAdditionalRezCredits
    );
  });
}

export function corpInstalledIceInteractionRezQuote(
  input: AiDecisionInput,
  ice: VisibleCard,
  serverId: string,
) {
  const quote = ice.effectiveRezCostQuote;
  if (
    ice.rezzed === true ||
    quote?.context !== "installed" ||
    quote.cardId !== ice.instanceId ||
    quote.targetServerId !== serverId ||
    quote.projectedServerId !== serverId ||
    quote.expiresAtStateVersion !== input.playerView.stateVersion ||
    quote.complete !== true ||
    quote.mandatoryAdditionalCosts.agendaPoints !== 0 ||
    !Number.isSafeInteger(quote.finalCredits) ||
    quote.finalCredits < 0 ||
    !corpIceHasExactPostRezRunFriction(input, ice, serverId)
  )
    return undefined;
  return quote;
}

export function corpIceHasExactPostRezRunFriction(
  input: AiDecisionInput,
  ice: VisibleCard,
  serverId: string,
): boolean {
  const quote = ice.effectivePostRezRunQuote;
  return (
    quote?.context === "installed_post_rez" &&
    quote.complete === true &&
    quote.cardId === ice.instanceId &&
    quote.targetServerId === serverId &&
    quote.projectedServerId === serverId &&
    quote.expiresAtStateVersion === input.playerView.stateVersion &&
    quote.effectiveRunQuote.iceInstanceId === ice.instanceId &&
    quote.effectiveRunQuote.subroutines.length > 0
  );
}

// A trial alone never reserves a click. Only the leased, just executed
// install can ask Defense to keep the advances that made this site viable.
export function selectedInstallDevelopment(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
) {
  const view = input.playerView;
  const lease = previous?.turnPlanExecutionLease;
  if (
    !lease ||
    lease.actionType !== "install_card" ||
    lease.stateIdentity.stateVersion + 1 !== view.stateVersion ||
    lease.commitmentId !== previous?.turnPlanCommitment?.commitmentId
  )
    return;
  const executor = previous.instances.find(
    (p) => p.instanceId === previous.executorInstanceId,
  );
  if (executor?.moduleId !== "corp.score_agenda") return;
  const project = (executor.moduleState as ScoreState).signal;
  const window = project.installDevelopment;
  if (
    !window ||
    window.turn !== view.turnSerial ||
    !project.actionIds?.includes(lease.currentBinding.actionId) ||
    !project.agendaInstanceId ||
    !view.servers.some(
      (s) =>
        s.id === window.serverId &&
        s.root.some(
          (c) =>
            c.known &&
            c.type === "agenda" &&
            c.instanceId === project.agendaInstanceId,
        ),
    )
  )
    return;
  const advances = input.legalActions.filter(
    (a) => a.type === "advance_card" && a.source === project.agendaInstanceId,
  );
  if (advances.length !== 1) return;
  const move = advances[0]!;
  const quote = move.corpScoreDevelopmentQuote;
  if (
    !quote?.complete ||
    quote.actionId !== move.actionId ||
    quote.stateVersion !== view.stateVersion ||
    quote.serverId !== window.serverId ||
    quote.agendaCardId !== project.agendaInstanceId ||
    quote.outcome.kind !== "conditional_next_corp_turn" ||
    quote.after.liquidCredits < quote.outcome.minimumOpeningCredits ||
    quote.after.advancement < window.advancesDue ||
    quote.before.clicks - quote.after.clicks !== 1 + quote.steps.length ||
    window.advancesDue > view.own.clicks
  )
    return;
  return { actionId: move.actionId, developmentClicks: window.advancesDue };
}

/**
 * Reads the exact score/defense execution receipt that permits the resident
 * score root to continue with its already bound agenda. This adapter owns no
 * plan discovery, action materialization, or executor selection.
 */
export function corpResidentScoreDefenseBinding(
  previous: ResidentPlanPortfolio | undefined,
  input: AiDecisionInput,
  visibleCardIsAgenda: CorpVisibleAgendaPredicate,
): CorpResidentScoreDefenseBinding | undefined {
  const commitment = previous?.turnPlanCommitment;
  const currentPhase = commitment?.phases[commitment.cursor.phaseIndex];
  const committedRootPlanInstanceId = currentPhase?.root.planInstanceId;
  const executorScoreAncestor = (() => {
    if (!previous?.executorInstanceId) return undefined;
    const visited = new Set<string>();
    let instanceId: string | undefined = previous.executorInstanceId;
    while (instanceId && !visited.has(instanceId)) {
      visited.add(instanceId);
      const instance = previous.instances.find(
        (candidate) => candidate.instanceId === instanceId,
      );
      if (!instance) return undefined;
      if (instance.moduleId === "corp.score_agenda") return instance;
      instanceId = instance.parentInstanceId;
    }
    return undefined;
  })();
  const root =
    executorScoreAncestor ??
    previous?.instances.find(
      (instance) =>
        (instance.instanceId === previous.rootForegroundInstanceId ||
          instance.instanceId === committedRootPlanInstanceId) &&
        instance.moduleId === "corp.score_agenda",
    );
  const residentScoreState = root?.moduleState as
    | {
        kind?: unknown;
        signal?: {
          agendaInstanceId?: unknown;
          serverId?: unknown;
        };
      }
    | undefined;
  const residentScoreAgendaCardInstanceId =
    residentScoreState?.kind === "score" &&
    typeof residentScoreState.signal?.agendaInstanceId === "string"
      ? residentScoreState.signal.agendaInstanceId
      : undefined;
  const residentScoreServerId =
    residentScoreState?.kind === "score" &&
    typeof residentScoreState.signal?.serverId === "string"
      ? residentScoreState.signal.serverId
      : undefined;
  const residentDefenseExecutor = previous?.instances.find(
    (instance) =>
      instance.instanceId === previous.executorInstanceId &&
      instance.moduleId === "corp.defend_servers" &&
      instance.parentInstanceId === root?.instanceId,
  );
  const residentDefenseState = residentDefenseExecutor?.moduleState as
    | {
        kind?: unknown;
        signals?: Array<{
          kind?: unknown;
          serverId?: unknown;
          parentProjectId?: unknown;
          sourceCardInstanceId?: unknown;
        }>;
      }
    | undefined;
  const recentScoreStagingSignal =
    residentDefenseState?.kind === "defense" &&
    residentDefenseExecutor?.updatedAtStateVersion ===
      input.playerView.stateVersion - 1
      ? residentDefenseState.signals?.find(
          (signal) =>
            (signal.kind === "score_protection_staging_install" ||
              signal.kind === "score_protection_install") &&
            signal.serverId === residentScoreServerId &&
            signal.parentProjectId === root?.dedupeKey,
        )
      : undefined;
  const lease = previous?.turnPlanExecutionLease;
  const currentNode = commitment
    ? currentPhase?.nodes[commitment.cursor.nodeIndex]
    : undefined;
  const stagedIceInstanceId = currentNode?.invocation.sourceCardInstanceId;
  const exactImmediateStagingServers =
    stagedIceInstanceId === undefined
      ? []
      : input.playerView.servers.filter(
          (server) =>
            isRemoteServerId(server.id) &&
            (residentScoreServerId === "new_remote" ||
              server.id === residentScoreServerId) &&
            server.ice.some((ice) => ice.instanceId === stagedIceInstanceId),
        );
  const exactImmediateStagingReceipt =
    root !== undefined &&
    lease !== undefined &&
    commitment !== undefined &&
    committedRootPlanInstanceId === root.instanceId &&
    lease.commitmentId === commitment.commitmentId &&
    currentPhase?.phaseId === lease.phaseId &&
    currentNode?.nodeId === lease.nodeId &&
    currentNode?.invocation.routeKey === lease.routeKey &&
    lease.actionType === "install_card" &&
    lease.stateIdentity.stateVersion + 1 === input.playerView.stateVersion &&
    currentNode?.invocation.semanticActionType === "install.card" &&
    stagedIceInstanceId !== undefined &&
    exactImmediateStagingServers.length === 1;
  const residentScoreStagingServers =
    typeof recentScoreStagingSignal?.sourceCardInstanceId === "string"
      ? input.playerView.servers.filter(
          (server) =>
            isRemoteServerId(server.id) &&
            (residentScoreServerId === "new_remote" ||
              server.id === residentScoreServerId) &&
            server.ice.some(
              (ice) =>
                ice.instanceId ===
                recentScoreStagingSignal.sourceCardInstanceId,
            ),
        )
      : [];
  const residentScoreStagingReceipt =
    residentScoreAgendaCardInstanceId !== undefined &&
    (residentScoreServerId === "new_remote" ||
      isRemoteServerId(residentScoreServerId) === true) &&
    typeof recentScoreStagingSignal?.sourceCardInstanceId === "string" &&
    residentScoreStagingServers.length === 1;
  const residentConcreteScoreServers =
    residentScoreAgendaCardInstanceId !== undefined &&
    isRemoteServerId(residentScoreServerId) === true
      ? input.playerView.servers.filter(
          (server) =>
            server.id === residentScoreServerId && server.ice.length > 0,
        )
      : [];
  const residentConcreteScoreReceipt =
    residentConcreteScoreServers.length === 1 &&
    (input.playerView.own.gripOrHq.some(
      (card) =>
        card.instanceId === residentScoreAgendaCardInstanceId &&
        visibleCardIsAgenda(input, card),
    ) ||
      residentConcreteScoreServers[0]!.root.some(
        (card) =>
          card.instanceId === residentScoreAgendaCardInstanceId &&
          visibleCardIsAgenda(input, card),
      ));
  if (
    !exactImmediateStagingReceipt &&
    !residentScoreStagingReceipt &&
    !residentConcreteScoreReceipt
  ) {
    return undefined;
  }
  const resolvedServerId = residentConcreteScoreReceipt
    ? residentConcreteScoreServers[0]!.id
    : residentScoreStagingReceipt
      ? residentScoreStagingServers[0]!.id
      : exactImmediateStagingServers[0]!.id;
  if (
    root !== undefined &&
    residentScoreAgendaCardInstanceId !== undefined &&
    (input.playerView.own.gripOrHq.some(
      (card) =>
        card.instanceId === residentScoreAgendaCardInstanceId &&
        visibleCardIsAgenda(input, card),
    ) ||
      input.playerView.servers.some(
        (server) =>
          server.id === resolvedServerId &&
          server.root.some(
            (card) =>
              card.instanceId === residentScoreAgendaCardInstanceId &&
              visibleCardIsAgenda(input, card),
          ),
      ))
  ) {
    return {
      projectId: root.dedupeKey,
      agendaInstanceId: residentScoreAgendaCardInstanceId,
      serverId: resolvedServerId,
    };
  }
  return undefined;
}

export function corpResidentScoreAgendaInstanceId(
  previous: ResidentPlanPortfolio | undefined,
  input: AiDecisionInput,
  visibleCardIsAgenda: CorpVisibleAgendaPredicate,
): string | undefined {
  return corpResidentScoreDefenseBinding(previous, input, visibleCardIsAgenda)
    ?.agendaInstanceId;
}
