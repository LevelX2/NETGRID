import type { PublicGameEvent } from "@netgrid/shared";
import { chronicleDeliveries } from "../features/chronicle/model/chronicle-deliveries";
import { poolPump } from "../test-utils/chronicle-pump";
import { describe, expect, it } from "vitest";
import { coalesceAiPumpPresentationEvents } from "./ai-pump-presentation";

describe("coalesceAiPumpPresentationEvents", () => {
  it("combines contiguous pumps by the same AI-controlled breaker", () => {
    const events = [
      pumpEvent(11, 1, 1),
      pumpEvent(12, 2, 1),
      pumpEvent(13, 3, 1),
      event(14, "break_subroutine", { actor: "runner" }),
    ];

    const presentationEvents = coalesceAiPumpPresentationEvents(events);

    expect(presentationEvents).toHaveLength(2);
    expect(presentationEvents[0]?.eventId).toBe(11);
    expect(presentationEvents[0]?.stateVersionAfter).toBe(12);
    expect(presentationEvents[0]?.publicPayload).toMatchObject({
      aiPumpPresentation: true,
      pumpBreakerId: "breaker_1",
      pumpCount: 3,
      pumpStrengthStart: 0,
      pumpStrengthTotal: 3,
      breakerStrengthAfter: 3,
      pumpCreditCostTotal: 6,
    });
    expect(presentationEvents[0]?.historyRevision).toBe(3);
    expect(presentationEvents[1]?.eventId).toBe(14);
    expect(events[0]?.publicPayload).not.toHaveProperty("aiPumpPresentation");
  });

  it("counts a redelivered pump once and retains the opening identity after undo", () => {
    const first = pumpEvent(11, 1, 1);
    const second = { ...pumpEvent(12, 2, 1), historyRevision: 4 };
    const accepted = chronicleDeliveries([first, structuredClone(first), second]);
    if (accepted.diagnostic) throw Error(accepted.diagnostic.code);
    const grouped = coalesceAiPumpPresentationEvents(accepted.events);
    expect(grouped).toHaveLength(1);
    expect(grouped[0]).toMatchObject({
      eventId: 11,
      historyRevision: 3,
      publicPayload: { pumpCount: 2, pumpStrengthTotal: 2, pumpCreditCostTotal: 4 },
    });
  });

  it("keeps pumps separate when the source changes or an effect occurs", () => {
    const differentBreaker = {
      ...pumpEvent(22, 2, 1),
      publicPayload: {
        ...pumpEvent(22, 2, 1).publicPayload,
        pumpBreakerId: "other_breaker",
      },
    };
    const effectPump = {
      ...pumpEvent(23, 3, 1),
      publicPayload: {
        ...pumpEvent(23, 3, 1).publicPayload,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "add_tags" as const,
            visibility: "public" as const,
          },
        ],
      },
    };

    const separateSources = coalesceAiPumpPresentationEvents([
      pumpEvent(21, 1, 1), differentBreaker,
    ]);
    expect(separateSources.map(event => [event.eventId, event.publicPayload.pumpBreakerId])).toEqual([
      [21, "breaker_1"], [22, "other_breaker"],
    ]);
    const separateEffect = coalesceAiPumpPresentationEvents([pumpEvent(22, 2, 1), effectPump]);
    expect(separateEffect.map(event => event.eventId)).toEqual([22, 23]);
    expect(separateEffect[1]?.publicPayload.resolvedEffects).toContainEqual(
      expect.objectContaining({ kind: "add_tags", visibility: "public" }),
    );
  });
});

function pumpEvent(
  eventId: number,
  breakerStrengthAfter: number,
  pumpStrengthAmount: number,
): PublicGameEvent {
  return event(eventId, "pump_breaker", {
    actor: "runner",
    aiReasonCode: "runner.encounter.pump_breaker",
    pumpBreakerId: "breaker_1",
    pumpStrengthAmount,
    ...poolPump(2, 9 - 2 * breakerStrengthAfter),
    breakerStrengthAfter,
  });
}

function event(
  eventId: number,
  actionType: string,
  payload: Record<string, unknown>,
): PublicGameEvent {
  return {
    eventId, historyRevision: 3,
    type: actionType,
    stateVersionBefore: eventId - 2,
    stateVersionAfter: eventId - 1,
    publicPayload: { actionType, ...payload },
  };
}

it("keeps a second payment separate across a gap, changed duration, or further public consequence", () => {
  const first = pumpEvent(11, 1, 1);
  const second = pumpEvent(12, 2, 1);
  const distinct = (next: PublicGameEvent) =>
    expect(coalesceAiPumpPresentationEvents([first, next])).toEqual([first, next]);
  distinct({ ...second, stateVersionBefore: 12, stateVersionAfter: 13 });
  const { creditChanges: _omitted, ...missing } = second.publicPayload;
  distinct({ ...second, publicPayload: missing });
  for (const patch of [
    { creditChanges: [{ side: "runner" as const, before: 4, after: 2 }] },
    { pumpStrengthDuration: "current_turn" },
    { futureActionDebtAdded: 1 },
    { creditChanges: [{ side: "corp" as const, before: 1, after: 2 }] },
    { creditChanges: [{ side: "runner" as const, before: 4, after: 3 }] },
  ])
    distinct({ ...second, publicPayload: { ...second.publicPayload, ...patch } });
});
