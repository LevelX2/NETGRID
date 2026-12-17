import {
  normalizeRunnerRunPathCreditBudget,
  projectBreakerCreditPayment,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../run-analysis/visible-run-credit-budget";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
  VisibleEffectiveSubroutine,
} from "@netgrid/shared";
import { readVisiblePrintedModeFamily } from "../run-analysis/visible-modal-subroutine";
import { isVisibleHardEndRunSubroutine } from "../run-analysis/visible-subroutine-semantics";
import type { ActionSemanticCandidate } from "../action-semantic-candidate";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import {
  visibleBreakerCardCanAddressIce,
  visibleBreakerRoles,
} from "./runner-visible-breaker-coverage";
import {
  runtimeCardDefinitionForAi,
  visibleCardDefinition,
} from "./card-definition-lookup";
import {
  endTheRunSubroutineCount,
  minimumCreditsToBreakEndTheRunSubroutines,
} from "../visible-run-analysis";

export type EffectiveDefenseContext = {
  isRezzableNow: boolean;
  rezCost: number;
  postRezCredits: number;
  hasImmediateStopPotential: boolean;
  hasMeaningfulTaxOrDamage: boolean;
  requiresPostRezPaidAbility: boolean;
  postRezAbilityAffordable: boolean;
  visibleBreakerCoverage: boolean;
  visibleBreakCost?: number;
  runnerCanAffordVisibleBreak?: boolean;
  hasVisibleBreakerTax: boolean;
  rezCreditGain: number;
  minimumUsefulX?: number;
  zeroEffectRisk: boolean;
  evidence: string[];
};

export type SemanticRuntimeCorpEffectiveDefenseDependencies = {
  actionCreditCost: (action: LegalAction) => number;
};

const VARIABLE_REZ_KINDS_REQUIRING_VALUE = new Set([
  "paid_end_the_run",
  "paid_end_the_run_subroutines",
  "trace_boost",
  "x_strength",
]);

