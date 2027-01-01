import { runnerDrawTaxCreditsRequired, visibleRunnerDrawTaxSourceCosts } from "@netgrid/engine";
import { installationRewardDevelopments } from "./installation-reward-development";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { currentNormalMaintenanceDrawPreparation } from "../../actions/runner-normal-maintenance-preparation-facts";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type {
  DevelopmentState,
  RunnerDevelopmentSignal,
} from "./development-types";

const rewardFamilies = {
  "maintenance.normal_completion_draw": "normalMaintenanceReward",
  "installation.first_reinstallation_draw": "runnerInstallationReward",
  "damage.first_suffered_draw": "firstDamageReward",
} as const;

function facts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "runner" ||
    !choice ||
    !Object.hasOwn(rewardFamilies, choice.source)
  )
    return;
  const source = choice.source as keyof typeof rewardFamilies;
  const action = exactCurrentChoiceAction(input, choice);
  const installed = input.playerView.own.rig?.find(
    (c) => c.instanceId === choice.sourceCardInstanceId,
  );
  const spent =
    source === "maintenance.normal_completion_draw"
      ? input.playerView.own.heapOrArchives.find(
          (c) => c.instanceId === choice.sourceCardInstanceId,
        )
      : undefined;
  const card = installed ?? spent;
  const engine =
    card?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(card.definitionId)?.engine;
  const funding = engine?.restrictedHostedCreditSource;
  const amount =
    spent && funding?.availability === "runner_installed"
      ? funding.drawAfterLastMaintenanceCredit
      : engine?.[rewardFamilies[source]]?.effect.amount;
  const option = choice.options.find((o) => o.id === "draw");
  const projection = option?.runnerDrawProjection;
  if (
    !action ||
    !card?.known ||
    !amount ||
    card.definitionId !== choice.sourceCardDefinitionId ||
    choice.kind !== "select_option" ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length !== 2 ||
    option?.metadata?.amount !== amount ||
    !projection ||
    ["draw", "decline"].some(
      (id) =>
        !choice.options.some(
          (o) => o.id === id && o.value === id && o.selectable !== false,
        ),
    )
  )
    throw Error("runner_normal_maintenance_draw_engine_binding_invalid");
  return { choice, action, card, projection, source };
}

/** Current hand development only: take real hand growth when visible draw taxes
 * are affordable; decline an empty/no-growth draw or unfunded visible taxes. */
export function normalMaintenanceDrawDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerDevelopmentSignal[] {
  const wear = currentMaintenanceWear(input);
  if (wear) {
    if (
      !candidates.some(
        (c) =>
          c.actionId === wear.action.actionId &&
          c.semanticActionType === "choice.resolve",
      )
    )
      throw Error("runner_normal_maintenance_wear_semantics_missing");
    return [
      {
        developmentId: `normal-maintenance-wear:${wear.choice.choiceId}`,
        targetKind: "capability",
        definitionId: wear.card.definitionId!,
        phase: "execute",
        purposeCode: "resolve_current_optional_maintenance_ice_wear",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["choice.resolve"],
        actionIds: [wear.action.actionId],
        priorityClass: "P3",
        value: 1000,
        evidenceCode: "normal_maintenance_visible_rezzed_ice_target",
        normalMaintenanceWearChoice: {
          choiceId: wear.choice.choiceId,
          actionId: wear.action.actionId,
          stateVersion: input.playerView.stateVersion,
          sourceCardId: wear.card.instanceId,
          selectedOptionId: wear.option,
        },
      },
    ];
  }
  const f = facts(input);
  if (!f)
    return [
      ...normalMaintenanceRepairDevelopments(input, candidates),
      ...installationRewardDevelopments(input, candidates),
    ];
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("runner_normal_maintenance_draw_semantics_missing");
  const draw =
    f.projection.projectedNetHandDelta > 0 &&
    runnerDrawTaxCreditsRequired(f.projection.projectedGrossDrawCount, visibleRunnerDrawTaxSourceCosts(input.playerView.servers)) <=
      input.playerView.own.credits;
  return [
    {
      developmentId: `optional-reward-draw:${f.choice.choiceId}`,
      targetKind: "capability",
      definitionId: f.card.definitionId!,
      phase: "execute",
      purposeCode: "resolve_current_optional_reward_draw",
      assignedDomainPlanIds: [],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: true,
      semanticActionTypes: ["choice.resolve"],
      actionIds: [f.action.actionId],
      priorityClass: "P3",
      value: 1000,
      evidenceCode: draw
        ? "maintenance_draw_current_hand_growth"
        : "maintenance_draw_no_funded_hand_growth",
      normalMaintenanceDrawChoice: {
        choiceId: f.choice.choiceId,
        choiceSource: f.source,
        actionId: f.action.actionId,
        stateVersion: input.playerView.stateVersion,
        sourceCardId: f.card.instanceId,
        selectedOptionId: draw ? "draw" : "decline",
      },
    },
  ];
}

/** Restore a current maintenance consumer for its first-completion reward.
 * This is a Development head, followed by observation and the existing choice
 * owner; neither installation nor this repair commits a future action ID. */
function normalMaintenanceRepairDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerDevelopmentSignal[] {
  const repairs = input.legalActions
    .flatMap((action) => {
      if (action.type !== "repair_card") return [];
      const option = currentNormalMaintenanceDrawPreparation(input, action);
      const candidate = candidates.find((c) => c.actionId === action.actionId);
      if (!option || !candidate) return [];
      return [{ action, option, candidate }];
    })
    .sort(
      (a, b) =>
        b.option.creditsAfterRepair - a.option.creditsAfterRepair ||
        b.option.clicksAfterRepair - a.option.clicksAfterRepair ||
        a.action.actionId.localeCompare(b.action.actionId),
    );
  const targets = new Set<string>();
  return repairs.flatMap(({ action, option, candidate }) => {
    // Alternative native payment splits belong to one repair plan, with one
    // exact current route. Preserve the most remaining usable budget.
    if (targets.has(action.source)) return [];
    targets.add(action.source);
    return [
      {
        developmentId: `normal-maintenance-reward-repair:${action.source}`,
        targetKind: "capability" as const,
        definitionId: option.rewardSourceDefinitionId,
        phase: "execute" as const,
        purposeCode: "normal_maintenance_funded_draw_repair",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: [candidate.semanticActionType],
        actionIds: [action.actionId],
        priorityClass: "P4" as const,
        value:
          option.draw.projectedNetHandDelta * 100 -
          option.repairCost.credits * 10,
        evidenceCode: "normal_maintenance_draw_current_funded_repair",
      },
    ];
  });
}

export function selectedNormalMaintenanceDraw(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "runner.develop_board_and_hand" &&
      i.executionState === "executor",
  );
  const current = executor?.moduleState as DevelopmentState | undefined;
  const binding = current?.signal?.normalMaintenanceDrawChoice;
  if (
    !f ||
    !executor ||
    current?.kind !== "development" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding?.stateVersion !== input.playerView.stateVersion ||
    binding.actionId !== action.actionId ||
    action.actionId !== f.action.actionId ||
    binding.choiceId !== f.choice.choiceId ||
    binding.choiceSource !== f.source ||
    binding.sourceCardId !== f.card.instanceId ||
    !current.signal.actionIds.includes(action.actionId) ||
    !f.choice.options.some(
      (o) => o.id === binding.selectedOptionId && o.selectable !== false,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the current maintenance draw to the selected Development plan, step, source and exact Engine choice.",
    );
  return [binding.selectedOptionId];
}

const wearSource = "maintenance.normal_completion_optional_ice_wear";

function currentMaintenanceWear(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "runner" || choice?.source !== wearSource) return;
  const action = exactCurrentChoiceAction(input, choice);
  const card = input.playerView.own.rig?.find(
    (r) =>
      r.known &&
      r.rezzed &&
      r.instanceId === choice.sourceCardInstanceId &&
      r.definitionId === choice.sourceCardDefinitionId,
  );
  const targets = input.playerView.servers
    .flatMap((s) => s.ice)
    .filter((i) => i.known && i.rezzed);
  if (
    !action ||
    !card?.definitionId ||
    planningCardByDefinitionId(card.definitionId)?.engine?.lifecycle
      ?.on_runner_normal_maintenance?.kind !==
      "trash_source_strain_rezzed_ice" ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !choice.options.some((o) => o.id === "decline" && o.value === "decline") ||
    choice.options.some(
      (o) =>
        o.id !== "decline" &&
        (o.value !== o.id ||
          !targets.some(
            (t) =>
              t.instanceId === o.id && t.definitionId === o.card?.definitionId,
          )),
    )
  )
    throw Error("runner_normal_maintenance_wear_binding_invalid");
  const eligible = targets
    .filter(
      (t) =>
        (t.strength ?? 0) > 0 &&
        choice.options.some(
          (o) => o.id === t.instanceId && o.selectable !== false,
        ),
    )
    .sort(
      (a, b) =>
        Math.min(2, b.strength ?? 0) - Math.min(2, a.strength ?? 0) ||
        a.instanceId.localeCompare(b.instanceId),
    );
  return { choice, action, card, option: eligible[0]?.instanceId ?? "decline" };
}

export function selectedNormalMaintenanceWear(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = currentMaintenanceWear(input);
  const owner = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "runner.develop_board_and_hand" &&
      i.executionState === "executor",
  );
  const current = owner?.moduleState as DevelopmentState | undefined;
  const binding = current?.signal?.normalMaintenanceWearChoice;
  if (
    !f ||
    current?.kind !== "development" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding?.stateVersion !== input.playerView.stateVersion ||
    action.actionId !== f.action.actionId ||
    binding.actionId !== action.actionId ||
    binding.choiceId !== f.choice.choiceId ||
    binding.sourceCardId !== f.card.instanceId ||
    binding.selectedOptionId !== f.option
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind replacement wear to its exact visible ICE target and Development owner.",
    );
  return [binding.selectedOptionId];
}
