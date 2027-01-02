import type {
  GameState,
  PublicCounterMutation,
  PublicEventPayload,
  Side,
} from "@netgrid/shared";
import { publicCardReferences } from "../view/public-card-references";
import { publicInstallationOf } from "../state/public-installation";

// These are the receipts that bind cards, including their nested sources.
// Resolve them once, while both ends of this transition are available.
const singleCardFields = [
  "sourceCardId",
  "sourceCardInstanceId",
  "pumpBreakerId",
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
  if (payload.traceLinkCreditPayments) {
    for (const payment of payload.traceLinkCreditPayments) {
      const source = before.cardInstances[payment.sourceCardInstanceId];
      if (
        !source?.faceup ||
        source.controller !== "runner" ||
        source.definitionId !== payment.sourceDefinitionId ||
        !Object.hasOwn(after.cardInstances, payment.sourceCardInstanceId)
      )
        throw Error("public_trace_link_payment_source_invalid");
      // The success effect may already have moved the payer to the heap.
      // Keep the identity held when the link payment was made.
      bindings.set(source.instanceId, publicInstallationOf(before, source.instanceId));
    }
  }
  Object.assign(payload, eventCardFields(payload, reference));
  // Native selection order is sorted by private instance key. Canonicalize
  // only the public receipt. Owner projection preserves that same order.
  payload.traceLinkCreditPayments?.sort((a, b) => {
    if (a.sourceCardInstanceId === b.sourceCardInstanceId) return 0;
    return a.sourceCardInstanceId < b.sourceCardInstanceId ? -1 : 1;
  });
  const owners: Partial<Record<Side, Record<string, string>>> =
    Object.create(null);
  for (const [id, ref] of bindings) {
    const owner = after.cardInstances[id]!.owner;
    const references = (owners[owner] ??= Object.create(null));
    references[ref] = id;
  }
  return {
    owners,
    source: controlledSource ? reference(controlledSource) : undefined,
  };
}

function bindSingleCardFields(
  payload: Record<string, unknown>,
  ref: (id: string) => string,
): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const key of singleCardFields) {
    const id = payload[key];
    if (typeof id === "string") fields[key] = ref(id);
  }
  return fields;
}

export function eventCardFields(
  p: PublicEventPayload,
  ref: (id: string) => string,
) {
  const fields: Record<string, unknown> = bindSingleCardFields(p, ref);
  // The normalized ability schema repeats some card references in targets.
  // Bind these at the same transition and through the same owner mapping.
  if (p.targets && typeof p.targets === "object" && !Array.isArray(p.targets)) {
    const targets = bindSingleCardFields(p.targets, ref);
    if (Object.keys(targets).length > 0)
      fields.targets = { ...p.targets, ...targets };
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
  function counterMutation(m: PublicCounterMutation): PublicCounterMutation {
    return m.scope.kind === "public_card"
      ? {
          ...m,
          scope: { ...m.scope, cardInstanceId: ref(m.scope.cardInstanceId) },
        }
      : m;
  }
  if (p.resolvedEffects)
    fields.resolvedEffects = p.resolvedEffects.map((entry) => ({
      ...sources(entry),
      ...(entry.counterMutation
        ? { counterMutation: counterMutation(entry.counterMutation) }
        : {}),
    }));
  if (p.traceLinkCreditPayments)
    fields.traceLinkCreditPayments = p.traceLinkCreditPayments.map(sources);
  if (p.iceMeasurementChanges)
    fields.iceMeasurementChanges = p.iceMeasurementChanges.map(sources);
  if (p.counterMutations)
    fields.counterMutations = p.counterMutations.map(counterMutation);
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
