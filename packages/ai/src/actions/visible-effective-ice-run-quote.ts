import { sanitizeConditionalIcebreakerStrengthQuote } from "./conditional-icebreaker-strength-quote";
import {
  isCardDefinitionId,
  nontraceSubroutineDealsDamage,
  type VisibleEffectiveIceRunQuote,
  type VisibleCard,
  type VisibleEffectiveSubroutine,
  type VisibleConditionalEncounterEffect,
  type TraceSuccessEffect,
  type CounterType,
  type SubroutineType,
} from "@netgrid/shared";

// One shared read-only fact contract for current and hypothetical visible ICE.
const VISIBLE_EFFECTIVE_SUBROUTINE_TYPES = {
  reduce_next_inner_ice_rez_cost: true,
  gain_credits_and_bypass_inner_ice: true,
  corp_optional_draw: true,
  end_the_run_if_last_passage_resolved: true,
  end_the_run_if_runner_icebreaker_counter: true,
  roll_die_credit_or_optional_draw: true,
  roll_below_runner_icebreaker_counter_to_end_run: true,
  choose_mode: true,
  end_the_run: true,
  end_the_run_unless_runner_pays: true,
  corp_pay_to_end_run: true,
  corp_pay_to_redirect_or_jack_out: true,
  corp_gain_credit: true,
  runner_lose_credits: true,
  runner_lose_actions: true,
  give_runner_tag: true,
  do_damage: true,
  random_damage: true,
  initiate_trace: true,
  end_the_run_and_trash_source_at_end_of_turn: true,
  add_icebreaker_strength_penalty: true,
  add_icebreaker_counter_if_runner_icebreaker_counter: true,
  trash_installed_program: true,
  runner_select_installed_trash: true,
  runner_lose_stealth_credits_from_each_source: true,
  trash_installed_program_unless_runner_pays: true,
  set_run_encounter_tax: true,
  set_run_break_subroutine_cost_modifier: true,
  set_run_rip_break_subroutine_cost_modifier: true,
  set_run_unbroken_subroutine_damage: true,
  set_run_future_end_the_run_subroutine: true,
  set_run_active_ice_program_trash: true,
  set_run_future_strength_bonus: true,
  set_next_encounter_unless_fully_break_damage: true,
  set_next_encounter_lock: true,
  set_next_encounter_no_break_subroutines: true,
  set_run_jack_out_lock: true,
  set_runner_forgo_next_action: true,
  end_the_run_and_runner_forgoes_next_action: true,
  set_runner_run_lock_actions: true,
  set_run_jack_out_additional_cost: true,
  set_run_pass_rezzed_ice_program_trash: true,
  secret_spend_compare_end_run_unless_corp_spent_at_least_runner: true,
  reveal_corp_rd_top: true,
  reorder_corp_rd_top2: true,
  deflect_run: true,
  rewind_run_to_rezzed_ice_by_die: true,
  corp_burn_hosted_ice_trash_program: true,
  first_encounter_outermost_rewind: true,
  corp_optional_paid_same_fort_advancement: true,
} satisfies Record<SubroutineType, true>;

const TRACE_COUNTER_TYPES = {
  rip: true,
  advancement: true,
  virus: true,
  boardwalk: true,
  successful_hq_run_pair_credit: true,
  cockroach: true,
  cascade: true,
  chaos: true,
  doom: true,
  crumble: true,
  garbage: true,
  highlighter: true,
  thought: true,
  gremlin: true,
  incubate: true,
  skivviss: true,
  scaldan: true,
  tax: true,
  vienna: true,
  socket_archives: true,
  socket_hq: true,
  socket_rd: true,
  pipe: true,
  spy: true,
  doppelganger: true,
  pattel: true,
  link_reduction_counter: true,
  breaker_strength_penalty: true,
  breaker_strength_bonus: true,
  hack: true,
  baskerville: true,
  cerberus: true,
  trace_tag_counter: true,
  mastiff: true,
  militech: true,
  power: true,
  agenda: true,
  recurring_credit: true,
  bad_publicity: true,
  install_cost_modifier: true,
  charge: true,
  mark: true,
  dividend: true,
  core_damage: true,
  shell: true,
  bit: true,
  crying: true,
  ablative: true,
  trauma: true,
  boon: true,
  pdca: true,
  franchise: true,
  remap: true,
  deus: true,
  kludge: true,
  term: true,
  drip: true,
  quality: true,
  emergency_power: true,
  ldl: true,
  bug: true,
  software: true,
  murphy: true,
  strain: true,
  puzzle: true,
  acid: true,
  leech: true,
  rebuild: true,
  yank: true,
  tangle: true,
  obsolescence: true,
  partition: true,
  cam: true,
  jar: true,
} satisfies Record<CounterType, true>;

