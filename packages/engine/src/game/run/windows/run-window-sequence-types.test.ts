import { assertSafeEventPayloadForSurface } from "../../view/surface-policy";
import type { LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { applyRunWindowPayloadPatch } from "./run-window-sequence-types";

describe("run window sequence payload patches", () => {
  it("merges primitive run-window payload patches", () => {
    const legalAction = {
      side: "corp",
      costs: [],
      payload: { existing: true },
    } as unknown as LegalAction;

    const payload = applyRunWindowPayloadPatch(legalAction, {
      sequenceKind: "ordered_fort_rebuild_sequence",
      hiddenZoneBarrier: true,
      sourceDefinitionId: 127,
      targetServerId: "r1",
      removedCardCount: 2,
      replacementCardCount: 2,
    });

    expect(payload).toEqual({
      existing: true,
      sequenceKind: "ordered_fort_rebuild_sequence",
      hiddenZoneBarrier: true,
      sourceDefinitionId: 127,
      targetServerId: "r1",
      removedCardCount: 2,
      replacementCardCount: 2,
    });
    expect(legalAction.payload).toEqual(payload);
  });

  it("detects hidden card lists when auditing the merged payload", () => {
    const legalAction = {
      side: "corp",
      costs: [],
      payload: { existing: true },
    } as unknown as LegalAction;

    const payload = applyRunWindowPayloadPatch(legalAction, {
      hqReplacementCardIds: "secret_card",
    });
    expect(() =>
      assertSafeEventPayloadForSurface(payload, "public_event"),
    ).toThrow(/hidden card data/i);
  });
});
