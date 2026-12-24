import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { isRunId } from "@netgrid/shared";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { isFiniteNonNegativeInteger } from "../../runtime/exact-action-cost-facts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type {
  ActiveRunnerRunRoot,
  RunnerRunOrigin,
} from "../../plans/runner-run-origin-contract";
import type { RunnerRunWindowSignal } from "../../plans/runner-tactical-plan-contracts";
import { turnPlanningFingerprint } from "../../plans/turn-planning-contracts";
import { currentRunPathContext } from "../../run-analysis/current-run-path-context";
import { runnerGeneralCreditsAfterCompletedPath } from "../../run-analysis/visible-run-credit-budget";
import { runnerVisibleLethalIceDamageAssessment } from "../../runner-damage-threat-assessment";
import { currentRunRemainingIce } from "../../runtime/current-encounter";
import { runnerRunWindowCreditBudget } from "../../runtime/runner-fort-pass-toll";
import { runnerRigHasSuccessfulRunCreditReward } from "../../runtime/runner-known-access-payoff-context";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
import { reservedAccessTrashCredits } from "./run-window-access";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

function runnerExposedIceRezContext(input: AiDecisionInput) {
  const finish = input.legalActions.find(
    (a) => a.payload?.approachIceExposeViewDecision === "finish",
  );
  if (!finish) return undefined;
  const run = input.playerView.run;
  const ice = run?.approachedIce;
  const cost = ice?.effectiveRezCostQuote;
  const valid =
    input.side === "runner" &&
    actionMatchesCurrentDecision(input, finish) &&
    finish.type === "trigger_ability" &&
    run?.phase === "approach_ice" &&
    input.playerView.timingPoint === "run.approach_ice" &&
    ice?.known === true &&
    ice.rezzed === false &&
    finish.payload?.iceId === ice.instanceId &&
    cost?.context === "installed" &&
    cost.cardId === ice.instanceId &&
    cost.targetServerId === run.attackedServerId &&
    cost.projectedServerId === run.attackedServerId &&
    cost.expiresAtStateVersion === input.playerView.stateVersion &&
    cost.complete === true &&
    isFiniteNonNegativeInteger(cost.finalCredits) &&
    isFiniteNonNegativeInteger(cost.mandatoryAdditionalCosts.agendaPoints);
  if (!valid || !cost?.complete || !ice || !run) {
    throw new PlanResolutionFailure("missing_plan_module_coverage", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [finish.actionId],
      owner: "plan_module",
      removalCondition:
        "Provide the exact Engine rez-cost projection for the exposed approach ICE before selecting its viewing continuation.",
    });
  }
  const visibleRezSupport = runnerExposedIceHasRezSupport(
    input.playerView.servers.find(
      (server) => server.id === run.attackedServerId,
    ),
  );
  const directlyFunded = cost.finalCredits <= input.playerView.opponent.credits;
  return { finish, run, ice, cost, visibleRezSupport, directlyFunded };
}

export function runnerExposedIceHasRezSupport(
  server: AiDecisionInput["playerView"]["servers"][number] | undefined,
): boolean {
  return (
    server?.statuses?.some(
      (status) => status.kind === "during_run_ice_rez_support",
    ) === true
  );
}

/** A previous exact, unaffordable viewing may later need a fresh quote. */
export function runnerUnfundedExposedIceRezCredits(
  input: AiDecisionInput,
): number | undefined {
  const context = runnerExposedIceRezContext(input);
  if (
    !context ||
    context.cost.costKind !== "fixed" ||
    context.cost.mandatoryAdditionalCosts.agendaPoints !== 0 ||
    context.directlyFunded ||
    context.visibleRezSupport
  )
    return undefined;
  return context.cost.finalCredits;
}

