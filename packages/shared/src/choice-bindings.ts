import {
  bit,
  card,
  definition,
  encodedText,
  flag,
  fort,
  installPayment,
  integer,
  list,
  marker,
  oneOf,
  optional,
  orWord,
  positiveInteger,
  text,
  type BindingField,
} from "./choice-binding-fields";
import type { ChoiceSource, ChoiceSourceKind } from "./choice-source";
import type { CardToGripSearchFilter } from "./visible-choices";

type AnyField = BindingField<unknown, "required" | "optional" | "marker">;
type Layout = Readonly<Record<string, AnyField>>;
/** A kind, or a kind plus the first binding that selects another layout. */
type LayoutKey = ChoiceSourceKind | `${ChoiceSourceKind}:${string}`;

const programInstallZone = oneOf("heap", "stack");
const searchFilter = oneOf<CardToGripSearchFilter>(
  "hardware",
  "program",
  "non_icebreaker_program",
  "cyberpunk_resource",
  "resource",
  "faceup_program",
  "any_card",
);

const exposeScope = oneOf("inside_data_fort", "any_installed");
const accessZone = oneOf("installed", "hq", "rd", "archives");
const delayedInstallReason = oneOf("paid", "start_turn");
const privateLookZone = oneOf("rd", "hq", "runner_stack", "runner_grip");

const accessEffect = {
  sourceCardId: card,
  effectIndex: integer,
  accessZone,
  stateVersion: integer,
};
const agendaPurge = {
  sourceCardId: card,
  revealedCardIds: list(card, ","),
  stateVersion: integer,
};
const passedIce = {
  sourceIceId: card,
  passedIceId: card,
  stateVersion: integer,
};
const resumeSide = { resumeSide: oneOf("corp", "runner") };
const runAndServer = { runId: positiveInteger, serverId: fort };
const runAndVersion = { runId: positiveInteger, stateVersion: integer };
const runSourceServer = {
  runId: positiveInteger,
  sourceCardId: card,
  serverId: fort,
};
const traceOnly = { traceId: positiveInteger };
const versionOnly = { stateVersion: integer };
const sourceCard = { sourceCardId: card };
const sourceCardAndVersion = { sourceCardId: card, stateVersion: integer };

/**
 * The bindings of every kind, in the order in which they are written.
 *
 * This order and notation is part of StateHash and replays: an existing entry
 * may gain an optional field at the end, but nothing may move or be renamed
 * in the stored text.
 */
