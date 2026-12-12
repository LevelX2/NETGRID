import type { AiDecisionInput } from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { runnerProgramReserveProfile } from "../../runner-canonical-hint-semantics";
import { assessProgramReserveTargets } from "./program-reserve-targets";

/** Existing Run owner consumes Rig utility; no future install or credits are projected. */
export function programReserveRunPayoff(
  input: AiDecisionInput,
  successfulServerId: string | undefined,
) {
  let candidates: ReturnType<typeof assessProgramReserveTargets> | undefined;
  const evidence: string[] = [];
  const sourceCardInstanceIds: string[] = [],
    targetCardInstanceIds: string[] = [];
  let value = 0;
  for (const source of input.playerView.own.rig ?? []) {
    const profile = runnerProgramReserveProfile(
      source.definitionId
        ? AI_HINTS_BY_CARD.get(source.definitionId)
        : undefined,
    );
    if (
      !profile ||
      profile.server !== successfulServerId ||
      source.maintenance ||
      input.playerView.specialZones?.setAside.some(
        (c) => c.programReserve?.sourceCardId === source.instanceId,
      )
    )
      continue;
    candidates ??= assessProgramReserveTargets(
      input,
      input.playerView.own.heapOrArchives,
    );
    const target = candidates.shift();
    if (!target) break;
    sourceCardInstanceIds.push(source.instanceId);
    targetCardInstanceIds.push(target.card.instanceId);
    value += Math.min(100, 40 + target.value);
    evidence.push(`program_reserve_future_target:${target.card.instanceId}`);
  }
  return { value, evidence, sourceCardInstanceIds, targetCardInstanceIds };
}
