import type { LegalAction } from "@netgrid/shared";
import { assertPrimitivePayload } from "../../view/surface-policy";

export type RunWindowSequencePayloadValue = string | number | boolean;
export type RunWindowSequencePayloadPatch = Record<
  string,
  RunWindowSequencePayloadValue
>;

export function applyRunWindowPayloadPatch(
  legalAction: LegalAction,
  payloadPatch: RunWindowSequencePayloadPatch,
): NonNullable<LegalAction["payload"]> {
  assertPrimitivePayload(payloadPatch, "public_event");
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...payloadPatch,
  };
  return legalAction.payload;
}