export function sanitizeVisibleIceRunQuoteUnavailable(
  card: Pick<
    VisibleCard,
    | "instanceId"
    | "definitionId"
    | "known"
    | "type"
    | "rezzed"
    | "effectiveRunQuote"
    | "effectiveRunQuoteUnavailable"
  >,
): VisibleCard["effectiveRunQuoteUnavailable"] {
  const q = card.effectiveRunQuoteUnavailable;
  if (q === undefined) return undefined;
  if (
    !card.known ||
    card.type !== "ice" ||
    card.rezzed !== true ||
    card.effectiveRunQuote ||
    q.status !== "unknown" ||
    (q.reason !== "installed_card_visibility_unproven" &&
      q.reason !== "encounter_position_or_rez_unproven") ||
    !isNonNegativeSafeInteger(q.stateVersion) ||
    q.iceInstanceId !== card.instanceId ||
    !isCardDefinitionId(q.iceDefinitionId) ||
    q.iceDefinitionId !== card.definitionId
  )
    throw Error("unavailable_ice_run_quote_binding_invalid");
  return {
    status: q.status,
    reason: q.reason,
    stateVersion: q.stateVersion,
    iceInstanceId: q.iceInstanceId,
    iceDefinitionId: q.iceDefinitionId,
  };
}

function sanitizePreparedIceEncounter(
  value: unknown,
): VisibleEffectiveIceRunQuote["preparedIceEncounter"] {
  if (value === undefined) return;
  if (
    !isPlainObjectRecord(value) ||
    value.assumption !== "same_installations_at_first_target_encounter" ||
    !isNonNegativeSafeInteger(value.stateVersion) ||
    (value.boundRunId !== null &&
      !isNonNegativeSafeInteger(value.boundRunId)) ||
    !Array.isArray(value.sources) ||
    !value.sources.length ||
    Object.keys(value).some(
      (k) =>
        !["assumption", "stateVersion", "boundRunId", "sources"].includes(k),
    )
  )
    throw Error("prepared_ice_encounter_quote_invalid");
  const version = value.stateVersion;
  const sources = value.sources.map((row: unknown) => {
    if (
      !isPlainObjectRecord(row) ||
      !isNonEmptyString(row.sourceCardInstanceId) ||
      !isCardDefinitionId(row.sourceDefinitionId) ||
      !isSignedSafeInteger(row.amount) ||
      row.amount === 0 ||
      !isNonNegativeSafeInteger(row.createdAtStateVersion) ||
      row.createdAtStateVersion > version ||
      Object.keys(row).some(
        (k) =>
          ![
            "sourceCardInstanceId",
            "sourceDefinitionId",
            "amount",
            "createdAtStateVersion",
          ].includes(k),
      )
    )
      throw Error("prepared_ice_encounter_quote_source_invalid");
    return {
      sourceCardInstanceId: row.sourceCardInstanceId,
      sourceDefinitionId: row.sourceDefinitionId,
      amount: row.amount,
      createdAtStateVersion: row.createdAtStateVersion,
    };
  });
  if (
    new Set(sources.map((s) => s.sourceCardInstanceId)).size !== sources.length
  )
    throw Error("prepared_ice_encounter_quote_duplicate_source");
  return {
    assumption: value.assumption,
    stateVersion: value.stateVersion,
    boundRunId: value.boundRunId,
    sources,
  };
}

