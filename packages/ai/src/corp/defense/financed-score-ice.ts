import { remoteCapacity } from "../scoring-remote/scoring-remote-sites";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
  VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import {
  hasActiveCentralStop,
  installmentHorizon,
} from "./central-installment-budget";
import { latestCorpMandatoryDrawIndex } from "../../runtime/corp-economy/corp-defensive-draw";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { readCorpAgendaInstallScoreHorizon } from "../../actions/corp-agenda-install-score-horizon";
import {
  corpFundedCentralProtectionReserve,
  corpServerAgendaExposure,
} from "./corp-server-protection-reserve";
import { isRemoteServerId } from "@netgrid/shared";
import { visibleRunnerNextTurnPreparationCreditGain } from "@netgrid/engine";
import {
  currentCorpPlaybook,
  deckAgendaRequirements,
  hasInstallmentOperation,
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

export function blocksPublicRig(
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

export function freeOpeningAction(input: AiDecisionInput, action: LegalAction) {
  return (
    actionMatchesCurrentDecision(input, action) &&
    !action.choiceRequirements?.length &&
    !action.targetRequirements.length &&
    action.costs.every((cost) =>
      Object.keys(cost).every((k) => k === "credits" || k === "clicks"),
    ) &&
    actionClickCost(action) === 1 &&
    actionCreditCost(action) === 0
  );
}

// Search and remote staging need the same public stop. The current operation
// must revalidate the installed target after the board changes.
function fundedFirstLayer(
  input: AiDecisionInput,
  action: LegalAction,
  reserve: number,
  serverId: "new_remote" | "hq" | "rd",
) {
  const view = input.playerView,
    own = view.own;
  if (
    action.type !== "install_card" ||
    action.payload?.serverId !== serverId ||
    !freeOpeningAction(input, action) ||
    action.payload.postInstallRezQuoteComplete !== true ||
    action.payload.postInstallRezQuoteMandatoryAgendaPointCost !== 0
  )
    return false;
  const ice = own.gripOrHq.find((c) => c.instanceId === action.source);
  const cost = action.payload.postInstallRezQuoteFinalCredits;
  if (
    !ice?.known ||
    !ice.definitionId ||
    ice.type !== "ice" ||
    typeof cost !== "number" ||
    !Number.isSafeInteger(cost) ||
    cost <= own.credits
  )
    return false;
  const budget = termBudget(input, own.credits, cost);
  if (
    !budget.covered ||
    budget.creditsAfter < reserve ||
    budget.contracts !== 1
  )
    return false;
  const run = readPostInstallEffectiveRunQuote(
    action,
    ice.instanceId,
    ice.definitionId,
    serverId,
    view.stateVersion,
  );
  return run?.status === "known" && blocksPublicRig(input, ice, run.quote);
}

function financedOpeningMaterial(input: AiDecisionInput) {
  const { own } = input.playerView;
  return (
    currentCorpPlaybook(input)?.opening === "protected_score" &&
    own.agendaPoints === 0 &&
    input.playerView.opponent.agendaPoints === 0 &&
    (own.corpFutureFlexibleClicks?.[0] ?? 0) >= 3 &&
    hasInstallmentOperation(input)
  );
}
export function hasFinancedOpeningStop(
  input: AiDecisionInput,
  reserve: number,
) {
  const view = input.playerView;
  if (view.own.clicks < 3 || !financedOpeningMaterial(input)) return false;
  return input.legalActions.some((action) => {
    if (action.type === "install_card")
      return fundedFirstLayer(input, action, reserve + 3, "new_remote");
    if (
      action.type !== "play_operation" ||
      !action.source ||
      !hasInstallmentOperation(input, action.source) ||
      !freeOpeningAction(input, action) ||
      !action.payload?.operationFreeRezRunQuoteJson
    )
      return false;
    const cost = action.payload.targetRezCost;
    if (
      typeof cost !== "number" ||
      !Number.isSafeInteger(cost) ||
      cost <= view.own.credits
    )
      return false;
    const server = view.servers.find(
      (s) =>
        isRemoteServerId(s.id) &&
        remoteCapacity(view, s) === "vacant" &&
        s.ice.length === 1 &&
        s.ice[0]?.instanceId === action.payload?.targetCardId,
    );
    const ice = server?.ice[0];
    if (!server || !ice || ice.rezzed) return false;
    const budget = termBudget(input, view.own.credits, cost);
    if (
      budget.contracts !== 1 ||
      !budget.covered ||
      budget.creditsAfter - reserve < 3
    )
      return false;
    const quote = boundOperationFreeRezQuote(input, action);
    return (
      quote?.complete === true &&
      quote.cardId === ice.instanceId &&
      quote.targetServerId === server.id &&
      blocksPublicRig(input, ice, quote.effectiveRunQuote)
    );
  });
}

// With two clicks left, an exposed central can use the contract now.
// Preparing a vacant remote must not start rent before there is an agenda.
function stageOpeningFort(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  allocation: CorpCentralDefenseAllocation | undefined,
): CorpGenericDefenseSignal | undefined {
  const { own, servers } = input.playerView;
  if (
    input.playerView.timingPoint !== "corp_action.main" ||
    own.clicks !== 2 ||
    candidate.actionType !== "install_card" ||
    !candidate.sourceDefinitionId ||
    allocation?.status !== "known" ||
    [allocation.evidence.hq, allocation.evidence.rd].some(
      (e) => e.threat === "terminal",
    ) ||
    servers.some(
      (s) => isRemoteServerId(s.id) && (s.ice.length || s.root.length),
    ) ||
    !financedOpeningMaterial(input)
  )
    return;
  // Until a score target is known, leave one ICE available for the other fort.
  const hasAgenda = own.gripOrHq.some(
    (card) => card.known && card.type === "agenda",
  );
  if (
    !hasAgenda &&
    own.gripOrHq.filter((card) => card.known && card.type === "ice").length < 2
  )
    return;
  const last = latestCorpMandatoryDrawIndex(input);
  if (
    last < 0 ||
    !input.eventTail
      ?.slice(last + 1)
      .some((e) => e.type === "draw_card" && e.publicPayload?.actor === "corp")
  )
    return;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (!action || !action.source) return;
  const reserve = corpFundedCentralProtectionReserve(input) + 3;
  const central = allocation.selectedServerId;
  const exposed = allocation.evidence[central];
  // For the same ICE, compare the gain at the pressured central with an
  // empty remote. A future agenda cannot be counted as current exposure.
  const protectCentral =
    !hasAgenda &&
    exposed.expectedAgendaLoss.numerator > 0 &&
    exposed.recentSuccessfulAccessRunnerTurns > 0 &&
    exposed.installedIceCount === 0 &&
    servers.some((s) => s.id === central && !s.ice.length && !s.root.length);
  const serverId = action.payload?.serverId;
  if (serverId === "new_remote") {
    if (!fundedFirstLayer(input, action, reserve, serverId)) return;
    if (
      protectCentral &&
      input.legalActions.some(
        (other) =>
          other.source === action.source &&
          fundedFirstLayer(input, other, reserve, central),
      )
    )
      return;
  } else if (
    !protectCentral ||
    serverId !== central ||
    !fundedFirstLayer(input, action, reserve, serverId)
  )
    return;
  return {
    kind: "generic",
    phase: "install_defense_support",
    defenseId: `financed-fort:${candidate.actionId}`,
    serverId,
    sourceDefinitionIds: [candidate.sourceDefinitionId],
    actionIds: [candidate.actionId],
    immediateInstallSupport: true,
    urgent: false,
    value: 13,
    evidenceCode:
      serverId === central
        ? `corp_financed_opening_central:${central}:${candidate.actionId}`
        : `corp_financed_opening_remote:${candidate.actionId}`,
  };
}

// A terminal inventory is still relevant. Only an already active stop
// against the Runner's visible preparations can discharge that obligation.
// Before the first score, a protected race can spend through the score
// deadline. In calmer positions also retain the following installment.
function stagedScoreLease(
  input: AiDecisionInput,
  action: LegalAction,
  allocation: CorpCentralDefenseAllocation | undefined,
  reserve: number,
  leavingHq?: string,
) {
  const view = input.playerView,
    own = view.own;
  if (
    action.type !== "play_operation" ||
    !action.source ||
    !currentCorpPlaybook(input)?.reuseFinancedFort ||
    !hasInstallmentOperation(input, action.source) ||
    !freeOpeningAction(input, action) ||
    !action.payload?.operationFreeRezRunQuoteJson ||
    !view.opponent.rig ||
    view.opponent.rig.some((card) => !card.known) ||
    allocation?.status !== "known" ||
    own.corpCreditGainDebt ||
    own.corpEndTurnCreditObligation ||
    (own.corpFutureFlexibleClicks?.[0] ?? 0) < 3
  )
    return;
  const server = view.servers.find(
    (s) =>
      isRemoteServerId(s.id) &&
      remoteCapacity(view, s) === "vacant" &&
      s.ice.length === 1 &&
      s.ice[0]?.instanceId === action.payload?.targetCardId,
  );
  const ice = server?.ice[0];
  const cost = action.payload.targetRezCost;
  if (
    !server ||
    !ice?.known ||
    ice.rezzed ||
    typeof cost !== "number" ||
    !Number.isSafeInteger(cost) ||
    cost <= 0
  )
    return;
  const horizon = installmentHorizon(input, own.credits, cost);
  if (!horizon || horizon.budget.creditsAfter < reserve + 3) return;
  for (const id of ["hq", "rd"] as const) {
    // Only the agendas left behind count. This exception is consumed below
    // solely by the exact install project for the departing card.
    if (id === "hq" && leavingHq) continue;
    const risk = allocation.evidence[id];
    if (
      risk.expectedAgendaLoss.numerator > 0 ||
      (risk.threat === "terminal" && !hasActiveCentralStop(input, id))
    )
      return;
  }
  const firstScoreRace =
    own.agendaPoints === 0 &&
    (allocation.evidence.rd.threat === "terminal" ||
      allocation.evidence.hq.threat === "terminal") &&
    hasActiveCentralStop(input, "hq") &&
    hasActiveCentralStop(input, "rd");
  const available =
    horizon.budget.creditsAfter - (firstScoreRace ? 0 : horizon.nextDue);
  if (available < reserve + 3) return;
  const quote = boundOperationFreeRezQuote(input, action);
  if (
    !quote?.complete ||
    quote.cardId !== ice.instanceId ||
    quote.targetServerId !== server.id ||
    !blocksPublicRig(input, ice, quote.effectiveRunQuote)
  )
    return;
  return { serverId: server.id, available };
}

export function vacantContractSearchTarget(
  input: AiDecisionInput,
  reserve: number,
  allocation: CorpCentralDefenseAllocation | undefined,
) {
  if (input.playerView.own.clicks < 3) return;
  return stagedSearchFort(input, reserve, allocation);
}

export function retainsSearchFortAfterDraw(
  input: AiDecisionInput,
  allocation: CorpCentralDefenseAllocation | undefined,
) {
  const { own } = input.playerView;
  if (
    own.clicks > 2 ||
    !currentCorpPlaybook(input)?.reuseFinancedFort ||
    own.gripOrHq.some((c) => !c.known || c.type === "agenda")
  )
    return false;
  const last = latestCorpMandatoryDrawIndex(input);
  if (
    last < 0 ||
    !input.eventTail
      ?.slice(last + 1)
      .some((e) => e.type === "draw_card" && e.publicPayload?.actor === "corp")
  )
    return false;
  return (
    stagedSearchFort(
      input,
      corpFundedCentralProtectionReserve(input),
      allocation,
    ) !== undefined
  );
}

function stagedSearchFort(
  input: AiDecisionInput,
  reserve: number,
  allocation: CorpCentralDefenseAllocation | undefined,
) {
  const { own } = input.playerView;
  if (!currentCorpPlaybook(input)?.reuseFinancedFort) return;
  // With an open HQ we need to be able to move every possible hit out
  // immediately. The draw ends this plan. No contract is committed yet.
  if (!hasActiveCentralStop(input, "hq")) {
    if (
      own.agendaPoints !== 0 ||
      own.gripOrHq.some((c) => !c.known || c.type === "agenda") ||
      allocation?.status !== "known" ||
      allocation.evidence.rd.threat !== "terminal" ||
      !hasActiveCentralStop(input, "rd")
    )
      return;
    const requirements = deckAgendaRequirements(input);
    if (!requirements.length || !requirements.every(shortScoreRequirement))
      return;
  }
  for (const action of input.legalActions) {
    const lease = stagedScoreLease(input, action, allocation, reserve);
    if (lease) return lease.serverId;
  }
}

// A counter bank occupies the slot the next agenda could leave HQ for.
// A spare contract counts only with a real, independent HQ target.
export function needsVacantScoreFort(
  input: AiDecisionInput,
  allocation: CorpCentralDefenseAllocation,
) {
  if (
    allocation.status !== "known" ||
    allocation.evidence.rd.threat !== "terminal" ||
    hasActiveCentralStop(input, "hq")
  )
    return false;
  const hq = input.playerView.servers.find((s) => s.id === "hq");
  const ice = hq?.ice[0];
  if (!hq || hq.ice.length !== 1 || !ice?.known || ice.rezzed) return true;
  return !input.legalActions.some((a) => {
    if (
      a.type !== "play_operation" ||
      !a.source ||
      !hasInstallmentOperation(input, a.source) ||
      a.payload?.targetCardId !== ice.instanceId ||
      !freeOpeningAction(input, a) ||
      !a.payload.operationFreeRezRunQuoteJson
    )
      return false;
    const q = boundOperationFreeRezQuote(input, a);
    return (
      q?.complete === true &&
      q.cardId === ice.instanceId &&
      q.targetServerId === "hq" &&
      blocksPublicRig(input, ice, q.effectiveRunQuote)
    );
  });
}

// Removing one agenda is a substitute for defending HQ only when the
// remaining hand cannot cost any points and R&D is independently stopped.
export function soleExposedHqAgenda(
  input: AiDecisionInput,
  allocation: CorpCentralDefenseAllocation | undefined,
) {
  if (
    allocation?.status !== "known" ||
    allocation.evidence.hq.expectedAgendaLoss.numerator === 0 ||
    allocation.evidence.rd.expectedAgendaLoss.numerator > 0 ||
    !currentCorpPlaybook(input)?.reuseFinancedFort
  )
    return;
  const agendas = input.playerView.own.gripOrHq.filter(
    (c) => c.known && c.type === "agenda",
  );
  const sole = agendas.length === 1 ? agendas[0] : undefined;
  if (
    sole &&
    corpServerAgendaExposure(input, "hq", sole.instanceId)?.maximumPoints ===
      0 &&
    hasActiveCentralStop(input, "rd")
  )
    return sole.instanceId;
}

// Score supplies the exact agenda need. Defense may stage one ICE and
// re-evaluates the actual operation after installation, including its target.
export function financedScoreIce(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  projects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): CorpGenericDefenseSignal | undefined {
  const staged = stageOpeningFort(input, candidate, allocation);
  if (staged) return staged;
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
  if (!book?.financed || allocation?.status !== "known") return;
  const leavingHq = installing
    ? undefined
    : soleExposedHqAgenda(input, allocation);
  const reserve = corpFundedCentralProtectionReserve(input, leavingHq);
  const stagedLease = installing
    ? undefined
    : stagedScoreLease(input, action, allocation, reserve, leavingHq);
  // A nonterminal, known agenda can already be financed through its
  // score. Only a terminal threat requires the stricter staged proof.
  if (
    !stagedLease &&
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
    !stagedLease &&
    (book.opening !== "protected_score" ||
      own.gripOrHq.filter((c) => c.type === "agenda").length !== 1)
  )
    return;
  if (
    (!installing && !action.source) ||
    !hasInstallmentOperation(input, installing ? undefined : action.source)
  )
    return;
  const cost = installing
    ? action.payload?.postInstallRezQuoteFinalCredits
    : action.payload?.targetRezCost;
  if (
    typeof cost !== "number" ||
    (!stagedLease && cost <= own.credits) ||
    !Number.isSafeInteger(cost)
  )
    return;
  const credits = own.credits - candidate.costProfile.creditCost;
  if (credits < 0) return;
  const budget = termBudget(input, credits, cost);
  const clicks = own.corpFutureFlexibleClicks?.[0];
  if (!budget.covered || clicks === undefined) return;
  const score = projects.find((p) => {
    if (
      p.phase !== "install_agenda" ||
      p.serverId !== serverId ||
      !p.agendaInstanceId ||
      (leavingHq && p.agendaInstanceId !== leavingHq) ||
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
      head.type !== "install_card" ||
      !freeOpeningAction(input, head) ||
      head.payload?.serverId !== serverId
    )
      return false;
    const horizon = readCorpAgendaInstallScoreHorizon(input, head);
    if (stagedLease) {
      // If direct rez plus the complete score reserve fits, do not rent.
      const need = p.protectionNeed;
      if (
        !need ||
        need.parentProjectId !== p.projectId ||
        need.observedAtStateVersion !== view.stateVersion ||
        need.targetServerId !== serverId ||
        need.baseline.knowledge !== "known"
      )
        return false;
      const amount = need.scoreReserve.creditBreakdown.reduce(
        (sum, c) => sum + c.credits,
        0,
      );
      if (amount > stagedLease.available || amount + cost <= credits)
        return false;
    }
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
    if (q?.status !== "known" || !blocksPublicRig(input, ice, q.quote)) return;
  } else if (!stagedLease) {
    if (!action.payload?.operationFreeRezRunQuoteJson) return;
    const q = boundOperationFreeRezQuote(input, action);
    if (
      !q?.complete ||
      q.cardId !== ice.instanceId ||
      q.targetServerId !== serverId ||
      !blocksPublicRig(input, ice, q.effectiveRunQuote)
    )
      return;
  }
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
