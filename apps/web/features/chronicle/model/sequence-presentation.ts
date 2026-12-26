import {
  isValidCreditGainReceipt,
  isValidWithdrawalReceipt,
  type ChronicleReceipt,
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
  const settledWithdrawals = new Set<MatchEventId>();
  const completed = new Set<MatchEventId>();
  for (const sequence of sequences) {
    if (sequence.condition !== "continuous") continue;
    const status = sequence.steps.at(-1)?.part.status;
    const start = sequence.steps[0]!;
    if (
      start.part.receipt.kind === "withdrawalOpened" &&
      (status === "completed" || status === "declined")
    )
      settledWithdrawals.add(start.event.eventId);
    if (
      start.part.receipt.kind === "creditGainOpened" &&
      status === "completed"
    )
      completed.add(start.event.eventId);
  }
  const clean = new Map<
    MatchEventId,
    PublicEventPayload["creditGainReplacement"]
  >();
  const withdrawals = new Map<
    MatchEventId,
    PublicEventPayload["hostedCreditWithdrawal"]
  >();
  for (const event of events) {
    const { eventId, publicPayload: p } = event;
    const gain = p.creditGainReplacement;
    const withdrawal = p.hostedCreditWithdrawal;
    if (!gain && !withdrawal && p.chronicleParts === undefined) continue;
    const hasClaim = (kind: ChronicleReceipt["kind"]) =>
      Array.isArray(p.chronicleParts) &&
      p.chronicleParts.some((part) => part?.receipt?.kind === kind);
    const steps = byEventId.get(eventId);
    const diagnose = (code: "invalid_receipt" | "invalid_part") => {
      if (!diagnostics.some((d) => d.eventId === eventId && d.code === code))
        diagnostics.push({ ...publicEventIdentity(event), code });
    };
    const valid = (kind: Exclude<ChronicleReceipt["kind"], "effect">) => {
      if (steps?.some((s) => s.part.receipt.kind === kind)) return true;
      // Preserve separately valid receipts when their association was rejected.
      if (!hasClaim(kind)) diagnose("invalid_part");
      const validReceipt =
        kind === "withdrawalOpened" || kind === "withdrawalResolved"
          ? isValidWithdrawalReceipt(p, kind)
          : isValidCreditGainReceipt(gain, kind);
      if (!validReceipt) diagnose("invalid_receipt");
      return validReceipt;
    };
    if (
      withdrawal ||
      hasClaim("withdrawalOpened") ||
      hasClaim("withdrawalResolved")
    ) {
      const opened =
        withdrawal?.opened && valid("withdrawalOpened")
          ? withdrawal.opened
          : undefined;
      const resolved =
        withdrawal?.resolved && valid("withdrawalResolved")
          ? withdrawal.resolved
          : undefined;
      if (!opened && !resolved) diagnose("invalid_receipt");
      const showOpening = opened && !settledWithdrawals.has(eventId);
      if (
        (!opened && !resolved) ||
        !!withdrawal?.opened !== !!showOpening ||
        resolved !== withdrawal?.resolved
      )
        withdrawals.set(
          eventId,
          showOpening || resolved
            ? {
                ...(showOpening ? { opened } : {}),
                ...(resolved ? { resolved } : {}),
              }
            : undefined,
        );
    }
    if (
      !gain &&
      !hasClaim("creditGainOpened") &&
      !hasClaim("creditGainResolved")
    )
      continue;
    const opened =
      gain?.opened && valid("creditGainOpened") ? gain.opened : undefined;
    const resolved =
      gain?.resolved && valid("creditGainResolved") ? gain.resolved : undefined;
    if (!opened && !resolved) {
      diagnose("invalid_receipt");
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
    if (!clean.has(id) && !completed.has(id) && !withdrawals.has(id))
      return event;
    const result = { ...event, publicPayload: { ...event.publicPayload } };
    if (withdrawals.has(id)) {
      const receipt = withdrawals.get(id);
      const rejected = event.publicPayload.hostedCreditWithdrawal?.resolved;
      if (
        rejected &&
        !receipt?.resolved &&
        Array.isArray(event.publicPayload.resolvedEffects)
      ) {
        // A contradictory debit cannot become a standalone success through
        // the effect renderer. Other slots remain visible, even for one title.
        result.publicPayload.resolvedEffects =
          event.publicPayload.resolvedEffects.filter(
            (effect) =>
              effect.effectId !== rejected.effectId ||
              effect.kind !== "take_hosted_credits" ||
              effect.sourceDefinitionId !== rejected.sourceDefinitionId,
          );
      }
      if (receipt) result.publicPayload.hostedCreditWithdrawal = receipt;
      else delete result.publicPayload.hostedCreditWithdrawal;
    }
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