export function semanticRuntimeCorpEffectiveDefenseContext(
  input: AiDecisionInput,
  action: LegalAction,
  actionSemanticCandidate: ActionSemanticCandidate | undefined,
  dependencies: SemanticRuntimeCorpEffectiveDefenseDependencies,
): EffectiveDefenseContext | undefined {
  if (input.side !== "corp" || action.side !== "corp") return undefined;
  if (action.type !== "rez_ice") return undefined;

  const rezCost = actionCreditCost(
    action,
    actionSemanticCandidate,
    dependencies,
  );
  const postRezCredits = input.playerView.own.credits - rezCost;
  const isRezzableNow = postRezCredits >= 0;
  const defenseSignals = defenseSignalEntries(action, actionSemanticCandidate);
  const sourceDefense = visibleSourceIceDefenseProfile(input, action);
  const rezCreditGain = visibleRezCreditGain(input, action);
  const variableRezKind = variableRezKindForAction(
    action,
    actionSemanticCandidate,
  );
  const variableRezValue = variableRezChosenValue(
    action,
    actionSemanticCandidate,
  );
  const minimumUsefulX = minimumUsefulVariableRezValue(
    variableRezKind,
    defenseSignals,
  );
  const zeroVariableDefense =
    minimumUsefulX !== undefined &&
    variableRezValue !== undefined &&
    variableRezValue < minimumUsefulX;
  const requiresPostRezPaidAbility = defenseSignals.some(
    (signal) =>
      signalHasTerm(signal, "encounter_paid_subroutine_add") ||
      signalHasTerm(signal, "paid_subroutine"),
  );
  const postRezAbilityMinimumCost = requiresPostRezPaidAbility ? 2 : 0;
  const postRezAbilityAffordable =
    !requiresPostRezPaidAbility || postRezCredits >= postRezAbilityMinimumCost;
  const hasEtrSignal =
    sourceDefense.hasImmediateStop ||
    defenseSignals.some(
      (signal) =>
        signalHasTerm(signal, "etr_ice") ||
        signalHasTerm(signal, "end_the_run") ||
        signalHasTerm(signal, "end_run") ||
        signalHasTerm(signal, "conditional_end_run") ||
        signalHasTerm(signal, "ice_protection"),
    );
  const hasTraceSignal = defenseSignals.some((signal) =>
    signalHasTerm(signal, "trace"),
  );
  const hasTaxOrDamageSignal =
    sourceDefense.hasMeaningfulTaxOrDamage ||
    defenseSignals.some(
      (signal) =>
        signalHasTerm(signal, "tax") || signalHasTerm(signal, "damage"),
    ) ||
    hasTraceSignal;
  const visibleBreakerCoverage = visibleRunnerCoverageCanBreakRezzedIce(
    input,
    action,
  );
  const visibleBreak = visibleRunnerBreakForRezzedIce(input, action);
  const visibleBreakCost = visibleBreak?.cost;
  const runnerCanAffordVisibleBreak = visibleBreak?.affordable;
  const hasVisibleBreakerTax =
    visibleBreakerCoverage &&
    visibleBreakCost !== undefined &&
    visibleBreakCost > 0;
  const rawImmediateStopPotential =
    isRezzableNow &&
    !zeroVariableDefense &&
    ((hasEtrSignal &&
      (!requiresPostRezPaidAbility || postRezAbilityAffordable)) ||
      (hasTraceSignal &&
        variableRezValue !== undefined &&
        variableRezValue >= (minimumUsefulX ?? 1)));
  const hasImmediateStopPotential =
    rawImmediateStopPotential &&
    (!visibleBreakerCoverage || runnerCanAffordVisibleBreak === false);
  const hasMeaningfulTaxOrDamage =
    isRezzableNow &&
    !zeroVariableDefense &&
    (hasTaxOrDamageSignal || hasVisibleBreakerTax) &&
    (!requiresPostRezPaidAbility || postRezAbilityAffordable);
  const hasKnownDefenseSignal =
    hasEtrSignal ||
    hasTraceSignal ||
    hasTaxOrDamageSignal ||
    requiresPostRezPaidAbility;
  const zeroEffectRisk =
    isRezzableNow &&
    rezCreditGain <= 0 &&
    (zeroVariableDefense ||
      (visibleBreakerCoverage &&
        !hasVisibleBreakerTax &&
        !hasMeaningfulTaxOrDamage) ||
      (hasKnownDefenseSignal &&
        ((requiresPostRezPaidAbility && !postRezAbilityAffordable) ||
          (!hasImmediateStopPotential && !hasMeaningfulTaxOrDamage))));

  return {
    isRezzableNow,
    rezCost,
    postRezCredits,
    hasImmediateStopPotential,
    hasMeaningfulTaxOrDamage,
    requiresPostRezPaidAbility,
    postRezAbilityAffordable,
    visibleBreakerCoverage,
    ...(visibleBreakCost !== undefined ? { visibleBreakCost } : {}),
    ...(runnerCanAffordVisibleBreak !== undefined
      ? { runnerCanAffordVisibleBreak }
      : {}),
    hasVisibleBreakerTax,
    rezCreditGain,
    ...(minimumUsefulX !== undefined ? { minimumUsefulX } : {}),
    zeroEffectRisk,
    evidence: [
      `effective_defense_rezzable:${isRezzableNow}`,
      `effective_defense_rez_cost:${rezCost}`,
      `effective_defense_post_rez_credits:${postRezCredits}`,
      `effective_defense_stop:${hasImmediateStopPotential}`,
      `effective_defense_tax_or_damage:${hasMeaningfulTaxOrDamage}`,
      `effective_defense_post_rez_paid_ability:${requiresPostRezPaidAbility}`,
      `effective_defense_post_rez_ability_affordable:${postRezAbilityAffordable}`,
      `effective_defense_visible_breaker_coverage:${visibleBreakerCoverage}`,
      ...(visibleBreakCost !== undefined
        ? [`effective_defense_visible_break_cost:${visibleBreakCost}`]
        : []),
      ...(runnerCanAffordVisibleBreak !== undefined
        ? [
            `effective_defense_runner_can_afford_visible_break:${runnerCanAffordVisibleBreak}`,
          ]
        : []),
      `effective_defense_visible_breaker_tax:${hasVisibleBreakerTax}`,
      `effective_defense_rez_credit_gain:${rezCreditGain}`,
      `effective_defense_zero_effect:${zeroEffectRisk}`,
      ...(variableRezKind
        ? [`effective_defense_variable_kind:${variableRezKind}`]
        : []),
      ...(variableRezValue !== undefined
        ? [`effective_defense_variable_value:${variableRezValue}`]
        : []),
      ...(minimumUsefulX !== undefined
        ? [`effective_defense_minimum_useful_x:${minimumUsefulX}`]
        : []),
      ...sourceDefense.evidence,
    ],
  };
}

