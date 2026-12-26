import { describe, expect, it } from "vitest";
import type { GameEvent } from "@netgrid/shared";
import { toPublicEvent, toPublicEventForSide } from "./public-event-view";

const field = "runnerCostPenaltySupportOriginalActionId";

// Reduced receipt fixture from the mandatory Corp-rez continuation shape.
// Full native laboratory state/replay remains separate from the repository.
function receipt() {
  const opening = {
    runnerCostPenaltySupportWindowOpened: true,
    runnerCostPenaltySupportWindowId: 12,
    targetIceDefinitionId: 445,
  };
  return {
    eventId: 13,
    type: "decline_rez",
    stateVersionBefore: 11,
    stateVersionAfter: 12,
    turnSerial: 5,
    stateHashAfter: "hash",
    visibilityClass: "public",
    publicPayload: { actor: "corp", actionType: "decline_rez", ...opening },
    privatePayload: {
      corp: {
        paymentOriginActionId: "r5",
        action: { actionId: "corp-secret-action" },
        legalAction: {
          side: "corp",
          type: "decline_rez",
          expiresAtStateVersion: 11,
          payload: { ...opening, cardId: "corp-secret-card" },
        },
      },
    },
  };
}

function views(event: ReturnType<typeof receipt> | GameEvent) {
  const native = event as GameEvent;
  return {
    runner: toPublicEventForSide(native, "runner").publicPayload,
    corp: toPublicEventForSide(native, "corp").publicPayload,
    spectator: toPublicEvent(native).publicPayload,
  };
}

describe("Runner payment origin recipient", () => {
  it("does not read a payment origin from private Corp data", () => {
    const event = receipt();
    const before = structuredClone(event);
    const { runner, corp, spectator } = views(event);
    expect(runner).not.toHaveProperty(field);
    expect(corp).not.toHaveProperty(field);
    expect(spectator).not.toHaveProperty(field);
    expect(JSON.stringify(runner)).not.toContain("corp-secret");
    expect(event).toEqual(before);
  });

  it("projects newly routed receipts without exposing the private Corp action", () => {
    const event = receipt();
    const native = {
      ...event,
      privatePayload: {
        runner: { paymentOriginActionId: "r5" },
        corp: {
          ...event.privatePayload.corp,
          paymentOriginActionId: undefined,
        },
      },
    } as GameEvent;
    const { runner, corp, spectator } = views(native);
    expect(runner[field]).toBe("r5");
    expect(corp).not.toHaveProperty(field);
    expect(spectator).not.toHaveProperty(field);
    expect(JSON.stringify(runner)).not.toContain("corp-secret");
  });

  it("keeps ordinary concealed Runner payment origins private to Runner", () => {
    const event = receipt();
    const native = {
      ...event,
      type: "install_card",
      publicPayload: {
        actor: "runner",
        actionType: "install_card",
        runnerCostPenaltySupportWindowOpened: true,
        runnerCostPenaltySupportWindowId: 12,
      },
      privatePayload: {
        runner: { paymentOriginActionId: "ri.secret_runner_card" },
      },
    } as GameEvent;
    const { runner, corp, spectator } = views(native);
    expect(runner[field]).toBe("ri.secret_runner_card");
    expect(JSON.stringify(corp)).not.toContain("secret_runner_card");
    expect(JSON.stringify(spectator)).not.toContain("secret_runner_card");
  });

  it.each([
    [
      "no opening marker",
      (e: ReturnType<typeof receipt>) => {
        e.publicPayload.runnerCostPenaltySupportWindowOpened = false;
      },
    ],
    [
      "wrong public window",
      (e: ReturnType<typeof receipt>) => {
        e.publicPayload.runnerCostPenaltySupportWindowId = 99;
      },
    ],
  ] as const)(
    "never transfers a receipt without a current opening (%s)",
    (_name, mutate) => {
      const event = receipt();
      mutate(event);
      Object.assign(event.privatePayload, {
        runner: { paymentOriginActionId: "r5" },
      });
      Reflect.deleteProperty(
        event.privatePayload.corp,
        "paymentOriginActionId",
      );
      const { runner, corp, spectator } = views(event);
      for (const payload of [runner, corp, spectator])
        expect(payload).not.toHaveProperty(field);
    },
  );

  it("does not choose between conflicting private recipient and actor receipts", () => {
    const event = receipt();
    const native = {
      ...event,
      privatePayload: {
        ...event.privatePayload,
        runner: { paymentOriginActionId: "foreign-origin" },
      },
    } as GameEvent;
    const { runner, corp, spectator } = views(native);
    for (const payload of [runner, corp, spectator])
      expect(payload).not.toHaveProperty(field);
  });
});
