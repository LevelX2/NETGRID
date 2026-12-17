import type { AiDecisionInput, LegalAction, VisibleCard } from "@netgrid/shared";

export function visibleCorpOperationSources(input: AiDecisionInput): VisibleCard[] {
  if (input.side !== "corp") return [];
  const { own, specialZones } = input.playerView;
  return [
    ...own.gripOrHq.filter(c=>c.known && c.type==="operation"),
    ...(specialZones?.setAside ?? []).filter(c=>
      c.known && c.type==="operation" && c.faceup===false && c.controller==="corp" &&
      typeof c.hostedOn==="string" &&
      own.scoreArea.some(a=>a.known && a.type==="agenda" && a.instanceId===c.hostedOn && a.controller==="corp")),
  ];
}

export function visibleCorpOperationSource(input:AiDecisionInput,action:LegalAction) {
  if (action.side!=="corp" || action.type!=="play_operation") return;
  const source = visibleCorpOperationSources(input).find(c=>c.instanceId===action.source);
  if (!source) return;
  if (action.payload?.corpOperationOrigin === "scored_agenda_hosted") {
    const host = input.playerView.own.scoreArea.find(c=>c.instanceId===source.hostedOn);
    if (!host?.known || host.instanceId!==action.payload.corpOperationHostId ||
        host.definitionId!==action.payload.corpOperationHostDefinitionId) return;
    return { card:source, handConsumption:0 as const };
  }
  return input.playerView.own.gripOrHq.some(c=>c.instanceId===source.instanceId)
    ? { card:source, handConsumption:1 as const } : undefined;
}
