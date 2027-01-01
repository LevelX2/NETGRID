import { actionCreditCost } from "../../runtime/action-cost";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

/** Buy meaningful inner coverage only when the already offered ordinary install
 * would be no cheaper, and there is cash left to rez the ICE after installation. */
export function innermostHqIceOperationDefenseSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): CorpGenericDefenseSignal | undefined {
  if (
    input.side !== "corp" ||
    candidate.actionType !== "play_operation" ||
    input.playerView.run
  )
    return;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const p = action?.payload;
  if (
    !action ||
    !p ||
    p.operationInnermostIcePosition !== 1 ||
    p.operationInnermostIceInstallCostPaid !== 0 ||
    !actionMatchesCurrentDecision(input, action)
  )
    return;
  const source = input.playerView.own.gripOrHq.find(
    (c) => c.known && c.instanceId === action.source,
  );
  if (
    !source?.definitionId ||
    planningCardByDefinitionId(source.definitionId)?.engine.corpUtility
      ?.kind !== "install_hq_ice_innermost_without_install_costs"
  )
    return;
  const receiver = input.playerView.own.gripOrHq.find(
    (c) =>
      c.known &&
      c.type === "ice" &&
      c.instanceId === p.operationInnermostIcePrivateId &&
      c.definitionId === p.operationInnermostIcePrivateDefinitionId,
  );
  const fort = input.playerView.servers.find(
    (s) => s.id === p.operationInnermostIceServerId,
  );
  if (
    !receiver?.definitionId ||
    !fort ||
    fort.ice.map((c) => c.instanceId).join(",") !==
      p.operationInnermostIceBoundOrder
  )
    return;
  const cost = candidate.costProfile.creditCost;
  const printedRez =
    receiver.rezCost ??
    planningCardByDefinitionId(receiver.definitionId)?.engine.characteristics
      .numeric.rezCost;
  if (
    typeof cost !== "number" ||
    !Number.isSafeInteger(cost) ||
    cost < 0 ||
    typeof printedRez !== "number" ||
    input.playerView.own.credits - cost < printedRez
  )
    return;
  const direct = input.legalActions
    .filter(
      (a) =>
        a.type === "install_card" &&
        a.source === receiver.instanceId &&
        a.payload?.serverId === fort.id,
    )
    .map(actionCreditCost);
  if (direct.length && Math.min(...direct) < cost) return;
  // An exposed agenda behind already-passable or unrezzed ICE is a concrete receiver.
  const agenda = fort.root.some((c) => c.known && c.type === "agenda");
  const stopping =
    planningCardByDefinitionId(
      receiver.definitionId,
    )?.engine.printedSubroutines?.some((s) => s.kind === "end_the_run") ===
    true;
  if (!stopping || (!agenda && fort.id.startsWith("r") && fort.id !== "rd"))
    return;
  return {
    kind: "generic",
    phase: "prepare_access_protection",
    defenseId: `innermost-hq-ice-operation:${source.instanceId}:${receiver.instanceId}:${fort.id}`,
    serverId: fort.id,
    evidenceCode: `corp_affordable_innermost_operation_exact_ice:${receiver.instanceId}`,
    sourceDefinitionIds: [source.definitionId],
    sourceCardInstanceId: source.instanceId,
    actionIds: [action.actionId],
    targetIceInstanceId: receiver.instanceId,
    urgent: agenda && !fort.ice.some((ice) => ice.rezzed && !ice.maintenance),
    ...(agenda ? { installedAccessReceiver: "agenda" as const } : {}),
    value: agenda ? 430 : 180,
  };
}
