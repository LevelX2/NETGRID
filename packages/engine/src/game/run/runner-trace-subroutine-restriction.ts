import { nontraceSubroutineDealsDamage } from "@netgrid/shared";
import type { GameState, SubroutineDefinition } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

function runnerInstalledTraceBreakRestrictions(state: GameState): number {
  let reduction = 0;
  for (const id of state.runner.rig.resources) {
    const instance = state.cardInstances[id];
    if (!instance?.faceup || instance.maintenance || instance.controller !== "runner")
      continue;
    const rule = cardImplementationForDefinitionId(instance.definitionId)?.runnerUtilityLongtail;
    if (rule?.kind === "reduce_runner_base_link_and_prohibit_trace_break")
      reduction += rule.baseLinkReduction;
  }
  return reduction;
}

export function breakRestrictedByRunnerResources(
  state: GameState,
  subroutine: SubroutineDefinition,
): boolean {
  if (subroutine.type === "initiate_trace")
    return runnerInstalledTraceBreakRestrictions(state) > 0;
  return !!state.run?.nontraceDamageBreakRestriction && nontraceSubroutineDealsDamage(subroutine);
}

/** A Base Link penalty cannot consume temporary or after-bid Trace support. */
export function runnerBaseLinkAfterResourceRestrictions(state: GameState, totalBaseLink: number): number {
  return Math.max(0, totalBaseLink - runnerInstalledTraceBreakRestrictions(state));
}
