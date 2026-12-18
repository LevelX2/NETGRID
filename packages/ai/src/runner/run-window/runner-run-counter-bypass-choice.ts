import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  RUNNER_RUN_COUNTER_BYPASS_ALLOCATE,
  RUNNER_RUN_COUNTER_BYPASS_APPROACH,
  type AiDecisionInput,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
} from "../../runtime/plan-bound-choice-contract";

export function isRunnerRunCounterBypassSource(source?: string): boolean {
  return (
    source === RUNNER_RUN_COUNTER_BYPASS_ALLOCATE ||
    source === RUNNER_RUN_COUNTER_BYPASS_APPROACH
  );
}

/** Unknown ICE stays unknown; this preference measures pressure, not projected actual cost. */
function pressure(ice: VisibleCard, corpCredits: number): number {
  if (!ice.rezzed && !ice.known) return corpCredits > 0 ? 2 : 0;
  if (
    !ice.rezzed &&
    typeof ice.rezCost === "number" &&
    ice.rezCost > corpCredits
  )
    return 0;
  const quote = ice.effectiveRunQuote;
  if (!quote) return 2;
  return quote.subroutines.reduce(
    (score, subroutine) =>
      score +
      (subroutine.type.includes("end_the_run")
        ? 8
        : subroutine.unbrokenRunEffect?.causesDamageOrProgramTrash
          ? 10
          : 1),
    0,
  );
}

/** Only the existing selected run owner decides which paid uses to reserve and spend. */
export function runnerRunCounterBypassSelection(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
): string[] {
  const view = input.playerView,
    run = view.run;
  const sourceSpec =
    choice.sourceCardDefinitionId === undefined
      ? undefined
      : planningCardByDefinitionId(choice.sourceCardDefinitionId);
  const rule = sourceSpec?.engine.runnerRunCounterBypass;
  const fort = view.servers.find((item) => item.id === run?.attackedServerId);
  const invalid = () =>
    unresolvedChoiceFailure(
      input,
      action,
      "Bind the bypass decision to the current run, source, paid uses and exact Engine choice.",
    );
  if (
    !run ||
    !fort ||
    input.side !== "runner" ||
    choice.side !== "runner" ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !choice.sourceCardInstanceId ||
    !rule ||
    exactCurrentChoiceAction(input, choice) !== action
  )
    throw invalid();
  const credits = view.opponent.credits;
  if (choice.source === RUNNER_RUN_COUNTER_BYPASS_ALLOCATE) {
    const source = view.own.rig?.find(
      (card) =>
        card.instanceId === choice.sourceCardInstanceId &&
        card.definitionId === choice.sourceCardDefinitionId &&
        card.known &&
        card.controller === "runner",
    );
    const reserved = choice.options[0]?.metadata?.runCounterBypassUsesRemaining;
    if (
      !source ||
      fort.id === rule.excludedFort ||
      typeof reserved !== "number" ||
      !Number.isSafeInteger(reserved) ||
      reserved < 0 ||
      choice.options.length < 2 ||
      !choice.options.every(
        (option) =>
          typeof option.value === "number" &&
          Number.isSafeInteger(option.value) &&
          option.value >= 0 &&
          option.value < choice.options.length &&
          option.id === `spend_${option.value}` &&
          option.metadata?.targetServerId === fort.id &&
          option.metadata.amount === option.value * rule.countersPerBypass &&
          option.metadata.runCounterBypassUsesRemaining === reserved,
      )
    )
      throw invalid();
    const useful = fort.ice.filter((ice) => pressure(ice, credits) > 0).length;
    const count = Math.min(
      choice.options.length - 1,
      Math.max(0, useful - reserved),
    );
    const selected = choice.options.find(
      (item) => item.value === count && item.selectable !== false,
    );
    if (!selected) throw invalid();
    return [selected.id];
  }
  if (choice.source !== RUNNER_RUN_COUNTER_BYPASS_APPROACH) throw invalid();
  const bypass = choice.options.find(
    (item) => item.id === "bypass" && item.value === true,
  );
  const normal = choice.options.find(
    (item) => item.id === "normal" && item.value === false,
  );
  const pos = bypass?.metadata?.targetIcePosition;
  const remaining = bypass?.metadata?.runCounterBypassUsesRemaining;
  if (
    !bypass ||
    !normal ||
    bypass.selectable === false ||
    normal.selectable === false ||
    choice.options.length !== 2 ||
    bypass.metadata?.targetServerId !== fort.id ||
    typeof pos !== "number" ||
    !Number.isSafeInteger(pos) ||
    pos < 0 ||
    !fort.ice[pos] ||
    typeof remaining !== "number" ||
    !Number.isSafeInteger(remaining) ||
    remaining < 1 ||
    run.phase !== "approach_ice"
  )
    throw invalid();
  const score = pressure(fort.ice[pos]!, credits);
  const greaterInnerPressure = fort.ice
    .slice(0, pos)
    .filter((ice) => pressure(ice, credits) > score).length;
  return [
    score > 0 && greaterInnerPressure < remaining ? bypass.id : normal.id,
  ];
}
