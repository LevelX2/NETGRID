import type { PublicEventPayload, PublicGameEvent, PublicResolvedGameEffect, PublicRigLoss } from "@netgrid/shared";
import { cardDefinitionIdValue, cardDefinitionIdsFromCsv } from "../../cards/card-definition-id";
import { requirePublicCardTitle } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import { counterTitle } from "./counter-detail";
import { germanChronicleTranslate } from "./german-chronicle";
import type { ChronicleContext, ChronicleItem, ChronicleTranslate } from "./types";

type Cards = ChronicleContext["cardPresentationsById"];
type Name = (id: number | null) => string;

export function rigCardNames(cards: Cards, t: ChronicleTranslate): Name {
  return id => id === null ? t("details.accessRigHidden") : requirePublicCardTitle(id, cards);
}

// The same public replacement can occur outside an access.
export function installedTrashProtection(effect: PublicResolvedGameEffect) {
  if (effect.kind === "return_installed_hardware_instead_of_trash")
    return { key: "licenseHardwareReturned", hidden: "licenseHiddenHardwareReturned", category: "economy" } as const;
  if (effect.kind === "prohibit_installed_runner_trash")
    return { key: "installedTrashProhibited", hidden: "hiddenInstalledTrashProhibited", category: "danger" } as const;
}

export function reportedRigEffect(p: PublicEventPayload, effect: PublicResolvedGameEffect) {
  const receipt = p.accessRigTrash;
  if (receipt?.step !== "resolved") return false;
  if (effect.visibility === "public" && installedTrashProtection(effect)) return true;
  if (effect.kind === "trash_card")
    return effect.reason === "access_effect" && effect.side === "runner" &&
      effect.sourceDefinitionId === receipt.sourceDefinitionId;
  return effect.kind === "ordered_runner_program_host" && effect.reason === "ordered_program_trashed_with_host" &&
    effect.sourceDefinitionId !== undefined &&
    receipt.lost.some(card => card.type === "program" && card.hostDefinitionId === effect.sourceDefinitionId &&
      card.cardDefinitionId === effect.cardDefinitionId);
}

export function rigLossText(
  lost: PublicRigLoss[], source: string, name: Name, t: ChronicleTranslate,
  key: "details.accessRigLoss" | "details.passProgramTrashed",
) {
  const hardware = lost.filter(card => card.type === "hardware").length;
  const programs = lost.length - hardware;
  const parts = {
    hardware: t("details.accessTrashTargets_hardware", { count: hardware }),
    programs: t("details.accessTrashTargets_program", { count: programs }),
  };
  const targets = !hardware ? parts.programs : !programs ? parts.hardware : t("details.accessRigBoth", parts);
  const lines = [t(key, { source, targets })];
  const heap: string[] = [], removed: string[] = [];
  for (const card of lost) {
    // The host's own entry gives the destination of each Deck, including
    // parked copies which were never installed targets of this access.
    if (card.type === "hardware" && card.hostDefinitionId !== undefined) continue;
    const title = name(card.cardDefinitionId);
    const list = card.destination === "heap" ? heap : removed;
    list.push(card.hostDefinitionId === undefined ? title :
      card.hostDefinitionId === null ? t("details.accessRigHiddenHost", { card: title }) :
        t("details.accessRigHosted", { card: title, host: name(card.hostDefinitionId) }));
  }
  if (heap.length) lines.push(t("details.accessRigHeap", { cards: heap.join(", ") }));
  if (removed.length) lines.push(t("details.accessRigRemoved", { cards: removed.join(", ") }));
  return lines.join(" ");
}