export function sanitizeVisibleEffectiveIceRunQuote(
  value: unknown,
): VisibleEffectiveIceRunQuote | undefined {
  if (!isPlainObjectRecord(value)) return undefined;
  const preparedIceEncounter = sanitizePreparedIceEncounter(
    value.preparedIceEncounter,
  );
  const installedCardEncounter = value.installedCardEncounter;
  if (
    installedCardEncounter !== undefined &&
    (!isPlainObjectRecord(installedCardEncounter) ||
      (installedCardEncounter.assumption !== "current_encounter" &&
        installedCardEncounter.assumption !==
          "same_installed_cards_at_entry") ||
      !isNonNegativeSafeInteger(installedCardEncounter.stateVersion) ||
      installedCardEncounter.sourceCardInstanceId !== value.iceInstanceId ||
      installedCardEncounter.sourceDefinitionId !== value.iceDefinitionId ||
      !isNonNegativeSafeInteger(installedCardEncounter.installedCount) ||
      !isNonNegativeSafeInteger(installedCardEncounter.value))
  )
    throw Error("installed_card_encounter_quote_binding_invalid");
  const conditionalStrength =
    value.conditionalIcebreakerStrength === undefined
      ? undefined
      : sanitizeConditionalIcebreakerStrengthQuote(
          value.conditionalIcebreakerStrength,
        );
  if (
    conditionalStrength &&
    (conditionalStrength.iceInstanceId !== value.iceInstanceId ||
      conditionalStrength.iceDefinitionId !== value.iceDefinitionId)
  )
    throw Error("conditional_icebreaker_strength_quote_target_invalid");
  if (
    value.runnerStrengthReductionsIgnored !== undefined &&
    value.runnerStrengthReductionsIgnored !== true
  )
    return undefined;
  const subroutines = Array.isArray(value.subroutines)
    ? value.subroutines.map((subroutine) =>
        sanitizeVisibleEffectiveSubroutine(subroutine),
      )
    : undefined;
  const breakSubroutineCostSourceDefinitionIds =
    value.breakSubroutineCostSourceDefinitionIds === undefined
      ? undefined
      : sanitizeCardDefinitionIds(value.breakSubroutineCostSourceDefinitionIds);
  const breakSubroutineCostSourceTitles =
    value.breakSubroutineCostSourceTitles === undefined
      ? undefined
      : sanitizeNonEmptyStringArray(value.breakSubroutineCostSourceTitles);
  const runDurationIndexes = value.breakSubroutineRunDurationSourceIndexes;
  if (
    runDurationIndexes !== undefined &&
    (!Array.isArray(runDurationIndexes) ||
      !breakSubroutineCostSourceDefinitionIds ||
      !breakSubroutineCostSourceTitles ||
      breakSubroutineCostSourceDefinitionIds.length !==
        breakSubroutineCostSourceTitles.length ||
      !runDurationIndexes.every(
        (index) =>
          Number.isSafeInteger(index) &&
          index >= 0 &&
          index < breakSubroutineCostSourceDefinitionIds.length,
      ) ||
      new Set(runDurationIndexes).size !== runDurationIndexes.length)
  )
    return undefined;
  const conditionalEncounterEffects =
    value.conditionalEncounterEffects === undefined
      ? undefined
      : sanitizeVisibleConditionalEncounterEffects(
          value.conditionalEncounterEffects,
        );
  if (
    !isNonEmptyString(value.iceInstanceId) ||
    !isCardDefinitionId(value.iceDefinitionId) ||
    !isSignedSafeInteger(value.effectiveStrength) ||
    (value.encounterStrength !== undefined &&
      !isSignedSafeInteger(value.encounterStrength)) ||
    (value.iceGeometry !== undefined &&
      !validIceEncounterGeometry(value.iceGeometry)) ||
    !subroutines ||
    subroutines.some(
      (subroutine) =>
        subroutine === undefined ||
        (subroutine.lastPassageCondition !== undefined &&
          subroutine.lastPassageCondition.iceInstanceId !==
            value.iceInstanceId),
    ) ||
    (value.breakSubroutineAdditionalCostPerSubroutine !== undefined &&
      !isNonNegativeSafeInteger(
        value.breakSubroutineAdditionalCostPerSubroutine,
      )) ||
    (value.breakSubroutineCostSourceDefinitionIds !== undefined &&
      breakSubroutineCostSourceDefinitionIds === undefined) ||
    (value.breakSubroutineCostSourceTitles !== undefined &&
      breakSubroutineCostSourceTitles === undefined) ||
    (value.encounterTemporaryTraceCredits !== undefined &&
      !isNonNegativeSafeInteger(value.encounterTemporaryTraceCredits)) ||
    (value.conditionalEncounterEffects !== undefined &&
      conditionalEncounterEffects === undefined)
  ) {
    return undefined;
  }
  return {
    iceInstanceId: value.iceInstanceId,
    iceDefinitionId: value.iceDefinitionId,
    ...(preparedIceEncounter ? { preparedIceEncounter } : {}),
    ...(installedCardEncounter !== undefined
      ? {
          installedCardEncounter: {
            assumption: installedCardEncounter.assumption as
              | "current_encounter"
              | "same_installed_cards_at_entry",
            stateVersion: installedCardEncounter.stateVersion as number,
            sourceCardInstanceId: value.iceInstanceId,
            sourceDefinitionId: value.iceDefinitionId,
            installedCount: installedCardEncounter.installedCount as number,
            value: installedCardEncounter.value as number,
          } satisfies NonNullable<
            VisibleEffectiveIceRunQuote["installedCardEncounter"]
          >,
        }
      : {}),
    ...(conditionalStrength
      ? { conditionalIcebreakerStrength: conditionalStrength }
      : {}),
    ...(value.runnerStrengthReductionsIgnored === true
      ? { runnerStrengthReductionsIgnored: true as const }
      : {}),
    effectiveStrength: value.effectiveStrength,
    ...(value.iceGeometry !== undefined
      ? {
          iceGeometry:
            value.iceGeometry as import("@netgrid/shared").IceEncounterGeometry,
        }
      : {}),
    ...(value.encounterStrength !== undefined
      ? { encounterStrength: value.encounterStrength }
      : {}),
    subroutines: subroutines as VisibleEffectiveSubroutine[],
    ...(value.breakSubroutineAdditionalCostPerSubroutine !== undefined
      ? {
          breakSubroutineAdditionalCostPerSubroutine:
            value.breakSubroutineAdditionalCostPerSubroutine,
        }
      : {}),
    ...(breakSubroutineCostSourceDefinitionIds !== undefined
      ? { breakSubroutineCostSourceDefinitionIds }
      : {}),
    ...(breakSubroutineCostSourceTitles !== undefined
      ? { breakSubroutineCostSourceTitles }
      : {}),
    ...(runDurationIndexes !== undefined
      ? {
          breakSubroutineRunDurationSourceIndexes: [
            ...runDurationIndexes,
          ] as number[],
        }
      : {}),
    ...(value.encounterTemporaryTraceCredits !== undefined
      ? {
          encounterTemporaryTraceCredits: value.encounterTemporaryTraceCredits,
        }
      : {}),
    ...(conditionalEncounterEffects !== undefined
      ? { conditionalEncounterEffects }
      : {}),
  };
}

