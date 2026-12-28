import { semanticCandidatesByAction } from "../../actions/semantic-candidate-index";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { runnerFundingProgressValue } from "../../plans/runner-funding-contracts";
import { runnerCreditBankCoverageParentValue } from "./credit-bank-coverage-funding";
import type {
  PlanModule,
  PlanMaterialization,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import {
  runnerPlanProposal as proposal,
  runnerPlanAssessment as assessment,
  runnerPlanDomain,
} from "../../plans/runner-plan-module-support";
import type {
  RunnerCreditBankSignal,
  CreditBankState,
} from "./credit-bank-types";
import type { PlanInstance } from "../../plans/plan-kernel-types";
import { runnerFundingParentMaterialValue } from "../../plans/runner-funding-parent";
import { runnerCreditBankDefenseParentValue } from "./credit-bank-defense-funding";
import { runnerCreditBankLiquidityParentValue } from "./credit-bank-turn-liquidity";

export function createRunnerCreditBankModule(): PlanModule {
  return {
    moduleId: "runner.credit_bank",
    side: "runner",
    discover: (context) =>
      runnerPlanDomain<{ creditBanks: RunnerCreditBankSignal[] }>(
        context,
      ).creditBanks.map((signal) => {
        const funding = bankFunding(signal);
        return proposal({
          moduleId: "runner.credit_bank",
          dedupeKey: signal.bankId,
          moduleState: {
            kind: "credit_bank",
            phase: signal.phase,
            signal,
          } satisfies CreditBankState,
          priorityClass: signal.priorityClass,
          target: { kind: "bank", id: signal.bankId },
          routeExists: bankCandidates(context, signal).length > 0,
          blockerCode: `no_credit_bank_${signal.phase}_route`,
          evidenceCode:
            signal.evidenceCodes[0] ?? `runner_credit_bank_${signal.phase}`,
          ...(funding
            ? {
                parentInstanceId: funding.parentPlanInstanceId,
                // Liquidity is an alternative executor of a ready parent.
                ...(funding !== signal.liquidityFunding
                  ? { parentNeedId: funding.needId }
                  : {}),
              }
            : {}),
        });
      }),
    assess: (instance, context, portfolio) => {
      const signal = (instance.moduleState as CreditBankState).signal;
      const funding = bankFunding(signal);
      const parent = funding
        ? portfolio.instances.find(
            (candidate) =>
              candidate.instanceId === funding.parentPlanInstanceId,
          )
        : undefined;
      const parentValue = parent
        ? currentBankFundingParentValue(
            signal,
            parent,
            context.input.playerView.stateVersion,
          )
        : undefined;
      return assessment(
        instance,
        signal.priorityClass,
        bankCandidates(context, signal).length > 0 &&
          (!funding || parentValue !== undefined),
        parentValue ?? signal.value,
        portfolio.executorInstanceId,
      );
    },
    materialize: (instance, _currentAssessment, context) => {
      const signal = (instance.moduleState as CreditBankState).signal;
      const candidates = bankCandidates(context, signal);
      const prospectiveBuild =
        signal.phase === "install" &&
        signal.prospectivePlan?.build.kind === "activated" &&
        signal.prospectivePlan?.build.projection === "feasible_in_projection"
          ? signal.prospectivePlan.build
          : undefined;
      return {
        step: {
          stepId: `${instance.instanceId}:${signal.phase}`,
          capability: {
            capabilityId: `credit_bank_${signal.phase}`,
            semanticActionTypes: [
              ...new Set(
                candidates.map((entry) => entry.candidate.semanticActionType),
              ),
            ],
          },
          target: { kind: "bank", id: signal.bankId },
          purpose:
            signal.phase === "install"
              ? "Install the bound multi-turn credit bank."
              : signal.phase === "build"
                ? "Invest toward the revalidated spending budget without consuming protected liquid reserves."
                : signal.phase === "cash_out"
                  ? "Convert the stored bank value into a bound funding need."
                  : "Keep the credit-bank plan resident until its next admissible phase.",
        },
        candidates,
        ...(prospectiveBuild
          ? {
              continuation: {
                continuationId: `${instance.instanceId}:prospective:${prospectiveBuild.capabilityKey}`,
                trigger: "action_applied" as const,
                nextCapability: {
                  capabilityId: "credit_bank_build",
                  semanticActionTypes: ["card_ability.trigger"],
                  legalActionTypes: ["activated_card_ability"],
                  requiredSourceDefinitionIds: [
                    signal.prospectivePlan!.sourceDefinitionId,
                  ],
                },
                target: { kind: "bank" as const, id: signal.bankId },
                purpose:
                  "Rematerialize the exact current build capability after the bank installation is applied.",
              },
            }
          : {}),
      };
    },
  };
}

function currentBankFundingParentValue(
  signal: RunnerCreditBankSignal,
  parent: PlanInstance,
  stateVersion: number,
): number | undefined {
  if (signal.defenseFunding)
    return runnerCreditBankDefenseParentValue(
      parent,
      signal.defenseFunding,
      stateVersion,
    );
  if (signal.runFunding?.stateVersion === stateVersion)
    return runnerFundingParentMaterialValue(parent, signal.runFunding);
  if (signal.coverageFunding)
    return runnerCreditBankCoverageParentValue(
      parent,
      signal.coverageFunding,
      stateVersion,
    );
  if (signal.liquidityFunding)
    return runnerCreditBankLiquidityParentValue(
      parent,
      signal.liquidityFunding,
      stateVersion,
    );
  return undefined;
}

function bankFunding(signal: RunnerCreditBankSignal) {
  return signal.defenseFunding ?? signal.runFunding ?? signal.coverageFunding ?? signal.liquidityFunding;
}

function bankCandidates(
  context: PlanSchedulerContext,
  signal: RunnerCreditBankSignal,
): PlanMaterialization["candidates"] {
  const { input, actionCandidates } = context;
  if (signal.phase === "hold" || input.side !== "runner") return [];
  const actions = currentLegalActionsById(input);
  const candidates = semanticCandidatesByAction(input, actionCandidates);
  const funding = bankFunding(signal);
  const stepValue = !funding ? 0
    : signal.liquidityFunding && funding === signal.liquidityFunding
      ? runnerFundingProgressValue(signal.liquidityFunding.need.gap, signal.estimatedPayout)
      : signal.estimatedPayout;
  return [...new Set(signal.actionIds)].flatMap((id) => {
    const action = actions.get(id);
    if (!action || action.source !== signal.bankId) return [];
    return (candidates.get(id) ?? []).flatMap((candidate) => {
      if (
        candidate.actorSide !== "runner" ||
        candidate.stateVersion !== input.playerView.stateVersion ||
        candidate.sourceCardInstanceId !== signal.bankId ||
        candidate.actionType !== action.type
      ) return [];
      const matchesPhase = signal.phase === "install"
        ? action.type === "install_card" && candidate.semanticActionType === "install.card"
        : candidate.planOwnerBinding?.owner === "runner.credit_bank" &&
          candidate.planOwnerBinding.route === signal.phase;
      return matchesPhase ? [{ candidate, stepValue }] : [];
    });
  });
}
