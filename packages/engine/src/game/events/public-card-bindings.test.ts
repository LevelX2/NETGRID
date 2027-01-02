import { describe, expect, it } from "vitest";
import type { GameEvent, PublicEventPayload } from "@netgrid/shared";
import { createMechanicFixtureGameAfterSetup } from "../../test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../state/zone-mutation";
import { bindPublicEventCards } from "./public-card-bindings";
import { toPublicEventForSide } from "../view/public-event-view";

describe("nested public card bindings", () => {
  it.each([
    "spentAgendaCardId",
    "targetCardInstanceId",
    "sourceCardId",
  ] as const)(
    "binds %s once at the transition and restores it only for its owner",
    (field) => {
      const before = createMechanicFixtureGameAfterSetup();
      const id = before.corp.hq[0]!;
      removeFromAllZones(before, id);
      before.runner.scoreArea.push(id);
      before.cardInstances[id]!.zone = { side: "runner", zone: "scoreArea" };
      const after = structuredClone(before);
      const payload: PublicEventPayload = {
        [field]: id,
        targets: {
          [field]: id,
          sourceDefinitionId: 331,
          label: "keep this label",
          amount: 1,
        },
      };
      const receipt = bindPublicEventCards(before, after, payload);
      expect(payload[field]).toBe("runner-score-1");
      expect(payload.targets).toEqual({
        [field]: "runner-score-1",
        sourceDefinitionId: 331,
        label: "keep this label",
        amount: 1,
      });
      expect(Object.getPrototypeOf(receipt.owners)).toBeNull();
      expect(Object.getPrototypeOf(receipt.owners.corp!)).toBeNull();
      expect(JSON.parse(JSON.stringify(receipt.owners))).toEqual({
        corp: { "runner-score-1": id },
      });
      const event = {
        eventId: 1,
        type: "install_card",
        stateVersionBefore: 1,
        stateVersionAfter: 2,
        stateHashAfter: "fnv1a:00000000",
        publicPayload: payload,
        privatePayload: { corp: { ownerBindings: receipt.owners.corp } },
      } as GameEvent;
      const snapshot = structuredClone(event);
      expect(toPublicEventForSide(event, "corp").publicPayload).toMatchObject({
        [field]: id,
        targets: { [field]: id },
      });
      expect(
        JSON.stringify(toPublicEventForSide(event, "runner")),
      ).not.toContain(`"${id}"`);
      expect(event).toEqual(snapshot);
      after.runner.scoreArea = [];
      expect(toPublicEventForSide(event, "runner").publicPayload[field]).toBe(
        "runner-score-1",
      );
    },
  );
});