export function sanitizeVisibleEffectiveSubroutine(
  value: unknown,
  depth = 0,
): VisibleEffectiveSubroutine | undefined {
  if (!isPlainObjectRecord(value)) return undefined;
  let textSource: VisibleEffectiveSubroutine["textSource"];
  if (value.textSource !== undefined) {
    const source = value.textSource;
    if (
      !isPlainObjectRecord(source) ||
      Object.keys(source).some(
        (key) => key !== "definitionId" && key !== "printedIndex",
      ) ||
      !isCardDefinitionId(source.definitionId) ||
      !isNonNegativeSafeInteger(source.printedIndex)
    )
      return undefined;
    textSource = {
      definitionId: source.definitionId,
      printedIndex: source.printedIndex,
    };
  }
  const traceSuccessEffect =
    value.traceSuccessEffect === undefined
      ? undefined
      : sanitizeTraceSuccessEffect(value.traceSuccessEffect);
  const breakTags =
    value.breakTags === undefined
      ? undefined
      : sanitizeNonEmptyStringArray(value.breakTags);
  const unbrokenRunEffect =
    value.unbrokenRunEffect === undefined
      ? undefined
      : sanitizeVisibleUnbrokenRunEffect(value.unbrokenRunEffect);
  const modes =
    value.modes === undefined ? undefined : sanitizeModes(value.modes, depth);
  const dieReward = sanitizePrintedDieReward(value.dieReward);
  const lastPassageCondition = sanitizeLastPassageCondition(
    value.lastPassageCondition,
  );
  if (
    (value.type === "end_the_run_if_runner_icebreaker_counter" ||
    value.type === "add_icebreaker_counter_if_runner_icebreaker_counter"
      ? typeof value.runnerIcebreakerCounterConditionMet !== "boolean"
      : value.runnerIcebreakerCounterConditionMet !== undefined) ||
    (value.type === "end_the_run_if_last_passage_resolved"
      ? !lastPassageCondition
      : value.lastPassageCondition !== undefined) ||
    (value.type === "corp_optional_draw" &&
      (!isNonNegativeSafeInteger(value.amount) || value.amount === 0)) ||
    (value.type === "roll_die_credit_or_optional_draw"
      ? !dieReward
      : value.dieReward !== undefined) ||
    !isNonEmptyString(value.id) ||
    (value.type === "runner_select_installed_trash"
      ? value.runnerSelectedTrashTargetType !== "program" && value.runnerSelectedTrashTargetType !== "hardware"
      : value.runnerSelectedTrashTargetType !== undefined) ||
    (value.type === "corp_burn_hosted_ice_trash_program"
      ? !Number.isSafeInteger(value.publicHostedIceForProgramTrash) ||
        Number(value.publicHostedIceForProgramTrash) < 0
      : value.publicHostedIceForProgramTrash !== undefined) ||
    (value.type === "first_encounter_outermost_rewind"
      ? typeof value.firstOutermostRewindAvailable !== "boolean"
      : value.firstOutermostRewindAvailable !== undefined) ||
    (value.programTarget !== undefined &&
      (value.programTarget !== "faceup_runner_controlled_programs" ||
        value.type !== "trash_installed_program" ||
        !isNonNegativeSafeInteger(value.eligibleProgramTargetCount))) ||
    (value.eligibleProgramTargetCount !== undefined &&
      value.programTarget !== "faceup_runner_controlled_programs") ||
    !isVisibleEffectiveSubroutineType(value.type) ||
    (value.type === "roll_below_runner_icebreaker_counter_to_end_run"
      ? !isNonNegativeSafeInteger(value.randomEndRunSuccesses) ||
        value.randomEndRunSuccesses > 6
      : value.randomEndRunSuccesses !== undefined) ||
    (value.amount !== undefined && !isNonNegativeSafeInteger(value.amount)) ||
    (value.damageType !== undefined &&
      value.damageType !== "net" &&
      value.damageType !== "meat" &&
      value.damageType !== "core") ||
    (value.endRunAfterDamage !== undefined &&
      (value.type !== "do_damage" || value.endRunAfterDamage !== true)) ||
    (value.preventable !== undefined &&
      typeof value.preventable !== "boolean") ||
    (value.runnerBreakProhibited !== undefined &&
      (value.runnerBreakProhibited !== true ||
        (value.type !== "initiate_trace" &&
          !nontraceSubroutineDealsDamage({
            type: value.type,
            ...(modes ? { modes } : {}),
          })))) ||
    (value.additionalBreakCost !== undefined &&
      (!isNonNegativeSafeInteger(value.additionalBreakCost) ||
        value.additionalBreakCost === 0)) ||
    (value.traceLimit !== undefined &&
      !isNonNegativeSafeInteger(value.traceLimit)) ||
    (value.runFutureStrengthCancelPaymentAmount !== undefined &&
      !isNonNegativeSafeInteger(value.runFutureStrengthCancelPaymentAmount)) ||
    (value.traceSuccessEffect !== undefined &&
      traceSuccessEffect === undefined) ||
    (value.deflectorTarget !== undefined &&
      value.deflectorTarget !== "archives" &&
      value.deflectorTarget !== "any_data_fort" &&
      value.deflectorTarget !== "subsidiary_data_fort") ||
    (value.deflectorCost !== undefined &&
      !isNonNegativeSafeInteger(value.deflectorCost)) ||
    (value.deflectorAutoBreakIfNoTarget !== undefined &&
      typeof value.deflectorAutoBreakIfNoTarget !== "boolean") ||
    (value.breakTags !== undefined && breakTags === undefined) ||
    (value.sourceDefinitionId !== undefined &&
      !isCardDefinitionId(value.sourceDefinitionId)) ||
    (value.sourceTitle !== undefined && !isNonEmptyString(value.sourceTitle)) ||
    (value.dynamicSourceKind !== undefined &&
      value.dynamicSourceKind !== "additional_subroutine" &&
      value.dynamicSourceKind !== "run_duration_additional_subroutine") ||
    (value.unbrokenRunEffect !== undefined &&
      unbrokenRunEffect === undefined) ||
    (value.type === "choose_mode"
      ? modes === undefined
      : value.modes !== undefined)
  ) {
    return undefined;
  }
  return {
    id: value.id,
    type: value.type,
    ...(value.runnerBreakProhibited === true
      ? { runnerBreakProhibited: true as const }
      : {}),
    ...(typeof value.randomEndRunSuccesses === "number"
      ? { randomEndRunSuccesses: value.randomEndRunSuccesses }
      : {}),
    ...(typeof value.publicHostedIceForProgramTrash === "number"
      ? { publicHostedIceForProgramTrash: value.publicHostedIceForProgramTrash }
      : {}),
    ...(typeof value.firstOutermostRewindAvailable === "boolean"
      ? { firstOutermostRewindAvailable: value.firstOutermostRewindAvailable }
      : {}),
    ...(value.runnerSelectedTrashTargetType === "program" || value.runnerSelectedTrashTargetType === "hardware"
      ? { runnerSelectedTrashTargetType: value.runnerSelectedTrashTargetType }
      : {}),
    ...(value.programTarget === "faceup_runner_controlled_programs"
      ? {
          programTarget: value.programTarget,
          eligibleProgramTargetCount:
            value.eligibleProgramTargetCount as number,
        }
      : {}),
    ...(value.amount !== undefined ? { amount: value.amount } : {}),
    ...(value.damageType !== undefined ? { damageType: value.damageType } : {}),
    ...(value.endRunAfterDamage === true
      ? { endRunAfterDamage: true as const }
      : {}),
    ...(value.preventable !== undefined
      ? { preventable: value.preventable }
      : {}),
    ...(value.additionalBreakCost !== undefined
      ? { additionalBreakCost: value.additionalBreakCost }
      : {}),
    ...(value.traceLimit !== undefined ? { traceLimit: value.traceLimit } : {}),
    ...(value.runFutureStrengthCancelPaymentAmount !== undefined
      ? {
          runFutureStrengthCancelPaymentAmount:
            value.runFutureStrengthCancelPaymentAmount,
        }
      : {}),
    ...(traceSuccessEffect ? { traceSuccessEffect } : {}),
    ...(value.deflectorTarget !== undefined
      ? { deflectorTarget: value.deflectorTarget }
      : {}),
    ...(value.deflectorCost !== undefined
      ? { deflectorCost: value.deflectorCost }
      : {}),
    ...(value.deflectorAutoBreakIfNoTarget !== undefined
      ? {
          deflectorAutoBreakIfNoTarget: value.deflectorAutoBreakIfNoTarget,
        }
      : {}),
    ...(breakTags !== undefined ? { breakTags } : {}),
    ...(value.sourceDefinitionId !== undefined
      ? { sourceDefinitionId: value.sourceDefinitionId }
      : {}),
    ...(value.sourceTitle !== undefined
      ? { sourceTitle: value.sourceTitle }
      : {}),
    ...(textSource !== undefined ? { textSource } : {}),
    ...(value.dynamicSourceKind !== undefined
      ? { dynamicSourceKind: value.dynamicSourceKind }
      : {}),
    ...(unbrokenRunEffect !== undefined ? { unbrokenRunEffect } : {}),
    ...(modes !== undefined ? { modes } : {}),
    ...(dieReward ? { dieReward } : {}),
    ...(lastPassageCondition ? { lastPassageCondition } : {}),
    ...(typeof value.runnerIcebreakerCounterConditionMet === "boolean"
      ? {
          runnerIcebreakerCounterConditionMet:
            value.runnerIcebreakerCounterConditionMet,
        }
      : {}),
  };
}

