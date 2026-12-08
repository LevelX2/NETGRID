import { sanitizeRunnerTrashPreventionQuote } from "../../actions/runner-trash-prevention-quote";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

export function isPaidTrashPreventionChoice(input: AiDecisionInput): boolean {
  const c = input.playerView.pendingChoice;
  return (
    input.side === "runner" &&
    !!input.playerView.run &&
    input.playerView.activeSide === "runner" &&
    !!c &&
    (c.source === "v120.event_modification.prevent" ||
      c.source.startsWith("v120.event_modification.trash_targets:")) &&
    c.options.some(
      (o) =>
        ["select_protected_cards", "protect_installed_card"].includes(
          o.metadata?.optionKind ?? "",
        ) &&
        input.playerView.own.rig?.some(
          (card) =>
            card.instanceId === o.metadata?.sourceCardInstanceId &&
            card.known &&
            card.definitionId !== undefined &&
            planningCardByDefinitionId(
              card.definitionId,
            )?.engine.trashPreventionSources?.some(
              (source) =>
                source.activeOnlyDuring === "own_run" &&
                source.eventSourceType === "ice" &&
                source.cost.kind === "credit" &&
                source.additionalCost?.kind === "enter_maintenance",
            ),
        ),
    )
  );
}

/** Current Engine offers only; the existing Run owner ranks these before payload execution. */
export function paidTrashPreventionFacts(input: AiDecisionInput) {
  if (!isPaidTrashPreventionChoice(input)) return;
  const choice = input.playerView.pendingChoice!;
  const action = exactCurrentChoiceAction(input, choice);
  if (!action)
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      owner: "window_resolution",
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: input.legalActions
        .filter((a) => a.type === "resolve_choice")
        .map((a) => a.actionId),
      removalCondition:
        "Restore the exact current trash-prevention Choice and Engine action before binding its Run route.",
    });
  const fail = (): never => {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the exact paid trash-prevention source, current target set, canonical costs and Engine action before selecting its Run route.",
    );
  };
  const targets = choice.source.startsWith(
    "v120.event_modification.trash_targets:",
  );
  if (
    choice.side !== "runner" ||
    choice.stateVersion !== input.playerView.stateVersion ||
    choice.kind !== (targets ? "select_cards" : "select_option") ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1
  )
    return fail();
  const options = choice.options
    .filter((o) => o.selectable !== false)
    .map((option) => {
      const quote = sanitizeRunnerTrashPreventionQuote(
        option.runnerTrashPreventionQuote,
        {
          side: input.side,
          stateVersion: input.playerView.stateVersion,
          choice,
          optionId: option.id,
        },
      );
      if (
        !quote?.complete ||
        quote.runId !== input.playerView.run?.runId ||
        quote.outcomes.some(
          (o) =>
            o.currentEncounterIce &&
            o.currentEncounterIce.instanceId !==
              input.playerView.run?.encounteredIce?.instanceId,
        )
      )
        return fail();
      if (!targets && option.id === "pass")
        return {
          option,
          card: undefined,
          index: undefined,
          credits: 0,
          amount: 0,
          entersMaintenance: false,
          drawAmount: 0,
          targetValue: 0,
          poolCreditCost: 0,
          quote,
        };
      const m = option.metadata;
      if (!m || m.preventionSourceIndex === undefined) return fail();
      const index = m.preventionSourceIndex!;
      const card = input.playerView.own.rig?.find(
        (c) => c.instanceId === m.sourceCardInstanceId,
      );
      if (
        !card?.known ||
        !card.definitionId ||
        card.owner !== "runner" ||
        card.controller !== "runner" ||
        !card.rezzed ||
        card.maintenance ||
        !Number.isSafeInteger(index) ||
        index < 0
      )
        return fail();
      const source = planningCardByDefinitionId(card.definitionId)?.engine
        .trashPreventionSources?.[index];
      if (
        !source ||
        source.cost.kind !== "credit" ||
        source.cost.amount !== m.creditCost ||
        source.mode !== "one_card" ||
        source.activeOnlyDuring !== "own_run" ||
        source.eventSourceType !== "ice" ||
        source.additionalCost?.kind !== "enter_maintenance" ||
        m.maintenanceSourceCardId !== card.instanceId ||
        m.optionKind !==
          (targets ? "protect_installed_card" : "select_protected_cards") ||
        !Number.isSafeInteger(m.amount) ||
        m.amount! <= 0 ||
        !Number.isSafeInteger(m.preventionPoolCreditCost) ||
        m.preventionPoolCreditCost! < 0 ||
        m.preventionPoolCreditCost! > m.creditCost!
      )
        return fail();
      let targetValue = 0;
      if (targets) {
        const target = input.playerView.own.rig?.find(
          (c) => c.instanceId === m.targetCardInstanceId,
        );
        if (
          !target?.known ||
          !target.definitionId ||
          target.owner !== "runner" ||
          target.controller !== "runner" ||
          target.type !== "program" ||
          option.id !== target.instanceId ||
          target.instanceId === card.instanceId ||
          choice.sourceCardInstanceId !== card.instanceId
        )
          return fail();
        const targetSpec = planningCardByDefinitionId(target.definitionId);
        const installCost =
          targetSpec?.engine.characteristics.numeric.installCost;
        if (typeof installCost !== "number") return fail();
        // Preserve current installed investment; no claim about the future run path.
        targetValue = installCost;
      }
      return {
        option,
        quote,
        card,
        index,
        credits: m.creditCost!,
        amount: 1,
        entersMaintenance: true,
        drawAmount: 0,
        targetValue,
        poolCreditCost: targets ? m.preventionPoolCreditCost! : 0,
      };
    });
  if (
    !options.length ||
    (!targets && !options.some((o) => o.option.id === "pass"))
  )
    return fail();
  return { action, choice, options };
}
