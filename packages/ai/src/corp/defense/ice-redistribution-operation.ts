import { actionCreditCost } from "../../runtime/action-cost";
import type { AiDecisionInput } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";

/** Only propose the costly operation for a concrete board benefit. The
 * subsequent choices transact against fresh, private Engine geometry. */
export function iceRedistributionOperationSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): CorpGenericDefenseSignal | undefined {
  const view = input.playerView;
  if (
    input.side !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.run ||
    candidate.actionType !== "play_operation" ||
    candidate.sourceDefinitionId === undefined
  )
    return;
  const source = view.own.gripOrHq.find(
    (c) => c.known && c.instanceId === candidate.sourceCardInstanceId,
  );
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const rule = planningCardByDefinitionId(candidate.sourceDefinitionId)
    ?.engine.abilities?.flatMap((a) =>
      a.kind === "on_play" ? [...a.effects] : [],
    )
    .find((e) => e.kind === "redistribute_installed_corp_ice");
  if (
    !rule ||
    !source ||
    source.definitionId !== candidate.sourceDefinitionId ||
    !actionMatchesCurrentDecision(input, action) ||
    action.source !== source.instanceId
  )
    return;
  const creditCost = actionCreditCost(action);
  const forRez = view.own.credits - creditCost;
  if (!Number.isSafeInteger(forRez) || forRez < 0) return;
  const active = view.servers
    .flatMap((f) =>
      f.ice
        .filter(
          (c) =>
            c.known &&
            c.rezzed &&
            !c.maintenance &&
            (c.counters?.strain ?? 0) > 0,
        )
        .map((c) => ({ f, c, wear: c.counters?.strain ?? 0 })),
    )
    .sort(
      (a, b) => b.wear - a.wear || a.c.instanceId.localeCompare(b.c.instanceId),
    );
  const recoveredStrength = active
    .slice(0, rule.maximumIce)
    .reduce((sum, c) => sum + c.wear, 0);
  if (
    !active.length ||
    recoveredStrength < Math.max(3, Math.ceil(creditCost / 2))
  )
    return;
  const anchor = active[0]!;
  const agenda = anchor.f.root.some((c) => c.known && c.type === "agenda");
  return {
    kind: "generic",
    phase: "prepare_access_protection",
    defenseId: `ice-redistribution:${source.instanceId}:${anchor.c.instanceId}`,
    serverId: anchor.f.id,
    evidenceCode: `corp_ice_redistribution_recoverable_strain:${recoveredStrength}`,
    sourceDefinitionIds: [candidate.sourceDefinitionId],
    sourceCardInstanceId: source.instanceId,
    actionIds: [action.actionId],
    targetIceInstanceId: anchor.c.instanceId,
    ...(agenda ? { installedAccessReceiver: "agenda" as const } : {}),
    urgent: agenda && recoveredStrength >= 4,
    value: Math.min(540, 180 + recoveredStrength * 35 + (agenda ? 120 : 0)),
  };
}
