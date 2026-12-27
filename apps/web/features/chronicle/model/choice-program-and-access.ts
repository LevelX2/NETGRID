import type { PublicEventPayload, PublicGameEvent } from "@netgrid/shared";
import { payloadAbilityId } from "../../actions/action-payload";
import { accessPaymentDecision } from "./access-payment";

export function brokenIceVirusStep(ability: string | null) {
  if (ability === "broken_ice_virus_counter_choice") return "choice";
  if (ability === "broken_ice_virus_counter") return "result";
}

export function programMemoryStep(p: PublicEventPayload, ability = payloadAbilityId(p)) {
  if (p.runnerMemoryCheckpointResolved === true) return "checkpoint";
  if (ability === "runner_program_trash_before_install") return "install";
}

export function hasProgramOrAccessChoice({ publicPayload: p, type }: PublicGameEvent) {
  const ability = payloadAbilityId(p);
  return !!(p.passIceProgramTrash?.length || programMemoryStep(p, ability) || p.programSwapStatus !== undefined ||
    p.programReserveChanges?.length || p.accessAdvancementCost !== undefined || brokenIceVirusStep(ability) ||
    ((p.actionType ?? type) === "resolve_choice" && accessPaymentDecision(p) !== undefined));
}
