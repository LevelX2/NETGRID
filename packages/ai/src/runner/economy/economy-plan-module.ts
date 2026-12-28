import { runnerAssessedCandidates } from "../../plans/runner-assessed-candidates";
import { isBoundChoiceSource } from "@netgrid/shared";
import {
  runnerInstalledCardLiquidationCandidate,
  runnerInstalledCardCostExclusion,
} from "./installed-card-cost-assessment";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";
import { selfDamageFundingCandidate } from "./self-damage-funding-outcome";
import type { RunnerFundingNeedSignal } from "../../plans/runner-funding-contracts";
import { runnerHeapIncomePreparationMatchesCandidate } from "../../run-analysis/runner-heap-income-preparation";
import {
  runnerNeutralFundingNeedValue,
  runnerFundingProgressValue,
  validRunnerFundingNeedContract,
} from "../../plans/runner-funding-contracts";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { runnerFundingParentMaterialValue } from "../../plans/runner-funding-parent";
import type {
  PlanMaterialization,
  PlanModule,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import {
  runnerPlanProposal as proposal,
  runnerPlanAssessment as assessment,
  runnerPlanDomain,
} from "../../plans/runner-plan-module-support";
import type {
  EconomyState,
  RunnerInstalledCardLiquidationChoiceSignal,
  RunnerMaintenanceIncomeRepairSignal,
} from "./economy-types";
import {
  runnerFundingRouteCandidateIsMaterializable,
  runnerTurnLiquidityCandidateIsMaterializable,
} from "../../plans/runner-funding-candidates";

const routes = runnerAssessedCandidates(economyCandidates);

export function createRunnerEconomyModule(): PlanModule {
  return {
    moduleId: "runner.economy",
    side: "runner",
    discover: (context) => {
      const {
        fundingNeeds,
        installedCardLiquidationChoices = [],
        maintenanceIncomeRepairs = [],
      } = runnerPlanDomain<{
        fundingNeeds: RunnerFundingNeedSignal[];
        installedCardLiquidationChoices?: RunnerInstalledCardLiquidationChoiceSignal[];
        maintenanceIncomeRepairs?: RunnerMaintenanceIncomeRepairSignal[];
      }>(context);
      return [
        ...maintenanceIncomeRepairs
          .filter((signal) => signal.status === "restore_income")
          .map((signal) =>
            proposal({
              moduleId: "runner.economy",
              dedupeKey: `restore_income:${signal.sourceCardInstanceId}`,
              moduleState: {
                kind: "restore_income",
                signal,
              } satisfies EconomyState,
              priorityClass: "P5",
              target: { kind: "card", id: String(signal.sourceDefinitionId) },
              routeExists: incomeRepairCandidates(context, signal).length > 0,
              blockerCode: "installed_income_repair_no_current_route",
              evidenceCode: signal.evidenceCode,
            }),
          ),
        ...fundingNeeds
          .filter((need) => need.gap > 0)
          .map((need) => {
            const validSupportContract = validRunnerFundingNeedContract(
              need,
              context.input.playerView.stateVersion,
            );
            const assignedToBank =
              need.kind === "parent_plan_support" &&
              need.providerModuleId === "runner.credit_bank";
            const routeExists =
              validSupportContract &&
              !assignedToBank &&
              economyCandidates(context, need).length > 0;
            return proposal({
              moduleId: "runner.economy",
              dedupeKey: need.needId,
              moduleState: { kind: "economy", need } satisfies EconomyState,
              priorityClass: need.priorityClass,
              target: { kind: "capability", id: need.needId },
              routeExists,
              blockerCode: validSupportContract
                ? "no_compatible_credit_route"
                : need.kind === "develop_liquidity"
                  ? "invalid_turn_liquidity_revalidation"
                  : need.kind === "parent_plan_support"
                    ? "orphaned_funding_need"
                    : "invalid_funding_need_revalidation",
              evidenceCode: need.evidenceCode,
              ...(need.kind === "parent_plan_support" && !assignedToBank
                ? {
                    parentInstanceId: need.parentPlanInstanceId,
                    parentNeedId: need.needId,
                  }
                : {}),
            });
          }),
        ...installedCardLiquidationChoices.map((signal) =>
          proposal({
            moduleId: "runner.economy",
            dedupeKey: signal.conversionId,
            moduleState: {
              kind: "installed_card_liquidation_choice",
              signal,
            } satisfies EconomyState,
            priorityClass: signal.priorityClass,
            target: {
              kind: "card",
              id: String(signal.sourceResourceDefinitionId),
            },
            routeExists:
              installedCardLiquidationChoiceCandidates(context, signal).length >
              0,
            blockerCode: "installed_card_liquidation_choice_unavailable",
            evidenceCode:
              signal.evidenceCodes[0] ??
              "runner_installed_card_liquidation_choice_owned_by_economy",
          }),
        ),
      ];
    },
    assess: (instance, context, portfolio) => {
      const economyState = instance.moduleState as EconomyState;
      if (economyState.kind === "restore_income") {
        return assessment(
          instance,
          "P5",
          incomeRepairCandidates(context, economyState.signal).length > 0,
          economyState.signal.value,
          portfolio.executorInstanceId,
        );
      }
      if (economyState.kind === "installed_card_liquidation_choice") {
        const signal = economyState.signal;
        return assessment(
          instance,
          signal.priorityClass,
          installedCardLiquidationChoiceCandidates(context, signal).length > 0,
          signal.value,
          portfolio.executorInstanceId,
        );
      }
      const need = economyState.need;
      const parent = need.kind === "parent_plan_support"
        ? portfolio.instances.find((p) => p.instanceId === need.parentPlanInstanceId)
        : undefined;
      const parentMaterialValue = parent && need.kind === "parent_plan_support"
        ? runnerFundingParentMaterialValue(parent, need)
        : undefined;
      const parentIsResidentAndMaterial =
        need.kind === "portfolio_reserve" ||
        need.kind === "develop_liquidity" ||
        parentMaterialValue !== undefined;
      const supportContractValid = validRunnerFundingNeedContract(
        need,
        context.input.playerView.stateVersion,
      );
      const routeExists =
        !(
          need.kind === "parent_plan_support" &&
          need.providerModuleId === "runner.credit_bank"
        ) &&
        parentIsResidentAndMaterial &&
        supportContractValid &&
        routes.hasRoute(context, need);
      const result = assessment(
        instance,
        need.priorityClass,
        routeExists,
        need.kind === "parent_plan_support"
          ? (parentMaterialValue ?? need.gap * 10)
          : runnerNeutralFundingNeedValue(need),
        portfolio.executorInstanceId,
      );
      if (!parentIsResidentAndMaterial && need.kind === "parent_plan_support") {
        result.blockers = [
          {
            code: "orphaned_funding_need",
            owner: "plan_module",
            removable: true,
            resumeCondition: { code: "material_parent_plan_ready" },
          },
        ];
      } else if (!supportContractValid) {
        result.blockers = [
          {
            code: "invalid_funding_need_revalidation",
            owner: "plan_module",
            removable: true,
            resumeCondition: { code: "funding_need_revalidated" },
          },
        ];
      }
      return result;
    },
    materialize: (instance, _currentAssessment, context) => {
      const economyState = instance.moduleState as EconomyState;
      if (economyState.kind === "restore_income") {
        return {
          step: {
            stepId: `${instance.instanceId}:restore_income`,
            capability: {
              capabilityId: "restore_installed_repeatable_income",
              semanticActionTypes: ["card_state.repair"],
            },
            purpose:
              "Restore this exact installed income function; revalidate all later activations without crediting future income now.",
          },
          candidates: incomeRepairCandidates(context, economyState.signal),
        };
      }
      if (economyState.kind === "installed_card_liquidation_choice") {
        const signal = economyState.signal;
        const candidates = installedCardLiquidationChoiceCandidates(
          context,
          signal,
        );
        return {
          step: {
            stepId: `${instance.instanceId}:resolve_optional_liquidation`,
            capability: {
              capabilityId: "resolve_optional_installed_card_liquidation",
              semanticActionTypes: ["choice.resolve"],
            },
            purpose:
              "Resolve the current optional installed-card liquidation without inventing an unquoted target valuation.",
          },
          candidates,
        };
      }
      const need = economyState.need;
      const candidates = routes.materialize(context, need);
      return {
        step: {
          stepId: `${instance.instanceId}:fund:${need.needId}`,
          capability: {
            capabilityId: "gain_general_liquid_credits",
            semanticActionTypes: [
              ...new Set(
                candidates.map((entry) => entry.candidate.semanticActionType),
              ),
            ],
          },
          purpose:
            need.kind === "develop_liquidity"
              ? "Develop guaranteed immediate unrestricted Runner liquidity through the strongest exact current route."
              : `Close the bound credit gap ${need.needId}.`,
        },
        candidates,
      };
    },
  };
}

function incomeRepairCandidates(
  context: PlanSchedulerContext,
  signal: RunnerMaintenanceIncomeRepairSignal,
): PlanMaterialization["candidates"] {
  const domain = runnerPlanDomain<{
    maintenanceIncomeRepairs?: RunnerMaintenanceIncomeRepairSignal[];
  }>(context);
  const current = domain.maintenanceIncomeRepairs?.find(
    (entry) =>
      entry.actionId === signal.actionId &&
      entry.sourceCardInstanceId === signal.sourceCardInstanceId &&
      entry.sourceDefinitionId === signal.sourceDefinitionId &&
      entry.stateVersion === context.input.playerView.stateVersion &&
      entry.status === "restore_income",
  );
  if (!current) return [];
  return context.actionCandidates
    .filter(
      (c) =>
        c.actionId === current.actionId &&
        c.semanticActionType === "card_state.repair" &&
        c.stateVersion === current.stateVersion &&
        c.sourceCardInstanceId === current.sourceCardInstanceId &&
        c.costProfile.costKnownStatus === "known",
    )
    .map((candidate) => ({ candidate, stepValue: 0 }));
}

function installedCardLiquidationChoiceCandidates(
  context: PlanSchedulerContext,
  signal: RunnerInstalledCardLiquidationChoiceSignal,
): PlanMaterialization["candidates"] {
  const input = context.input;
  const choice = input.playerView.pendingChoice;
  const action = exactCurrentChoiceAction(input, choice);
  const option = choice?.options.find((o) => o.id === signal.selectedOptionId);
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === signal.sourceResourceInstanceId,
  );
  const selectsCard = signal.selectedCardInstanceId !== undefined;
  if (
    input.side !== "runner" ||
    choice?.kind !== "select_option" ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.choiceId !== signal.choiceId ||
    signal.sourceStateVersion !== input.playerView.stateVersion ||
    !isBoundChoiceSource(
      choice.source,
      "runner.installed_resource_trash_for_credits",
      {
        sourceCardId: signal.sourceResourceInstanceId,
        creditGain: signal.quote.gainCredits,
        stateVersion: signal.sourceStateVersion,
      },
    ) ||
    !Number.isSafeInteger(signal.quote.gainCredits) ||
    signal.quote.gainCredits <= 0 ||
    !Number.isFinite(signal.quote.retainedCardValue) ||
    signal.quote.retainedCardValue < 0 ||
    signal.quote.netLiquidationValue !==
      signal.quote.gainCredits - signal.quote.retainedCardValue ||
    !source?.known ||
    source.type !== "resource" ||
    source.definitionId !== signal.sourceResourceDefinitionId ||
    action?.actionId !== signal.actionId ||
    !option ||
    option.selectable === false ||
    (selectsCard
      ? option.value !== signal.selectedCardInstanceId ||
        !input.playerView.own.rig?.some(
          (c) => c.instanceId === signal.selectedCardInstanceId,
        ) ||
        signal.selectedCardInstanceId === signal.sourceResourceInstanceId ||
        signal.disposition !== "liquidate_proven_expendable" ||
        signal.quote.expendability !== "proven_redundant" ||
        signal.quote.netLiquidationValue <= 0
      : option.id !== "pass" ||
        option.value !== undefined ||
        !(
          (signal.disposition === "decline_nonpositive_conversion" &&
            signal.quote.netLiquidationValue <= 0) ||
          (signal.disposition === "decline_unproven_expendability" &&
            signal.quote.expendability === "unproven")
        ))
  )
    return [];
  return context.actionCandidates
    .filter(
      (candidate) =>
        candidate.actionId === signal.actionId &&
        candidate.semanticActionType === "choice.resolve",
    )
    .map((candidate) => ({ candidate, stepValue: 0 }));
}

