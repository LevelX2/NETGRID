import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import {
  currentRunnerProgramSwapFacts,
  currentRunnerProgramSwapInstallProjection,
  hasCurrentDirectProgramInstallAlternative,
} from "../../actions/runner-program-swap-facts";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../../visible-run-analysis";
import type { RunnerDevelopmentSignal } from "./development-types";

/** Development assesses exchanges without an active Coverage assignment; run plans use the real resulting board. */
export function runnerProgramSwapDevelopments(
  input: AiDecisionInput,
): RunnerDevelopmentSignal[] {
  return input.legalActions.flatMap((action) => {
    const f = currentRunnerProgramSwapFacts(input, action);
    if (!f) return [];
    const assessment = assessExchange(input, action, f);
    return [
      {
        developmentId: `program_swap:${action.actionId}`,
        definitionId: f.source.definitionId!,
        targetKind: "capability" as const,
        phase: "execute" as const,
        purposeCode: "preserve_program_and_prepare_funded_run",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: assessment.admitted,
        semanticActionTypes: ["install.card"],
        actionIds: [action.actionId],
        priorityClass: assessment.admitted ? ("P4" as const) : ("P6" as const),
        value: assessment.admitted ? 160 + assessment.savings : -1,
        evidenceCode: assessment.reason,
        evidenceCodes: [
          `return_program:${f.returned.instanceId}`,
          `install_program:${f.target.instanceId}`,
          ...(assessment.serverId
            ? [`prepared_server:${assessment.serverId}`]
            : []),
        ],
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}

function assessExchange(
  input: AiDecisionInput,
  action: LegalAction,
  f: NonNullable<ReturnType<typeof currentRunnerProgramSwapFacts>>,
) {
  const reject = (reason: string) => ({
    admitted: false,
    reason,
    savings: 0,
    serverId: undefined as string | undefined,
  });
  const projection = currentRunnerProgramSwapInstallProjection(input, action);
  if (!projection)
    return reject("runner_program_swap_outcome_requires_separate_projection");
  const cost = projection.cost;
  if (
    hasCurrentDirectProgramInstallAlternative(
      input,
      action,
      f.target.instanceId,
      cost,
    )
  )
    return reject("runner_program_swap_has_direct_install_alternative");
  const rig = input.playerView.own.rig ?? [];
  const prepared = projection.rigAfter;
  const budget = (credits: number, cards: VisibleCard[]) =>
    runnerRunPathCreditBudgetWithVisiblePools(credits, cards, {
      liquidCredits: credits,
    });
  let best:
    | {
        admitted: boolean;
        reason: string;
        savings: number;
        serverId: string | undefined;
      }
    | undefined;
  for (const server of input.playerView.servers) {
    if (
      !server.ice.length ||
      server.ice.some(
        (c) => !c.known || c.rezzed !== true || !c.effectiveRunQuote,
      )
    )
      continue;
    const before = assessKnownRezzedIcePath(
      server.ice,
      rig,
      budget(input.playerView.own.credits, rig),
      server.root,
      input.playerView.opponent.credits,
    );
    const after = assessKnownRezzedIcePath(
      server.ice,
      prepared,
      budget(input.playerView.own.credits - cost, prepared),
      server.root,
      input.playerView.opponent.credits,
    );
    if (
      !after.canReachAccess ||
      after.visibleBreakCost === undefined ||
      after.conditionalAccessReasons?.length ||
      after.conditionalRiskReasons?.length ||
      after.futureClicksLost
    )
      continue;
    const savings =
      before.visibleBreakCost === undefined
        ? 0
        : before.visibleBreakCost - after.visibleBreakCost - cost;
    if (!before.knownPathBlockedByMissingCoverage && savings <= 0) continue;
    if (!best || savings > best.savings)
      best = {
        admitted: true,
        reason: "runner_program_swap_prepares_known_funded_path",
        savings: Math.max(0, savings),
        serverId: server.id,
      };
  }
  return best ?? reject("runner_program_swap_has_no_current_funded_path_gain");
}
