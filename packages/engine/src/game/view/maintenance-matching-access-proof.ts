import type { GameState } from "@netgrid/shared";
import { cardSpecImplementationDefinitionIds } from "@netgrid/cards/engine";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { runnerCostPenaltySupportCreditCapacity } from "../payment/runner-payment-support";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { knownMaintenanceSource } from "./visible-maintenance-access-quote";
import { isActiveCardImplementationStartOfCorpTurnSource } from "../../ability-engine/card-implementation-runtime-lifecycle-start";
import { definitionFor } from "../state/card-server-lookup";

const required = new Set(cardSpecImplementationDefinitionIds());
const integer = (v: unknown) => Number.isSafeInteger(v) && Number(v) >= 0;
const text = (v: unknown) => typeof v === "string" && v.length > 0;
function fields(
  v: unknown,
  keys: string[],
  optional: string[] = [],
): v is Record<string, unknown> {
  return (
    typeof v === "object" &&
    v !== null &&
    !Array.isArray(v) &&
    keys.every((k) => Object.hasOwn(v, k)) &&
    Object.keys(v).every((k) => keys.includes(k) || optional.includes(k))
  );
}
const list = (v: unknown, check: (v: unknown) => boolean) =>
  Array.isArray(v) && v.every(check);
const addressable = (v: unknown) =>
  Array.isArray(v) &&
  v.length === 4 &&
  new Set(v).size === 4 &&
  v.every((x) => ["plan", "action", "quote", "debug"].includes(x));
const creditAdd = (v: unknown) =>
  fields(v, ["kind", "target", "amount", "visibility"]) &&
  v.kind === "add_hosted_credits" &&
  v.target === "source" &&
  integer(v.amount) &&
  v.visibility === "public";
const creditTake = (v: unknown) =>
  fields(v, ["kind", "source", "recipient", "amount", "mode", "visibility"]) &&
  v.kind === "take_hosted_credits" &&
  v.source === "source" &&
  v.recipient === "controller" &&
  integer(v.amount) &&
  v.mode === "up_to_amount_if_available" &&
  v.visibility === "public";
const emptyTrash = (v: unknown) =>
  fields(v, ["kind", "source", "visibility"]) &&
  v.kind === "trash_source_when_empty" &&
  v.source === "source" &&
  v.visibility === "public";
export function creditLifecycle(
  v: unknown,
  startOfCorpTurnActive = true,
): boolean {
  if (v === undefined) return true;
  if (
    !fields(
      v,
      [],
      [
        "can_rez_at_start_of_corp_turn",
        "on_rez",
        "on_install",
        "on_score",
        "start_of_corp_turn",
      ],
    )
  )
    return false;
  if (
    v.can_rez_at_start_of_corp_turn !== undefined &&
    v.can_rez_at_start_of_corp_turn !== true
  )
    return false;
  for (const key of ["on_rez", "on_install", "on_score"])
    if (v[key] !== undefined && !list(v[key], creditAdd)) return false;
  return (
    v.start_of_corp_turn === undefined ||
    !startOfCorpTurnActive ||
    list(
      v.start_of_corp_turn,
      (h) =>
        fields(h, ["condition", "effects"]) &&
        fields(h.condition, ["kind"]) &&
        h.condition.kind === "source_has_hosted_credits" &&
        list(h.effects, (e) => creditTake(e) || emptyTrash(e)),
    )
  );
}
const hostedAbility = (v: unknown) =>
  fields(
    v,
    [
      "capabilityKey",
      "addressability",
      "kind",
      "timing",
      "costs",
      "condition",
      "effects",
    ],
    ["label"],
  ) &&
  text(v.capabilityKey) &&
  addressable(v.addressability) &&
  v.kind === "activated" &&
  v.timing === "corp_main" &&
  list(
    v.costs,
    (c) =>
      fields(c, ["kind", "amount"]) && c.kind === "action" && integer(c.amount),
  ) &&
  fields(v.condition, ["kind"]) &&
  v.condition.kind === "source_has_hosted_credits" &&
  list(v.effects, creditTake) &&
  (v.label === undefined || text(v.label));
