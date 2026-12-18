import type {
  PlanningInterpretation,
  listPlanningCardsWithFacts,
} from "@netgrid/cards/planning";
import type { AiCardHint } from "../ai-hint-contracts";
import {
  usesClosedExtendedMechanicalProfile,
  hasGenericOnPlayEffect,
} from "./mechanics";
import type { PlanningEntry } from "./types";
import { additionalClickAmount } from "./values";

export function deriveCostProfile(
  annotations: readonly PlanningInterpretation[],
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): AiCardHint["costProfile"] {
  if (usesClosedExtendedMechanicalProfile(entry))
    return applyStaticCardCosts(
      deriveClosedExtendedCostProfile(annotations, entry),
      entry,
    );
  const engine = entry.planning.engine;
  const opportunity = annotations.find(
    (annotation) =>
      annotation.kind === "risk_interpretation" &&
      annotation.risk === "opportunity_cost",
  );
  const reserve = annotations.find(
    (annotation) =>
      annotation.kind === "risk_interpretation" &&
      annotation.risk === "reserve_risk",
  );
  const clicks = engine.abilities?.some((ability) => ability.kind === "on_play")
    ? hasGenericOnPlayEffect(entry)
      ? undefined
      : 1
    : engine.abilities
        ?.flatMap((ability) =>
          Array.isArray(ability.costs) ? ability.costs : [],
        )
        .find((cost) => cost.kind === "action")?.amount;
  if (
    clicks === undefined &&
    opportunity === undefined &&
    reserve === undefined
  )
    return applyStaticCardCosts(undefined, entry);
  return applyStaticCardCosts(
    {
      ...(clicks === undefined ? {} : { clicks }),
      ...(opportunity?.kind === "risk_interpretation"
        ? { opportunityCost: opportunity.severity }
        : {}),
      ...(reserve?.kind === "risk_interpretation"
        ? { reserveRisk: reserve.severity }
        : {}),
    },
    entry,
  );
}

function applyStaticCardCosts(
  current: AiCardHint["costProfile"],
  entry: PlanningEntry,
): AiCardHint["costProfile"] {
  const result: NonNullable<AiCardHint["costProfile"]> = { ...(current ?? {}) };
  const characteristics = entry.planning.engine.characteristics;
  if (entry.facts.type === "event" || entry.facts.type === "operation") {
    const engine = entry.planning.engine;
    const additionalPlayActions = Math.max(
      engine.corpUtility?.playCost?.additionalClicks ?? 0,
      ...(engine.abilities ?? [])
        .filter((ability) => ability.kind === "on_play")
        .map((ability) => additionalClickAmount(ability.costs)),
    );
    result.clicks = 1 + additionalPlayActions;
    if (characteristics.playCost?.kind === "fixed")
      result.credits = characteristics.playCost.credits;
  }
  if (
    entry.facts.type === "program" ||
    entry.facts.type === "hardware" ||
    entry.facts.type === "resource"
  ) {
    result.clicks = 1;
    if (characteristics.numeric.installCost !== null)
      result.credits = characteristics.numeric.installCost;
  }
  if (
    entry.facts.type === "asset" ||
    entry.facts.type === "ice" ||
    entry.facts.type === "upgrade"
  ) {
    if (characteristics.numeric.rezCost !== null)
      result.credits = characteristics.numeric.rezCost;
  }
  if (characteristics.numeric.memoryCost !== null)
    result.memory = characteristics.numeric.memoryCost;
  return Object.keys(result).length === 0 ? undefined : result;
}

