import {
  readPublicChronicleSequence,
  type MatchEventId,
  type PublicChronicleSequence,
  type PublicGameEvent,
} from "@netgrid/shared";

export type ChronicleSequencePresentation =
  | "step"
  | "summary"
  | "incomplete"
  | "invalid"
  | "replaced_step";
export type ChronicleSequenceDiagnostic = {
  eventId: MatchEventId;
  code:
    | "invalid_part"
    | "conflicting_delivery"
    | "binding_mismatch"
    | "step_gap"
    | "unexpected_part"
    | "missing_start";
};
type Entry = { event: PublicGameEvent; part: PublicChronicleSequence };

/**
 * Presentation-only: grouping never changes the event or any payment/effect.
 * An incomplete tail is allowed; contradictory bindings are not a summary.
 */
export function projectChronicleSequences(events: readonly PublicGameEvent[]) {
  const presentationByEventId: Partial<
    Record<MatchEventId, ChronicleSequencePresentation>
  > = {};
  const anchorByEventId: Partial<Record<MatchEventId, MatchEventId>> = {};
  const openingCreditsByEventId: Partial<Record<MatchEventId, number>> = {};
  const replacedActionEventIds = new Set<MatchEventId>();
  const diagnostics: ChronicleSequenceDiagnostic[] = [];
  const groups = new Map<number, Entry[]>();
  const deliveries = new Map<MatchEventId, Entry>();
  const conflicting = new Set<number>();
  const nonSequenceDeliveries = new Set<MatchEventId>();

  for (const event of events) {
    const input = event.publicPayload.chronicleSequence;
    if (input === undefined) {
      nonSequenceDeliveries.add(event.eventId);
      continue;
    }
    const part = readPublicChronicleSequence(input);
    if (!part) {
      nonSequenceDeliveries.add(event.eventId);
      presentationByEventId[event.eventId] = "invalid";
      diagnostics.push({ eventId: event.eventId, code: "invalid_part" });
      continue;
    }
    const previous = deliveries.get(event.eventId);
    if (previous) {
      if (
        JSON.stringify(previous.part) !== JSON.stringify(part) ||
        previous.event.stateVersionAfter !== event.stateVersionAfter ||
        previous.event.stateHashAfter !== event.stateHashAfter ||
        previous.event.publicPayload.normalCreditsSpent !==
          event.publicPayload.normalCreditsSpent
      ) {
        diagnostics.push({
          eventId: event.eventId,
          code: "conflicting_delivery",
        });
        conflicting.add(previous.part.originStateVersion);
        conflicting.add(part.originStateVersion);
      }
      continue;
    }
    const entry = { event, part };
    deliveries.set(event.eventId, entry);
    const group = groups.get(part.originStateVersion) ?? [];
    group.push(entry);
    groups.set(part.originStateVersion, group);
  }

  for (const id of nonSequenceDeliveries) {
    const duplicate = deliveries.get(id);
    if (!duplicate) continue;
    conflicting.add(duplicate.part.originStateVersion);
    diagnostics.push({ eventId: id, code: "conflicting_delivery" });
  }

  for (const [origin, group] of groups) {
    // All events are in one match, where the opening state version is unique.
    // Order by recorded events, never by position in a delivered page.
    group.sort((a, b) => a.event.stateVersionAfter - b.event.stateVersionAfter);
    const first = group[0]!;
    const last = group.at(-1)!;
    const mark = (value: ChronicleSequencePresentation) => {
      for (const entry of group)
        presentationByEventId[entry.event.eventId] = value;
    };
    if (conflicting.has(origin)) {
      mark("invalid");
      continue;
    }
    const broken = group.find(({ part, event }, index) => {
      const previous = group[index - 1];
      return (
        !sameBinding(first.part, part) ||
        (previous && !samePublicProgress(previous.part, part)) ||
        (index === 0 &&
          part.step === 0 &&
          event.stateVersionAfter !== origin) ||
        (part.step > 0 && event.stateVersionAfter <= origin) ||
        (previous &&
          event.stateVersionAfter <= previous.event.stateVersionAfter)
      );
    });
    if (broken) {
      diagnostics.push({
        eventId: broken.event.eventId,
        code: "binding_mismatch",
      });
      mark("invalid");
      continue;
    }
    const unexpectedPart = group.find(
      (entry, index) =>
        index > 0 &&
        (group[index - 1]!.part.status !== "open" || entry.part.step === 0),
    );
    if (unexpectedPart) {
      diagnostics.push({
        eventId: unexpectedPart.event.eventId,
        code: "unexpected_part",
      });
      mark("invalid");
      continue;
    }
    if (first.part.step !== 0) {
      diagnostics.push({ eventId: first.event.eventId, code: "missing_start" });
      mark("incomplete");
      continue;
    }
    const skipped = group.find((entry, index) => entry.part.step !== index);
    if (skipped) {
      diagnostics.push({ eventId: skipped.event.eventId, code: "step_gap" });
      mark("incomplete");
      continue;
    }
    mark("step");
    const openingPayment =
      first.part.family === "revealed_search_install"
        ? first.part.data.payment
        : undefined;
    const openingCredits =
      openingPayment &&
      openingPayment.poolCredits + openingPayment.hostedCredits;
    if (
      typeof openingCredits === "number" &&
      Number.isSafeInteger(openingCredits) &&
      openingCredits >= 0
    )
      for (const entry of group)
        openingCreditsByEventId[entry.event.eventId] = openingCredits;
    if (
      last.part.status === "open" &&
      last.part.family !== "revealed_search_install"
    )
      continue;
    presentationByEventId[last.event.eventId] = "summary";
    if (first !== last && first.part.replacesAction && last.part.replacesAction)
      anchorByEventId[last.event.eventId] = first.event.eventId;
    for (const entry of group.slice(0, -1)) {
      presentationByEventId[entry.event.eventId] = "replaced_step";
      if (
        entry.part.replacesAction &&
        !hasIndependentActionFacts(entry.event, entry.part)
      )
        replacedActionEventIds.add(entry.event.eventId);
    }
  }
  return {
    presentationByEventId,
    openingCreditsByEventId,
    anchorByEventId,
    replacedActionEventIds,
    diagnostics,
  };
}

