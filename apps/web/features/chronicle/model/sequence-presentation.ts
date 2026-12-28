import {
  isValidCreditGainReceipt,
  isValidDrawReplacementReceipt,
  isValidWithdrawalReceipt,
  type ChronicleReceipt,
  projectChronicleSequences,
  publicEventIdentity,
  type MatchEventId,
  type PublicGameEvent,
} from "@netgrid/shared";
import type { ChoiceEvent } from "./resolved-choices";

type Kind = ChronicleReceipt["kind"];

/** Receipt slots are local to one event in the accepted delivery. */
export function chronicleSequencePresentation(events: readonly PublicGameEvent[]) {
  const { sequences, diagnostics, byEventId } = projectChronicleSequences(events);
  const settled = new Map<MatchEventId, Set<Kind>>();
  for (const { condition, steps } of sequences) {
    if (condition !== "continuous") continue;
    const first = steps[0]!;
    const end = steps.at(-1)!.part.status;
    if (first.part.receipt.kind === "effect" || first.part.status !== "open" ||
        (end !== "completed" && end !== "declined")) continue;
    const id = first.event.eventId;
    const slots = settled.get(id) ?? new Set<Kind>();
    slots.add(first.part.receipt.kind);
    settled.set(id, slots);
  }

  const projections = new Map<MatchEventId, (event: ChoiceEvent) => ChoiceEvent>();
  for (const event of events) {
    const { eventId, publicPayload: p } = event;
    const gain = p.creditGainReplacement;
    const withdrawal = p.hostedCreditWithdrawal;
    if (!gain && !withdrawal && !p.chronicleParts && !p.crashEverettChoiceOpened && p.crashEverettDisposition === undefined) continue;
    const order = byEventId.get(eventId)?.map(step => step.part.receipt.kind) ?? [];
    const claims = Array.isArray(p.chronicleParts)
      ? p.chronicleParts.map(part => part?.receipt?.kind) : [];
    const hidden = settled.get(eventId);
    const diagnose = (code: "invalid_receipt" | "invalid_part") => {
      if (!diagnostics.some(d => d.eventId === eventId && d.code === code))
        diagnostics.push({ ...publicEventIdentity(event), code });
    };
    // Broken associations cannot settle a question. An independently valid
    // receipt still describes its own event, even at a cut or after a conflict.
    const read = <T>(kind: Exclude<Kind, "effect">, value: T | undefined) => {
      if (!order.includes(kind)) {
        if (!claims.includes(kind)) {
          if (value === undefined) return;
          diagnose("invalid_part");
        }
        const valid = kind === "drawReplacementOpened" || kind === "drawReplacementResolved"
          ? isValidDrawReplacementReceipt(p, kind)
          : kind === "withdrawalOpened" || kind === "withdrawalResolved"
          ? isValidWithdrawalReceipt(p, kind) : isValidCreditGainReceipt(gain, kind);
        if (!valid) {
          diagnose("invalid_receipt");
          return;
        }
      }
      return hidden?.has(kind) ? undefined : value;
    };
    const visibleWindow = <A, B>(opened: A | undefined, resolved: B | undefined) =>
      opened || resolved ? { ...(opened && { opened }), ...(resolved && { resolved }) } : undefined;
    const visibleGain = visibleWindow(
      read("creditGainOpened", gain?.opened), read("creditGainResolved", gain?.resolved),
    );
    const visibleWithdrawal = visibleWindow(
      read("withdrawalOpened", withdrawal?.opened), read("withdrawalResolved", withdrawal?.resolved),
    );
    const visibleReplacementOpened = read("drawReplacementOpened", p.crashEverettChoiceOpened === true ? true : undefined);
    const visibleReplacementResolved = read("drawReplacementResolved", p.crashEverettDisposition);
    const hasReplacement = p.crashEverettChoiceOpened === true || p.crashEverettDisposition !== undefined ||
      claims.includes("drawReplacementOpened") || claims.includes("drawReplacementResolved");
    const hasGain = !!gain || claims.includes("creditGainOpened") || claims.includes("creditGainResolved");
    const hasWithdrawal = !!withdrawal || claims.includes("withdrawalOpened") || claims.includes("withdrawalResolved");
    if (!hasGain && !hasWithdrawal && !hasReplacement) continue;
    const closedReplacement = hidden?.has("drawReplacementOpened") && p.crashEverettDisposition === undefined;
    const closedGain = hidden?.has("creditGainOpened") && !gain?.resolved && !claims.includes("creditGainResolved");
    if ((hasGain && !visibleGain && !closedGain) ||
        (hasWithdrawal && !visibleWithdrawal && !hidden?.has("withdrawalOpened")) ||
        (hasReplacement && !visibleReplacementOpened && visibleReplacementResolved === undefined && !closedReplacement))
      diagnose("invalid_receipt");

    projections.set(eventId, current => {
      const publicPayload = { ...current.publicPayload };
      if (visibleGain) publicPayload.creditGainReplacement = visibleGain;
      else delete publicPayload.creditGainReplacement;
      if (visibleWithdrawal) publicPayload.hostedCreditWithdrawal = visibleWithdrawal;
      else delete publicPayload.hostedCreditWithdrawal;
      if (hasReplacement) {
        if (visibleReplacementOpened) publicPayload.crashEverettChoiceOpened = true;
        else if (closedReplacement) delete publicPayload.crashEverettChoiceOpened;
        if (visibleReplacementResolved !== undefined) publicPayload.crashEverettDisposition = visibleReplacementResolved;
      }
      const rejected = withdrawal?.resolved;
      if (rejected && !visibleWithdrawal?.resolved && Array.isArray(publicPayload.resolvedEffects)) {
        // Do not announce a rejected debit through the standalone effect path.
        publicPayload.resolvedEffects = publicPayload.resolvedEffects.filter(effect =>
          effect.effectId !== rejected.effectId || effect.kind !== "take_hosted_credits" ||
          effect.sourceDefinitionId !== rejected.sourceDefinitionId);
      }
      return {
        ...current, publicPayload,
        // Keep individually checked receipts in place even if their links failed.
        receiptOrder: order.length === claims.length ? order : claims,
        ...(hasGain && !visibleGain ? { creditGainState: closedGain ? "settled" : "invalid" } : {}),
      };
    });
  }
  const present = (event: ChoiceEvent) => projections.get(event.eventId)?.(event) ?? event;
  return { present, diagnostics };
}