function deriveClosedExtendedCostProfile(
  annotations: readonly PlanningInterpretation[],
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): AiCardHint["costProfile"] {
  const engine = entry.planning.engine;
  const result: NonNullable<AiCardHint["costProfile"]> = {};
  const opportunity = annotations.find(
    (annotation) =>
      annotation.kind === "risk_interpretation" &&
      annotation.risk === "opportunity_cost",
  );
  const reserve = annotations.find(
    (annotation) =>
      annotation.kind === "risk_interpretation" &&
      annotation.risk === "reserve_risk",
  );
  if (opportunity?.kind === "risk_interpretation")
    result.opportunityCost = opportunity.severity;
  if (reserve?.kind === "risk_interpretation")
    result.reserveRisk = reserve.severity;

  const activatedAbilities = (engine.abilities ?? []).filter(
    (ability) => ability.kind === "activated",
  );
  const onPlayAbilities = (engine.abilities ?? []).filter(
    (ability) => ability.kind === "on_play",
  );
  const arrayCosts = (engine.abilities ?? []).flatMap((ability) =>
    Array.isArray(ability.costs) ? ability.costs : [],
  );
  const actionCost = arrayCosts.find((cost) => cost.kind === "action");
  const creditCost = arrayCosts.find((cost) => cost.kind === "credit");
  const counterCost = arrayCosts.find((cost) => cost.kind === "source_counter");
  const additionalClicks = (engine.abilities ?? [])
    .filter(
      (ability) => !Array.isArray(ability.costs) && ability.costs !== "printed",
    )
    .reduce(
      (maximum, ability) =>
        Math.max(maximum, additionalClickAmount(ability.costs)),
      0,
    );
  if (actionCost?.kind === "action") result.clicks = actionCost.amount;
  else if (onPlayAbilities.length > 0) result.clicks = 1 + additionalClicks;
  else if (activatedAbilities.length > 0 && entry.facts.side === "runner")
    result.clicks = 0;
  if (creditCost?.kind === "credit") result.credits = creditCost.amount;
  if (counterCost?.kind === "source_counter")
    result.counters = counterCost.amount;

  if (engine.agendaAccessReplacement?.kind === "install_as_runner_program")
    result.memory = engine.agendaAccessReplacement.memoryCost;
  if (engine.selfRezAdditionalCosts !== undefined)
    result.agendaPoints = engine.selfRezAdditionalCosts.reduce(
      (total, cost) => total + cost.amount,
      0,
    );
  for (const window of engine.fortRunWindows ?? [])
    if (window.kind === "move_self_to_outermost_position_on_other_fort")
      result.credits = window.cost.amount;
  for (const subroutine of engine.printedSubroutines ?? [])
    if (subroutine.kind === "deflect_run" && subroutine.cost !== undefined)
      result.credits = subroutine.cost.amount;

  if (engine.corpUtility !== undefined && entry.facts.type === "operation") {
    result.clicks =
      engine.corpUtility.playCost?.kind === "printed"
        ? 1 + engine.corpUtility.playCost.additionalClicks
        : 1;
    if (engine.characteristics.playCost?.kind === "fixed")
      result.credits = engine.characteristics.playCost.credits;
  }
  const breaker = engine.icebreakerAbilities?.find(
    (ability) => ability.kind === "break_subroutine",
  );
  if (breaker?.kind === "break_subroutine") {
    result.clicks = 0;
    result.credits = breaker.cost.amount;
    if (engine.characteristics.numeric.memoryCost !== null)
      result.memory = engine.characteristics.numeric.memoryCost;
  }
  if (engine.runnerEventLongtail !== undefined) {
    result.clicks =
      engine.runnerEventLongtail.kind === "install_grip_then_central_run"
        ? 1 + engine.runnerEventLongtail.additionalClicks
        : 1;
  }
  if (engine.hardwareDeck === true || entry.facts.type === "hardware") {
    result.clicks = 1;
    if (engine.characteristics.numeric.installCost !== null)
      result.credits = engine.characteristics.numeric.installCost;
  }
  if (entry.facts.type === "resource" && activatedAbilities.length === 0) {
    result.clicks = 1;
    if (engine.characteristics.numeric.installCost !== null)
      result.credits = engine.characteristics.numeric.installCost;
  }
  if (
    entry.facts.type === "resource" &&
    activatedAbilities.length > 0 &&
    creditCost === undefined &&
    engine.characteristics.numeric.installCost !== null
  )
    result.credits = engine.characteristics.numeric.installCost;
  if (
    entry.facts.type === "program" &&
    engine.icebreakerAbilities === undefined
  ) {
    result.clicks = 0;
    result.credits ??= 0;
    if (engine.characteristics.numeric.memoryCost !== null)
      result.memory = engine.characteristics.numeric.memoryCost;
  }
  if (
    engine.runnerUtilityLongtail?.kind ===
    "add_counters_to_fully_broken_passed_ice"
  )
    result.credits = engine.runnerUtilityLongtail.cost.amount;
  if (engine.runnerUtilityLongtail?.kind === "derez_fully_broken_passed_ice") {
    const cost = engine.runnerUtilityLongtail.cost;
    if (cost.kind === "credit") result.credits = cost.amount;
    else delete result.credits;
    result.counters = 0;
  }
  return Object.keys(result).length === 0 ? undefined : result;
}
