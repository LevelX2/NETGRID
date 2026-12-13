import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { exactBasicLiquidCreditCandidate } from "../../actions/action-candidate-facts";
import { currentRunnerPrepaidRunQuote } from "../../actions/runner-prepaid-run-facts";
import type { AiDecisionInput } from "@netgrid/shared";
import { incomeRunPreparation } from "../../actions/income-run-preparation";
import { currentRunnerBreakerRepairFacts } from "../../actions/maintenance-breaker-repair-facts";
import { currentRunnerIncomeRepairQuote } from "../../actions/maintenance-income-repair-facts";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import {
  runnerRolesCoverCoverageGap,
  type RunnerBreakerCoverageRole,
} from "../../plans/runner-coverage-contracts";
import type { RunnerRunTargetEvaluation } from "../../runner-run-target-evaluation";
import type { RunnerRemoteContestSignalDraft } from "./remote-contest-route-assessment";
import { runnerTerminalRemoteContestIsDirectlyMandatory } from "./remote-contest-admission";

const classes: RunnerBreakerCoverageRole[] = [
  "breaker_wall",
  "breaker_code_gate",
  "breaker_sentry",
];

/** Compare the same threatened fort at the run boundary. A repair can
 * also complete the three basic breaker classes against one unknown ICE.
 * No assumed identity or guaranteed access is assigned to that ICE. */
export function prepareRemoteIncomeRun(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  targets: readonly RunnerRunTargetEvaluation[],
  base: RunnerRemoteContestSignalDraft,
): RunnerRemoteContestSignalDraft {
  const { own } = input.playerView;
  if (
    !base.terminalPatternThreat ||
    base.routePreparation ||
    base.purpose !== "contest" ||
    base.marginalValue <= 0 ||
    own.tags > 0 ||
    own.clicks < 2 ||
    !input.legalActions.some((a) => a.runnerIncomeRunPreparation) ||
    !candidates.some(exactBasicLiquidCreditCandidate)
  )
    return base;
  const same = targets.filter(
    (t) =>
      t.targetServerId === base.serverId &&
      t.routeQuote?.reachability === "conditional_access" &&
      t.routeQuote.unknownIceCount > 0 &&
      (runnerTerminalRemoteContestIsDirectlyMandatory(input, t) ||
        (t.pathPassability === "blocked_unpayable" &&
          t.recommendation === "gain_credits_first" &&
          (t.routeQuote.fundingGap ?? 0) > 0 &&
          t.prerunReserveQuote?.status === "satisfied" &&
          !t.runStartRedirects?.length &&
          t.iceDeflection?.prefer !== "allow" &&
          t.accessPayoffContestable === true &&
          t.knownAccessState !== "known_no_current_payoff" &&
          t.unavoidableVisibleIceHazardCount === 0 &&
          !t.visibleTraceTagHazardUnavoidable)),
  );
  if (!same.length) return base;
  const basic = same.find(
    (t) => t.runActionProjection.sourceKind === "basic_action",
  );
  const existingBurst = same
    .flatMap((t) => {
      const action = input.legalActions.find((a) => a.actionId === t.actionId);
      const q = action && currentRunnerPrepaidRunQuote(input, action);
      return q?.stage === "activation" ? [{ target: t, q }] : [];
    })
    .sort(
      (a, b) =>
        b.q.guaranteedNormalCreditsAfterStart -
        a.q.guaranteedNormalCreditsAfterStart,
    );
  const target = existingBurst[0]?.target ?? basic;
  if (!target || !target.routeQuote) return base;
  const pathCost = target.routeQuote.guaranteedKnownCost;
  const bestImmediate = Math.max(
    0,
    ...existingBurst.map((t) => t.q.guaranteedNormalCreditsAfterStart),
  );
  const active =
    own.rig?.filter(
      (c) =>
        c.type === "program" &&
        c.known &&
        c.rezzed &&
        !c.maintenance &&
        c.definitionId !== undefined,
    ) ?? [];
  const missing = classes.filter(
    (role) =>
      !active.some((card) =>
        runnerRolesCoverCoverageGap(
          rolesForDeckDoctrineCard(card.definitionId!),
          role,
        ),
      ),
  );
  const choices = input.legalActions
    .flatMap((a) => {
      const quote = incomeRunPreparation(a, input);
      if (!quote) return [];
      const income = currentRunnerIncomeRepairQuote(input, a);
      const breaker = currentRunnerBreakerRepairFacts(input, a);
      const restores =
        breaker &&
        missing.length === 1 &&
        runnerRolesCoverCoverageGap(
          rolesForDeckDoctrineCard(breaker.sourceDefinitionId),
          missing[0]!,
        ) &&
        target.routeQuote?.unknownIceCount === 1 &&
        pathCost === 0;
      if (a.type === "repair_card" && !income && !restores) return [];
      return quote.routes.flatMap((r) => {
        if (r.targetServerId !== base.serverId || r.remainingCredits < pathCost)
          return [];
        if (
          a.type === "activated_card_ability" &&
          !existingBurst.some(
            (t) => t.q.sourceCardInstanceId === r.incomeSourceId,
          )
        )
          return [];
        const perAction = income ? income.currentIncomePerAction : 1;
        const baseline = own.credits + (own.clicks - 1) * perAction;
        if (
          restores
            ? r.remainingCredits < own.credits
            : r.remainingCredits <= Math.max(baseline, bestImmediate)
        )
          return [];
        return [
          {
            actionId: a.actionId,
            restores: !!restores,
            credits: r.remainingCredits,
          },
        ];
      });
    })
    .sort(
      (a, b) =>
        Number(b.restores) - Number(a.restores) ||
        b.credits - a.credits ||
        a.actionId.localeCompare(b.actionId),
    );
  const best = choices[0];
  if (!best) return base;
  return {
    contestId: base.contestId,
    serverId: base.serverId,
    purpose: "contest",
    terminalPatternThreat: true,
    knownAgendaThreat: base.knownAgendaThreat,
    reachable: true,
    marginalValue: base.marginalValue,
    routePreparation: "prepare_income_run",
    preparationActionIds: [best.actionId],
    evidenceCode: `runner_remote_${best.restores ? "coverage_and_" : ""}income_preparation:${base.serverId}:${best.credits}`,
  };
}