function sameBinding(
  a: PublicChronicleSequence,
  b: PublicChronicleSequence,
): boolean {
  if (a.family !== b.family || a.source !== b.source || a.owner !== b.owner)
    return false;
  if (a.family !== "paid_hq_review" || b.family !== "paid_hq_review")
    return true;
  return (
    a.data.paidCard === b.data.paidCard &&
    a.data.printedPrice === b.data.printedPrice &&
    a.data.count === b.data.count
  );
}

function samePublicProgress(
  a: PublicChronicleSequence,
  b: PublicChronicleSequence,
): boolean {
  if (
    a.family !== "revealed_search_install" ||
    b.family !== "revealed_search_install"
  )
    return true;
  if (a.data.phase === "searching") return b.data.phase !== "searching";
  return (
    a.data.shuffled === b.data.shuffled &&
    a.data.revealed.length === b.data.revealed.length &&
    a.data.revealed.every((id, index) => id === b.data.revealed[index])
  );
}

function hasIndependentActionFacts(
  event: PublicGameEvent,
  receipt: PublicChronicleSequence,
): boolean {
  const p = event.publicPayload;
  const paid =
    receipt.family === "revealed_search_install" && receipt.role === "start"
      ? receipt.data.payment
      : undefined;
  const independentCreditChange = p.creditChanges?.some(
    ({ side, before, after }) =>
      !paid || side !== "runner" || before - after !== paid.poolCredits,
  );
  return (
    (p.resolvedEffects?.length ?? 0) > 0 ||
    (p.counterMutations?.length ?? 0) > 0 ||
    independentCreditChange ||
    [
      ...(receipt.family === "revealed_search_install" &&
      receipt.role === "start"
        ? []
        : [p.normalCreditsSpent, p.playCost]),
      p.rezCostPaid,
      p.trashCostPaid,
    ].some((value) => typeof value === "number" && value > 0)
  );
}
