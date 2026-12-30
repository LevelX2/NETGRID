import { expect } from "vitest";
import { canonicalCapabilityId, capabilityKey as cardSpecCapabilityKey } from "@netgrid/cards/engine";
import type { LegalAction } from "@netgrid/shared";

const BROKER_DEFINITION_ID = 366;

export function isBrokerCapabilityAction(
  action: LegalAction,
  brokerId: string,
  capabilityKey: "store_credits" | "withdraw_credits",
): boolean {
  return (
    action.type === "activated_card_ability" &&
    action.payload?.cardId === brokerId &&
    action.payload?.cardImplementationCapabilityBindingKind ===
      "card_spec_capability_key" &&
    action.payload?.cardImplementationAbilityKey === capabilityKey &&
    action.payload?.cardImplementationAbilityId ===
      canonicalCapabilityId(
        BROKER_DEFINITION_ID,
        cardSpecCapabilityKey(capabilityKey),
      ) &&
    action.payload?.cardImplementationAbilityIndex === undefined &&
    action.payload?.cardImplementationLifecycleIndex === undefined
  );
}

export function expectCanonicalBrokerCapability(
  action: LegalAction,
  brokerId: string,
  capabilityKey: "store_credits" | "withdraw_credits",
): void {
  expect(action.payload).toMatchObject({
    cardId: brokerId,
    cardImplementationCapabilityBindingKind: "card_spec_capability_key",
    cardImplementationAbilityKey: capabilityKey,
    cardImplementationAbilityId: canonicalCapabilityId(
      BROKER_DEFINITION_ID,
      cardSpecCapabilityKey(capabilityKey),
    ),
  });
  expect(action.payload).not.toHaveProperty("cardImplementationAbilityIndex");
  expect(action.payload).not.toHaveProperty("cardImplementationLifecycleIndex");
}