function sanitizeLastPassageCondition(
  value: unknown,
): VisibleEffectiveSubroutine["lastPassageCondition"] {
  if (
    !isPlainObjectRecord(value) ||
    !isNonNegativeSafeInteger(value.stateVersion) ||
    !isNonEmptyString(value.iceInstanceId) ||
    (value.runId !== null && !isNonNegativeSafeInteger(value.runId))
  )
    return;
  const binding = {
    stateVersion: value.stateVersion,
    iceInstanceId: value.iceInstanceId,
    runId: value.runId as import("@netgrid/shared").RunId | null,
  };
  if (
    value.status === "unknown" &&
    value.assumption === "unresolved_prior_passage" &&
    Object.keys(value).every((k) =>
      [
        "stateVersion",
        "iceInstanceId",
        "runId",
        "status",
        "assumption",
      ].includes(k),
    )
  )
    return {
      ...binding,
      status: "unknown",
      assumption: "unresolved_prior_passage",
    };
  if (
    (value.status === "met" || value.status === "not_met") &&
    (value.assumption === "current_encounter" ||
      value.assumption === "next_encounter" ||
      value.assumption === "first_ice") &&
    (value.passageNumber === null ||
      (isNonNegativeSafeInteger(value.passageNumber) &&
        value.passageNumber > 0)) &&
    !(value.status === "met" && value.passageNumber === null) &&
    Object.keys(value).every((k) =>
      [
        "stateVersion",
        "iceInstanceId",
        "runId",
        "status",
        "assumption",
        "passageNumber",
      ].includes(k),
    )
  )
    return {
      ...binding,
      status: value.status,
      assumption: value.assumption,
      passageNumber: value.passageNumber as number | null,
    };
}

