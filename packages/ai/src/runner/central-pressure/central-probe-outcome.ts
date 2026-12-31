import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";
import type { RunnerRunTargetEvaluation } from "../../runner-run-target-evaluation";
import {
  runnerHasCurrentBasicProbeAction,
  runnerObservedFreeStopEventId,
} from "../../run-analysis/runner-free-stop-observation";

/** Admission for the pressure owner's information route; current Engine
 * reachability and the known access payoff remain authoritative. */
export function runnerRepeatedFreeStopProbeEvidence(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
): string | undefined {
  if (
    (evaluation.targetServerId !== "hq" &&
      evaluation.targetServerId !== "rd") ||
    evaluation.runCommitment !== "probe_only" ||
    evaluation.routeQuote?.reachability === "guaranteed_access" ||
    !(
      evaluation.accessPayoff === "unknown" ||
      (evaluation.accessPayoff === "access_bonus" &&
        evaluation.knownAccessState === "unknown")
    ) ||
    !runnerHasCurrentBasicProbeAction(
      input,
      evaluation.actionId,
      evaluation.targetServerId,
    )
  )
    return undefined;
  const stoppedEventId = runnerObservedFreeStopEventId(
    input,
    evaluation.targetServerId,
  ) ?? priorFreeStopAfterRedirects(input, evaluation);
  return stoppedEventId
    ? `runner_central_information_probe_free_stop_already_observed:${evaluation.targetServerId}:${stoppedEventId}`
    : undefined;
}

// The earlier free stop is still informative only when the intervening
// turn financed paid redirects and every credit was spent on those runs.
// Use the bounded public tail, never the identity of the face-down ICE.
function priorFreeStopAfterRedirects(input: AiDecisionInput, target: RunnerRunTargetEvaluation) {
  const view = input.playerView;
  const server = target.targetServerId;
  const route = target.routeQuote;
  const ice = view.servers.find(s => s.id === server)?.ice;
  if (view.own.clicks !== 1 || view.opponent.credits !== 0 || view.run ||
      target.accessPayoff !== "unknown" || target.accessServerId !== server ||
      !target.visibleDuringRunRezSupport || target.prerunReserveQuote?.visibleCoverage !== "none" ||
      ice?.length !== 1 || ice[0]?.known || ice[0]?.rezzed ||
      route?.reachability !== "conditional_access" || route.unknownIceCount !== 1 ||
      route.conditionalReasons.length !== 1 || route.conditionalReasons[0] !== "unknown_ice_on_route" ||
      route.effects.length || route.fundingGap !== 0) return;

  const events = input.eventTail;
  let index = events.length;
  let version = view.stateVersion;
  function take(side: "runner" | "corp", type: string, turn: number) {
    const event = events[--index];
    const p = event?.publicPayload;
    if (!event || !p || event.turnSerial !== turn || event.type !== type ||
        p.actor !== side || p.actionType !== type || event.stateVersionAfter !== version ||
        event.stateVersionBefore !== version - 1 || p.counterMutations?.length ||
        p.creditChanges?.length || p.damageAmount || p.trashedCount ||
        p.publicVisibilityTransitions?.length ||
        (type !== "continue_run" && p.resolvedEffects?.length)) return;
    version = event.stateVersionBefore;
    return event;
  }
  function stop(turn: number) {
    const event = take("runner", "continue_run", turn);
    const p = event?.publicPayload;
    const effect = p?.resolvedEffects?.[0];
    if (!p?.encounterContinue || !p.encounterWillEndRun || p.result !== "ended" ||
        p.resolvedEffects?.length !== 1 || effect?.kind !== "resolve_subroutine" ||
        effect.subroutineType !== "end_the_run" || !p.sourceDefinitionId ||
        effect.sourceDefinitionId !== p.sourceDefinitionId ||
        !take("corp", "decline_rez", turn)) return;
    return event;
  }
  function basicRun(turn: number) {
    const p = take("runner", "start_run", turn)?.publicPayload;
    return p?.serverId === server && p.effectKind === "run" &&
      p.sourceDefinitionId === undefined && p.effectiveAccessCount === 1;
  }
  const turn = view.turnSerial;
  if (turn === undefined) return;
  let spent = 0;
  while (events[index - 1]?.type === "continue_run") {
    if (!stop(turn)) return;
    const redirect = take("corp", "resolve_choice", turn);
    const p = redirect?.publicPayload;
    const source = p?.sourceDefinitionId;
    if (!redirect || !p || redirect.visibilityClass !== "public" || source === undefined ||
        p.choiceId !== `corp_start_of_run_redirect_${redirect.stateVersionBefore}` ||
        p.corpCreditsAfter !== spent || typeof p.paidCredits !== "number" || p.paidCredits <= 0 ||
        !view.servers.some(s => s.id !== server && s.root.some(c =>
          c.known && c.rezzed && c.definitionId === source))) return;
    const ability = planningCardByDefinitionId(source)?.engine.corpUtility;
    if (ability?.kind !== "start_run_redirect_to_source_fort" ||
        ability.cost.credits !== p.paidCredits || !basicRun(turn)) return;
    spent += p.paidCredits;
  }
  if (!spent) return;
  if (events[index - 1]?.type === "resolve_choice") {
    const discard = take("corp", "resolve_choice", turn)?.publicPayload;
    if (!discard?.discardResolved || discard.hiddenZoneAction !== "discard_phase") return;
  }
  if (!take("corp", "end_turn", turn - 1)) return;
  while (events[index - 1]?.type === "gain_credit") {
    const gain = take("corp", "gain_credit", turn - 1)?.publicPayload;
    if (!gain || gain.sourceDefinitionId !== undefined || gain.gainCreditsAmount !== 1) return;
    spent--;
  }
  if (spent !== 0 || !take("corp", "mandatory_draw", turn - 1)?.publicPayload.corpMandatoryDrawCompleted ||
      !take("runner", "end_turn", turn - 1)) return;
  const stopped = stop(turn - 2);
  const rez = take("corp", "rez_ice", turn - 2)?.publicPayload;
  if (stopped && rez?.serverId === server && rez.rezCostPaid === 0 &&
      rez.installPlacement === "ice" && rez.installedPositionKey &&
      rez.cardDefinitionId === stopped.publicPayload.sourceDefinitionId && basicRun(turn - 2))
    return stopped.eventId;
}