/** Evaluate the Engine's conditional rez facts, without pretending it rezzed. */
export function runnerExposedIceSafetyAssessment(
  input: AiDecisionInput,
  activeRunRoot?: ActiveRunnerRunRoot,
):
  | {
      evidenceCode: string;
      exposedIceSafetyExit?: RunnerRunWindowSignal["exposedIceSafetyExit"];
    }
  | undefined {
  const context = runnerExposedIceRezContext(input);
  if (!context || context.cost.costKind === "variable") return undefined;
  const { finish, run, ice, cost, visibleRezSupport, directlyFunded } = context;
  const projection = ice.effectivePostRezRunQuote;
  // Public during-run support can change the otherwise unaffordable payment.
  if (
    (!directlyFunded && !visibleRezSupport) ||
    cost.mandatoryAdditionalCosts.agendaPoints >
      input.playerView.opponent.agendaPoints
  )
    return undefined;
  if (
    projection?.context !== "installed_post_rez" ||
    projection.cardId !== ice.instanceId ||
    projection.iceDefinitionId !== ice.definitionId ||
    projection.targetServerId !== run.attackedServerId ||
    projection.projectedServerId !== run.attackedServerId ||
    projection.expiresAtStateVersion !== input.playerView.stateVersion ||
    !projection.complete
  ) {
    throw new PlanResolutionFailure("missing_plan_module_coverage", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [finish.actionId],
      owner: "plan_module",
      removalCondition:
        "Provide the exact Engine post-rez run projection for the affordable exposed approach ICE.",
    });
  }
  const damage = runnerVisibleLethalIceDamageAssessment(input, [
    {
      ...ice,
      rezzed: true,
      effectiveRunQuote: projection.effectiveRunQuote,
    },
  ]);
  if (!damage) {
    if (
      directlyFunded &&
      !visibleRezSupport &&
      cost.mandatoryAdditionalCosts.agendaPoints === 0
    ) {
      const exitEvidence = exposedIceBreakLosesBoundTrash(
        input,
        activeRunRoot,
        {
          ...ice,
          rezzed: true,
          effectiveRunQuote: projection.effectiveRunQuote,
        },
        input.playerView.opponent.credits - cost.finalCredits,
      );
      if (exitEvidence) return { evidenceCode: exitEvidence };
    }
    return undefined;
  }
  const exposedIceSafetyExit =
    directlyFunded &&
    cost.mandatoryAdditionalCosts.agendaPoints === 0 &&
    damage.projectedDamage > damage.handCount &&
    !projection.effectiveRunQuote.conditionalEncounterEffects?.length &&
    projection.effectiveRunQuote.subroutines.every(
      (subroutine) =>
        subroutine.type === "do_damage" || subroutine.type === "end_the_run",
    )
      ? bindLethalExposedIceExit(input, finish, activeRunRoot)
      : undefined;
  return {
    evidenceCode: `runner_exposed_ice_lethal_after_${directlyFunded ? "funded" : "possible_supported"}_rez|${damage.evidenceCode}`,
    ...(exposedIceSafetyExit ? { exposedIceSafetyExit } : {}),
  };
}