function economyCandidates(
  context: PlanSchedulerContext,
  need: RunnerFundingNeedSignal,
): PlanMaterialization["candidates"] {
  const routeActionIds = new Set(
    need.kind === "develop_liquidity" ? need.actionIds : need.routeActionIds,
  );
  const paymentInstall =
    need.kind === "parent_plan_support" &&
    (need.driver.kind === "contest" || need.driver.kind === "run")
      ? need.routeAssessment.paymentInstall
      : undefined;
  const handPreparation =
    need.kind === "portfolio_reserve"
      ? need.routeAssessment.handPreparation
      : undefined;
  const heapPreparation =
    need.kind === "parent_plan_support" &&
    (need.driver.kind === "contest" || need.driver.kind === "run") &&
    need.driver.targetId ===
      need.routeAssessment.heapIncomePreparation?.targetServerId
      ? need.routeAssessment.heapIncomePreparation
      : undefined;
  const isHandPreparation = (candidate: ActionSemanticCandidate) =>
    handPreparation?.stateVersion === context.input.playerView.stateVersion &&
    handPreparation.drawActionId === candidate.actionId &&
    candidate.actionType === "draw_card" &&
    candidate.sourceKind === "basic_action" &&
    candidate.costProfile.costKnownStatus === "known" &&
    candidate.costProfile.clickCost === handPreparation.drawClickCost &&
    context.input.playerView.own.gripOrHq.some(
      (card) => card.instanceId === handPreparation.sourceCardInstanceId,
    ) &&
    context.actionCandidates.some(
      (entry) => entry.actionId === handPreparation.incomeActionId,
    );
  const isPaymentInstall = (candidate: ActionSemanticCandidate) =>
    paymentInstall?.actionId === candidate.actionId &&
    need.kind === "parent_plan_support" &&
    need.driver.targetId === paymentInstall.targetServerId &&
    context.actionCandidates.some(
      (entry) => entry.actionId === paymentInstall.runActionId,
    ) &&
    paymentInstall.sourceCardInstanceId === candidate.sourceCardInstanceId &&
    paymentInstall.sourceDefinitionId === candidate.sourceDefinitionId &&
    candidate.semanticActionType === "install.card" &&
    candidate.costProfile.costKnownStatus === "known" &&
    candidate.costProfile.clickCost === paymentInstall.installClickCost &&
    candidate.costProfile.creditCost === paymentInstall.installCreditCost;
  const isHeapPreparation = (candidate: ActionSemanticCandidate) =>
    heapPreparation !== undefined &&
    runnerHeapIncomePreparationMatchesCandidate(
      context.input,
      candidate,
      heapPreparation,
    );
  return context.actionCandidates.flatMap((original) => {
    if (
      !routeActionIds.has(original.actionId) ||
      context.actionDispositions?.some(
        (entry) => entry.actionId === original.actionId,
      )
    )
      return [];
    const fundingOutcome =
      need.kind !== "develop_liquidity"
        ? need.routeAssessment.selfDamageFunding
        : undefined;
    const candidate = selfDamageFundingCandidate(
      context.input,
      original,
      fundingOutcome?.sourceActionId === original.actionId
        ? fundingOutcome
        : undefined,
    );
    if (
      !candidate ||
      runnerInstalledCardCostExclusion(context.input, candidate)
    )
      return [];
    const currentCredits = context.input.playerView.own.credits;
    let netLiquidCreditGain: number;
    if (
      need.kind === "develop_liquidity" &&
      (runnerTurnLiquidityCandidateIsMaterializable(candidate) ||
        runnerInstalledCardLiquidationCandidate(context.input, candidate))
    ) {
      netLiquidCreditGain = candidate.economyProjection!.netLiquidCreditGain!;
    } else if (need.kind === "develop_liquidity") {
      return [];
    } else if (heapPreparation && isHeapPreparation(candidate)) {
      netLiquidCreditGain =
        heapPreparation.projectedRunCredits - currentCredits;
    } else if (handPreparation && isHandPreparation(candidate)) {
      netLiquidCreditGain =
        handPreparation.projectedEndCredits - currentCredits;
    } else if (paymentInstall && isPaymentInstall(candidate)) {
      netLiquidCreditGain =
        paymentInstall.netPaymentGain - paymentInstall.installCreditCost;
    } else if (runnerFundingRouteCandidateIsMaterializable(candidate)) {
      netLiquidCreditGain = candidate.economyProjection!.netLiquidCreditGain!;
    } else {
      return [];
    }
    return [
      { candidate, stepValue: runnerFundingProgressValue(need.gap, netLiquidCreditGain) },
    ];
  });
}
