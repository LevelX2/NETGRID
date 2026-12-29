import type { PublicGameEvent } from "./events";
import {
  publicEventIdentity,
  samePublicEvent,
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

export type ChronicleRejectedGroup = {
  key: string;
  steps: ChronicleStep[];
  diagnostics: ChronicleSequenceDiagnostic[];
  failedTransition?: { step: ChronicleStep; previous: ChronicleStep };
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
  const rejected = new Map<string, Omit<ChronicleRejectedGroup, "steps">>();
  const reject = (key: string, diagnostic: ChronicleSequenceDiagnostic) => {
    const group: Omit<ChronicleRejectedGroup, "steps"> = rejected.get(key) ?? { key, diagnostics: [] };
    if (!group.diagnostics.some(d => d.eventId === diagnostic.eventId &&
        d.historyRevision === diagnostic.historyRevision && d.code === diagnostic.code))
      group.diagnostics.push(diagnostic);
    rejected.set(key, group);
    return group;
  };
  const stepOf = ({ event, part, slot }: Entry): ChronicleStep => ({ event, part, slot });
  const versions = new Set<number>();
  const sequences: ChronicleSequence[] = [];
  const byEventId = new Map<number, ChronicleStep[]>();
  const order: { key: string; step: ChronicleStep }[] = [];
  // Index the same accepted events and segment boundaries used by the
  // collector, including events without sequence parts. Revisions identify
  // events; a replacement suffix in accepted history is not a segment break.
  type HistoryEntry = {
    event: PublicGameEvent;
    position: number;
    segment: number;
    endSegment: number;
    turnRun: number;
    action: boolean;
  };
  const historyById = new Map<number, HistoryEntry | undefined>();
  const historyByVersion = new Map<number, HistoryEntry | undefined>();
  const lookup = (identity: PublicEventIdentity) => {
    const entry = historyById.get(identity.eventId);
    return entry && samePublicEvent(entry.event, identity) ? entry : undefined;
  };
  let segment = 0;
  let turnRun = 0;
  let position = 0;
  let previous: PublicGameEvent | undefined;
  for (const event of events) {
    if (
      previous &&
      (previous.eventId + 1 !== event.eventId ||
        previous.stateVersionAfter !== event.stateVersionBefore)
    )
      segment++;
    if (previous && previous.turnSerial !== event.turnSerial) turnRun++;
    previous = event;
    versions.add(event.stateVersionAfter);
    const action =
      event.type !== "game_created" &&
      event.type !== "time_expired" &&
      Number.isSafeInteger(event.stateVersionAfter) &&
      event.stateVersionAfter === event.stateVersionBefore + 1;
    if (!action && event !== events[0]) segment++;
    const historyEntry: HistoryEntry = { event, position: position++, segment, endSegment: segment, turnRun, action };
    historyById.set(event.eventId, historyById.has(event.eventId) ? undefined : historyEntry);
    historyByVersion.set(event.stateVersionAfter, historyByVersion.has(event.stateVersionAfter) ? undefined : historyEntry);
    const input = event.publicPayload.chronicleParts;
    if (input === undefined) continue;
    const identity = publicEventIdentity(event);
    if (!Array.isArray(input) || !input.length) {
      historyEntry.endSegment = ++segment;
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
          const diagnostic = { ...identity, code: "duplicate_receipt" as const };
          if (prior) reject(prior, diagnostic);
          if (key) reject(key, diagnostic);
          duplicate = true;
        } else claims.set(claimed, key);
      }
      if (duplicate) diagnostics.push({ ...identity, code: "duplicate_receipt" });
      const part = readPublicChroniclePart(raw);
      if (!part || !key || !slot) {
        if (key) reject(key, { ...identity, code: "invalid_part" });
        else historyEntry.endSegment = ++segment;
        diagnostics.push({ ...identity, code: "invalid_part" });
        continue;
      }
      // Even competing claims can describe individually checked receipts. They
      // remain rejected, but their public step identities are useful to adapters.
      if (!action) {
        if (!duplicate) {
          const diagnostic = { ...identity, code: "binding_mismatch" as const };
          reject(key, diagnostic);
          diagnostics.push(diagnostic);
        }
        continue;
      }
      const binding = chronicleReceiptBinding(event.publicPayload, part, event);
      if (!binding) {
        if (!duplicate) {
          const diagnostic = { ...identity, code: "invalid_receipt" as const };
          reject(key, diagnostic);
          diagnostics.push(diagnostic);
        }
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
        const diagnostic = { ...event, code };
        const rejection = reject(key, diagnostic);
        diagnostics.push(diagnostic);
        if (prior) rejection.failedTransition = { step: stepOf(entry), previous: stepOf(prior) };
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
      steps: group.map(stepOf),
      condition,
      ...(condition === "continuous" ? { anchor: first.event } : {}),
    });
  }
  const rejectedGroups: ChronicleRejectedGroup[] = [...rejected.values()].map(group => ({
    ...group, steps: (groups.get(group.key) ?? []).map(stepOf),
  }));
  for (const { key, step } of order) {
    if (rejected.has(key)) continue;
    const id = step.event.eventId;
    const steps = byEventId.get(id) ?? [];
    steps.push(step);
    byEventId.set(id, steps);
  }
  const history = {
    eventAt: (identity: PublicEventIdentity) => lookup(identity)?.event,
    eventAtVersion: (version: number) => {
      const entry = historyByVersion.get(version);
      return entry && lookup(publicEventIdentity(entry.event)) === entry ? entry.event : undefined;
    },
    compare: (first: PublicEventIdentity, last: PublicEventIdentity) => {
      const left = lookup(first), right = lookup(last);
      return left && right ? Math.sign(left.position - right.position) : undefined;
    },
    /** Directed interval in the collector's existing segment; optional exact
     * turn is a neutral caller constraint, not a rule for all sequences. */
    continuous: (first: PublicEventIdentity, last: PublicEventIdentity, turnSerial?: number) => {
      const left = lookup(first), right = lookup(last);
      return !!left && !!right && left.action && right.action &&
        left.position <= right.position && left.segment === right.endSegment &&
        left.segment === left.endSegment && right.segment === right.endSegment &&
        (turnSerial === undefined || (left.turnRun === right.turnRun && left.event.turnSerial === turnSerial));
    },
  };
  return { sequences, byEventId, diagnostics, rejectedGroups, history };
}
