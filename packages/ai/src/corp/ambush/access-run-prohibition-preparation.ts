import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";

/** Closed mechanics profile; mixed/conditional effects retain their own evaluator. */
export function hasFreeAccessRunProhibition(definitionId: number): boolean {
  const effects =
    planningCardByDefinitionId(definitionId)?.engine.accessEffects;
  return (
    effects?.length === 1 &&
    effects[0]!.kind === "on_access" &&
    effects[0]!.installedSourceActivation === "any_rez_state" &&
    effects[0]!.sourceZones.includes("installed") &&
    effects[0]!.sourceZones.includes("hq") &&
    !effects[0]!.ignoreIfAccessedFrom?.length &&
    !effects[0]!.condition &&
    !effects[0]!.cost &&
    !effects[0]!.optional &&
    effects[0]!.effects.length === 1 &&
    effects[0]!.effects[0]!.kind ===
      "prohibit_accessed_fort_runs_until_turn_end"
  );
}

/** Ambush preparation compares observed repetition with keeping a free HQ trap.
 * This is a bounded strategic value, not a predicted denial of the current run.
 */
export function accessRunProhibitionInstallValue(
  input: AiDecisionInput,
  serverId: string,
): number | undefined {
  const turnSerial = input.playerView.turnSerial;
  const server = input.playerView.servers.find((s) => s.id === serverId);
  if (turnSerial === undefined || !server || serverId === "archives")
    return undefined;
  if (
    server.root.some(
      (card) =>
        card.known &&
        card.definitionId &&
        hasFreeAccessRunProhibition(card.definitionId),
    )
  )
    return undefined;
  const runs = new Set<number>();
  for (const event of input.eventTail) {
    if (event.turnSerial !== turnSerial - 1) continue;
    const payload = event.publicPayload;
    if (
      (payload.actionType === "start_run" && payload.serverId === serverId) ||
      payload.resolvedEffects?.some(
        (effect) => effect.kind === "start_run" && effect.serverId === serverId,
      )
    )
      runs.add(event.eventId);
  }
  // With no repeated-run evidence a click-free central source is retained.
  if (runs.size < 2) return undefined;
  return 100 + Math.min(3, runs.size) * 25;
}
