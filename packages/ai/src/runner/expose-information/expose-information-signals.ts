import {
  archivesInspectionOpportunity,
  isArchivesHqInspection,
} from "../../run-analysis/runner-archives-hq-inspection";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { runnerInstalledExposureChoiceSignal } from "./expose-installed-choice-plan";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { currentRunnerInformationRepairFacts } from "../../actions/runner-information-repair-facts";
import type { AiDecisionInput } from "@netgrid/shared";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { runnerExposeInstalledOpportunity } from "./expose-installed-card-choice";
import { runnerExposedIceHasRezSupport } from "../run-window/run-window-expose-viewing";
import type {
  ExposeInformationState,
  RunnerExposeInformationSignal,
} from "./expose-information-types";

export function runnerExposeInformationSignals(
  input: AiDecisionInputWithDeckCapabilities,
  candidates: readonly ActionSemanticCandidate[],
  previous: ResidentPlanPortfolio | undefined,
): RunnerExposeInformationSignal[] {
  const installedChoice = runnerInstalledExposureChoiceSignal(input, previous);
  if (installedChoice) return [installedChoice];
  const currentServerId = input.playerView.run?.attackedServerId;
  const rememberedInstallations = new Set(
    (previous?.runnerExposeInformationMemory ?? []).flatMap((record) =>
      previous !== undefined &&
      previous.side === "runner" &&
      record.selectedAtStateVersion < input.playerView.stateVersion &&
      record.serverId === currentServerId
        ? [record.iceInstallation]
        : [],
    ),
  );
  const current = runnerCurrentExposeInformationSignal(
    input,
    previous,
    rememberedInstallations,
  );
  return [
    ...(current ? [current] : []),
    ...runnerProactiveExposeInformationSignals(input, candidates),
  ];
}

function runnerProactiveExposeInformationSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerExposeInformationSignal[] {
  if (input.side !== "runner" || input.playerView.run) return [];
  const opportunity = runnerExposeInstalledOpportunity(input);
  const unknownIcePositions = opportunity.unseenPositions.filter(
    (position) => position.area === "ice",
  );
  const unknownOutermostPositions = unknownIcePositions.filter((position) => {
    const server = input.playerView.servers.find(
      (entry) => entry.id === position.serverId,
    );
    return server !== undefined && position.index === server.ice.length - 1;
  });
  const actions = currentLegalActionsById(input);
  const groups = new Map<
    string,
    {
      entries: ActionSemanticCandidate[];
      eventKind?: "expose_outermost_ice_each_fort" | "expose_installed_cards";
    }
  >();
  for (const candidate of candidates) {
    const source = candidate.sourceCardInstanceId;
    const definition = candidate.sourceDefinitionId;
    if (
      !source ||
      !definition ||
      candidate.actorSide !== "runner" ||
      candidate.stateVersion !== input.playerView.stateVersion ||
      !AI_HINTS_BY_CARD.get(definition)?.planRoles?.includes("information")
    )
      continue;
    const action = actions.get(candidate.actionId);
    if (
      !action ||
      action.type !== candidate.actionType ||
      action.source !== source
    )
      continue;
    const eventKind =
      action.type === "play_event"
        ? informationEventEffect(candidate)?.kind
        : undefined;
    const installTool =
      action.type === "install_card" &&
      !(input.playerView.own.rig ?? []).some(
        (installed) => installed.definitionId === definition,
      );
    const activation =
      action.type === "activated_card_ability" &&
      candidate.semanticActionType === "card_ability.trigger" &&
      typeof action.payload?.targetServerId === "string" &&
      Number.isSafeInteger(action.payload.targetIceIndex);
    const repair =
      action.type === "repair_card" &&
      candidate.semanticActionType === "card_state.repair" &&
      currentRunnerInformationRepairFacts(input, action) !== undefined;
    if (!eventKind && !installTool && !activation && !repair) continue;
    // Measuring a different installation has a different observation and follow-up.
    const id = activation
      ? `card:${source}:ice:${action.payload!.targetServerId}:${action.payload!.targetIceIndex}`
      : `card:${source}`;
    const group = groups.get(id);
    if (group) group.entries.push(candidate);
    else
      groups.set(id, {
        entries: [candidate],
        ...(eventKind ? { eventKind } : {}),
      });
  }
  return [...groups].map(
    ([informationId, { entries: sourceCandidates, eventKind }]) => {
      sourceCandidates.sort((left, right) => {
        const leftAction = actions.get(left.actionId)!;
        const rightAction = actions.get(right.actionId)!;
        return (
          Number(leftAction.payload?.runnerProgramTrashBeforeInstall === true) -
            Number(
              rightAction.payload?.runnerProgramTrashBeforeInstall === true,
            ) ||
          (left.actionType === "repair_card" &&
          right.actionType === "repair_card"
            ? left.costProfile.creditCost! - right.costProfile.creditCost!
            : 0) ||
          left.actionId.localeCompare(right.actionId)
        );
      });
      const candidate = sourceCandidates[0]!;
      const guide = eventKind === "expose_outermost_ice_each_fort";
      const multiExpose = eventKind === "expose_installed_cards";
      const installTool = candidate.actionType === "install_card";
      const activation = candidate.actionType === "activated_card_ability";
      const repair = candidate.actionType === "repair_card";
      const action = actions.get(candidate.actionId)!;
      const inspection =
        installTool && isArchivesHqInspection(candidate.sourceDefinitionId!);
      const unknownHq = inspection
        ? archivesInspectionOpportunity(input)
        : undefined;
      const targetPositions = inspection
        ? []
        : activation
          ? unknownIcePositions.filter(
              (p) =>
                p.serverId === action?.payload?.targetServerId &&
                p.index === action.payload?.targetIceIndex,
            )
          : guide
            ? unknownOutermostPositions
            : multiExpose
              ? opportunity.unseenPositions
              : unknownIcePositions;
      const admissible = inspection
        ? unknownHq !== undefined &&
          input.playerView.servers.some(
            (s) => s.id === "archives" && s.ice.length === 0,
          ) &&
          input.legalActions.some(
            (a) => a.type === "start_run" && a.payload?.serverId === "archives",
          ) &&
          typeof candidate.costProfile.clickCost === "number" &&
          input.playerView.own.clicks > candidate.costProfile.clickCost
        : targetPositions.length > 0;
      return {
        kind: "proactive" as const,
        informationId,
        sourceCardInstanceId: candidate.sourceCardInstanceId!,
        sourceDefinitionId: candidate.sourceDefinitionId!,
        ...(inspection ? { archivesInspection: true as const } : {}),
        targetPositionKeys: targetPositions.map(
          (position) =>
            `${position.serverId}:${position.area}:${position.index}`,
        ),
        phase: admissible
          ? repair
            ? ("repair_information_tool" as const)
            : activation
              ? ("activate_information_tool" as const)
              : installTool
                ? ("install_information_tool" as const)
                : ("play_information_event" as const)
          : ("defer_known_information" as const),
        selectedActionId: candidate.actionId,
        actionIds: sourceCandidates.map((entry) => entry.actionId),
        rejectedActionIds: [],
        admissible,
        evidenceCodes: inspection
          ? [
              admissible
                ? "runner_archives_inspection_available"
                : "runner_archives_inspection_not_prepared",
              "runner_archives_inspection_unknown_hq:" + (unknownHq ?? 0),
              "runner_expose_information_source:" +
                candidate.sourceCardInstanceId,
            ]
          : [
              admissible
                ? "runner_expose_information_unknown_target_available"
                : "runner_expose_information_no_unknown_target",
              `runner_expose_information_unknown_targets:${targetPositions.length}`,
              ...(activation
                ? [
                    `runner_expose_information_position:${action.payload!.targetServerId}:${action.payload!.targetIceIndex}`,
                  ]
                : []),
              `runner_expose_information_source:${candidate.sourceCardInstanceId}`,
            ],
      };
    },
  );
}