const agendaModifier = (v: unknown) =>
  fields(v, [
    "kind",
    "operation",
    "amount",
    "activeWhile",
    "sourceZone",
    "side",
    "visibility",
    "appliesTo",
  ]) &&
  v.kind === "agenda_difficulty" &&
  typeof v.operation === "string" &&
  ["reduce", "increase"].includes(v.operation) &&
  integer(v.amount) &&
  v.activeWhile === "scored" &&
  v.sourceZone === "corp_scored_agenda" &&
  v.side === "corp" &&
  v.visibility === "public" &&
  fields(v.appliesTo, ["cardType"], ["subtype"]) &&
  v.appliesTo.cardType === "agenda" &&
  (v.appliesTo.subtype === undefined || text(v.appliesTo.subtype));
export const unchangedMaintenancePreparationRunWindow = (v: unknown) =>
  fields(v, [
    "capabilityKey",
    "addressability",
    "kind",
    "timing",
    "target",
    "hqCard",
    "replacementEnters",
    "limit",
    "visibility",
  ]) &&
  text(v.capabilityKey) &&
  addressable(v.addressability) &&
  v.kind === "swap_unrezzed_fort_ice_with_hq_ice" &&
  v.timing === "during_run_on_this_fort" &&
  v.target === "unrezzed_ice_on_this_fort" &&
  v.hqCard === "ice" &&
  v.replacementEnters === "concealed_unrezzed" &&
  v.limit === "once_per_run_per_source" &&
  v.visibility === "hidden_info_barrier";

/** Closed current-transition proof. Self hooks/actions on unchanged background
 * sources do not fire during this other source's main-phase preparation.
 * Run-window actions are not executed or quoted; no HQ choice is inspected. */
export function maintenancePreparationBackgroundInvariant(
  state: GameState,
  sourceId: string,
): boolean {
  if (
    state.run ||
    state.pendingChoice ||
    state.activeSide !== "corp" ||
    state.timingPoint !== "corp_action.main" ||
    hasUnprovenInstalledRunnerVisibility(state)
  )
    return false;
  const ids = [
    ...new Set([
      ...state.corp.servers.flatMap((s) => [...s.ice, ...s.root]),
      ...state.corp.scoreArea,
      ...state.runner.scoreArea,
    ]),
  ];
  return ids
    .filter((id) => id !== sourceId)
    .every((id) => {
      const card = state.cardInstances[id];
      if (!card) return false;
      const impl = cardImplementationForDefinitionId(card.definitionId);
      if (!impl) return !required.has(card.definitionId);
      if (impl.cardDefinitionId !== card.definitionId) return false;
      if (knownMaintenanceSource(impl)) return true;
      if (
        !fields(
          impl,
          ["cardDefinitionId"],
          ["lifecycle", "abilities", "modifiers", "fortRunWindows"],
        )
      )
        return false;
      return (
        // Only this event slice is omitted when the normative lifecycle owner
        // proves its source inactive. Other families/fields remain checked.
        creditLifecycle(
          impl.lifecycle,
          isActiveCardImplementationStartOfCorpTurnSource(
            state,
            id,
            definitionFor(state, id),
          ),
        ) &&
        (impl.abilities === undefined || list(impl.abilities, hostedAbility)) &&
        (impl.modifiers === undefined ||
          list(impl.modifiers, agendaModifier)) &&
        (impl.fortRunWindows === undefined ||
          list(impl.fortRunWindows, unchangedMaintenancePreparationRunWindow))
      );
    });
}