function sanitizePrintedDieReward(
  value: unknown,
): VisibleEffectiveSubroutine["dieReward"] {
  if (
    !isPlainObjectRecord(value) ||
    value.dieFaces !== 6 ||
    !Array.isArray(value.creditOnResults) ||
    value.creditOnResults.length === 0 ||
    value.creditOnResults.length >= 6 ||
    new Set(value.creditOnResults).size !== value.creditOnResults.length ||
    value.creditOnResults.some(
      (n) => !Number.isSafeInteger(n) || n < 1 || n > 6,
    ) ||
    !isNonNegativeSafeInteger(value.creditAmount) ||
    !isNonNegativeSafeInteger(value.drawAmount) ||
    value.drawAmount === 0
  )
    return;
  return {
    dieFaces: 6,
    creditOnResults: [...value.creditOnResults],
    creditAmount: value.creditAmount,
    drawAmount: value.drawAmount,
  };
}

function sanitizeModes(
  value: unknown,
  depth: number,
): VisibleEffectiveSubroutine["modes"] {
  if (
    depth !== 0 ||
    !Array.isArray(value) ||
    value.length < 2 ||
    value.length > 4
  )
    return undefined;
  const modes = value.map((mode) => {
    if (
      !isPlainObjectRecord(mode) ||
      !isNonEmptyString(mode.id) ||
      !/^[a-z][a-z0-9_]*$/.test(mode.id) ||
      !Array.isArray(mode.costs) ||
      mode.costs.length > 1 ||
      !mode.costs.every(
        (cost) =>
          isPlainObjectRecord(cost) &&
          Object.keys(cost).length === 2 &&
          cost.kind === "enter_maintenance" &&
          cost.amount === 1,
      )
    )
      return undefined;
    const subroutine = sanitizeVisibleEffectiveSubroutine(
      mode.subroutine,
      depth + 1,
    );
    if (
      !subroutine ||
      ![
        "runner_lose_credits",
        "runner_lose_actions",
        "end_the_run",
        "initiate_trace",
        "end_the_run_unless_runner_pays",
      ].includes(subroutine.type)
    )
      return undefined;
    return {
      id: mode.id,
      costs: mode.costs.map(() => ({
        kind: "enter_maintenance" as const,
        amount: 1 as const,
      })),
      subroutine,
    };
  });
  return modes.every(
    (mode): mode is NonNullable<typeof mode> => mode !== undefined,
  ) && new Set(modes.map((mode) => mode.id)).size === modes.length
    ? modes
    : undefined;
}

