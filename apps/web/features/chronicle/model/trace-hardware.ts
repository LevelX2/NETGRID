import type { PublicEventPayload, PublicGameEvent } from "@netgrid/shared";
import { requirePublicCardTitle } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import { germanChronicleTranslate } from "./german-chronicle";
import type { ChronicleContext, ChronicleItem, ChronicleTranslate } from "./types";

type Receipt = NonNullable<PublicEventPayload["traceHardware"]>;
type Cards = ChronicleContext["cardPresentationsById"];

export function hardwareRunEnd(
  receipt: Receipt, cards: Cards, t: ChronicleTranslate, group?: string | null,
) {
  const source = requirePublicCardTitle(receipt.sourceDefinitionId, cards);
  return group === receipt.serverId
    ? t("details.traceHardwareEnd", { source })
    : t("details.traceHardwareEndAt", { source, fort: chronicleServerLabel(receipt.serverId, t) });
}

function hit(p: PublicEventPayload, t: ChronicleTranslate) {
  const receipt = p.traceHardware!;
  if ("damagePending" in receipt && receipt.damagePending) return t("details.traceHardwarePending");
  if (p.damageResolved !== true || p.runEndDamagePosition === "only" ||
      p.damageType !== "meat" || typeof p.damageAmount !== "number" || p.damageCannotBePrevented !== true)
    throw Error("chronicle_trace_hardware_damage_unbound");
  return t("details.runCreditRepaymentDamage", { amount: p.damageAmount }) +
    (p.flatline ? " " + t("effect.flatline") : "");
}

function item(
  event: PublicGameEvent, cards: Cards, t: ChronicleTranslate, title: string,
): ChronicleItem {
  const cardDefinitionId = event.publicPayload.traceHardware!.sourceDefinitionId;
  return {
    id: `${event.eventId}:trace-hardware`, category: "danger", importance: "critical",
    visibility: "public", title, cardDefinitionId,
    cardTitle: requirePublicCardTitle(cardDefinitionId, cards),
    chips: [], cardDetailLines: [], groupLabel: t("category.danger"),
  };
}

// A successful trace finishes the run and its payments before the Corp
// chooses hardware. Only the empty rig can take the ICE hit on this bid.
export function traceHardwareOpening(
  event: PublicGameEvent, cards: Cards, t: ChronicleTranslate = germanChronicleTranslate,
  group?: string | null, next?: PublicGameEvent,
) {
  const p = event.publicPayload;
  const receipt = p.traceHardware;
  if (!receipt || (receipt.step !== "choose" && receipt.step !== "noTarget")) return;
  const end = hardwareRunEnd(receipt, cards, t, group);
  const answer = next?.publicPayload.traceHardware;
  if (receipt.step === "choose" && next && next.stateVersionBefore === event.stateVersionAfter &&
      next.eventId === event.eventId + 1 && next.publicPayload.actor === "corp" &&
      answer && "targetDefinitionId" in answer && answer.traceId === receipt.traceId &&
      answer.runId === receipt.runId && answer.subroutineIndex === receipt.subroutineIndex &&
      answer.sourceDefinitionId === receipt.sourceDefinitionId && answer.serverId === receipt.serverId)
    return item(event, cards, t, end);
  const outcome = receipt.step === "choose"
    ? t("details.traceHardwareChoose")
    : t("details.traceHardwareNone") + " " + hit(p, t);
  return item(event, cards, t, end + " " + outcome);
}

export function traceHardwareSelection(event: PublicGameEvent, context: Omit<ChronicleContext, "side">) {
  const p = event.publicPayload;
  const receipt = p.traceHardware;
  if (receipt?.step !== "trashed" || p.eventModificationDecision !== undefined) return;
  const { cardPresentationsById: cards, runGroupServerId, translate: t = germanChronicleTranslate } = context;
  const source = requirePublicCardTitle(receipt.sourceDefinitionId, cards);
  const target = receipt.targetDefinitionId === null
    ? t("details.traceHardwareHidden")
    : requirePublicCardTitle(receipt.targetDefinitionId, cards);
  const action = receipt.serverId === runGroupServerId
    ? t("details.traceHardwareTrashed", { source, target })
    : t("details.traceHardwareTrashedAt", { source, target, fort: chronicleServerLabel(receipt.serverId, t) });
  return { ...item(event, cards, t, action + " " + hit(p, t)), actor: "corp" as const };
}