const breaker = (v: unknown) => {
  if (
    !fields(
      v,
      ["capabilityKey", "addressability", "kind", "cost", "visibility"],
      ["matches", "count", "amount", "duration"],
    ) ||
    !text(v.capabilityKey) ||
    !addressable(v.addressability) ||
    v.visibility !== "public" ||
    !fields(v.cost, ["kind", "amount"]) ||
    v.cost.kind !== "credit" ||
    !integer(v.cost.amount)
  )
    return false;
  if (v.kind === "break_subroutine")
    return (
      fields(
        v,
        [
          "capabilityKey",
          "addressability",
          "kind",
          "cost",
          "matches",
          "visibility",
        ],
        ["count"],
      ) &&
      fields(v.matches, ["kind", "subtype"]) &&
      v.matches.kind === "ice_subtype" &&
      typeof v.matches.subtype === "string" &&
      ["wall", "code_gate", "sentry"].includes(v.matches.subtype) &&
      (v.count === undefined || (integer(v.count) && Number(v.count) > 0))
    );
  return (
    v.kind === "increase_strength" &&
    fields(v, [
      "capabilityKey",
      "addressability",
      "kind",
      "cost",
      "amount",
      "duration",
      "visibility",
    ]) &&
    integer(v.amount) &&
    typeof v.duration === "string" &&
    ["current_encounter", "current_run"].includes(v.duration)
  );
};
const breakCredits = (v: unknown) =>
  fields(v, ["capacity", "counterType", "usableFor", "refresh"]) &&
  integer(v.capacity) &&
  v.counterType === "bit" &&
  Array.isArray(v.usableFor) &&
  v.usableFor.length > 0 &&
  new Set(v.usableFor).size === v.usableFor.length &&
  v.usableFor.every((x) =>
    [
      "using_icebreaker_during_run",
      "using_icebreaker_during_run_non_noisy",
      "using_killer_during_run",
    ].includes(x),
  ) &&
  fields(v.refresh, ["timing", "mode"]) &&
  v.refresh.timing === "start_of_runner_turn" &&
  v.refresh.mode === "refill_to_capacity_if_used";
const accessCount = (v: unknown) =>
  fields(v, [
    "kind",
    "sourceZone",
    "activeWhile",
    "server",
    "amount",
    "visibility",
  ]) &&
  v.kind === "access_count" &&
  v.sourceZone === "runner_installed" &&
  v.activeWhile === "installed" &&
  typeof v.server === "string" &&
  ["hq", "rd", "archives"].includes(v.server) &&
  integer(v.amount) &&
  v.visibility === "public";

/** Only trash-payment independence is certified, never the behavior/cost of a
 * run through these programs or hardware. Unknown nested/runtime fields fail. */
export function maintenanceMatchingAccessUsesNormalCredits(
  state: GameState,
): boolean {
  if (
    state.run ||
    state.pendingChoice ||
    state.activeSide !== "corp" ||
    state.timingPoint !== "corp_action.main" ||
    hasUnprovenInstalledRunnerVisibility(state)
  )
    return false;
  const ids = [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ];
  for (const id of ids) {
    const card = state.cardInstances[id];
    if (!card) return false;
    const impl = cardImplementationForDefinitionId(card.definitionId);
    if (!impl) {
      if (required.has(card.definitionId)) return false;
      continue;
    }
    if (
      impl.cardDefinitionId !== card.definitionId ||
      !fields(
        impl,
        ["cardDefinitionId"],
        [
          "lifecycle",
          "icebreakerAbilities",
          "restrictedHostedCreditSource",
          "modifiers",
        ],
      ) ||
      !creditLifecycle(impl.lifecycle) ||
      (impl.icebreakerAbilities !== undefined &&
        !list(impl.icebreakerAbilities, breaker)) ||
      (impl.restrictedHostedCreditSource !== undefined &&
        !breakCredits(impl.restrictedHostedCreditSource)) ||
      (impl.modifiers !== undefined && !list(impl.modifiers, accessCount))
    )
      return false;
  }
  return runnerCostPenaltySupportCreditCapacity(state) === 0;
}
