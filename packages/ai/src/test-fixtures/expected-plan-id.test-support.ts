import type { AiDecisionInput } from "@netgrid/shared";
import { compactPlanInstanceId, type PlanInstanceIdentity } from "../plans/compact-plan-identity";

/** Specify the owner and objective independently of the selected plan. */
export function expectedPlanId(
  moduleId: PlanInstanceIdentity["moduleId"],
  dedupeKey: string,
) {
  return compactPlanInstanceId({ moduleId, dedupeKey });
}

export function expectedRunExecutor(input: Pick<AiDecisionInput, "playerView">) {
  const run = input.playerView.run;
  if (!run || run.runId === undefined) throw Error("Expected an active run");
  return expectedPlanId("runner.convert_run_window", `run:${run.runId}`);
}