function visibleRezCreditGain(
  input: AiDecisionInput,
  action: LegalAction,
): number {
  const sourceCard = visibleActionSourceCard(input, action);
  const rulesText = sourceCard?.rulesText;
  if (typeof rulesText !== "string") return 0;
  const match = /gain\s+(?:\[(\d+)\]|(\d+))\s+when\s+you\s+rez/i.exec(
    rulesText,
  );
  return Math.max(0, Number(match?.[1] ?? match?.[2] ?? 0));
}

function visibleRunnerBreakForRezzedIce(
  input: AiDecisionInput,
  action: LegalAction,
): { cost: number; affordable: boolean } | undefined {
  const sourceCard = visibleActionSourceCard(input, action);
  if (!sourceCard?.definitionId) return undefined;
  const selectedSubtypes = selectedSubtypesAfterRez(action);
  const assessedIce =
    selectedSubtypes.length > 0
      ? {
          ...sourceCard,
          subtypes: selectedSubtypes,
        }
      : sourceCard;
  const endTheRunCount = visibleEndTheRunSubroutineCount(sourceCard);
  if (endTheRunCount <= 0) return undefined;
  const rig = input.playerView.opponent.rig ?? [];
  const budget = normalizeRunnerRunPathCreditBudget(
    runnerRunPathCreditBudgetWithVisiblePools(
      input.playerView.opponent.credits,
      rig,
    ),
  );
  const assessedBreak = minimumCreditsToBreakEndTheRunSubroutines(
    assessedIce,
    rig,
    endTheRunCount,
    new Map(),
    0,
    [],
    undefined,
    false,
    budget,
  );
  return assessedBreak
    ? projectBreakerCreditPayment(budget, assessedBreak)
    : undefined;
}

function visibleEndTheRunSubroutineCount(sourceCard: {
  definitionId?: number;
  effectiveRunQuote?: { subroutines?: readonly VisibleEffectiveSubroutine[] };
}): number {
  const subroutines = sourceCard.effectiveRunQuote?.subroutines;
  if (subroutines !== undefined) {
    return subroutines.filter(isVisibleHardEndRunSubroutine).length;
  }
  return sourceCard.definitionId
    ? endTheRunSubroutineCount(sourceCard.definitionId)
    : 0;
}