function protectionText(p: PublicEventPayload, cause: string, name: Name, t: ChronicleTranslate) {
  function targets(csv: unknown, count: unknown) {
    const titles = cardDefinitionIdsFromCsv(csv).map(name);
    if (typeof count !== "number" || !Number.isSafeInteger(count) || count < titles.length || (csv && !titles.length))
      throw Error("chronicle_rig_protection_target_count_unbound");
    return titles.concat(Array<string>(count - titles.length).fill(name(null))).join(", ");
  }
  const lines: string[] = [];
  const source = () => {
    if (p.sourceDefinitionId === undefined) throw Error("chronicle_rig_protection_source_unbound");
    return name(p.sourceDefinitionId);
  };
  if (p.eventModificationDecision === "apply" && p.preventedTrashCount) {
    const saved = targets(p.preventedPublicCardDefinitionIds, p.preventedTrashCount);
    const protector = source();
    if (p.returnedSourceToGrip || p.enteredMaintenance) {
      if (typeof p.paidCredits !== "number") throw Error("chronicle_rig_protection_cost_unbound");
      lines.push(t(p.returnedSourceToGrip ? "details.accessRigReturn" : "details.accessRigMaintenance",
        { source: protector, credits: p.paidCredits }));
    }
    if (typeof p.removedCounterAmount === "number") {
      if (typeof p.counterType !== "string" || typeof p.remainingCounters !== "number")
        throw Error("chronicle_rig_protection_counter_unbound");
      lines.push(t("details.counterMutationRemoved", { target: protector, changed: p.removedCounterAmount,
        counter: counterTitle(p.counterType, t, p.removedCounterAmount), remaining: p.remainingCounters }));
    }
    if (p.sourceTrashed) lines.push(t("details.sourceTrashed", { source: protector }));
    lines.push(t("details.accessRigProtected", { source: protector, targets: saved }));
  }
  if (p.replacementDecision === "apply") {
    if (p.replacementOutcome === "trash_destination_replaced")
      lines.push(t("details.accessRigBackup", { source: source() }));
    else if (p.replacementOutcome === "original_resolved") lines.push(t("details.accessRigNoBackup"));
    else throw Error("chronicle_rig_replacement_unbound");
  }
  if (p.eventModificationDecision === "pass")
    lines.push(t(p.eventModificationKind === "interrupt" ? "details.accessRigNoBackup" : "details.accessRigDecline"));
  if (p.accessRigTrash?.step === "protection") {
    const threatened = targets(p.trashPreventionTargetDefinitionIds, p.trashPreventionTargetCount);
    const values = { cause, source: cause, targets: threatened };
    if (p.trashPreventionTargetCount === 0 &&
        (p.eventModificationWindowOpened || p.eventModificationOutcome === "next_window_opened"))
      lines.push(t("details.accessRigWindow", values));
    else if (p.replacementDecision === "select_targets") lines.push(t("details.accessRigBackupChoice", values));
    else if (p.eventModificationDecision === "select_targets")
      lines.push(p.sourceDefinitionId === undefined ? t("details.accessRigPrivateChoice", values) :
        t("details.accessRigProtectChoice", { ...values, source: source() }));
    else if (p.eventModificationDecision === "payment_pending" && typeof p.trashPreventionPaymentCredits === "number")
      lines.push(t("details.trashPreventionPayment", { ...values, source: source(), credits: p.trashPreventionPaymentCredits }));
    else if (p.eventModificationOutcome === "next_window_opened") lines.push(t("details.accessRigPending", values));
    else if (p.eventModificationWindowOpened)
      lines.push(t("details.accessRigThreat", values));
    else throw Error("chronicle_rig_protection_decision_unbound");
  }
  return lines;
}

export function accessRigItem(
  event: PublicGameEvent, cards: Cards, t: ChronicleTranslate = germanChronicleTranslate, group?: string | null,
): ChronicleItem | undefined {
  const p = event.publicPayload;
  const receipt = p.accessRigTrash;
  if (!receipt) return;
  const name = rigCardNames(cards, t);
  const cardTitle = name(receipt.sourceDefinitionId);
  const server = chronicleServerLabel(receipt.serverId, t);
  const source = group === receipt.serverId ? cardTitle : t("details.cardAtFort", { card: cardTitle, server });
  const lines = protectionText(p, source, name, t);
  if (receipt.step === "choosePrograms")
    lines.push(t("details.accessRigChoose", {
      source, programs: t("details.accessTrashTargets_program", { count: receipt.count }), hardware: receipt.hardwareCount,
    }));
  if (receipt.step === "resolved") {
    for (const effect of p.resolvedEffects ?? []) {
      const protection = installedTrashProtection(effect);
      if (effect.visibility !== "public" || !protection) continue;
      const target = effect.targetCardDefinitionId === undefined ? undefined : name(effect.targetCardDefinitionId);
      lines.push(t("details." + (target ? protection.key : protection.hidden), {
        source: requirePublicCardTitle(effect.sourceDefinitionId, cards), ...(target ? { target } : {}),
      }));
    }
    lines.push(receipt.lost.length
      ? rigLossText(receipt.lost, source, name, t, "details.accessRigLoss")
      : t("details.accessRigNoLoss", { source }));
    const end = cardDefinitionIdValue(p.preventionRunEndSourceDefinitionId);
    if (end !== undefined) lines.push(t("details.preventionRunEnd", { source: name(end) }));
  }
  return {
    id: String(event.eventId), category: "run", visibility: "public", importance: "important",
    title: lines.join(" "), cardTitle, cardDefinitionId: receipt.sourceDefinitionId,
    chips: [], cardDetailLines: [], groupLabel: t("group.run", { server }),
  };
}