/** Requote the accepted optional trash route before the Corp can rez. */
function exposedIceBreakLosesBoundTrash(
  input: AiDecisionInput,
  root: ActiveRunnerRunRoot | undefined,
  exposedIce: VisibleCard,
  corpAfterRez: number,
): string | undefined {
  const run = input.playerView.run;
  const commitment = root?.accessCommitment;
  const server = input.playerView.servers.find(
    (entry) => entry.id === run?.attackedServerId,
  );
  const [target] = server?.root ?? [];
  if (
    root?.runRiskContract?.runCommitment !== "probe_only" ||
    commitment?.payoff !== "trash_affordable" ||
    commitment.intendedAction !== "trash" ||
    !server ||
    root.runRiskContract.serverId !== server.id ||
    server.root.length !== 1 ||
    !target?.known ||
    !target.definitionId ||
    !commitment.knownTargetDefinitionIds.includes(target.definitionId) ||
    run?.accessServerOverride ||
    runnerRigHasSuccessfulRunCreditReward(input) ||
    !input.legalActions.some(
      (action) =>
        action.type === "jack_out" &&
        action.source === "game_rule" &&
        actionMatchesCurrentDecision(input, action) &&
        action.payload?.approachIceExposeJackOut === true &&
        action.payload.iceId === exposedIce.instanceId &&
        action.costs.length === 0,
    )
  ) {
    return undefined;
  }
  const remainingIce = currentRunRemainingIce(input);
  if (
    remainingIce.some(
      (ice) => !ice.known || !ice.rezzed || !ice.effectiveRunQuote,
    )
  )
    return undefined;

  const path = assessKnownRezzedIcePath(
    [...remainingIce, exposedIce],
    input.playerView.own.rig ?? [],
    runnerRunWindowCreditBudget(input),
    visibleInstalledRoot(server),
    corpAfterRez,
    currentRunPathContext(input),
  );
  if (
    !path.canReachAccess ||
    path.conditionalAccessReasons?.length ||
    path.conditionalRiskReasons?.length ||
    path.unavoidableVisibleIceHazardCount
  ) {
    return undefined;
  }
  const trashBudget = reservedAccessTrashCredits(input, commitment);
  const creditsAfterPath = runnerGeneralCreditsAfterCompletedPath(
    path.creditBudgetAfterPath,
  );
  return creditsAfterPath < trashBudget
    ? `runner_exposed_ice_trash_budget_unfunded:${server.id}:${creditsAfterPath}:${trashBudget}`
    : undefined;
}

function runnerExposedIceReentryFacts(
  input: AiDecisionInput,
  server: AiDecisionInput["playerView"]["servers"][number],
): string {
  return turnPlanningFingerprint("runner_exposed_ice_reentry", {
    own: input.playerView.own,
    opponent: input.playerView.opponent,
    root: server.root,
    statuses: server.statuses,
    // After the exact jack-out transition, the exposed slot becomes concealed again.
    ice: server.ice.map(({ rezzed, advancementCounters }) => ({
      rezzed,
      advancementCounters,
    })),
  });
}

function bindLethalExposedIceExit(
  input: AiDecisionInput,
  finish: LegalAction,
  activeRunRoot?: ActiveRunnerRunRoot,
): RunnerRunWindowSignal["exposedIceSafetyExit"] {
  const { run, stateVersion, turnSerial } = input.playerView;
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === run?.attackedServerId,
  );
  const [start, expose] = input.eventTail.slice(-2);
  const runActions =
    activeRunRoot?.parentBinding?.moduleId === "runner.pressure_central"
      ? activeRunRoot.parentBinding.signal.runActionIds
      : undefined;
  const runActionId = runActions?.length === 1 ? runActions[0] : undefined;
  const exit = input.legalActions.find(
    (action) =>
      actionMatchesCurrentDecision(input, action) &&
      action.type === "jack_out" &&
      action.source === "game_rule" &&
      action.costs.length === 0 &&
      action.payload?.approachIceExposeJackOut === true &&
      action.payload.cardId === finish.payload?.cardId &&
      action.payload.iceId === finish.payload?.iceId,
  );
  if (
    !run ||
    !server ||
    !runActionId ||
    typeof turnSerial !== "number" ||
    server.ice.length !== 1 ||
    run.position?.kind !== "ice" ||
    run.position.iceIndex !== 0 ||
    run.position.serverId !== server.id ||
    run.eventApproachIceExposeBeforeRez === true ||
    start?.type !== "start_run" ||
    start.turnSerial !== turnSerial ||
    start.stateVersionBefore !== stateVersion - 2 ||
    start.stateVersionAfter !== stateVersion - 1 ||
    start.publicPayload.actor !== "runner" ||
    start.publicPayload.actionType !== "start_run" ||
    start.publicPayload.serverId !== server.id ||
    start.publicPayload.damageAmount !== 0 ||
    expose?.type !== "trigger_ability" ||
    expose.turnSerial !== turnSerial ||
    expose.stateVersionBefore !== stateVersion - 1 ||
    expose.stateVersionAfter !== stateVersion ||
    expose.publicPayload.actor !== "runner" ||
    expose.publicPayload.hiddenZoneAction !== "approach_ice_expose" ||
    !exit
  )
    return undefined;
  return {
    actionId: exit.actionId,
    runActionId,
    turnSerial,
    facts: runnerExposedIceReentryFacts(input, server),
  };
}

