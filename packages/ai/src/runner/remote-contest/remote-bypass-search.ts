import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  CardDefinitionId,
  LegalAction,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import {
  projectInternalRunnerRunActions,
  type InternalRunActionProjection,
} from "../../actions/run-action-projection";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { RunnerRemoteContestSignal } from "../../plans/runner-tactical-plan-contracts";
import {
  buildRunnerEconomyPosture,
  evaluateRunnerRunTargets,
  type RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import { runnerKnownRemoteAccessDamageAmbushAssessment } from "../../runner-damage-threat-assessment";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import type { RunnerTerminalContestThreat } from "../../runtime/runner-terminal-contest-threat";
import {
  runnerGuaranteedUrgentRemoteCanSpendToZero,
  runnerTerminalRemoteContestIsDirectlyMandatory,
} from "./remote-contest-admission";
import type { RunnerRemoteContestSignalDraft } from "./remote-contest-route-assessment";

export function runnerTerminalBypassSearchSignal(
  input: AiDecisionInput,
  threat: RunnerTerminalContestThreat | undefined,
  runTargets: readonly RunnerRunTargetEvaluation[],
): RunnerRemoteContestSignalDraft | undefined {
  const view = input.playerView;
  if (
    input.side !== "runner" ||
    view.timingPoint !== "runner_action.main" ||
    view.pendingChoice ||
    view.run ||
    view.own.clicks !== 2 ||
    threat?.remoteServerIds.length !== 1 ||
    runTargets.some((route) =>
      runnerTerminalRemoteContestIsDirectlyMandatory(input, route),
    )
  )
    return undefined;

  const serverId = threat.remoteServerIds[0]!;
  const server = view.servers.find((entry) => entry.id === serverId);
  const [ice] = server?.ice ?? [];
  if (
    server?.ice.length !== 1 ||
    !ice?.known ||
    !ice.rezzed ||
    !ice.effectiveRunQuote?.subroutines.some(
      ({ type }) => type === "end_the_run",
    ) ||
    runnerKnownRemoteAccessDamageAmbushAssessment(input, serverId)
  )
    return undefined;

  const direct = runTargets.find(
    (route) =>
      route.targetServerId === serverId &&
      route.runActionProjection.actionType === "start_run" &&
      route.routeQuote?.reachability === "no_access" &&
      (route.pathPassability === "blocked_missing_coverage" ||
        route.pathPassability === "blocked_unpayable"),
  );
  if (!direct) return undefined;
  const projection = projectInternalRunnerRunActions({ input }).find(
    (route) =>
      route.action.actionId === direct.actionId &&
      route.targetServerId === serverId &&
      (route.accessServerId === undefined ||
        route.accessServerId === serverId) &&
      route.projectionStatus === "concrete_target",
  );
  if (!projection || actionClickCost(projection.action) !== 1) return undefined;

  // Deck accounting proves which definitions remain, without exposing stack
  // order or another side's cards. Validate the actual option after the search.
  const stack = ownStackDefinitions(input);
  if (!stack) return undefined;
  const bypass = stack
    .flatMap((id) => {
      const card = planningCardByDefinitionId(id);
      const ability = card?.engine.abilities?.find(
        (entry) => entry.kind === "on_play",
      );
      const effect = ability?.effects[0];
      const cost = card?.engine.characteristics.playCost;
      return card?.side === "runner" &&
        card.cardType === "event" &&
        ability?.costs === "printed" &&
        ability.effects.length === 1 &&
        !ability.condition &&
        !ability.sourceDisposition &&
        effect?.kind === "make_run" &&
        effect.target?.kind === "chosen_server" &&
        effect.bypassFirstIce === true &&
        Object.keys(effect).every((key) =>
          ["kind", "target", "bypassFirstIce", "visibility"].includes(key),
        ) &&
        cost?.kind === "fixed"
        ? [{ id, cost: cost.credits }]
        : [];
    })
    .sort((left, right) => left.cost - right.cost || left.id - right.id)[0];
  if (!bypass) return undefined;

  const sources = input.legalActions
    .flatMap((action) => {
      const source = view.own.gripOrHq.find(
        (card) => card.instanceId === action.source,
      );
      const id = source?.definitionId;
      if (
        !id ||
        !actionMatchesCurrentDecision(input, action) ||
        action.type !== "play_event" ||
        actionClickCost(action) !== 1
      )
        return [];
      const ability = planningCardByDefinitionId(id)?.engine.abilities?.find(
        (entry) =>
          entry.kind === "on_play" &&
          entry.capabilityKey === action.payload?.cardImplementationAbilityKey,
      );
      const effect = ability?.effects[0];
      return ability?.costs === "printed" &&
        ability.effects.length === 1 &&
        effect?.kind === "search_stack_to_grip" &&
        effect.filter === "any_card" &&
        effect.revealToCorp === false &&
        effect.shuffleAfterwards === true
        ? [{ action, id, cost: actionCreditCost(action) }]
        : [];
    })
    .sort(
      (left, right) =>
        left.cost - right.cost ||
        left.action.actionId.localeCompare(right.action.actionId),
    );
  const source = sources[0];
  if (
    !source ||
    !canFinishBypass(
      input,
      projection,
      source.action,
      source.cost + bypass.cost,
    )
  )
    return undefined;

  return {
    contestId: "remote:" + serverId,
    serverId,
    purpose: "contest",
    knownAgendaThreat: direct.scoreThreat,
    terminalPatternThreat: true,
    reachable: true,
    marginalValue: 1_400,
    evidenceCode: "runner_terminal_remote_bypass_search:" + serverId,
    preparationActionIds: [source.action.actionId],
    routePreparation: "search_for_bypass",
    remoteBypassSearch: {
      sourceActionId: source.action.actionId,
      sourceCardInstanceId: source.action.source,
      sourceDefinitionId: source.id,
      targetDefinitionId: bypass.id,
      observedAtStateVersion: view.stateVersion,
    },
  };
}

function ownStackDefinitions(
  input: AiDecisionInput,
): CardDefinitionId[] | undefined {
  const snapshot = (input as AiDecisionInputWithDeckCapabilities)
    .ownDeckSnapshot;
  if (snapshot?.side !== "runner") return undefined;
  const { own, specialZones } = input.playerView;
  const remaining = new Map(
    snapshot.cards.map(({ cardId, quantity }) => [cardId, quantity]),
  );
  if (remaining.size !== snapshot.cards.length) return undefined;
  const seen = new Set<string>();
  for (const card of [
    ...own.gripOrHq,
    ...(own.rig ?? []),
    ...own.heapOrArchives,
    ...own.scoreArea,
    ...(specialZones?.setAside ?? []),
    ...(specialZones?.removedFromGame ?? []),
  ]) {
    if (card.owner !== "runner" || seen.has(card.instanceId)) continue;
    const id = card.definitionId;
    const count = id ? remaining.get(id) : undefined;
    if (!card.known || !id || !count || count < 1) return undefined;
    remaining.set(id, count - 1);
    seen.add(card.instanceId);
  }
  const counts = [...remaining.entries()];
  if (
    counts.reduce((sum, [, count]) => sum + count, 0) !== own.stackOrRdCount
  ) {
    return undefined;
  }
  return counts.flatMap(([id, count]) => (count > 0 ? [id] : []));
}

function canFinishBypass(
  input: AiDecisionInput,
  projection: InternalRunActionProjection,
  search: LegalAction,
  totalCost: number,
): boolean {
  const view = input.playerView;
  if (totalCost > view.own.credits) return false;
  // Apply the known spend and first-ICE effect for the shared path quote.
  // Its current basic-run binding is only a reference for that quote.
  const projected = {
    ...input,
    playerView: {
      ...view,
      own: {
        ...view.own,
        clicks: view.own.clicks - 1,
        credits: view.own.credits - totalCost,
        gripOrHq: view.own.gripOrHq.filter(
          (card) => card.instanceId !== search.source,
        ),
      },
    },
  };
  const target = evaluateRunnerRunTargets(
    { input: projected },
    {
      projections: [{ ...projection, bypassFirstIce: true }],
      economy: buildRunnerEconomyPosture({ input: projected }),
    },
  )[0];
  return (
    !!target &&
    runnerGuaranteedUrgentRemoteCanSpendToZero(target) &&
    runnerTerminalRemoteContestIsDirectlyMandatory(projected, target)
  );
}

export function selectedRunnerRemoteBypassSearchOptionIds(
  input: AiDecisionInput,
  action: LegalAction,
  choice: NonNullable<AiDecisionInput["playerView"]["pendingChoice"]>,
  options: NonNullable<
    AiDecisionInput["playerView"]["pendingChoice"]
  >["options"],
  portfolio: ResidentPlanPortfolio | undefined,
): string[] | undefined {
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "runner.contest_remote" &&
      instance.executionState === "executor",
  );
  const state = executor?.moduleState as
    | {
        kind?: string;
        signal?: RunnerRemoteContestSignal;
      }
    | undefined;
  const bound = state?.signal?.remoteBypassSearch;
  if (state?.kind !== "remote_contest" || !bound) return undefined;

  const requirement = action.choiceRequirements?.find(
    ({ choiceId }) => choiceId === choice.choiceId,
  );
  const version = input.playerView.stateVersion;
  const presentation = choice.cardSearchPresentation;
  const exact =
    input.side === "runner" &&
    action.type === "resolve_choice" &&
    actionMatchesCurrentDecision(input, action) &&
    portfolio?.stateVersion === bound.observedAtStateVersion &&
    state.signal?.preparationActionIds?.length === 1 &&
    state.signal.preparationActionIds[0] === bound.sourceActionId &&
    version === bound.observedAtStateVersion + 1 &&
    choice.side === "runner" &&
    choice.stateVersion === version &&
    choice.kind === "select_cards" &&
    choice.sourceCardInstanceId === bound.sourceCardInstanceId &&
    choice.sourceCardDefinitionId === bound.sourceDefinitionId &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    requirement?.minSelections === 1 &&
    requirement.maxSelections === 1 &&
    presentation?.sourceZone === "stack" &&
    presentation.destination === "grip" &&
    presentation.selectableFilter === "any_card" &&
    presentation.reveal === "hidden" &&
    presentation.shuffleAfter === true;
  const selected =
    exact &&
    options.find(
      (option) =>
        requirement.optionIds.includes(option.id) &&
        option.card?.known === true &&
        option.card.owner === "runner" &&
        option.card.definitionId === bound.targetDefinitionId,
    );
  if (!selected)
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: version,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map(({ type }) => type),
      unresolvedActionIds: [action.actionId],
      owner: "continuation",
      ...(executor ? { planInstanceId: executor.instanceId } : {}),
      removalCondition:
        "Preserve the selected Remote search source and exact current Stack-to-Grip option.",
    });
  return [selected.id];
}
