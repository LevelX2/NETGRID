import type {
  AiDecisionInput,
  VisibleCard,
  VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { readCorpAgendaInstallScoreHorizon } from "../../actions/corp-agenda-install-score-horizon";
import { corpFundedCentralProtectionReserve } from "./corp-server-protection-reserve";
import { isRemoteServerId } from "@netgrid/shared";
import { visibleRunnerNextTurnPreparationCreditGain } from "@netgrid/engine";
import {
  currentCorpPlaybook,
  installmentOperation,
  shortScoreRequirement,
  termBudget,
} from "../../corp-deck-playbook";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { readPostInstallEffectiveRunQuote } from "../../runtime/post-install-ice-run-quote";
import { assessCorpScoreProtection } from "../../runtime/corp-score-protection-assessment";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { boundOperationFreeRezQuote } from "./corp-defense-rez-support-facts";

function blocksPublicRig(
  input: AiDecisionInput,
  ice: VisibleCard,
  quote: VisibleEffectiveIceRunQuote,
) {
  const view = input.playerView,
    runner = view.opponent;
  if (
    !runner.rig ||
    view.runnerNextTurnCreditClicks === undefined ||
    !quote.subroutines.some((s) => s.type === "end_the_run")
  )
    return false;
  const path = assessCorpScoreProtection({
    serverIce: [{ ...ice, rezzed: true, effectiveRunQuote: quote }],
    runnerRig: runner.rig,
    runnerDeckCount: runner.deckCount,
    runnerCredits: runner.credits,
    runnerSetAside: view.specialZones?.setAside ?? [],
    ...(runner.memoryUsed === undefined
      ? {}
      : { runnerMemoryUsed: runner.memoryUsed }),
    ...(runner.memoryLimit === undefined
      ? {}
      : { runnerMemoryLimit: runner.memoryLimit }),
    runnerRunOnlyCredits: view.runnerNextRunBadPublicityCredits ?? 0,
    runnerCreditPoolHorizon: "next_runner_turn",
    runnerPreparationCreditClicks: visibleRunnerNextTurnPreparationCreditGain(
      runner.rig,
      view.runnerNextTurnCreditClicks,
    ),
    runnerPublicPreparedBreakers: visibleRunnerHeapBreakerPreparations(input),
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
  return (
    path.knowledge === "known" &&
    path.runnerAccessSuccessProbability.numerator === 0
  );
}

// Score supplies the exact agenda need. Defense may stage one ICE and
// re-evaluates the actual operation after installation, including its target.
export function financedScoreIce(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  projects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): CorpGenericDefenseSignal | undefined {
  const installing = candidate.actionType === "install_card";
  if (!installing && candidate.actionType !== "play_operation") return;
  const view = input.playerView,
    own = view.own;
  if (
    view.timingPoint !== "corp_action.main" ||
    own.clicks < (installing ? 3 : 2) ||
    !candidate.sourceDefinitionId ||
    candidate.costProfile.costKnownStatus !== "known" ||
    candidate.costProfile.additionalCosts.length ||
    candidate.costProfile.clickCost !== 1 ||
    candidate.costProfile.creditCost === undefined ||
    !projects.some((p) => p.phase === "install_agenda") ||
    projects.some((p) => p.feasible && p.sameTurnCloseout)
  )
    return;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (
    !action ||
    !actionMatchesCurrentDecision(input, action) ||
    action.choiceRequirements?.length ||
    action.targetRequirements.length
  )
    return;
  const server = installing
    ? view.servers.find((s) => s.id === action.payload?.serverId)
    : view.servers.find((s) =>
        s.ice.some((c) => c.instanceId === action.payload?.targetCardId),
      );
  const serverId = installing ? action.payload?.serverId : server?.id;
  if (
    typeof serverId !== "string" ||
    (serverId !== "new_remote" && !isRemoteServerId(serverId)) ||
    server?.root.some(
      (c) => !c.counterBankPreparationQuote || (c.advancementCounters ?? 0) > 0,
    ) ||
    (installing ? server?.ice.length : server?.ice.length !== 1)
  )
    return;
  const ice = installing
    ? own.gripOrHq.find((c) => c.instanceId === action.source)
    : server?.ice[0];
  if (!ice?.known || ice.type !== "ice" || !ice.definitionId || ice.rezzed)
    return;
  const book = currentCorpPlaybook(input);
  if (
    !book?.financed ||
    allocation?.status !== "known" ||
    [allocation.evidence.hq, allocation.evidence.rd].some(
      (e) => e.threat === "terminal",
    )
  )
    return;
  const pressing = [allocation.evidence.hq, allocation.evidence.rd].some(
    (e) => e.threat === "acute" || e.recentSuccessfulAccessRunnerTurns > 0,
  );
  if (
    pressing &&
    (book.opening !== "protected_score" ||
      own.gripOrHq.filter((c) => c.type === "agenda").length !== 1)
  )
    return;
  const op = own.gripOrHq.find(
    (c) =>
      c.known &&
      c.definitionId &&
      c.type === "operation" &&
      (!installing ? c.instanceId === action.source : true) &&
      c.playCost?.kind === "fixed" &&
      c.playCost.credits === 0 &&
      installmentOperation(c.definitionId),
  );
  if (!op) return;
  const cost = installing
    ? action.payload?.postInstallRezQuoteFinalCredits
    : action.payload?.targetRezCost;
  if (
    typeof cost !== "number" ||
    cost <= own.credits ||
    !Number.isSafeInteger(cost)
  )
    return;
  const credits = own.credits - candidate.costProfile.creditCost;
  if (credits < 0) return;
  const budget = termBudget(input, credits, cost);
  const clicks = own.corpFutureFlexibleClicks?.[0];
  if (!budget.covered || clicks === undefined) return;
  const reserve = corpFundedCentralProtectionReserve(input);
  const score = projects.find((p) => {
    if (
      p.phase !== "install_agenda" ||
      p.serverId !== serverId ||
      !p.agendaInstanceId ||
      p.actionIds?.length !== 1
    )
      return false;
    const agenda = own.gripOrHq.find(
      (c) => c.instanceId === p.agendaInstanceId,
    );
    const head = input.legalActions.find((a) => a.actionId === p.actionIds![0]);
    if (
      !agenda?.known ||
      agenda.type !== "agenda" ||
      !head ||
      head.source !== agenda.instanceId ||
      head.payload?.serverId !== serverId ||
      actionClickCost(head) !== 1 ||
      actionCreditCost(head) !== 0 ||
      head.costs.some((k) =>
        Object.keys(k).some((key) => key !== "credits" && key !== "clicks"),
      )
    )
      return false;
    const horizon = readCorpAgendaInstallScoreHorizon(input, head);
    return (
      horizon !== undefined &&
      shortScoreRequirement(horizon.advancementRequirement) &&
      horizon.advancementRequirement === agenda.advancementRequirement &&
      horizon.advancementRequirement <= budget.creditsAfter - reserve &&
      horizon.advancementRequirement <=
        Math.min(clicks, horizon.nextCorpTurnFlexibleClicks)
    );
  });
  if (!score) return;
  let run: VisibleEffectiveIceRunQuote;
  if (installing) {
    if (
      action.payload?.postInstallRezQuoteComplete !== true ||
      action.payload.postInstallRezQuoteMandatoryAgendaPointCost !== 0
    )
      return;
    const q = readPostInstallEffectiveRunQuote(
      action,
      ice.instanceId,
      ice.definitionId,
      serverId,
      view.stateVersion,
    );
    if (q?.status !== "known") return;
    run = q.quote;
  } else {
    if (!action.payload?.operationFreeRezRunQuoteJson) return;
    const q = boundOperationFreeRezQuote(input, action);
    if (
      !q?.complete ||
      q.cardId !== ice.instanceId ||
      q.targetServerId !== serverId
    )
      return;
    run = q.effectiveRunQuote;
  }
  if (!blocksPublicRig(input, ice, run)) return;
  return {
    kind: "generic",
    defenseId: `financed-score:${score.projectId}:${candidate.actionId}`,
    serverId,
    phase: installing ? "install_defense_support" : "activate_run_defense",
    sourceDefinitionIds: [candidate.sourceDefinitionId],
    actionIds: [candidate.actionId],
    ...(installing
      ? { immediateInstallSupport: true }
      : { targetIceInstanceId: ice.instanceId }),
    urgent: !installing,
    value: server ? 14 : 13,
    evidenceCode: `corp_financed_score_ice:${book.source}:${score.projectId}:due_${budget.due}:reserve_${budget.creditsAfter}`,
  };
}