/** Consume the current run owner's prior safety observation only after the
 * exact selected exit, with no intervening action or relevant fact change. */
export function runnerImmediateExposedIceSafetyExit(
  input: AiDecisionInputWithDeckCapabilities,
  previous: ResidentPlanPortfolio | undefined,
): { actionId: string; evidenceCode: string } | undefined {
  const { stateVersion, turnSerial, run, timingPoint } = input.playerView;
  if (
    input.side !== "runner" ||
    run ||
    timingPoint !== "runner_action.main" ||
    previous?.side !== "runner" ||
    previous.stateVersion + 1 !== stateVersion
  )
    return undefined;
  const executor = previous.instances.find(
    (instance) => instance.instanceId === previous.executorInstanceId,
  );
  if (
    executor?.moduleId !== "runner.convert_run_window" ||
    executor.executionState !== "executor" ||
    executor.parentInstanceId !== previous.rootForegroundInstanceId
  )
    return undefined;
  const owner = executor.moduleState as
    | { kind: "run_window"; signal: RunnerRunWindowSignal }
    | undefined;
  const signal = owner?.kind === "run_window" ? owner.signal : undefined;
  const exit = signal?.exposedIceSafetyExit;
  const observation = input.observedTurnPlanAction;
  const lastEvent = input.eventTail.at(-1);
  const lease = previous.turnPlanExecutionLease;
  const commitment = previous.turnPlanCommitment;
  if (
    !signal ||
    !exit ||
    signal.safetyIntent !== "jack_out" ||
    signal.rootPlanInstanceId !== previous.rootForegroundInstanceId ||
    signal.leafPlanInstanceId !== executor.instanceId ||
    exit.turnSerial !== turnSerial ||
    lease?.actionType !== "jack_out" ||
    lease.currentBinding.actionId !== exit.actionId ||
    lease.currentBinding.stateVersion !== previous.stateVersion ||
    commitment?.status !== "active" ||
    commitment.commitmentId !== lease.commitmentId ||
    commitment.sourcePlanId !== lease.sourcePlanId ||
    !observation ||
    observation.matchId !== input.matchId ||
    observation.side !== "runner" ||
    observation.actionType !== "jack_out" ||
    observation.actionId !== exit.actionId ||
    observation.source !== "game_rule" ||
    observation.stateVersionBefore !== previous.stateVersion ||
    observation.stateVersionAfter !== stateVersion ||
    observation.boundChoices.length !== 0 ||
    lastEvent?.type !== "jack_out" ||
    lastEvent.turnSerial !== turnSerial ||
    lastEvent.stateVersionBefore !== previous.stateVersion ||
    lastEvent.stateVersionAfter !== stateVersion ||
    lastEvent.publicPayload.actor !== "runner" ||
    lastEvent.publicPayload.actionType !== "jack_out" ||
    lastEvent.publicPayload.resolvedEffects?.length
  )
    return undefined;
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === signal.serverId,
  );
  const repeatedRun = input.legalActions.find(
    (action) =>
      action.actionId === exit.runActionId &&
      actionMatchesCurrentDecision(input, action) &&
      action.type === "start_run" &&
      action.source === "basic_action" &&
      action.payload?.serverId === server?.id,
  );
  return server &&
    repeatedRun &&
    runnerExposedIceReentryFacts(input, server) === exit.facts
    ? {
        actionId: repeatedRun.actionId,
        evidenceCode: `runner_repeated_basic_run_after_lethal_expose_exit:${server.id}`,
      }
    : undefined;
}