function sanitizeVisibleUnbrokenRunEffect(
  value: unknown,
): NonNullable<VisibleEffectiveSubroutine["unbrokenRunEffect"]> | undefined {
  if (!isPlainObjectRecord(value)) return undefined;
  if (
    (value.addsFutureEndTheRunSubroutines !== undefined &&
      !isNonNegativeSafeInteger(value.addsFutureEndTheRunSubroutines)) ||
    (value.increasesFutureBreakCostPerSubroutine !== undefined &&
      !isNonNegativeSafeInteger(value.increasesFutureBreakCostPerSubroutine)) ||
    (value.increasesFutureIceStrength !== undefined &&
      !isNonNegativeSafeInteger(value.increasesFutureIceStrength)) ||
    (value.preventsFutureBreaking !== undefined &&
      typeof value.preventsFutureBreaking !== "boolean") ||
    (value.addsFutureEncounterCost !== undefined &&
      !isNonNegativeSafeInteger(value.addsFutureEncounterCost)) ||
    (value.preventsJackOut !== undefined &&
      typeof value.preventsJackOut !== "boolean") ||
    (value.causesDamageOrProgramTrash !== undefined &&
      typeof value.causesDamageOrProgramTrash !== "boolean") ||
    (value.createsRunLockOrActionTax !== undefined &&
      !isNonNegativeSafeInteger(value.createsRunLockOrActionTax))
  ) {
    return undefined;
  }
  return {
    ...(value.addsFutureEndTheRunSubroutines !== undefined
      ? {
          addsFutureEndTheRunSubroutines: value.addsFutureEndTheRunSubroutines,
        }
      : {}),
    ...(value.increasesFutureBreakCostPerSubroutine !== undefined
      ? {
          increasesFutureBreakCostPerSubroutine:
            value.increasesFutureBreakCostPerSubroutine,
        }
      : {}),
    ...(value.increasesFutureIceStrength !== undefined
      ? { increasesFutureIceStrength: value.increasesFutureIceStrength }
      : {}),
    ...(value.preventsFutureBreaking !== undefined
      ? { preventsFutureBreaking: value.preventsFutureBreaking }
      : {}),
    ...(value.addsFutureEncounterCost !== undefined
      ? { addsFutureEncounterCost: value.addsFutureEncounterCost }
      : {}),
    ...(value.preventsJackOut !== undefined
      ? { preventsJackOut: value.preventsJackOut }
      : {}),
    ...(value.causesDamageOrProgramTrash !== undefined
      ? { causesDamageOrProgramTrash: value.causesDamageOrProgramTrash }
      : {}),
    ...(value.createsRunLockOrActionTax !== undefined
      ? { createsRunLockOrActionTax: value.createsRunLockOrActionTax }
      : {}),
  };
}

