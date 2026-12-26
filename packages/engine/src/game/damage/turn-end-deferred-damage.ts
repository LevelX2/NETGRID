import type {
  GameState,
  ImminentEvent,
  LegalAction,
  ResolvedGameEffect,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  damageTypePayload,
  definitionFor,
  numberPayload,
  runnerInstalledCardIds,
  type DamageSummary,
} from "./damage-runtime-context";

type Ledger = NonNullable<GameState["deferredRunnerDamage"]>;
export type DeferredDamageDebt = Ledger["debts"][number];

// These are receipts for the single native transition, not gameplay state.
// State/quotes/replay all use the ledger; only the real action emits receipts.
const actionReceipts = new WeakMap<GameState, ResolvedGameEffect[]>();

function record(
  state: GameState,
  debt: DeferredDamageDebt,
  detail: Pick<
    ResolvedGameEffect,
    | "kind"
    | "reason"
    | "amount"
    | "cardsTrashed"
    | "flatline"
    | "markerSourceDefinitionId"
    | "markerOrdinal"
  >,
): void {
  const effects = actionReceipts.get(state) ?? [];
  effects.push({
    effectId: `deferred_damage.${state.stateVersion}.${effects.length}`,
    visibility: "public",
    side: "runner",
    sourceDefinitionId: debt.sourceDefinitionId,
    sourceTitle: definitionFor(state, debt.sourceCardId).title,
    damageType: debt.damageType,
    ...detail,
  });
  actionReceipts.set(state, effects);
}

export function appendDeferredDamageReceipts(
  state: GameState,
  action: LegalAction,
): void {
  const effects = actionReceipts.get(state);
  if (!effects) return;
  actionReceipts.delete(state);
  action.resolvedEffects = [...(action.resolvedEffects ?? []), ...effects];
}

export function runnerDamageDeferralSource(
  state: GameState,
  event: ImminentEvent,
) {
  const amount = numberPayload(event, "amount");
  if (
    event.eventType !== "damage" ||
    event.affectedSide !== "runner" ||
    event.payload.cannotBePrevented === true ||
    event.deferredDamageRepayment === true ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    return;
  const damageType = damageTypePayload(event);
  return runnerInstalledCardIds(state).find((cardId) => {
    const card = state.cardInstances[cardId];
    if (!card?.faceup || card.controller !== "runner") return false;
    const deferral = cardImplementationForDefinitionId(
      card.definitionId,
    )?.runnerDamageDeferral;
    return (
      deferral?.damageType === damageType &&
      deferral.incomingController === event.controller
    );
  });
}

export function deferResidualRunnerDamage(
  state: GameState,
  event: ImminentEvent,
  publish: boolean,
): boolean {
  const sourceCardId = runnerDamageDeferralSource(state, event);
  if (!sourceCardId) return false;
  const damageType = damageTypePayload(event);
  const amount = numberPayload(event, "amount");
  const sourceDefinitionId = definitionFor(state, sourceCardId).id;
  if (state.turnSerial === undefined)
    throw Error("deferred_runner_damage_turn_missing");
  const ledger = (state.deferredRunnerDamage ??= {
    turnSerial: state.turnSerial,
    debts: [],
  });
  if (ledger.turnSerial !== state.turnSerial)
    throw Error("deferred_runner_damage_turn_drift");
  const debt = { sourceCardId, sourceDefinitionId, damageType, amount };
  // Copies of the same titled card use the turn's single aggregate receipt.
  const existing = ledger.debts.find(
    (entry) =>
      entry.sourceDefinitionId === sourceDefinitionId &&
      entry.damageType === damageType,
  );
  if (existing) existing.amount += amount;
  else ledger.debts.push(debt);
  if (publish)
    record(state, debt, {
      kind: "damage_pending",
      reason: "damage_deferred_until_turn_end",
      ...(typeof event.payload.markerOrdinal === "number" &&
      event.source.kind === "game_rule"
        ? {
            markerSourceDefinitionId: event.source.definitionId!,
            markerOrdinal: event.payload.markerOrdinal,
          }
        : {}),
      amount,
    });
  return true;
}

export function recordDeferredDamageDue(
  state: GameState,
  debt: DeferredDamageDebt,
): void {
  record(state, debt, {
    kind: "damage_pending",
    reason: "deferred_damage_due",
    amount: debt.amount,
  });
}

export function recordDeferredDamageRepayment(
  state: GameState,
  event: ImminentEvent,
  summary: DamageSummary,
): void {
  if (event.deferredDamageRepayment !== true) return;
  if (!event.source.instanceId || !event.source.definitionId)
    throw Error("deferred_runner_damage_missing_source");
  record(
    state,
    {
      sourceCardId: event.source.instanceId,
      sourceDefinitionId: event.source.definitionId,
      damageType: summary.damageType,
      amount: summary.amount,
    },
    {
      kind: "damage",
      reason: "deferred_damage_settled",
      amount: summary.amount,
      cardsTrashed: summary.cardsTrashed,
      flatline: summary.flatline,
    },
  );
}