/** Bind the Engine's immediate viewing continuation to the selected expose. */
export function runnerRunExposeViewingBinding(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
  rootPlanInstanceId: string | undefined,
): RunnerRunOrigin["exposeViewingContinuation"] {
  const finish = input.legalActions.find(
    (action) => action.payload?.approachIceExposeViewDecision === "finish",
  );
  if (!finish) return undefined;
  const run = input.playerView.run;
  const source = finish.payload?.cardId;
  const target = finish.payload?.iceId;
  const position = run?.position;
  const ice =
    position?.kind === "ice"
      ? input.playerView.servers.find(
          (server) => server.id === run?.attackedServerId,
        )?.ice[position.iceIndex]
      : undefined;
  const sourceIsAvailable =
    input.playerView.own.rig?.some((card) => card.instanceId === source) ===
      true ||
    (run?.eventApproachIceExposeBeforeRez === true &&
      input.playerView.own.heapOrArchives.some(
        (card) =>
          card.instanceId === source &&
          card.known === true &&
          card.type === "event",
      ));
  const memory = previous?.runnerExposeInformationMemory?.find(
    (record) =>
      record.sourceCardInstanceId === source &&
      record.iceInstallation === finish.payload?.approachedIceInstallation &&
      record.serverId === run?.attackedServerId &&
      record.selectedAtStateVersion + 1 === input.playerView.stateVersion,
  );
  const exposeEvent = input.eventTail?.find(
    (event) =>
      event.stateVersionBefore === memory?.selectedAtStateVersion &&
      event.stateVersionAfter === input.playerView.stateVersion &&
      event.publicPayload?.actor === "runner" &&
      event.publicPayload.actionType === "trigger_ability" &&
      event.publicPayload.hiddenZoneAction === "approach_ice_expose",
  );
  const runParent = previous?.instances.find((instance) => {
    const state = instance.moduleState as {
      kind?: string;
      signal?: {
        windowId?: string;
        serverId?: string;
        rootPlanInstanceId?: string;
      };
    };
    return (
      instance.moduleId === "runner.convert_run_window" &&
      instance.parentInstanceId === rootPlanInstanceId &&
      state.kind === "run_window" &&
      state.signal?.windowId === `run:${run?.runId}` &&
      state.signal.serverId === run?.attackedServerId &&
      state.signal.rootPlanInstanceId === rootPlanInstanceId
    );
  });
  if (
    !rootPlanInstanceId ||
    input.side !== "runner" ||
    !run ||
    !isRunId(run.runId) ||
    run.phase !== "approach_ice" ||
    input.playerView.timingPoint !== "run.approach_ice" ||
    !actionMatchesCurrentDecision(input, finish) ||
    finish.type !== "trigger_ability" ||
    finish.source !== source ||
    typeof source !== "string" ||
    typeof target !== "string" ||
    finish.costs.length !== 0 ||
    ice?.instanceId !== target ||
    ice.known !== true ||
    !sourceIsAvailable ||
    !memory ||
    !exposeEvent ||
    !runParent ||
    previous?.side !== "runner" ||
    previous.rootForegroundInstanceId !== rootPlanInstanceId ||
    previous.stateVersion < memory.selectedAtStateVersion ||
    previous.stateVersion > input.playerView.stateVersion ||
    input.legalActions.some(
      (action) =>
        action.actionId !== finish.actionId &&
        !(
          action.type === "jack_out" &&
          action.payload?.approachIceExposeJackOut === true &&
          action.payload.cardId === source &&
          action.payload.iceId === target &&
          action.expiresAtStateVersion === input.playerView.stateVersion
        ),
    )
  ) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: [finish.actionId],
      owner: "continuation",
      ...(rootPlanInstanceId ? { planInstanceId: rootPlanInstanceId } : {}),
      removalCondition:
        "Bind the exact Engine viewing continuation to the immediately selected expose, same active Run root, source, ICE and state transition.",
    });
  }
  return {
    actionId: finish.actionId,
    rootPlanInstanceId,
    sourceCardInstanceId: source,
    targetIceInstanceId: target,
    serverId: run.attackedServerId,
    runId: run.runId,
    stateVersion: input.playerView.stateVersion,
  };
}