function sanitizeVisibleConditionalEncounterEffects(
  value: unknown,
): VisibleConditionalEncounterEffect[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const sanitized = value.map((effect) => {
    if (!isPlainObjectRecord(effect)) return undefined;
    if (effect.kind === "corp_paid_add_end_the_run_subroutine") {
      return isNonNegativeSafeInteger(effect.creditCost)
        ? {
            kind: "corp_paid_add_end_the_run_subroutine" as const,
            creditCost: effect.creditCost,
          }
        : undefined;
    }
    if (effect.kind === "random_encounter_run_end") {
      return effect.dieFaces === 6 &&
        isNonNegativeSafeInteger(effect.diceCount) &&
        effect.diceCount > 0 &&
        isNonNegativeSafeInteger(effect.endingFaceCount) &&
        effect.endingFaceCount > 0 &&
        effect.endingFaceCount <= 6
        ? {
            kind: "random_encounter_run_end" as const,
            diceCount: effect.diceCount,
            dieFaces: 6 as const,
            endingFaceCount: effect.endingFaceCount,
          }
        : undefined;
    }
    if (
      effect.kind === "random_encounter_subtype" &&
      effect.dieFaces === 6 &&
      Array.isArray(effect.subtypesByPair) &&
      effect.subtypesByPair.join(",") === "sentry,wall,code_gate"
    )
      return {
        kind: "random_encounter_subtype" as const,
        dieFaces: 6 as const,
        subtypesByPair: ["sentry", "wall", "code_gate"] as const,
      };
    if (
      effect.kind === "random_strength_or_derez_auto_pass" &&
      effect.dieFaces === 6 &&
      effect.autoPassResult === 6 &&
      isNonNegativeSafeInteger(effect.maxStrengthBonus) &&
      effect.maxStrengthBonus <= 5
    ) {
      return {
        kind: "random_strength_or_derez_auto_pass" as const,
        dieFaces: 6 as const,
        autoPassResult: 6 as const,
        maxStrengthBonus: effect.maxStrengthBonus,
      };
    }
    return undefined;
  });
  return sanitized.every(
    (effect): effect is VisibleConditionalEncounterEffect =>
      effect !== undefined,
  )
    ? sanitized
    : undefined;
}

function sanitizeTraceSuccessEffect(
  value: unknown,
): TraceSuccessEffect | undefined {
  if (!isPlainObjectRecord(value)) return undefined;
  switch (value.type) {
    case "add_tags_and_lose_credits":
      return isNonNegativeSafeInteger(value.tagAmount) &&
        value.tagAmount > 0 &&
        isNonNegativeSafeInteger(value.creditAmount) &&
        value.creditAmount > 0
        ? {
            type: value.type,
            tagAmount: value.tagAmount,
            creditAmount: value.creditAmount,
          }
        : undefined;
    case "add_tag":
    case "net_damage":
    case "end_run_and_run_lock":
    case "end_run_trash_program_and_run_lock":
    case "end_run_trash_hardware_and_unpreventable_meat_damage":
      return isNonNegativeSafeInteger(value.amount)
        ? { type: value.type, amount: value.amount }
        : undefined;
    case "add_tags_by_trace_margin_over_runner_link":
    case "none":
      return { type: value.type };
    case "add_counter":
      return isCounterType(value.counterType) &&
        isNonNegativeSafeInteger(value.amount)
        ? {
            type: "add_counter",
            counterType: value.counterType,
            amount: value.amount,
          }
        : undefined;
    case "add_tag_and_counter":
      return isNonNegativeSafeInteger(value.tagAmount) &&
        isCounterType(value.counterType) &&
        isNonNegativeSafeInteger(value.amount)
        ? {
            type: "add_tag_and_counter",
            tagAmount: value.tagAmount,
            counterType: value.counterType,
            amount: value.amount,
          }
        : undefined;
    case "trash_runner_resource_and_add_tag":
      return isNonEmptyString(value.targetCardInstanceId)
        ? {
            type: "trash_runner_resource_and_add_tag",
            targetCardInstanceId: value.targetCardInstanceId,
          }
        : undefined;
    default:
      return undefined;
  }
}

function isVisibleEffectiveSubroutineType(
  value: unknown,
): value is SubroutineType {
  return (
    typeof value === "string" &&
    Object.hasOwn(VISIBLE_EFFECTIVE_SUBROUTINE_TYPES, value)
  );
}

function isCounterType(value: unknown): value is CounterType {
  return typeof value === "string" && Object.hasOwn(TRACE_COUNTER_TYPES, value);
}

function sanitizeNonEmptyStringArray(value: unknown): string[] | undefined {
  return Array.isArray(value) && value.every(isNonEmptyString)
    ? value.slice()
    : undefined;
}

function sanitizeCardDefinitionIds(value: unknown): number[] | undefined {
  return Array.isArray(value) && value.every(isCardDefinitionId)
    ? value.slice()
    : undefined;
}

function isPlainObjectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function validIceEncounterGeometry(
  value: unknown,
): value is import("@netgrid/shared").IceEncounterGeometry {
  if (!isPlainObjectRecord(value)) return false;
  if (value.kind === "temporary") return Object.keys(value).length === 1;
  return (
    value.kind === "installed" &&
    Object.keys(value).length === 2 &&
    isNonNegativeSafeInteger(value.outerIceCount)
  );
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isSignedSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value);
}