export function visibleCorpIceDefenseProfile(
  sourceCard: VisibleCard | undefined,
  currentEncounterSubroutines?: readonly unknown[],
): {
  isVisibleIce: boolean;
  hasImmediateStop: boolean;
  hasMeaningfulTaxOrDamage: boolean;
  hasDirectEncounterCostOrDamage: boolean;
  hasEncounterDisruption: boolean;
  evidence: string[];
} {
  if (!sourceCard || sourceCard.known === false || sourceCard.type !== "ice") {
    return {
      isVisibleIce: false,
      hasImmediateStop: false,
      hasMeaningfulTaxOrDamage: false,
      hasDirectEncounterCostOrDamage: false,
      hasEncounterDisruption: false,
      evidence: [],
    };
  }
  const definition = visibleCardDefinition(sourceCard);
  const runtimeDefinition =
    sourceCard.definitionId !== undefined
      ? runtimeCardDefinitionForAi(sourceCard.definitionId)
      : undefined;
  const hint =
    sourceCard.definitionId !== undefined
      ? AI_HINTS_BY_CARD.get(sourceCard.definitionId)
      : undefined;
  currentEncounterSubroutines ??= sourceCard.effectiveRunQuote?.subroutines;
  const quotedSubroutines = currentEncounterSubroutines ?? [
    ...visibleSubroutineArray(
      (sourceCard as { subroutines?: unknown }).subroutines,
    ),
    ...visibleSubroutineArray(
      (definition as { subroutines?: unknown } | undefined)?.subroutines,
    ),
  ];
  // These flags describe available pressure, not simultaneous effects or a
  // guaranteed stop. Exact access/payment assessment retains the printed tree.
  const subroutines = quotedSubroutines.flatMap((subroutine) => {
    if (subroutineType(subroutine) !== "choose_mode") return [subroutine];
    const family = readVisiblePrintedModeFamily(
      subroutine as VisibleEffectiveSubroutine,
    );
    if (!family) throw Error("corp_defense_modal_subroutine_unmodeled_family");
    return [family.normal.subroutine, family.overload.subroutine];
  });
  const mechanics = [
    ...visibleStringArray((sourceCard as { mechanics?: unknown }).mechanics),
    ...visibleStringArray(
      (definition as { mechanics?: unknown } | undefined)?.mechanics,
    ),
  ].map((entry) => entry.toLocaleLowerCase("en-US"));
  const hintSignals = [
    ...(hint?.roles ?? []),
    ...(hint?.tacticSignals ?? []),
    ...(hint?.actionTacticSignals ?? []),
    ...(hint?.functionSignals ?? []),
    ...(hint?.effects ?? []).map((effect) => `effect:${effect.kind}`),
  ].map((entry) => entry.toLocaleLowerCase("en-US"));
  // A complete current Engine quote is the encounter authority. Printed
  // potential and hints must not add effects that this quote does not contain.
  if (currentEncounterSubroutines !== undefined) {
    mechanics.length = 0;
    hintSignals.length = 0;
  }
  const textInput: {
    title?: string;
    rulesText?: string;
    definitionId?: number;
    subtypes?: readonly string[];
  } = {
    rulesText: [
      sourceCard.rulesText,
      (definition as { rulesText?: string } | undefined)?.rulesText,
      runtimeDefinition?.text,
    ]
      .filter((value): value is string => typeof value === "string")
      .join(" "),
  };
  if (typeof sourceCard.title === "string") textInput.title = sourceCard.title;
  if (typeof sourceCard.definitionId === "number") {
    textInput.definitionId = sourceCard.definitionId;
  }
  if (Array.isArray(sourceCard.subtypes))
    textInput.subtypes = sourceCard.subtypes;
  const rulesTokens =
    currentEncounterSubroutines === undefined
      ? visibleCardText(textInput).toLocaleLowerCase("en-US")
      : "";
  const hasImmediateStop =
    subroutines.some(subroutineLooksLikeImmediateStop) ||
    mechanics.some((mechanic) => mechanic === "end_the_run") ||
    rulesTokens.includes("end the run") ||
    hintSignals.some(
      (signal) =>
        signal === "etr_ice" ||
        signal === "effect:etr" ||
        signal.includes("end_run") ||
        signal.includes("runner_pay_or_end_run"),
    );
  const hasMeaningfulTaxOrDamage =
    subroutines.some(subroutineLooksLikeTaxOrDamage) ||
    mechanics.some(
      (mechanic) =>
        mechanic.includes("damage") ||
        mechanic.includes("trace") ||
        mechanic.includes("tag"),
    ) ||
    hintSignals.some(
      (signal) =>
        signal.includes("damage") ||
        signal.includes("trace") ||
        signal.includes("program_trash") ||
        signal.includes("encounter_tax") ||
        signal.includes("runner_pay"),
    );
  const hasDirectEncounterCostOrDamage =
    subroutines.some(subroutineLooksLikeDirectEncounterCostOrDamage) ||
    mechanics.some(
      (mechanic) =>
        mechanic.includes("damage") ||
        mechanic.includes("encounter_tax") ||
        mechanic.includes("break_cost") ||
        mechanic.includes("program_trash"),
    ) ||
    hintSignals.some(
      (signal) =>
        signal.includes("damage") ||
        signal.includes("program_trash") ||
        signal.includes("encounter_tax") ||
        signal.includes("runner_pay"),
    );
  const hasEncounterDisruption =
    subroutines.some(subroutineLooksLikeEncounterDisruption) ||
    mechanics.some(
      (mechanic) =>
        mechanic === "encounter_tax" ||
        mechanic === "encounter_ice_strength_bonus" ||
        mechanic === "next_encounter_penalty" ||
        mechanic === "jack_out_lock" ||
        mechanic === "run_rewind",
    ) ||
    hintSignals.some(
      (signal) =>
        signal.includes("program_trash") ||
        signal.includes("jack_out") ||
        signal.includes("run_rewind") ||
        signal.includes("encounter_ice_strength"),
    );
  return {
    isVisibleIce: true,
    hasImmediateStop,
    hasMeaningfulTaxOrDamage,
    hasDirectEncounterCostOrDamage,
    hasEncounterDisruption,
    evidence: [
      "effective_defense_source_visible_ice:true",
      `effective_defense_source_subroutines:${currentEncounterSubroutines === undefined ? "printed_potential" : "current_engine_quote"}`,
      `effective_defense_source_definition:${sourceCard.definitionId ?? "unknown"}`,
      `effective_defense_source_stop:${hasImmediateStop}`,
      `effective_defense_source_tax_or_damage:${hasMeaningfulTaxOrDamage}`,
      `effective_defense_source_direct_encounter_cost_or_damage:${hasDirectEncounterCostOrDamage}`,
      `effective_defense_source_encounter_disruption:${hasEncounterDisruption}`,
    ],
  };
}

