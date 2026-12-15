import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { isVisibleHardEndRunSubroutine } from "../../run-analysis/visible-subroutine-semantics";
import {
  currentEncounteredIceCard,
  currentEncounterRequiresFullBreak,
  currentEncounterUnbrokenSubroutineIndexes,
  currentRunRemainingIce,
} from "../../runtime/current-encounter";
import { projectKnownCorpCardAccessEffect } from "../../runtime/known-corp-card-access-effect-projection";
import { runnerEncounterPaymentForAction } from "../../runtime/runner-encounter-credit-budget";
import { breakSubroutineIndexesForAction } from "../../runtime/subroutine-indexes";

/** A terminal access can accept permanent damage, but only on a bound, survivable simple route. */
export function hasVisibleTerminalEncounterPass(
  input: AiDecisionInput,
  candidateFits: (
    action: AiDecisionInput["legalActions"][number],
  ) => boolean = () => true,
): boolean {
  const view = input.playerView;
  const run = view.run;
  if (
    input.side !== "runner" ||
    run?.phase !== "encounter_ice" ||
    !isRemoteServerId(run.attackedServerId) ||
    (run.accessServerOverride !== undefined &&
      run.accessServerOverride !== run.attackedServerId) ||
    (run.successfulServerId !== undefined &&
      run.successfulServerId !== run.attackedServerId) ||
    run.unpreventableCoreDamageAtRunEnd ||
    run.successfulRunSpendCreditsToDeny ||
    run.successfulRunFortIceTrashQuote ||
    run.pendingSequenceRunCount ||
    view.opponent.credits !== 0 ||
    currentEncounterRequiresFullBreak(input) ||
    currentRunRemainingIce(input).length !== 0
  )
    return false;

  const server = view.servers.find(({ id }) => id === run.attackedServerId);
  const encountered = currentEncounteredIceCard(input);
  const ice = encountered?.effectiveRunQuote;
  const pointsNeeded = view.agendaPointsToWin - view.own.agendaPoints;
  if (
    !server ||
    !encountered ||
    !ice?.iceGeometry ||
    pointsNeeded <= 0 ||
    server.statuses?.some((status) => status.kind === "run_prohibited")
  )
    return false;
  const adjuncts = server.root.filter((card) => card.type !== "agenda");
  if (adjuncts.length !== (ice.iceGeometry.kind === "temporary" ? 1 : 0))
    return false;
  for (const card of server.root) {
    if (!card.known || !card.definitionId) return false;
    const spec = planningCardByDefinitionId(card.definitionId);
    if (
      !spec ||
      projectKnownCorpCardAccessEffect({
        input,
        sourceDefinitionId: card.definitionId,
        sourceCard: card,
      }).status !== "not_applicable"
    )
      return false;
    const windows = spec.engine.fortRunWindows ?? [];
    if (card.type === "agenda" && windows.length) return false;
    if (
      card.type !== "agenda" &&
      (!card.rezzed ||
        windows.length !== 1 ||
        windows[0]?.kind !== "temporary_hq_ice_encounter_after_successful_run")
    )
      return false;
  }
  const winningAgendas = server.root.filter((card) => {
    const quote = card.effectiveStealCostQuote;
    return (
      card.type === "agenda" &&
      (card.agendaPoints ?? 0) >= pointsNeeded &&
      quote?.complete === true &&
      quote.stateVersion === view.stateVersion &&
      quote.serverId === server.id &&
      quote.agendaInstanceId === card.instanceId &&
      Number.isSafeInteger(quote.creditCost) &&
      quote.creditCost >= 0
    );
  });
  if (winningAgendas.length === 0) return false;

  const unbroken = currentEncounterUnbrokenSubroutineIndexes(input);
  return input.legalActions.some((action) => {
    if (
      !candidateFits(action) ||
      !actionMatchesCurrentDecision(input, action) ||
      action.type !== "break_subroutine" ||
      action.payload?.iceId !== encountered.instanceId ||
      action.costs.some((cost) =>
        Object.keys(cost).some((key) => key !== "credits"),
      ) ||
      action.payload?.runnerCostPenaltySupportContinuation === true
    )
      return false;
    const target = breakSubroutineIndexesForAction(action);
    if (
      ![...target].some((index) => {
        const subroutine = ice.subroutines[index];
        return (
          unbroken.has(index) &&
          subroutine &&
          isVisibleHardEndRunSubroutine(subroutine)
        );
      })
    )
      return false;
    let damage = 0;
    for (const index of unbroken) {
      if (target.has(index)) continue;
      const subroutine = ice.subroutines[index];
      // A paid jack-out term cannot alter this exact last-ICE winning route.
      if (subroutine?.type === "set_run_jack_out_additional_cost") continue;
      if (
        !subroutine ||
        subroutine.type !== "do_damage" ||
        typeof subroutine.amount !== "number" ||
        !Number.isSafeInteger(subroutine.amount) ||
        subroutine.amount < 0 ||
        subroutine.endRunAfterDamage
      )
        return false;
      damage += subroutine.amount;
    }
    // Leave one card before access; this narrow certificate does not model
    // replacements, alternative access, costs other than credits, or inner ICE.
    if (damage >= view.own.gripOrHq.length) return false;
    const payment = runnerEncounterPaymentForAction(input, action);
    return (
      payment.affordable &&
      winningAgendas.some(
        (card) =>
          card.effectiveStealCostQuote!.creditCost <=
          payment.creditsAfterPayment,
      )
    );
  });
}

/** A consumable break must not spend its only use clearing a jack-out fee
 * when the same bound source can instead unlock a verified terminal access. */
export function oneShotBreakWastesTerminalAccess(
  input: AiDecisionInput,
  action: AiDecisionInput["legalActions"][number],
): boolean {
  const ice = currentEncounteredIceCard(input)?.effectiveRunQuote;
  const targets = breakSubroutineIndexesForAction(action);
  if (
    !ice ||
    action.payload?.breakerReturnsToGripOnBreak !== true ||
    targets.size === 0 ||
    ![...targets].every(
      (index) =>
        ice.subroutines[index]?.type === "set_run_jack_out_additional_cost",
    )
  )
    return false;
  return hasVisibleTerminalEncounterPass(
    input,
    (candidate) =>
      candidate.actionId !== action.actionId &&
      candidate.source === action.source,
  );
}
