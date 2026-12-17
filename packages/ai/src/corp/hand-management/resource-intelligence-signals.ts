import type { AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { CorpHandManagementSignal } from "./hand-management-types";

/** Only current public offers and concealed positions, never card identities. */
export function corpResourceIntelligenceSignals(
  input: AiDecisionInput,
): CorpHandManagementSignal[] {
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main"
  )
    return [];
  const concealed = new Set(
    (input.playerView.opponent.rig ?? [])
      .filter((c) => !c.known && c.hiddenRunnerResource === true)
      .map((c) => c.instanceId),
  );
  const exposedNow = new Set(
    input.playerView.publicEvents
      .filter(
        (e) =>
          e.turnSerial === input.playerView.turnSerial &&
          e.publicPayload.concealedRunnerResourceExposed === true,
      )
      .map((e) => e.publicPayload.hiddenResourceSlotId),
  );
  return input.legalActions.flatMap((action) => {
    if (
      !actionMatchesCurrentDecision(input, action) ||
      action.type !== "activated_card_ability"
    )
      return [];
    const kind = action.payload?.cardImplementationEffectKind;
    const slot = action.payload?.hiddenResourceSlotId;
    const exposure =
      kind === "expose_concealed_runner_resource" &&
      typeof slot === "string" &&
      concealed.has(slot);
    const tag =
      kind === "add_tags" && action.payload?.cardImplementationTagAmount === 1;
    if (!exposure && !tag) return [];
    const value = exposure ? (exposedNow.has(slot) ? -5 : 3) : -2;
    return [
      {
        handPlanId: `resource-intelligence:${action.actionId}`,
        phase: "public_resource_intelligence",
        priorityClass: "P6",
        sourceInstanceId: action.source,
        actionIds: [action.actionId],
        exactActionRoute: true,
        agendaCount: input.playerView.own.gripOrHq.filter(
          (c) => c.type === "agenda",
        ).length,
        handSize: input.playerView.own.gripOrHq.length,
        maximumHandSize: input.playerView.own.maxHandSize,
        concretePurposeCode: exposure
          ? "inspect_concealed_resource"
          : "tag_pressure",
        value,
        evidenceCode: exposure
          ? "current_visible_concealed_rig_slot"
          : "current_legal_paid_single_tag",
        routeValues: { [action.actionId]: value },
      },
    ];
  });
}
