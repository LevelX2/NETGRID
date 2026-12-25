import type { GameEvent } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGameAfterSetup } from "../../index";
import { UnsafeEventPayloadError } from "../view/surface-policy";
import { assertNoConcealedCardReference } from "../../test-fixtures/concealed-reference-guard.test-support";

const state = createGameAfterSetup({ seed: "concealed-reference-guard" });
const hidden = state.corp.hq[0]!;
const event = (publicPayload: Record<string, unknown>): GameEvent => ({
  eventId: 1,
  type: "test_event",
  stateVersionBefore: 0,
  stateVersionAfter: 1,
  stateHashAfter: "fnv1a:00000000",
  publicPayload,
});
const check = (publicPayload: Record<string, unknown>) => () =>
  assertNoConcealedCardReference(state, event(publicPayload));

describe("guard for public events", () => {
  it.each([
    ["a field", { cardId: hidden }],
    ["a joined list", { skippedIceIds: `x,${hidden}` }],
    ["an action ID", { originalActionId: `r3.${hidden}.hq` }],
    ["a nested record", { entries: [{ source: hidden }] }],
  ])("refuses a concealed card in %s", (_name, payload) => {
    expect(check(payload)).toThrow(UnsafeEventPayloadError);
  });

  it("accepts a card whose identity the same event makes public", () => {
    const { definitionId } = state.cardInstances[hidden]!;
    expect(
      check({
        exposedCardInstanceIds: hidden,
        exposedDefinitionId: definitionId,
      }),
    ).not.toThrow();
  });

  it("accepts public cards and text that only contains a similar name", () => {
    expect(check({ cardId: state.corp.identity })).not.toThrow();
    expect(check({ label: `x${hidden}x` })).not.toThrow();
  });
});
