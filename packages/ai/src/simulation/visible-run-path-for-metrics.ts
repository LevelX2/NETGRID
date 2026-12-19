import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import type { AiDecisionInput } from "@netgrid/shared";
import { visibleRunnerPathTraceContext } from "../run-analysis/trace-rules-profile-planning";
import {
  runnerRunPathCreditBudgetWithVisiblePools,
  type assessKnownRezzedIcePath,
} from "../visible-run-analysis";

export function quoteVisibleRunnerPathForMetrics(
  input: AiDecisionInput,
  server: AiDecisionInput["playerView"]["servers"][number] | undefined,
  assess: typeof assessKnownRezzedIcePath,
) {
  const rig = input.playerView.own.rig ?? [];
  return assess(
    server?.ice ?? [],
    rig,
    runnerRunPathCreditBudgetWithVisiblePools(
      input.playerView.own.credits,
      rig,
    ),
    visibleInstalledRoot(server),
    input.playerView.opponent.credits,
    visibleRunnerPathTraceContext(input),
  );
}
