import { expect, it } from "vitest";
import { bindCardEffectEventSource } from "./card-effect-event-source";
import { createDamageImminentEvent } from "./damage-event-resolution";
import { getLegalActions, getPlayerView } from "../../index";
import {
  access,
  fixture,
} from "../../../../../tests/maintenance-window/sealed-shipment/fixture";

it("keeps an undisclosed facedown card private and binds only an exact disclosed access cause", () => {
  const { state, source } = fixture();
  const action = getLegalActions(state, "runner").find(
    (a) => a.type === "gain_credit",
  )!;
  const event = createDamageImminentEvent(state, {
    damageId: "source-binding",
    damageType: "net",
    amount: 3,
    source: "test",
    randomSource: ["c", 723],
  });
  bindCardEffectEventSource(state, { ...action, source }, 723, event);
  expect(event.source).toMatchObject({
    kind: "card",
    instanceId: source,
    definitionId: 723,
  });
  expect(event.payload.eventModificationCauseDefinitionId).toBeUndefined();
  expect(
    getPlayerView(state, "runner")
      .servers.flatMap((s) => s.root)
      .find((c) => c.instanceId === source)?.definitionId,
  ).toBeUndefined();
  const undisclosed = structuredClone(event);
  expect(() =>
    bindCardEffectEventSource(
      state,
      { ...action, payload: { accessEffectSourceDefinitionId: 723 } },
      723,
      event,
    ),
  ).toThrow("card_effect_public_access_source_unbound");
  expect(event).toEqual(undisclosed);
  const accessed = access(state);
  const payment = getLegalActions(accessed, "corp")[0]!;
  expect(() =>
    bindCardEffectEventSource(
      accessed,
      { ...payment, payload: { accessEffectSourceDefinitionId: 694 } },
      723,
      event,
    ),
  ).toThrow("card_effect_public_access_source_unbound");
  expect(event).toEqual(undisclosed);
  bindCardEffectEventSource(
    accessed,
    { ...payment, payload: { accessEffectSourceDefinitionId: 723 } },
    723,
    event,
  );
  expect(event.payload.eventModificationCauseDefinitionId).toBe(723);
  expect(accessed.cardInstances[source]!.faceup).toBe(false);
});
