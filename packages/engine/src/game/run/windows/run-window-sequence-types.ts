import type { LegalAction } from "@netgrid/shared";
import { applyPublicPrimitivePayloadPatch } from "../../events/public-primitive-payload-patch";

export type RunWindowSequencePayloadValue = string | number | boolean;
export type RunWindowSequencePayloadPatch = Record<
  string,
  RunWindowSequencePayloadValue
>;

export function applyRunWindowPayloadPatch(
  legalAction: LegalAction,
  payloadPatch: RunWindowSequencePayloadPatch,
): NonNullable<LegalAction["payload"]> {
  return applyPublicPrimitivePayloadPatch(legalAction, payloadPatch);
}