function visibleSourceIceDefenseProfile(
  input: AiDecisionInput,
  action: LegalAction,
) {
  return visibleCorpIceDefenseProfile(visibleActionSourceCard(input, action));
}

function visibleSubroutineArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function visibleStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : [];
}

function subroutineType(subroutine: unknown): string | undefined {
  if (typeof subroutine !== "object" || subroutine === null) return undefined;
  const value = (subroutine as { type?: unknown; kind?: unknown }).type;
  if (typeof value === "string") return value;
  const kind = (subroutine as { kind?: unknown }).kind;
  return typeof kind === "string" ? kind : undefined;
}

function subroutineLooksLikeImmediateStop(subroutine: unknown): boolean {
  const type = subroutineType(subroutine);
  if (
    type === "end_the_run_if_last_passage_resolved" ||
    type === "end_the_run_if_runner_icebreaker_counter"
  )
    return isVisibleHardEndRunSubroutine(
      subroutine as VisibleEffectiveSubroutine,
    );
  if (
    type === "end_the_run" ||
    type === "end_the_run_and_trash_source_at_end_of_turn" ||
    type === "end_the_run_unless_runner_pays" ||
    type === "set_run_future_end_the_run_subroutine" ||
    type === "set_runner_run_lock_actions"
  ) {
    return true;
  }
  if (type !== "initiate_trace") return false;
  const effect = (subroutine as { traceSuccessEffect?: { type?: unknown } })
    .traceSuccessEffect;
  return (
    effect?.type === "end_run_and_run_lock" ||
    effect?.type === "end_run_trash_program_and_run_lock" ||
    effect?.type === "end_run_trash_hardware_and_unpreventable_meat_damage"
  );
}

function subroutineLooksLikeTaxOrDamage(subroutine: unknown): boolean {
  const type = subroutineType(subroutine);
  return (
    type === "runner_lose_credits" ||
    type === "do_damage" ||
    type === "random_damage" ||
    type === "initiate_trace" ||
    type === "give_tag" ||
    type === "corp_gain_credit" ||
    // Optional drawing is qualitative encounter pressure, never guaranteed
    // access prevention or income booked into a future turn budget.
    type === "corp_optional_draw" ||
    type === "set_run_break_subroutine_cost_modifier" ||
    type === "set_run_rip_break_subroutine_cost_modifier" ||
    type === "set_run_encounter_tax" ||
    type === "trash_installed_program" ||
    type === "trash_installed_program_unless_runner_pays" ||
    type === "end_the_run_unless_runner_pays"
  );
}