const CHOICE_BINDING_LAYOUTS = {
  "broken_ice.virus_counter": versionOnly,
  "card_implementation.active_ice_program_trash": passedIce,
  "card_implementation.advancement_placement": versionOnly,
  "card_implementation.agenda_purge_install_targets": agendaPurge,
  "card_implementation.agenda_purge_runner_review": agendaPurge,
  "card_implementation.classic_deflector": {
    runId: positiveInteger,
    sourceIceId: encodedText,
    subroutineIndex: integer,
    sourceDefinitionId: definition,
    subroutineId: encodedText,
    target: oneOf("archives", "any_data_fort", "subsidiary_data_fort"),
    cost: integer,
    autoBreakIfNoTarget: bit,
  },
  "card_implementation.corp_choice_rez_or_trash_ice_decision": {
    targetIceId: card,
    stateVersion: integer,
  },
  "card_implementation.corp_choice_rez_or_trash_ice_target":
    sourceCardAndVersion,
  "card_implementation.current_access_free_trash": {
    runId: positiveInteger,
    sourceCardId: card,
    sourceDefinitionId: definition,
  },
  "card_implementation.derez_last_rezzed_black_ice_or_bad_publicity": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    targetCardId: card,
    targetDefinitionId: definition,
    targetServerId: fort,
    stateVersion: integer,
  },
  "card_implementation.derez_rezzed_black_ice": sourceCard,
  "card_implementation.fort_hq_replacement": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    serverId: fort,
    count: integer,
    stateVersion: integer,
  },
  "card_implementation.hq_ice_swap": {
    sourceCardId: card,
    serverId: fort,
    targetIceId: card,
    iceIndex: integer,
    runId: positiveInteger,
  },
  "card_implementation.multi_expose_installed_corp_cards": versionOnly,
  "card_implementation.paid_source_return_to_grip": sourceCard,
  "card_implementation.pay_rez_cost_trash_rezzed_ice": sourceCardAndVersion,
  "card_implementation.pro018_grip_install_temporary_credits": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    temporaryCredits: integer,
    stateVersion: integer,
  },
  "card_implementation.pro018_stack_install_run_cleanup": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    serverId: fort,
    stateVersion: integer,
  },
  "card_implementation.random_dice_split": {
    sourceCardId: card,
    dieRoll: integer,
    remainingDice: integer,
    rollIndex: integer,
    creditGainOrdinal: integer,
    stateVersion: integer,
  },
  "card_implementation.runner_installed_connection_trash_bad_publicity": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    count: positiveInteger,
    stateVersion: integer,
  },
  "card_implementation.score_install_hq_ice_on_distinct_forts": sourceCard,
  "card_implementation.scored_agenda_free_rez": sourceCardAndVersion,
  "card_implementation.secret_spend_compare": {
    runId: positiveInteger,
    sourceIceId: card,
    subroutineIndex: integer,
  },
  "card_implementation.strategic_planning_group_draw": {
    sourceCardId: card,
    transactionId: integer,
  },
  "card_implementation.trash_installed_program": {
    /** A run, or for `trace_success` a trace. */ continuationId:
      positiveInteger,
    sourceIceId: encodedText,
    subroutineIndex: integer,
    sourceDefinitionId: definition,
    subroutineId: encodedText,
    subroutineType: oneOf(
      "initiate_trace",
      "trash_installed_program",
      "trash_installed_program_unless_runner_pays",
    ),
    continuation: oneOf("encounter", "trace_success"),
  },
  "card_implementation.trash_unrezzed_ice": sourceCardAndVersion,
  "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez":
    sourceCardAndVersion,
  "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez":
    {
      sourceCardId: card,
      serverId: fort,
      targetCardId: card,
      position: integer,
      stateVersion: integer,
    },
  "card_implementation_primitive.select_rezzed_ice_mark_modifier":
    sourceCardAndVersion,
  "classic.corporate_shuffle_hq_to_rd": sourceCardAndVersion,
  "classic.indiscriminate_response_team": {
    sourceCardId: card,
    runId: positiveInteger,
    stateVersion: integer,
  },
  "classic.shock_treatment_programs": accessEffect,
  "corp.archives_ice_host_rez": { atApproach: flag("approach") },
  "corp.expose_prevention": {
    targetCardId: card,
    sourceCardId: card,
    sourceDefinitionId: definition,
    scope: exposeScope,
  },
  "corp.ice_redistribution": { stage: oneOf("select", "place", "rez") },
  "corp.installed_archives_recovery": sourceCardAndVersion,
  "corp.start_of_run_redirect": runAndServer,
  "corp.start_of_run_redirect.herman_reorder": runSourceServer,
  "corp.start_of_run_redirect.runner_spend_cap": runSourceServer,
  "corp.start_of_run_self_ice_move": runAndServer,
  "corp_hand_archive.access_recovery": sourceCard,
  "corp_hand_archive.archives_bottom": sourceCard,
  "corp_hand_archive.discard_gain_draw": sourceCard,
  "corp_hand_archive.draw_bottom": sourceCard,
  "corp_hand_archive.draw_discard": sourceCard,
  "corp_hand_archive.hq_before_access": sourceCard,
  "corp_hand_archive.rd_reorder_draw": sourceCard,
  "corp_installed_economy.credit_choice": versionOnly,
  "corp_start.order": versionOnly,
  "corp_start.rez": versionOnly,
  damage_replacement: { sourceCardId: card, eventId: text() },
  "hidden_resource.post_meat_damage": { cardsTrashed: integer },
  "hidden_zone.conceal_and_reorder_installed_ice": sourceCardAndVersion,
  "hidden_zone.secret_spend_guess_then_targeted_bypass_run.guess":
    sourceCardAndVersion,
  "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide":
    sourceCardAndVersion,
  "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target":
    sourceCardAndVersion,
  "hidden_zone.successful_run_fort_ice_reorder": {
    sourceCardId: card,
    serverId: fort,
    stateVersion: integer,
  },
  "investment_firm.credit_gain": versionOnly,
  "murphy.access_mark": {
    sourceCardId: card,
    effectIndex: integer,
    stepIndex: integer,
    stateVersion: integer,
  },
  "p3_33.private_look": {
    reason: oneOf(
      "ability",
      "successful_run",
      "post_access",
      "access_replacement",
      "corp_operation",
    ),
    /** The source card, or its definition for looks at chosen Corp cards. */
    originId: text(),
    zone: privateLookZone,
    stateVersion: integer,
  },
  "p3_34.distribute_advancement": {
    sourceDefinitionId: definition,
    sourceCardId: card,
  },
  "p3_34.move_advancement": {
    sourceDefinitionId: definition,
    sourceCardId: card,
    sourceMode: oneOf("chosen_card", "source_card"),
    maxAmount: orWord(integer, "all"),
    minimumAmount: integer,
    stateVersion: integer,
  },
  "p3_35.access_activation": accessEffect,
  "p3_35.access_payment": accessEffect,
  "p3_36.expose_installed_card": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    scope: exposeScope,
    stateVersion: integer,
  },
  "p3_36.expose_installed_card_review": {
    targetCardId: card,
    sourceCardId: card,
    sourceDefinitionId: definition,
    scope: exposeScope,
    stateVersion: integer,
  },
  "p3_36.expose_installed_cards": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    stateVersion: integer,
  },
  "p3_36.expose_installed_cards:single_data_fort": {
    serverId: fort,
    sourceCardId: card,
    sourceDefinitionId: definition,
    stateVersion: integer,
  },
  "p3_36.expose_installed_cards_fort_select": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    min: integer,
    max: integer,
    stateVersion: integer,
  },
  "p3_36.expose_installed_cards_review": {
    targetCardIds: list(card, "|"),
    sourceCardId: card,
    sourceDefinitionId: definition,
    stateVersion: integer,
  },
  "p3_36.show_hq_agendas_for_credits": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    creditPerAgenda: integer,
    stateVersion: integer,
  },
  "p3_37.look_top_stack_order_remainder": sourceCardAndVersion,
  "p3_37.look_top_stack_take_matching": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    count: integer,
    allowedTypes: list(oneOf("program", "event", "hardware", "resource"), ","),
    costPerTaken: integer,
    reveal: oneOf("reveal", "private"),
    remainder: oneOf("shuffle", "bottom"),
    stateVersion: integer,
  },
  "p3_37.runner_stack_top5_choose_one_arrange_rest": sourceCardAndVersion,
  "p3_37.search_stack_to_grip": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    filter: searchFilter,
    reveal: oneOf("reveal", "private"),
    shuffle: oneOf("shuffle", "no_shuffle"),
    stateVersion: integer,
  },
  "p3_37.search_trash_to_grip": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    filter: searchFilter,
    stateVersion: integer,
  },
  "p3_38.look_top_stack_show_to_corp_then_install_matching": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    topCardIds: list(card, ","),
    stateVersion: integer,
  },
  "p3_38.revealed_stack_program_install_corp_review": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    topCardIds: list(card, ","),
    stateVersion: integer,
  },
  "p3_38.search_stack_install": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    filter: oneOf("program"),
    installCost: oneOf("normal", "free", "two_reserved_credits"),
    shuffle: oneOf("shuffle", "no_shuffle"),
    stateVersion: integer,
  },
  "p3_38.stack_or_trash_program_install": {
    sourceCardId: optional(card),
    sourceDefinitionId: definition,
    sourceZone: programInstallZone,
    stateVersion: integer,
  },
  "p3_38.stack_or_trash_program_install_source": {
    sourceCardId: optional(card),
    sourceDefinitionId: definition,
    stateVersion: integer,
  },
  "p3_47.runner_grip_trash_for_credits": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    max: integer,
    gainPerTrashed: integer,
    stateVersion: integer,
  },
  "p3_47.runner_installed_trash_for_credits": {
    sourceCardId: card,
    sourceDefinitionId: definition,
    min: integer,
    gainPerTrashed: integer,
    stateVersion: integer,
  },
  "p3_54.delayed_success": {
    sourceCardInstanceId: card,
    kind: oneOf(
      "install_hq_ice_innermost_after_successful_run",
      "temporary_hq_ice_encounter_after_successful_run",
      "install_reserved_ice_innermost_after_successful_run",
    ),
    serverId: fort,
    stateVersion: integer,
  },
  "p3_56.pass_ice_program_trash": passedIce,
  "p3_61.crash_draw": {
    sourceCardId: card,
    drawnCardIds: list(card, ","),
    stateVersion: integer,
  },
  "pre_access.top_rd_reorder": {
    runId: positiveInteger,
    sourceCardId: card,
    stateVersion: integer,
  },
  "pre_access.top_rd_reorder_prefix": runAndVersion,
  "printed_subroutine.optional_draw": { subroutineId: text() },
  "proteus.return_runner_programs": accessEffect,
  "rez_interrupt.jack_out": {
    sourceCardId: card,
    rezzedCardId: card,
    stateVersion: integer,
  },
  "rip.access_mark": {
    sourceCardId: card,
    effectIndex: integer,
    stepIndex: integer,
    stateVersion: integer,
    amount: optional(integer),
  },
  "runner.checkpoint_memory_cleanup": {
    deficit: positiveInteger,
    stateVersion: integer,
  },
  "runner.delayed_install_destination": {
    sourceCardId: card,
    targetCardId: card,
    reason: delayedInstallReason,
    stateVersion: integer,
  },
  "runner.installed_resource_trash_for_credits": {
    sourceCardId: card,
    creditGain: integer,
    stateVersion: integer,
  },
  "runner.program_free_memory": {
    targetCardId: card,
    sourceCardId: card,
    stateVersion: integer,
  },
  "runner.program_install_memory": {
    kind: oneOf("hidden_search", "nonsearch", "access"),
    targetCardId: card,
    automaticFreedMemory: integer,
    originalChoiceId: encodedText,
    /** The interrupted choice, or for `access` its route, which is no choice. */
    originalChoiceSource: encodedText,
  },
  "runner.stack_search_to_grip": sourceCardAndVersion,
  "runner.successful_hq_run_corp_pay_to_retain_hq": sourceCardAndVersion,
  "runner_draw.draw_tax": {
    sequenceId: integer,
    sourceCardId: card,
    sourceIndex: integer,
  },
  "runner_draw.draw_tax_rez": { sequenceId: integer },
  "runner_draw.resource_control_discard": {
    sequenceId: integer,
    drawOrdinal: integer,
  },
  "runner_license.archives_shuffle": resumeSide,
  "runner_license.corp_trash_breakers": resumeSide,
  "runner_license.free_hardware": resumeSide,
  runner_program_trash_before_install: {
    sourceCardId: card,
    stateVersion: integer,
    payment: installPayment,
    valuPak: flag("valu_pak"),
  },
  "corp_run_start.marker_order": { runId: positiveInteger },
  "runner_run_start.order": { runId: positiveInteger },
  "runner_start.delayed_install": sourceCardAndVersion,
  "runner_start.order": versionOnly,
  runner_virus_counter_purge_replacement: {
    sourceCardIds: list(card, ","),
    stateVersion: integer,
    poolOnly: flag("pool_only"),
  },
  "scored_agenda.draw_or_install": sourceCard,
  "scored_agenda.hq_agenda_shuffle_credits": {
    sourceCardId: card,
    creditPerAgendaPoint: integer,
    stateVersion: integer,
  },
  "scored_agenda.rezzed_ice_mark_modifier": sourceCardAndVersion,
  "scored_agenda.score_draw": sourceCardAndVersion,
  "scored_agenda.start_draw_choice": sourceCardAndVersion,
  "scored_agenda.subtype_reveal": {
    sourceCardId: card,
    subtype: oneOf("wall", "code_gate"),
    creditPerCountedIce: integer,
    stateVersion: integer,
  },
  "subroutine.corp_burn_hosted_ice": {
    runId: positiveInteger,
    subroutineIndex: integer,
  },
  "subroutine.installed_breaker_strength_counter": {
    runId: positiveInteger,
    sourceIceId: encodedText,
    sourceDefinitionId: definition,
    subroutineIndex: integer,
    subroutineId: encodedText,
    amount: positiveInteger,
    counterType: marker(oneOf("rip")),
  },
  "subroutine.runner_selected_trash": {
    runId: positiveInteger,
    sourceIceId: card,
    subroutineIndex: integer,
    targetType: oneOf("program", "hardware"),
  },
  "successful_run.credit_gain_replacement": runAndVersion,
  "successful_run.credit_loss_spend": runAndVersion,
  "successful_run.gypsy_rd_reveal": {
    runId: positiveInteger,
    revealedCardIds: list(card, ","),
    stateVersion: integer,
  },
  trace: { traceId: positiveInteger, corpPayment: flag("corp_payment") },
  trace_base_link: traceOnly,
  trace_post_bid_link: traceOnly,
  trace_runner_bid_payment: { traceId: positiveInteger, sourceCardId: card },
  trace_start_boost: traceOnly,
  trace_start_reaction: traceOnly,
  "trace_success.hardware_wrecker": traceOnly,
  trace_success_cancel: traceOnly,
  "v098.arrange_stack_top2": versionOnly,
  "v098.search_stack": versionOnly,
  "v120.event_modification.trash_targets": {
    windowId: positiveInteger,
    candidateId: text(),
  },
  "v191.incubator_transform": versionOnly,
  "v1911.arrange_stack_top2": sourceCardAndVersion,
  "v1911.aujourdoui_top5": sourceCardAndVersion,
  "v1911.corp_rd_arrange_top2": {
    sourceIceId: card,
    subroutineIndex: integer,
    stateVersion: integer,
  },
  "v1911.hidden_stack_program_install": sourceCardAndVersion,
  "v1911.search_stack": versionOnly,
  "v1911.search_stack_card": versionOnly,
  "v1911.temporary_program_install_heap_install": versionOnly,
  "v1911.temporary_program_install_stack_install": versionOnly,
  "v1912.delayed_install_memory": {
    sourceCardId: card,
    targetCardId: card,
    reason: delayedInstallReason,
    stateVersion: integer,
    hostOnCardId: optional(card),
    selectedSubtype: optional(text()),
  },
  "v1912.search_stack": versionOnly,
  "v1915.revealed_stack_program_install": {
    sourceCardId: card,
    topCardIds: list(card, ","),
    stateVersion: integer,
  },
  "v1917.corp_hq_agenda_reveal": {
    sourceCardIds: list(card, ","),
    stateVersion: integer,
  },
  "v1922.corp_archives_to_hq": sourceCardAndVersion,
  "v1922.corp_rd_arrange_top5": sourceCardAndVersion,
  "v1922.post_break_stealth_loss": {
    sourceMode: oneOf("single_stealth_card", "any_stealth_cards"),
    requiredLoss: positiveInteger,
    breakerId: card,
    stateVersion: integer,
  },
  "v1922.runner_grip_trash_gain_credits": sourceCardAndVersion,
  "v1922.runner_installed_trash_gain_credits": sourceCardAndVersion,
  "v1922.runner_stack_top5_choose_one_arrange_rest": sourceCardAndVersion,
  "v199.aardvark": {
    sourceCardId: card,
    breakerId: card,
    iceId: card,
    actionType: oneOf("pump_breaker", "break_subroutine"),
    subroutineIndex: orWord(integer, "none"),
    cost: integer,
  },
} as const satisfies Partial<Record<LayoutKey, Layout>>;

