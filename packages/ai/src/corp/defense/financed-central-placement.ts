import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import {
  currentCorpPlaybook,
  hasInstallmentOperation,
} from "../../corp-deck-playbook";
import { readPostInstallEffectiveRunQuote } from "../../runtime/post-install-ice-run-quote";
import { centralStopPreservesSavingActions } from "./central-counter-exposure";
import { additionalLeaseFits } from "./central-installment-budget";
import { blocksPublicRig, freeOpeningAction } from "./financed-score-ice";
import { hasFreePublicBreak } from "./visible-free-break";
import { boundOperationFreeRezQuote } from "./corp-defense-rez-support-facts";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";

// Bind only the current installation. The installed board must offer its
// own operation and target before Defense can actually sign the lease.
export function financedCentralPlacements(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  allocation: CorpCentralDefenseAllocation | undefined,
  projects: readonly CorpScoreProjectSignal[],
) {
  const view = input.playerView,
    own = view.own;
  const placements = new Map<string, CorpGenericDefenseSignal>();
  if (
    view.timingPoint !== "corp_action.main" ||
    own.clicks < 2 ||
    allocation?.status !== "known" ||
    allocation.canonicalNearTieCandidateServerIds.length === 2 ||
    !currentCorpPlaybook(input)?.reuseFinancedFort ||
    !hasInstallmentOperation(input) ||
    projects.some((p) => p.feasible && p.sameTurnCloseout)
  )
    return placements;
  const serverId = allocation.selectedServerId;
  const other = serverId === "rd" ? "hq" : "rd";
  const risk = allocation.evidence[serverId],
    alternative = allocation.evidence[other];
  const terminal = risk.threat === "terminal";
  if (
    risk.expectedAgendaLoss.numerator === 0 ||
    risk.installedIceCount !== 0 ||
    (!terminal &&
      (own.agendaPoints === 0 ||
        risk.threat !== "acute" ||
        risk.recentSuccessfulAccessRunnerTurns === 0)) ||
    alternative.threat === "terminal" ||
    !view.opponent.rig ||
    view.opponent.rig.some((c) => !c.known)
  )
    return placements;
  const target = view.servers.find((s) => s.id === serverId);
  if (!target || target.ice.length || target.root.length) return placements;
  const competing = view.servers.find((s) => s.id === other);
  for (const candidate of candidates) {
    if (
      candidate.actionType !== "install_card" ||
      !candidate.sourceDefinitionId
    )
      continue;
    const action = input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    );
    if (
      !action ||
      action.payload?.serverId !== serverId ||
      !freeOpeningAction(input, action) ||
      action.payload.postInstallRezQuoteComplete !== true ||
      action.payload.postInstallRezQuoteMandatoryAgendaPointCost !== 0
    )
      continue;
    const card = own.gripOrHq.find((c) => c.instanceId === action.source);
    const cost = action.payload.postInstallRezQuoteFinalCredits;
    if (
      !card?.known ||
      card.type !== "ice" ||
      card.definitionId !== candidate.sourceDefinitionId ||
      typeof cost !== "number" ||
      !Number.isSafeInteger(cost) ||
      cost <= own.credits ||
      !corpCardRoutePreservesScoreReserve(
        input,
        candidate,
        serverId,
        projects,
        "P3",
      ).preservesReserve
    )
      continue;
    const run = readPostInstallEffectiveRunQuote(
      action,
      card.instanceId,
      card.definitionId,
      serverId,
      view.stateVersion,
    );
    if (
      run?.status !== "known" ||
      !run.quote.subroutines.some((s) => s.type === "end_the_run") ||
      hasFreePublicBreak(card, run.quote, view.opponent.rig)
    )
      continue;
    // With uncertain passage, compare two actual uses of the same ICE and
    // rate. Exposure decides placement, never a claimed guaranteed stop.
    const comparable =
      alternative.expectedAgendaLoss.numerator === 0 &&
      competing?.ice.length === 1 &&
      competing.ice[0]?.definitionId === card.definitionId &&
      !competing.ice[0].rezzed &&
      input.legalActions.some(
        (a) =>
          a.type === "play_operation" &&
          a.source &&
          hasInstallmentOperation(input, a.source) &&
          freeOpeningAction(input, a) &&
          a.payload?.targetCardId === competing.ice[0]?.instanceId &&
          a.payload?.targetRezCost === cost &&
          a.payload.operationFreeRezRunQuoteJson &&
          boundOperationFreeRezQuote(input, a)?.targetServerId === other,
      );
    const stop = blocksPublicRig(input, card, run.quote);
    if (!stop && !comparable) continue;
    if (
      !additionalLeaseFits(input, serverId, own.credits, cost, terminal) &&
      !centralStopPreservesSavingActions(
        input,
        serverId,
        risk,
        card,
        run.quote,
        cost,
        2,
      )
    )
      continue;
    placements.set(action.actionId, {
      kind: "generic",
      defenseId: "central-lease:" + action.actionId,
      phase: "install_defense_support",
      serverId,
      sourceDefinitionIds: [card.definitionId],
      actionIds: [action.actionId],
      immediateInstallSupport: true,
      urgent: true,
      centralPressure: terminal ? "terminal" : "acute",
      value: 14,
      evidenceCode:
        "corp_financed_central_placement:" +
        serverId +
        ":" +
        (stop ? "public_stop" : "equal_lease_exposure"),
    });
  }
  return placements;
}
