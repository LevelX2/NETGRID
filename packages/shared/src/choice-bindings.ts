import {
  card,
  definition,
  encodedText,
  fort,
  integer,
  list,
  oneOf,
  optional,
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
  "classic.corporate_shuffle_hq_to_rd": sourceCardAndVersion,
  "corp.installed_archives_recovery": sourceCardAndVersion,
  "corp_hand_archive.access_recovery": sourceCard,
  "corp_hand_archive.archives_bottom": sourceCard,
  "corp_hand_archive.discard_gain_draw": sourceCard,
  "corp_hand_archive.draw_bottom": sourceCard,
  "corp_hand_archive.draw_discard": sourceCard,
  "corp_hand_archive.hq_before_access": sourceCard,
  "corp_hand_archive.rd_reorder_draw": sourceCard,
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
  "scored_agenda.hq_agenda_shuffle_credits": {
    sourceCardId: card,
    creditPerAgendaPoint: integer,
    stateVersion: integer,
  },
  "v098.arrange_stack_top2": versionOnly,
  "v098.search_stack": versionOnly,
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
  "v1922.runner_grip_trash_gain_credits": sourceCardAndVersion,
  "v1922.runner_installed_trash_gain_credits": sourceCardAndVersion,
  "v1922.runner_stack_top5_choose_one_arrange_rest": sourceCardAndVersion,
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
  const values: Readonly<Record<string, unknown>> = bindings;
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
      throw new Error(`choice_binding_invalid:${key}:${name}`);
    tokens.push(token);
    written = tokens.length;
  }
  return [key, ...tokens.slice(0, written)].join(":") as ChoiceSource;
}

function layoutOf(
  source: string,
): { key: ChoiceBindingKey; tokens: readonly string[] } | undefined {
  const [kind = "", ...tokens] = source.split(":");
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
    values[name] = value;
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
