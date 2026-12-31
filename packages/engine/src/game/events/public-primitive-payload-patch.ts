import type { LegalAction } from "@netgrid/shared";
import { assertPrimitivePayload } from "../view/surface-policy";

/** Validate the public primitive patch completely before changing the bound action. */
export function applyPublicPrimitivePayloadPatch(
  legalAction: LegalAction,
  payloadPatch: Record<string, string | number | boolean>,
): NonNullable<LegalAction["payload"]> {
  assertPrimitivePayload(payloadPatch, "public_event");
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...payloadPatch,
  };
  return legalAction.payload;
}