function subroutineLooksLikeDirectEncounterCostOrDamage(
  subroutine: unknown,
): boolean {
  const type = subroutineType(subroutine);
  return (
    type === "runner_lose_credits" ||
    type === "do_damage" ||
    type === "random_damage" ||
    type === "set_run_break_subroutine_cost_modifier" ||
    type === "set_run_encounter_tax" ||
    type === "trash_installed_program" ||
    type === "trash_installed_program_unless_runner_pays" ||
    type === "end_the_run_unless_runner_pays"
  );
}

function subroutineLooksLikeEncounterDisruption(subroutine: unknown): boolean {
  const type = subroutineType(subroutine);
  return (
    type === "set_run_encounter_tax" ||
    type === "set_run_break_subroutine_cost_modifier" ||
    type === "set_run_rip_break_subroutine_cost_modifier" ||
    type === "set_run_future_end_the_run_subroutine" ||
    type === "set_run_future_strength_bonus" ||
    type === "set_next_encounter_unless_fully_break_damage" ||
    type === "set_next_encounter_lock" ||
    type === "set_next_encounter_no_break_subroutines" ||
    type === "set_run_jack_out_lock" ||
    type === "set_runner_run_lock_actions" ||
    type === "set_run_jack_out_additional_cost" ||
    type === "set_run_pass_rezzed_ice_program_trash" ||
    type === "deflect_run" ||
    type === "rewind_run_to_rezzed_ice_by_die"
  );
}

function visibleRunnerCoverageCanBreakRezzedIce(
  input: AiDecisionInput,
  action: LegalAction,
): boolean {
  const sourceCard = visibleActionSourceCard(input, action);
  if (!sourceCard) return false;
  const selectedSubtypes = selectedSubtypesAfterRez(action);
  const assessedIce =
    selectedSubtypes.length > 0
      ? {
          ...sourceCard,
          subtypes: selectedSubtypes,
        }
      : sourceCard;
  return (input.playerView.opponent.rig ?? []).some(
    (card) =>
      card.known !== false &&
      card.type === "program" &&
      visibleBreakerCardCanAddressIce(card, assessedIce, {
        visibleBreakerRoles,
        visibleCardText,
      }),
  );
}

function visibleActionSourceCard(input: AiDecisionInput, action: LegalAction) {
  const sourceId = action.source;
  if (!sourceId || sourceId === "basic_action" || sourceId === "game_rule") {
    return undefined;
  }
  const visibleCards = [
    ...(input.playerView.own.gripOrHq ?? []),
    ...(input.playerView.own.rig ?? []),
    ...(input.playerView.own.scoreArea ?? []),
    ...(input.playerView.servers ?? []).flatMap((server) => [
      ...server.ice,
      ...server.root,
    ]),
  ];
  return visibleCards.find((card) => card.instanceId === sourceId);
}

function selectedSubtypesAfterRez(action: LegalAction): string[] {
  const value = payloadString(action, "selectedSubtypesAfterRez");
  return value
    ? value
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0)
    : [];
}

function visibleCardText(card: {
  title?: string;
  rulesText?: string;
  definitionId?: number;
  subtypes?: readonly string[];
}): string {
  return [
    card.title,
    card.rulesText,
    card.definitionId,
    ...(card.subtypes ?? []),
  ]
    .filter((value): value is string => typeof value === "string")
    .join(" ");
}

