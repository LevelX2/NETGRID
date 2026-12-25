import type { GameState, PublicEventPayload, Side } from "@netgrid/shared";
import { publicCardReferences } from "../view/public-card-references";

// These are the receipts that bind cards, including their nested sources.
// Resolve them once, while both ends of this transition are available.
const singleCardFields = [
  "sourceCardId",
  "sourceCardInstanceId",
  "targetCardId",
  "targetCardInstanceId",
  "traceSourceCardInstanceId",
  "traceStartLinkSourceCardId",
  "traceBoostSourceCardId",
  "traceFinalFailureSourceCardId",
  "trashForCreditsSourceCardId",
  "spentAgendaCardId",
  "forfeitedAgendaCardId",
  "discountedRezSourceCardId",
  "rezInterruptSourceCardId",
] as const;

export function bindPublicEventCards(
  before: GameState,
  after: GameState,
  payload: PublicEventPayload,
  controlledSource?: string,
) {
  let current: Map<string, string> | undefined;
  let previous: Map<string, string> | undefined;
  const bindings = new Map<string, string>();
  function reference(id: string): string {
    if (!Object.hasOwn(after.cardInstances, id)) return id;
    const existing = bindings.get(id);
    if (existing) return existing;
    current ??= publicCardReferences(after);
    const position =
      current.get(id) ?? (previous ??= publicCardReferences(before)).get(id);
    // A one-shot effect can begin and end outside the public board.
    const ref =
      position && !current.has(id) && [...current.values()].includes(position)
        ? undefined
        : position;
    const name = ref ?? "event-card-" + (bindings.size + 1);
    bindings.set(id, name);
    return name;
  }
  Object.assign(payload, eventCardFields(payload, reference));
  const owners: Partial<Record<Side, Record<string, string>>> = {};
  for (const [id, ref] of bindings) {
    const owner = after.cardInstances[id]!.owner;
    (owners[owner] ??= {})[ref] = id;
  }
  return {
    owners,
    source: controlledSource ? reference(controlledSource) : undefined,
  };
}

export function eventCardFields(
  p: PublicEventPayload,
  ref: (id: string) => string,
) {
  const fields: Record<string, unknown> = {};
  for (const key of singleCardFields) {
    const id = p[key];
    if (typeof id === "string") fields[key] = ref(id);
  }
  function sources<
    T extends { sourceCardInstanceId?: string; targetCardInstanceId?: string },
  >(entry: T) {
    return {
      ...entry,
      ...(entry.sourceCardInstanceId
        ? { sourceCardInstanceId: ref(entry.sourceCardInstanceId) }
        : {}),
      ...(entry.targetCardInstanceId
        ? { targetCardInstanceId: ref(entry.targetCardInstanceId) }
        : {}),
    };
  }
  if (p.resolvedEffects)
    fields.resolvedEffects = p.resolvedEffects.map(sources);
  if (p.iceMeasurementChanges)
    fields.iceMeasurementChanges = p.iceMeasurementChanges.map(sources);
  if (p.counterMutations)
    fields.counterMutations = p.counterMutations.map((m) =>
      m.scope.kind === "public_card"
        ? {
            ...m,
            scope: { ...m.scope, cardInstanceId: ref(m.scope.cardInstanceId) },
          }
        : m,
    );
  const payment = p.normalMaintenancePayment;
  if (payment)
    fields.normalMaintenancePayment = {
      ...payment,
      sources: payment.sources.map((s) => ({
        ...s,
        sourceCardId: ref(s.sourceCardId),
      })),
    };
  const gain = p.creditGainReplacement;
  if (gain)
    fields.creditGainReplacement = {
      ...(gain.opened ? { opened: sources(gain.opened) } : {}),
      ...(gain.resolved ? { resolved: sources(gain.resolved) } : {}),
    };
  return fields;
}
