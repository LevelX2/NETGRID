import type { PublicGameEvent } from "./events";
import {
  publicEventIdentity,
  type PublicEventIdentity,
} from "./match-chronicle";
import {
  chronicleReceiptBinding,
  chronicleReceiptSlot,
  chronicleReceiptSlots,
  chronicleReceiptTransitionValid,
  chronicleOpeningReceiptCompatible,
} from "./chronicle-receipt";
import {
  chronicleSequenceKey,
  readPublicChroniclePart,
  type PublicChroniclePart,
} from "./chronicle-sequence";

type Problem =
  | "invalid_part"
  | "invalid_receipt"
  | "duplicate_receipt"
  | "binding_mismatch"
  | "unexpected_part"
  | "step_gap"
  | "missing_start";
export type ChronicleSequenceDiagnostic = PublicEventIdentity & {
  code: Problem;
};
export type ChronicleStep = {
  slot: string;
  event: PublicEventIdentity;
  part: PublicChroniclePart;
};
export type ChronicleSequence = {
  steps: ChronicleStep[];
  condition: "continuous" | "incomplete" | "fragment";
  anchor?: PublicEventIdentity;
};

type Entry = ChronicleStep & {
  version: number;
  segment: number;
  binding: string;
  payload: PublicGameEvent["publicPayload"];
};

/**
 * The caller supplies one accepted history, after delivery reconciliation
 * and visibility filtering, before presentation overrides. Parts are claims
 * on receipts, never permission to hide the rest of the event.
 */
export function projectChronicleSequences(events: readonly PublicGameEvent[]) {
  const diagnostics: ChronicleSequenceDiagnostic[] = [];
  const groups = new Map<string, Entry[]>();
  const rejected = new Set<string>();
  const versions = new Set<number>();
  const sequences: ChronicleSequence[] = [];
  const byEventId = new Map<number, ChronicleStep[]>();
  const order: { key: string; step: ChronicleStep }[] = [];
  let segment = 0;
  let previous: PublicGameEvent | undefined;
  for (const event of events) {
    if (
      previous &&
      (previous.eventId + 1 !== event.eventId ||
        previous.stateVersionAfter !== event.stateVersionBefore)
    )
      segment++;
    previous = event;
    versions.add(event.stateVersionAfter);
    const action =
      event.type !== "game_created" &&
      event.type !== "time_expired" &&
      Number.isSafeInteger(event.stateVersionAfter) &&
      event.stateVersionAfter === event.stateVersionBefore + 1;
    if (!action && event !== events[0]) segment++;
    const input = event.publicPayload.chronicleParts;
    if (input === undefined) continue;
    const identity = publicEventIdentity(event);
    if (!Array.isArray(input) || !input.length) {
      segment++;
      diagnostics.push({ ...identity, code: "invalid_part" });
      continue;
    }
    const claims = new Map<string, string | undefined>();
    for (const raw of input) {
      const key = chronicleSequenceKey(raw);
      const slot = chronicleReceiptSlot(raw, event.publicPayload);
      let duplicate = false;
      for (const claimed of chronicleReceiptSlots(raw, event.publicPayload)) {
        if (claims.has(claimed)) {
          const prior = claims.get(claimed);
          if (prior) rejected.add(prior);
          if (key) rejected.add(key);
          duplicate = true;
        } else claims.set(claimed, key);
      }
      if (duplicate) diagnostics.push({ ...identity, code: "duplicate_receipt" });
      const part = readPublicChroniclePart(raw);
      if (!part || !key || !slot) {
        if (key) rejected.add(key);
        else segment++;
        diagnostics.push({ ...identity, code: "invalid_part" });
        continue;
      }
      if (duplicate) continue;
      if (!action) {
        rejected.add(key);
        diagnostics.push({ ...identity, code: "binding_mismatch" });
        continue;
      }
      const binding = chronicleReceiptBinding(event.publicPayload, part);
      if (!binding) {
        rejected.add(key);
        diagnostics.push({ ...identity, code: "invalid_receipt" });
        continue;
      }
      const group = groups.get(key) ?? [];
      const step = { event: identity, part, slot };
      order.push({ key, step });
      group.push({
        ...step,
        binding,
        payload: event.publicPayload,
        version: event.stateVersionAfter,
        segment,
      });
      groups.set(key, group);
    }
  }

  for (const [key, group] of groups) {
    if (rejected.has(key)) continue;
    const first = group[0]!;
    const origin = first.part.originStateVersion;
    const missing = first.part.step > 0;
    let gap =
      missing && (origin >= events[0]!.stateVersionAfter || first.segment > 0);
    let prior: Entry | undefined;
    for (const entry of group) {
      const { part, version, event } = entry;
      let code: Problem | undefined;
      if (
        part.owner !== first.part.owner ||
        part.sourceDefinitionId !== first.part.sourceDefinitionId ||
        entry.binding !== first.binding ||
        (part.step === 0 ? version !== origin : version <= origin) ||
        (missing && versions.has(origin))
      )
        code = "binding_mismatch";
      else if (prior) {
        if (
          prior.part.status !== "open" ||
          part.step <= prior.part.step ||
          version <= prior.version ||
          event.eventId <= prior.event.eventId
        )
          code = "unexpected_part";
        else if (
          entry.segment !== prior.segment ||
          part.step !== prior.part.step + 1
        )
          gap = true;
        else if (!chronicleReceiptTransitionValid(prior.part, part, prior.payload, entry.payload))
          code = "binding_mismatch";
      }
      if (!code && !gap && !missing && !chronicleOpeningReceiptCompatible(first.part, part, first.payload, entry.payload))
        code = "binding_mismatch";
      if (code) {
        rejected.add(key);
        diagnostics.push({ ...event, code });
        break;
      }
      prior = entry;
    }
    if (rejected.has(key)) continue;
    const condition = gap ? "fragment" : missing ? "incomplete" : "continuous";
    if (gap || missing)
      diagnostics.push({
        ...first.event,
        code: gap ? "step_gap" : "missing_start",
      });
    sequences.push({
      steps: group.map(({ event, part, slot }) => ({ event, part, slot })),
      condition,
      ...(condition === "continuous" ? { anchor: first.event } : {}),
    });
  }
  for (const { key, step } of order) {
    if (rejected.has(key)) continue;
    const id = step.event.eventId;
    const steps = byEventId.get(id) ?? [];
    steps.push(step);
    byEventId.set(id, steps);
  }
  return { sequences, byEventId, diagnostics };
}