type Layouts = typeof CHOICE_BINDING_LAYOUTS;
/** Names one layout; see `CHOICE_BINDING_LAYOUTS`. */
export type ChoiceBindingKey = keyof Layouts;

type FieldValue<F> = F extends { encode(value: infer T): string } ? T : never;
type OptionalNames<L> = {
  [N in keyof L]: L[N] extends { presence: "required" } ? never : N;
}[keyof L];
type Simplify<T> = { [N in keyof T]: T[N] };

/** All bindings of a kind, as written by `bindChoiceSource`. */
export type ChoiceBindings<K extends ChoiceBindingKey> = K extends unknown
  ? Simplify<
      {
        readonly [
          N in Exclude<keyof Layouts[K], OptionalNames<Layouts[K]>>
        ]: FieldValue<Layouts[K][N]>;
      } & {
        readonly [N in OptionalNames<Layouts[K]>]?:
          FieldValue<Layouts[K][N]> | undefined;
      }
    >
  : never;

/** Bindings read one by one: missing or malformed ones are `undefined`. */
export type ReadChoiceBindings<K extends ChoiceBindingKey> = K extends unknown
  ? {
      readonly [N in keyof Layouts[K]]: FieldValue<Layouts[K][N]> | undefined;
    }
  : never;

/** Bindings to compare with: a required one may turn out to be missing. */
export type ExpectedChoiceBindings<K extends ChoiceBindingKey> =
  K extends unknown
    ? {
        readonly [N in Exclude<keyof Layouts[K], OptionalNames<Layouts[K]>>]:
          FieldValue<Layouts[K][N]> | undefined;
      } & {
        readonly [N in OptionalNames<Layouts[K]>]?:
          FieldValue<Layouts[K][N]> | undefined;
      }
    : never;

