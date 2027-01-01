import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import type { RunnerDevelopmentInstallServices } from "./development-services";
import type { AiDecisionInput } from "@netgrid/shared";
import { currentRunnerSparePartMemoryFacts } from "../../actions/runner-spare-part-memory-facts";
import type { DiscardKeepScorer } from "../../runtime/discard-choice-selection";
import type { RunnerDevelopmentSignal } from "./development-types";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";

/** Development owns the MU need and the opportunity cost of binding a reusable donor.
 * The current mutation is Engine-quoted; the following install is reconsidered on a fresh frame. */
export function assessRunnerSparePartMemoryRoutes(
  input: AiDecisionInput,
  development: readonly RunnerHandDevelopmentEvaluation[],
  keepScore: DiscardKeepScorer | undefined,
  assessProgram: RunnerDevelopmentInstallServices["assessCard"],
) {
  const routes = input.legalActions.flatMap((action) => {
    const facts = currentRunnerSparePartMemoryFacts(input, action);
    return facts ? [{ action, facts }] : [];
  });
  if (!routes.length) return [];
  if (!keepScore) throw Error("spare_part_memory_retention_owner_missing");
  const scored = routes
    .map(({ action, facts }) => {
      const q = facts.quote;
      const beneficiary = development.find((e) => {
        const card = input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === e.cardInstanceId,
        );
        if (
          !card?.known ||
          card.type !== "program" ||
          typeof card.memoryCost !== "number" ||
          e.currentNeed === "none" ||
          e.currentNeed === "later" ||
          e.deferReason === "duplicate" ||
          e.deferReason === "no_current_need" ||
          card.memoryCost <= q.memoryLimitBefore - q.memoryUsed ||
          card.memoryCost > q.memoryLimitAfter - q.memoryUsed
        )
          return false;
        return input.legalActions.some(
          (a) =>
            a.type === "install_card" &&
            a.payload?.cardId === card.instanceId &&
            actionCreditCost(a) <=
              input.playerView.own.credits &&
            actionClickCost(a) +
              facts.profile.actions <=
              input.playerView.own.clicks,
        );
      });
      const retainedValue = keepScore(input, facts.target).total;
      if (!Number.isFinite(retainedValue))
        throw Error("spare_part_memory_retention_value_unknown");
      const program =
        beneficiary &&
        input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === beneficiary.cardInstanceId,
        );
      const sacrifice = program ? assessProgram(input, program) : undefined;
      const preservedRigValue =
        sacrifice?.selectedCandidates.reduce(
          (sum, c) => sum + c.sacrificePenalty,
          0,
        ) ?? 0;
      return { action, facts, beneficiary, retainedValue, preservedRigValue };
    })
    .sort(
      (a, b) =>
        a.retainedValue - b.retainedValue ||
        a.action.actionId.localeCompare(b.action.actionId),
    );
  return scored;
}

export function runnerSparePartMemoryDevelopments(
  input: AiDecisionInput,
  development: readonly RunnerHandDevelopmentEvaluation[],
  keepScore: DiscardKeepScorer | undefined,
  assessProgram: RunnerDevelopmentInstallServices["assessCard"],
): RunnerDevelopmentSignal[] {
  const scored = assessRunnerSparePartMemoryRoutes(
    input,
    development,
    keepScore,
    assessProgram,
  );
  return scored.map((route, i) => {
    const admitted =
      !!route.beneficiary &&
      !scored
        .slice(0, i)
        .some(
          (other) =>
            other.beneficiary &&
            other.facts.source.instanceId === route.facts.source.instanceId,
        );
    return {
      developmentId: `spare_part_memory:${route.action.actionId}`,
      definitionId: route.facts.quote.sourceDefinitionId,
      targetKind: "capability",
      phase: "execute",
      purposeCode: "release_current_program_memory_block",
      assignedDomainPlanIds: [],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: admitted,
      semanticActionTypes: ["card_ability.trigger"],
      actionIds: [route.action.actionId],
      priorityClass: admitted ? "P4" : "P6",
      value: admitted
        ? 180 + Math.min(240, Math.max(0, route.preservedRigValue))
        : -1,
      evidenceCode: admitted
        ? "spare_part_memory_has_current_consumer"
        : "spare_part_memory_deferred",
      evidenceCodes: [
        `spare_part_target:${route.facts.target.instanceId}`,
        `spare_part_recovery_value:${route.retainedValue}`,
        ...(route.beneficiary
          ? [`memory_consumer:${route.beneficiary.cardInstanceId}`]
          : []),
        `preserved_install_sacrifice_value:${route.preservedRigValue}`,
        "memory_capacity_from_current_engine_transition",
      ],
    } satisfies RunnerDevelopmentSignal;
  });
}