function actionCreditCost(
  action: LegalAction,
  actionSemanticCandidate: ActionSemanticCandidate | undefined,
  dependencies: SemanticRuntimeCorpEffectiveDefenseDependencies,
): number {
  const costProfile = actionSemanticCandidate?.costProfile;
  if (costProfile === undefined) return dependencies.actionCreditCost(action);
  if (typeof costProfile.creditCost === "number") return costProfile.creditCost;
  if (
    costProfile.costKnownStatus === "known" ||
    costProfile.costKnownStatus === "not_applicable"
  ) {
    return 0;
  }
  return dependencies.actionCreditCost(action);
}

function defenseSignalEntries(
  action: LegalAction,
  actionSemanticCandidate: ActionSemanticCandidate | undefined,
): string[] {
  return [
    action.type,
    actionSemanticCandidate?.semanticActionType,
    ...(actionSemanticCandidate?.actionTacticSignals ?? []),
    ...(actionSemanticCandidate?.cardContextSignals ?? []),
    ...(actionSemanticCandidate?.strategySupport.map(
      (support) => support.strategyId,
    ) ?? []),
    ...(actionSemanticCandidate?.evidence ?? []),
  ]
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.toLocaleLowerCase("en-US"));
}

function variableRezKindForAction(
  action: LegalAction,
  actionSemanticCandidate: ActionSemanticCandidate | undefined,
): string | undefined {
  return (
    payloadString(action, "variableRezKind") ??
    actionSemanticCandidate?.costProfile.variableCost?.kind
  );
}

function variableRezChosenValue(
  action: LegalAction,
  actionSemanticCandidate: ActionSemanticCandidate | undefined,
): number | undefined {
  return (
    payloadNumber(action, "variableRezValue") ??
    (typeof actionSemanticCandidate?.costProfile.variableCost?.chosen ===
    "number"
      ? actionSemanticCandidate.costProfile.variableCost.chosen
      : undefined) ??
    (typeof actionSemanticCandidate?.costProfile.xValue === "number"
      ? actionSemanticCandidate.costProfile.xValue
      : undefined)
  );
}

function minimumUsefulVariableRezValue(
  variableRezKind: string | undefined,
  defenseSignals: readonly string[],
): number | undefined {
  if (
    (variableRezKind !== undefined &&
      VARIABLE_REZ_KINDS_REQUIRING_VALUE.has(variableRezKind)) ||
    defenseSignals.some(
      (signal) =>
        signal === "trace.source" || signalHasTerm(signal, "trace_ice"),
    )
  ) {
    return 1;
  }
  return undefined;
}

function payloadString(action: LegalAction, key: string): string | undefined {
  const value = action.payload?.[key];
  return typeof value === "string" ? value : undefined;
}

function payloadNumber(action: LegalAction, key: string): number | undefined {
  const value = action.payload?.[key];
  return typeof value === "number" ? value : undefined;
}

function signalHasTerm(signal: string, term: string): boolean {
  return signal
    .split(/[.:-]+/)
    .some((segment) => signalSegmentHasTerm(segment, term));
}

function signalSegmentHasTerm(segment: string, term: string): boolean {
  if (segment === term) return true;
  const tokens = segment.split("_").filter(Boolean);
  const termTokens = term.split("_").filter(Boolean);
  if (termTokens.length <= 1) {
    const tokenSet = new Set(tokens);
    return tokenSet.has(term);
  }
  return tokens.some(
    (token, index) =>
      token === termTokens[0] &&
      termTokens.every(
        (termToken, offset) => tokens[index + offset] === termToken,
      ),
  );
}

const FUTURE_ENCOUNTER_EFFECTS = new Set([
  "set_run_encounter_tax",
  "set_run_break_subroutine_cost_modifier",
  "set_run_rip_break_subroutine_cost_modifier",
  "set_run_future_end_the_run_subroutine",
  "set_run_future_strength_bonus",
  "set_next_encounter_unless_fully_break_damage",
  "set_next_encounter_lock",
  "set_next_encounter_no_break_subroutines",
]);

export function corpIceEffectsOnlyReachFutureEncounters(
  types: readonly string[],
): boolean {
  return (
    types.length > 0 &&
    types.every((type) => FUTURE_ENCOUNTER_EFFECTS.has(type))
  );
}