const layouts: Readonly<Record<string, Layout>> = CHOICE_BINDING_LAYOUTS;

function hasLayout(key: string): key is ChoiceBindingKey {
  return Object.hasOwn(layouts, key);
}

/** Every key with a layout, for contract tests. */
export const CHOICE_BINDING_KEYS = Object.keys(CHOICE_BINDING_LAYOUTS).filter(
  hasLayout,
);

/** Writes a choice source. The only place that joins kind and bindings. */
export function bindChoiceSource<K extends ChoiceBindingKey>(
  key: K,
  bindings: ChoiceBindings<K>,
): ChoiceSource {
  const written = write(key, bindings);
  if (written.invalid !== undefined)
    throw new Error(`choice_binding_invalid:${key}:${written.invalid}`);
  return written.source as ChoiceSource;
}

function write(
  key: ChoiceBindingKey,
  values: Readonly<Record<string, unknown>>,
): { source: string; invalid?: string } {
  const tokens: string[] = [];
  let written = 0;
  for (const [name, field] of Object.entries(layouts[key]!)) {
    const value = values[name];
    if (value === undefined && field.presence === "marker") continue;
    if (value === undefined && field.presence === "optional") {
      tokens.push("");
      continue;
    }
    const token = value === undefined ? "" : field.encode(value);
    if (token.includes(":") || field.decode(token) === undefined)
      return { source: "", invalid: name };
    tokens.push(token);
    written = tokens.length;
  }
  return { source: [key, ...tokens.slice(0, written)].join(":") };
}

