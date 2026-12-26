import {
  isValidCreditGainReceipt,
  projectChronicleSequences,
  publicEventIdentity,
  type MatchEventId,
  type PublicGameEvent,
  type PublicEventPayload,
} from "@netgrid/shared";
import type { ChoiceEvent } from "./resolved-choices";

/** Use only the selected window. Extra turn context cannot supply a missing
 * receipt, or settle a choice with a result outside the displayed prefix. */
export function chronicleSequencePresentation(
  events: readonly PublicGameEvent[],
) {
  const { sequences, diagnostics, byEventId } =
    projectChronicleSequences(events);
  const completed = new Set<MatchEventId>();
  for (const sequence of sequences) {
    if (
      sequence.condition !== "continuous" ||
      sequence.steps.at(-1)?.part.status !== "completed"
    )
      continue;
    const start = sequence.steps[0]!;
    if (start.part.receipt.kind === "creditGainOpened")
      completed.add(start.event.eventId);
  }
  const clean = new Map<
    MatchEventId,
    PublicEventPayload["creditGainReplacement"]
  >();
  for (const event of events) {
    const { eventId, publicPayload: p } = event;
    const gain = p.creditGainReplacement;
    if (gain === undefined && p.chronicleParts === undefined) continue;
    const hasClaim = (kind: "creditGainOpened" | "creditGainResolved") =>
      Array.isArray(p.chronicleParts) &&
      p.chronicleParts.some((part) => part?.receipt?.kind === kind);
    if (
      gain === undefined &&
      !hasClaim("creditGainOpened") &&
      !hasClaim("creditGainResolved")
    )
      continue;
    const steps = byEventId.get(eventId);
    const valid = (kind: "creditGainOpened" | "creditGainResolved") => {
      if (steps?.some((s) => s.part.receipt.kind === kind)) return true;
      // Preserve separately valid receipts when their association was rejected.
      if (!hasClaim(kind) && !diagnostics.some((d) => d.eventId === eventId))
        diagnostics.push({
          ...publicEventIdentity(event),
          code: "invalid_part",
        });
      return isValidCreditGainReceipt(gain, kind);
    };
    const opened =
      gain?.opened && valid("creditGainOpened") ? gain.opened : undefined;
    const resolved =
      gain?.resolved && valid("creditGainResolved") ? gain.resolved : undefined;
    if (!opened && !resolved) {
      if (!diagnostics.some((d) => d.eventId === eventId))
        diagnostics.push({
          ...publicEventIdentity(event),
          code: "invalid_receipt",
        });
      clean.set(eventId, undefined);
    } else if (
      opened !== gain?.opened ||
      resolved !== gain?.resolved ||
      (!resolved && hasClaim("creditGainResolved"))
    )
      clean.set(eventId, {
        ...(opened ? { opened } : {}),
        ...(resolved ? { resolved } : {}),
      });
  }
  function present(event: ChoiceEvent): ChoiceEvent {
    const id = event.eventId;
    if (!clean.has(id) && !completed.has(id)) return event;
    const result = { ...event, publicPayload: { ...event.publicPayload } };
    if (clean.has(id)) {
      const receipt = clean.get(id);
      if (receipt) result.publicPayload.creditGainReplacement = receipt;
      else delete result.publicPayload.creditGainReplacement;
      if (!receipt || (!receipt.resolved && completed.has(id)))
        result.invalidCreditGain = true;
    }
    if (completed.has(id)) result.settledCreditGain = true;
    return result;
  }
  return { present, diagnostics };
}