function runnerCurrentExposeInformationSignal(
  input: AiDecisionInputWithDeckCapabilities,
  previous: ResidentPlanPortfolio | undefined,
  rememberedInstallations: ReadonlySet<string>,
): RunnerExposeInformationSignal | undefined {
  if (
    input.side !== "runner" ||
    input.playerView.timingPoint !== "run.approach_ice" ||
    !input.playerView.run
  ) {
    return undefined;
  }
  const attackedServerId = input.playerView.run.attackedServerId;
  const exposeActions = input.legalActions.filter(
    (action) =>
      action.side === "runner" &&
      action.type === "trigger_ability" &&
      action.payload?.approachIceExposeDecision === "expose",
  );
  const declineActions = input.legalActions.filter(
    (action) =>
      action.side === "runner" &&
      action.type === "trigger_ability" &&
      action.payload?.approachIceExposeDecision === "decline",
  );
  if (exposeActions.length === 0 && declineActions.length === 0) {
    return undefined;
  }
  const expose = exposeActions.length === 1 ? exposeActions[0] : undefined;
  const decline = declineActions.length === 1 ? declineActions[0] : undefined;
  const iceId =
    typeof expose?.payload?.iceId === "string"
      ? expose.payload.iceId
      : typeof decline?.payload?.iceId === "string"
        ? decline.payload.iceId
        : undefined;
  // The slot in iceId names the current view; only the public installation
  // recognises the same ICE in a later window.
  const iceInstallation = expose?.payload?.approachedIceInstallation;
  const sourceCardInstanceId =
    typeof expose?.payload?.cardId === "string"
      ? expose.payload.cardId
      : typeof decline?.payload?.cardId === "string"
        ? decline.payload.cardId
        : undefined;
  const origin = previous?.selectedActionOrigin;
  const rootPlanInstanceId =
    origin?.rootPlanInstanceId ?? previous?.rootForegroundInstanceId;
  const executorInstanceId =
    origin?.executorInstanceId ?? previous?.executorInstanceId;
  const root = previous?.instances.find(
    (instance) => instance.instanceId === rootPlanInstanceId,
  );
  const executor = previous?.instances.find(
    (instance) => instance.instanceId === executorInstanceId,
  );
  const executorState = executor?.moduleState as
    | {
        kind?: unknown;
        signal?: { serverId?: unknown };
      }
    | undefined;
  const exactWindow =
    input.legalActions.length === 2 &&
    expose !== undefined &&
    decline !== undefined &&
    iceId !== undefined &&
    expose.payload?.iceId === decline.payload?.iceId &&
    typeof iceInstallation === "string" &&
    decline.payload?.approachedIceInstallation === iceInstallation &&
    sourceCardInstanceId !== undefined &&
    expose.payload?.cardId === decline.payload?.cardId &&
    expose.expiresAtStateVersion === input.playerView.stateVersion &&
    decline.expiresAtStateVersion === input.playerView.stateVersion;
  const exactSelectedOrigin =
    previous !== undefined &&
    origin !== undefined &&
    origin.immediateChoicePolicy === "resolve_runner_run_start_order" &&
    (origin.sourceActionType === "start_run" ||
      origin.sourceActionType === "play_event" ||
      origin.sourceActionType === "activated_card_ability") &&
    previous.side === "runner" &&
    previous.stateVersion + 1 === input.playerView.stateVersion &&
    origin.selectedAtStateVersion === previous.stateVersion &&
    previous.rootForegroundInstanceId === origin.rootPlanInstanceId &&
    previous.executorInstanceId === origin.executorInstanceId;
  const executionLease = previous?.turnPlanExecutionLease;
  const turnPlanCommitment = previous?.turnPlanCommitment;
  const continuationEvents = (input.eventTail ?? []).filter(
    (event) =>
      previous !== undefined &&
      event.stateVersionBefore >= previous.stateVersion &&
      event.stateVersionAfter <= input.playerView.stateVersion,
  );
  const exactLeaseBinding =
    turnPlanCommitment?.status === "active" &&
    turnPlanCommitment.sequenceRootPlanInstanceId === rootPlanInstanceId &&
    executionLease !== undefined &&
    executionLease.commitmentId === turnPlanCommitment.commitmentId &&
    executionLease.sourcePlanId === turnPlanCommitment.sourcePlanId;
  const exactLeaseAndEventSequence =
    previous !== undefined &&
    previous.stateVersion < input.playerView.stateVersion &&
    exactLeaseBinding &&
    executionLease.currentBinding.stateVersion === previous.stateVersion &&
    continuationEvents.length >= 1 &&
    continuationEvents[0]?.stateVersionBefore === previous.stateVersion &&
    continuationEvents.every(
      (event, index) =>
        event.stateVersionAfter === event.stateVersionBefore + 1 &&
        (index === 0 ||
          continuationEvents[index - 1]?.stateVersionAfter ===
            event.stateVersionBefore),
    ) &&
    continuationEvents.at(-1)?.stateVersionAfter ===
      input.playerView.stateVersion &&
    continuationEvents[0]?.publicPayload?.actor === "runner" &&
    continuationEvents[0]?.publicPayload?.actionType ===
      executionLease.actionType;
  const exactTurnPlanLease =
    exactLeaseAndEventSequence &&
    (executionLease.actionType === "start_run" ||
      executionLease.actionType === "play_event" ||
      executionLease.actionType === "continue_run") &&
    continuationEvents
      .slice(1)
      .every(
        (event) =>
          event.publicPayload?.actor === "corp" &&
          (event.publicPayload?.actionType === "rez_ice" ||
            event.publicPayload?.actionType === "decline_rez" ||
            (event.publicPayload?.actionType === "rez_card" &&
              event.publicPayload?.installPlacement === "root" &&
              event.publicPayload?.serverId === attackedServerId)),
      );
  // A mandatory Corp run-start response can be private (redacted receipt)
  // or public (the Engine run-start redirect window's exact choice ID).
  // Bind only the first approach of the exact selected basic run; neither
  // the hidden choice identity nor its selected option is needed.
  const [runStart, corpResponse] = continuationEvents;
  const run = input.playerView.run;
  const exactRunStartResponse =
    exactLeaseAndEventSequence &&
    origin?.immediateChoicePolicy === "resolve_runner_run_start_order" &&
    origin.sourceActionType === "start_run" &&
    origin.selectedAtStateVersion === previous.stateVersion &&
    origin.continuedThroughStateVersion === previous.stateVersion &&
    origin.selectedActionId === executionLease.currentBinding.actionId &&
    executionLease.actionType === "start_run" &&
    continuationEvents.length === 2 &&
    runStart?.type === "start_run" &&
    runStart.turnSerial === input.playerView.turnSerial &&
    runStart.publicPayload.serverId === attackedServerId &&
    run.runId === runStart.stateVersionAfter &&
    run.phase === "approach_ice" &&
    run.position?.kind === "ice" &&
    run.position.serverId === attackedServerId &&
    run.position.iceIndex ===
      (input.playerView.servers.find((server) => server.id === attackedServerId)
        ?.ice.length ?? 0) -
        1 &&
    corpResponse?.type === "resolve_choice" &&
    corpResponse.turnSerial === runStart.turnSerial &&
    corpResponse.publicPayload.actor === "corp" &&
    corpResponse.publicPayload.actionType === "resolve_choice" &&
    ((corpResponse.visibilityClass === "private_to_side" &&
      corpResponse.publicPayload.redactedKind === "choice") ||
      (corpResponse.visibilityClass === "public" &&
        corpResponse.publicPayload.choiceId ===
          `corp_start_of_run_redirect_${corpResponse.stateVersionBefore}` &&
        corpResponse.publicPayload.targets?.choiceVisibility === "public"));
  const encounterResolution = input.eventTail?.find(
    (event) =>
      event.stateVersionBefore === executionLease?.currentBinding.stateVersion,
  );
  const [movement] = continuationEvents;
  const observedMovement = input.observedTurnPlanAction;
  const runId = input.playerView.run.runId;
  // The Engine-only move refreshes the portfolio at its pre-action version,
  // while the decision lease still identifies the previous encounter action.
  const exactEncounterContinuationLease =
    previous !== undefined &&
    exactLeaseBinding &&
    executionLease.actionType === "continue_run" &&
    executor?.moduleId === "runner.convert_run_window" &&
    runId !== undefined &&
    executor.dedupeKey === `run:${runId}` &&
    executor.target?.kind === "window" &&
    executor.target.id === `run:${runId}` &&
    continuationEvents.length === 1 &&
    encounterResolution?.type === "continue_run" &&
    encounterResolution.stateVersionBefore + 1 === previous.stateVersion &&
    encounterResolution.stateVersionAfter === previous.stateVersion &&
    encounterResolution.turnSerial === input.playerView.turnSerial &&
    encounterResolution.publicPayload.actor === "runner" &&
    encounterResolution.publicPayload.actionType === "continue_run" &&
    encounterResolution.publicPayload.serverId === attackedServerId &&
    encounterResolution.publicPayload.encounterContinue === true &&
    encounterResolution.publicPayload.encounterWillEndRun === false &&
    encounterResolution.publicPayload.result === "continued" &&
    movement?.type === "continue_run" &&
    movement.stateVersionBefore === previous.stateVersion &&
    movement.stateVersionAfter === input.playerView.stateVersion &&
    movement.stateVersionBefore + 1 === movement.stateVersionAfter &&
    movement.turnSerial === input.playerView.turnSerial &&
    movement.publicPayload.actor === "runner" &&
    movement.publicPayload.actionType === "continue_run" &&
    movement.publicPayload.serverId === attackedServerId &&
    movement.publicPayload.encounterContinue === undefined &&
    movement.publicPayload.result === "continued" &&
    observedMovement !== undefined &&
    observedMovement.matchId === input.matchId &&
    observedMovement.side === "runner" &&
    observedMovement.actionType === "continue_run" &&
    observedMovement.source === "game_rule" &&
    observedMovement.stateVersionBefore === movement.stateVersionBefore &&
    observedMovement.stateVersionAfter === movement.stateVersionAfter &&
    observedMovement.boundChoices.length === 0;
  // A last movement can open a delayed success intervention. Only the
  // public receipt for installation at this fort links it to a new approach.
  const installation = continuationEvents.at(-1);
  const opening = continuationEvents.at(-2);
  const source = installation?.publicPayload.sourceDefinitionId;
  const fort = input.playerView.servers.find((s) => s.id === attackedServerId);
  const exactReserveInstall =
    exactLeaseAndEventSequence &&
    executionLease.actionType === "continue_run" &&
    executor?.moduleId === "runner.convert_run_window" &&
    runId !== undefined &&
    executor.dedupeKey === `run:${runId}` &&
    executor.target?.kind === "window" &&
    executor.target.id === executor.dedupeKey &&
    run.phase === "approach_ice" &&
    run.position?.kind === "ice" &&
    run.position.iceIndex === 0 &&
    fort?.ice[0]?.instanceId === iceId &&
    fort?.ice[0]?.rezzed === false &&
    iceId === iceInstallation &&
    movement?.type === "continue_run" &&
    movement.publicPayload.result === "continued" &&
    movement.publicPayload.encounterContinue === undefined &&
    continuationEvents.every((event) =>
      event.turnSerial === input.playerView.turnSerial &&
      event.publicPayload.serverId === attackedServerId &&
      event.type === event.publicPayload.actionType
    ) &&
    (opening === movement ||
      (opening?.type === "decline_rez" &&
        opening.publicPayload.actor === "corp" &&
        continuationEvents.slice(1, -2).every((event) =>
          event.type === "rez_card" && event.publicPayload.actor === "corp" &&
          event.publicPayload.installPlacement === "root"
        ))) &&
    opening?.visibilityClass === "hidden_info_barrier" &&
    opening.publicPayload.redactedKind === "hidden_zone" &&
    opening.publicPayload.hiddenZoneAction === "p3_54_delayed_success_intervention_choice" &&
    opening.publicPayload.sourceDefinitionId === source &&
    installation?.type === "resolve_choice" &&
    installation.visibilityClass === "hidden_info_barrier" &&
    installation.publicPayload.actor === "corp" &&
    installation.publicPayload.redactedKind === "hidden_zone" &&
    installation.publicPayload.hiddenZoneAction === "successful_run_install_approach" &&
    typeof source === "number" &&
    fort.root.some((card) =>
      card.known && card.rezzed && card.definitionId === source
    ) &&
    planningCardByDefinitionId(source)?.engine.corpIceReserve?.installWindow ===
      "before_successful_run_finalizes_on_this_fort";
  const exactPlanBinding =
    previous !== undefined &&
    previous.side === "runner" &&
    rootPlanInstanceId !== undefined &&
    executorInstanceId !== undefined &&
    previous.rootForegroundInstanceId === rootPlanInstanceId &&
    previous.executorInstanceId === executorInstanceId &&
    root !== undefined &&
    executor !== undefined &&
    root.side === "runner" &&
    executor.side === "runner" &&
    executor.executionState === "executor" &&
    (executor.moduleId === "runner.pressure_central" ||
      executor.moduleId === "runner.contest_remote" ||
      executor.moduleId === "runner.convert_run_window") &&
    (executor.instanceId === root.instanceId ||
      executor.parentInstanceId === root.instanceId) &&
    (executorState?.kind === "central_pressure" ||
      executorState?.kind === "remote_contest" ||
      executorState?.kind === "run_window") &&
    executorState.signal?.serverId === input.playerView.run.attackedServerId &&
    (exactSelectedOrigin ||
      exactTurnPlanLease ||
      exactRunStartResponse ||
      exactReserveInstall ||
      exactEncounterContinuationLease);
  const previousExpose =
    executor?.moduleId === "runner.expose_information"
      ? (executor.moduleState as ExposeInformationState).signal
      : undefined;
  const previousRunParent = previous?.instances.find(
    (instance) =>
      runId !== undefined &&
      instance.side === "runner" &&
      instance.moduleId === "runner.convert_run_window" &&
      instance.parentInstanceId === rootPlanInstanceId &&
      instance.dedupeKey === `run:${runId}` &&
      instance.target?.kind === "window" &&
      instance.target.id === instance.dedupeKey,
  );
  const automaticProgress = continuationEvents.slice(1);
  const continuedAfterDecline =
    exactLeaseAndEventSequence &&
    previous.side === "runner" &&
    root?.side === "runner" &&
    executor?.side === "runner" &&
    executor.executionState === "executor" &&
    executor.instanceId === previous.executorInstanceId &&
    root.instanceId === previous.rootForegroundInstanceId &&
    executionLease.actionType === "trigger_ability" &&
    previousExpose?.kind === "run_window" &&
    previousExpose.phase === "decline_known_ice" &&
    previousExpose.selectedActionId ===
      executionLease.currentBinding.actionId &&
    previousExpose.runId !== undefined &&
    previousExpose.runId === input.playerView.run.runId &&
    previousExpose.serverId === attackedServerId &&
    previousExpose.sourceCardInstanceId === sourceCardInstanceId &&
    previousExpose.targetIceInstanceId !== undefined &&
    previousExpose.targetIceInstanceId !== iceId &&
    previousRunParent !== undefined &&
    previousExpose.rootPlanInstanceId === root.instanceId &&
    previousExpose.parentPlanInstanceId === executor.parentInstanceId &&
    (executor.parentInstanceId === root.instanceId ||
      executor.parentInstanceId === previousRunParent.instanceId) &&
    continuationEvents[0]?.publicPayload?.hiddenZoneAction ===
      "approach_ice_expose_decline" &&
    automaticProgress.some(
      (event) => event.publicPayload?.actor === "runner",
    ) &&
    automaticProgress.every((event) => {
      const payload = event.publicPayload;
      if (event.turnSerial !== input.playerView.turnSerial) return false;
      if (payload?.actor === "corp" && payload.actionType === "decline_rez") {
        // The approach-ICE decline is a rule action whose public event can
        // have no target. The surrounding events bind it to the same run.
        return (
          event.type === "decline_rez" &&
          (payload.serverId === undefined ||
            payload.serverId === attackedServerId)
        );
      }
      return (
        payload?.serverId === attackedServerId &&
        ((payload.actor === "corp" && payload.actionType === "rez_ice") ||
          (payload.actor === "runner" &&
            payload.actionType === "continue_run" &&
            payload.result === "continued" &&
            payload.encounterWillEndRun !== true))
      );
    });
  const boundParentPlanInstanceId = exactPlanBinding
    ? executorInstanceId
    : continuedAfterDecline
      ? previousRunParent.instanceId
      : undefined;
  const runPosition = input.playerView.run.position;
  const approachedServer = input.playerView.servers.find(
    (server) => server.id === input.playerView.run?.attackedServerId,
  );
  const approachedIce =
    runPosition?.kind === "ice"
      ? approachedServer?.ice[runPosition.iceIndex]
      : undefined;
  if (
    !exactWindow ||
    !rootPlanInstanceId ||
    !boundParentPlanInstanceId ||
    !approachedIce ||
    runPosition?.kind !== "ice" ||
    runPosition.serverId !== attackedServerId ||
    (approachedIce.known && approachedIce.instanceId !== iceId)
  ) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: input.legalActions.map((action) => action.actionId),
      owner: "continuation",
      ...(executorInstanceId ? { planInstanceId: executorInstanceId } : {}),
      removalCondition:
        "Resolve an approach-ICE expose window only from the exact active Runner run-plan origin, current source card and current visible approached ICE.",
    });
  }
  const previousViewing = previous?.runnerExposeInformationMemory?.find(
    (record) =>
      record.iceInstallation === iceInstallation &&
      record.sourceCardInstanceId === sourceCardInstanceId &&
      record.serverId === attackedServerId &&
      record.selectedAtStateVersion < input.playerView.stateVersion,
  );
  const previousUnfundedRezCredits =
    previousViewing?.previouslyUnfundedRezCredits;
  const priorRezObservationNeedsReview =
    previousUnfundedRezCredits !== undefined &&
    (input.playerView.opponent.credits >= previousUnfundedRezCredits ||
      runnerExposedIceHasRezSupport(approachedServer));
  const previouslyExitedLethalIce =
    previousViewing?.previouslyExitedLethalIce === true;
  const exposeUnknownIce =
    approachedIce.known === false &&
    (!rememberedInstallations.has(iceInstallation) ||
      priorRezObservationNeedsReview ||
      previouslyExitedLethalIce);
  const action = exposeUnknownIce ? expose : decline;
  const rejectedAction = exposeUnknownIce ? decline : expose;
  return {
    kind: "run_window",
    informationId: `ice:${iceInstallation}`,
    rootPlanInstanceId,
    parentPlanInstanceId: boundParentPlanInstanceId,
    serverId: input.playerView.run.attackedServerId,
    ...(input.playerView.run.runId !== undefined
      ? { runId: input.playerView.run.runId }
      : {}),
    sourceCardInstanceId,
    targetIceInstanceId: iceId,
    phase: exposeUnknownIce ? "expose_unknown_ice" : "decline_known_ice",
    selectedActionId: action.actionId,
    rejectedActionIds: [rejectedAction.actionId],
    admissible: true,
    evidenceCodes: [
      exposeUnknownIce
        ? "runner_expose_information_unknown_ice_target"
        : "runner_expose_information_repeated_known_ice_declined",
      ...(exposeUnknownIce && priorRezObservationNeedsReview
        ? ["runner_expose_information_prior_unfunded_rez_needs_current_view"]
        : []),
      ...(exposeUnknownIce && previouslyExitedLethalIce
        ? ["runner_expose_information_prior_lethal_exit_needs_current_view"]
        : []),
      `runner_expose_information_server:${input.playerView.run.attackedServerId}`,
      `runner_expose_information_target:${iceId}`,
      `runner_expose_information_source:${sourceCardInstanceId}`,
    ],
  };
}

/** The native capability key identifies the current ability; its mechanics
 * come from that exact CardSpec effect, not a list of supported key names. */
function informationEventEffect(candidate: ActionSemanticCandidate) {
  if (
    candidate.actionType !== "play_event" ||
    !candidate.sourceDefinitionId ||
    !candidate.abilityKey
  )
    return undefined;
  const ability = planningCardByDefinitionId(
    candidate.sourceDefinitionId,
  )?.engine.abilities?.find((a) => a.capabilityKey === candidate.abilityKey);
  if (ability?.kind !== "on_play" || ability.effects.length !== 1)
    return undefined;
  const effect = ability.effects[0];
  return effect?.kind === "expose_installed_cards" ||
    effect?.kind === "expose_outermost_ice_each_fort"
    ? effect
    : undefined;
}
