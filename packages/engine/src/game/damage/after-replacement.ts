import type { GameState, ImminentEvent, LegalAction } from "@netgrid/shared";
import { openPdcaDamageReplacementChoice } from "./damage-event-resolution";
import { openEventModificationWindow } from "./prevention-window";

/** Both an absent and a declined replacement return to the same damage packet. */
export function openRemainingDamageWindows(
  state: GameState,
  event: ImminentEvent,
  legalAction: LegalAction,
): boolean {
  if (applyPermanentMeatDamagePrevention(state, event, legalAction))
    return false;
  return (
    openEventModificationWindow(state, event, legalAction) ||
    openPdcaDamageReplacementChoice(state, event, legalAction)
  );
}

function applyPermanentMeatDamagePrevention(
  state: GameState,
  event: ImminentEvent,
  legalAction: LegalAction,
): boolean {
  const originalAmount = Number(event.payload.amount ?? 0);
  if (
    state.runnerPermanentMeatDamagePrevention !== true ||
    event.eventType !== "damage" ||
    event.affectedSide !== "runner" ||
    event.payload.damageType !== "meat" ||
    !Number.isInteger(originalAmount) ||
    originalAmount <= 0
  )
    return false;
  event.payload = { ...event.payload, amount: 0 };
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    eventModificationDecision: "automatic",
    eventModificationOutcome: "prevented",
    eventModificationSource: "permanent_meat_damage_prevention",
    originalAmount,
    preventedAmount: originalAmount,
    finalAmount: 0,
  };
  return true;
}
