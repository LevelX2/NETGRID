import {
  INSTALLED_BREAKER_COUNTER_SOURCE,
  readInstalledBreakerCounterSource,
  type AiDecisionInput,
  type LegalAction,
  isChoiceSourceOf,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
  type PendingChoiceOptions,
} from "../../runtime/plan-bound-choice-contract";

/** Current public facts only; no hypothetical strength formula or predicted break price. */
function currentCounterChoice(input: AiDecisionInput, choice: PendingChoice) {
  const context = readInstalledBreakerCounterSource(choice.source);
  const run = input.playerView.run;
  const ice = run?.encounteredIce;
  const subroutine =
    context && ice?.effectiveRunQuote?.subroutines[context.subroutineIndex];
  if (
    !context ||
    input.side !== "corp" ||
    choice.side !== "corp" ||
    choice.kind !== "select_cards" ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.stateVersion !== input.playerView.stateVersion ||
    run?.runId !== context.runId ||
    ice?.instanceId !== context.sourceIceId ||
    ice.definitionId !== context.sourceDefinitionId ||
    subroutine?.id !== context.subroutineId ||
    subroutine.type !==
      (context.counterType === "rip"
        ? "add_icebreaker_counter_if_runner_icebreaker_counter"
        : "add_icebreaker_strength_penalty") ||
    (context.counterType === "rip" &&
      subroutine.runnerIcebreakerCounterConditionMet !== true) ||
    subroutine.amount !== context.amount ||
    subroutine.sourceDefinitionId === undefined
  )
    return undefined;
  const profile =
    buildActionCardSemanticProfilesByDefinitionId()[
      subroutine.sourceDefinitionId
    ];
  if (
    !profile?.functionalEffects?.some(
      (effect) =>
        effect.kind === "persistent_counter_effect" &&
        effect.scope === "installed_program" &&
        effect.timing === "encounter" &&
        effect.resource ===
          (context.counterType === "rip" ? "counters" : "strength") &&
        effect.target ===
          (context.counterType === "rip"
            ? "corp_ice.icebreaker_rip_counter"
            : "corp_ice.icebreaker_strength_penalty") &&
        effect.amount === context.amount,
    )
  )
    throw Error("installed_breaker_counter_semantic_profile_mismatch");
  return { ...context, serverId: run.attackedServerId };
}

export function corpInstalledBreakerCounterSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal[] {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    !isChoiceSourceOf(choice?.source, INSTALLED_BREAKER_COUNTER_SOURCE)
  )
    return [];
  const action = exactCurrentChoiceAction(input, choice);
  const context = currentCounterChoice(input, choice);
  if (
    !action ||
    !context ||
    !candidates.some(
      (c) =>
        c.actionId === action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("installed_breaker_counter_defense_binding_missing");
  const targets = choice.options
    .filter((o) => o.selectable !== false)
    .map((option) => {
      const card = input.playerView.opponent.rig?.find(
        (c) => c.instanceId === option.value,
      );
      if (
        !card?.known ||
        !card.faceup ||
        card.controller !== "runner" ||
        !card.subtypes?.includes("icebreaker") ||
        option.id !== `card_${card.instanceId}` ||
        !Number.isFinite(card.strength)
      )
        throw unresolvedChoiceFailure(
          input,
          action,
          "Provide every offered public installed breaker with current Engine strength.",
        );
      return { option, card };
    });
  // Prefer a currently usable receiver over an inactive one, then one whose
  // present strength has not already been exhausted by accumulated penalties.
  // This is a bounded public material preference, not a future coverage quote.
  targets.sort(
    (a, b) =>
      Number(!b.card.maintenance) - Number(!a.card.maintenance) ||
      (context.counterType === "rip"
        ? Number((a.card.counters?.rip ?? 0) > 0) -
          Number((b.card.counters?.rip ?? 0) > 0)
        : 0) ||
      Number(b.card.strength! > 0) - Number(a.card.strength! > 0) ||
      (b.card.installCost ?? 0) - (a.card.installCost ?? 0) ||
      a.option.id.localeCompare(b.option.id),
  );
  const target = targets[0];
  if (!target)
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind a current mandatory breaker-counter target.",
    );
  return [
    {
      kind: "generic",
      defenseId: `breaker-counter:${choice.choiceId}`,
      serverId: context.serverId,
      phase: "resolve_breaker_counter",
      sourceDefinitionIds: [context.sourceDefinitionId],
      actionIds: [action.actionId],
      urgent: true,
      value: 1000,
      evidenceCode: "corp_breaker_counter_current_public_material",
      choiceResolution: {
        kind: "breaker_counter",
        choiceId: choice.choiceId,
        choiceSource: choice.source,
        sourceStateVersion: input.playerView.stateVersion,
        selectedOptionId: target.option.id,
        targetCardInstanceId: target.card.instanceId,
      },
    },
  ];
}

export function selectedCorpInstalledBreakerCounterOptions(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  options: PendingChoiceOptions,
  portfolio: ResidentPlanPortfolio | undefined = residentPlanPortfolioSnapshot(
    input,
  ),
): string[] {
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.defend_servers" &&
      i.executionState === "executor",
  );
  const state = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const signals =
    state?.signals?.filter(
      (s) =>
        s.phase === "resolve_breaker_counter" &&
        s.actionIds?.length === 1 &&
        s.actionIds[0] === action.actionId,
    ) ?? [];
  const resolution = signals[0]?.choiceResolution;
  if (
    portfolio?.side !== "corp" ||
    portfolio.stateVersion !== input.playerView.stateVersion ||
    state?.kind !== "defense" ||
    signals.length !== 1 ||
    resolution?.kind !== "breaker_counter" ||
    resolution.choiceId !== choice.choiceId ||
    resolution.choiceSource !== choice.source ||
    resolution.sourceStateVersion !== input.playerView.stateVersion ||
    !currentCounterChoice(input, choice) ||
    exactCurrentChoiceAction(input, choice) !== action ||
    !options.some(
      (o) =>
        o.id === resolution.selectedOptionId &&
        o.value === resolution.targetCardInstanceId &&
        o.selectable !== false,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Preserve the exact Defense plan, Step, source, run, choice, option and version for the breaker counter.",
    );
  return [resolution.selectedOptionId];
}