/**
 * Whether a source is exactly this kind with exactly these bindings. A binding
 * that is missing or could never be written matches no source.
 */
export function isBoundChoiceSource<K extends ChoiceBindingKey>(
  source: string | undefined,
  key: K,
  bindings: ExpectedChoiceBindings<K>,
): source is ChoiceSource {
  const { source: expected, invalid } = write(key, bindings);
  return invalid === undefined && source === expected;
}

function layoutOf(
  source: string,
): { key: ChoiceBindingKey; tokens: readonly string[] } | undefined {
  // A projected installation reference contains its own colon, also in lists.
  const [kind = "", ...tokens] = source.split(/(?<!installed-position-v2):/);
  const variant = `${kind}:${tokens[0]}`;
  if (tokens.length > 0 && hasLayout(variant))
    return { key: variant, tokens: tokens.slice(1) };
  return hasLayout(kind) ? { key: kind, tokens } : undefined;
}

function decode(
  source: string,
  keys: readonly ChoiceBindingKey[],
): { values: Record<string, unknown>; complete: boolean } | undefined {
  const layout = layoutOf(source);
  if (!layout || !keys.includes(layout.key)) return undefined;
  const { key, tokens } = layout;
  const values: Record<string, unknown> = {};
  let complete = true;
  let index = 0;
  for (const [name, field] of Object.entries(layouts[key]!)) {
    const token = tokens[index];
    const value = token === undefined ? undefined : field.decode(token);
    if (value !== undefined) values[name] = value;
    if (value === undefined && field.presence === "marker") continue;
    if (
      value === undefined &&
      (field.presence === "required" || (token !== undefined && token !== ""))
    )
      complete = false;
    index += 1;
  }
  return { values, complete: complete && index >= tokens.length };
}

/**
 * Reads the bindings of a source of one of the named kinds, `undefined` for
 * any other kind. The owner decides which bindings it needs and rejects the
 * choice when one of them is `undefined`.
 */
export function readChoiceBindings<K extends ChoiceBindingKey>(
  source: string | undefined,
  ...keys: readonly K[]
): ReadChoiceBindings<K> | undefined {
  if (source === undefined) return undefined;
  return decode(source, keys)?.values as ReadChoiceBindings<K> | undefined;
}

/**
 * Like `readChoiceBindings`, but accepts only a source that is well-formed as
 * a whole: every required binding valid and nothing left over.
 */
export function readCompleteChoiceBindings<K extends ChoiceBindingKey>(
  source: string | undefined,
  ...keys: readonly K[]
): ChoiceBindings<K> | undefined {
  if (source === undefined) return undefined;
  const result = decode(source, keys);
  return result?.complete ? (result.values as ChoiceBindings<K>) : undefined;
}
