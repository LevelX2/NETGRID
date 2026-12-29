import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { expect } from "vitest";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleContext,
  type ChronicleViewer,
} from "../features/chronicle/chronicle";
import { germanChronicleTranslate as translate } from "../features/chronicle/model/german-chronicle";

/** The same decision and its remaining effects must be visible to direct callers. */
export function expectDirectDecision(
  event: PublicGameEvent,
  side: ChronicleViewer,
  cards: NonNullable<ChronicleContext["cardPresentationsById"]>,
  facts: Omit<ChronicleContext, "side" | "translate" | "cardPresentationsById"> = {},
) {
  const context = { ...facts, cardPresentationsById: cards };
  expect(formatChronicleEvent(event, side, context)).toEqual(
    formatChronicleEvent(event, side, { ...context, translate }),
  );
  expect(withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, undefined, facts)).toEqual(
    withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, translate, facts),
  );
}

// Add a controlled second receipt to the native result. Only the bound
// allocation and its own action cost belong to the decision.
export function expectIndependentPlacement(
  event: PublicGameEvent,
  side: Side,
  cards: NonNullable<ChronicleContext["cardPresentationsById"]>,
  source: number,
) {
  const other = structuredClone(event);
  const effects = other.publicPayload.resolvedEffects!;
  const placement = effects.find(e => e.counterMutation?.counterType === "advancement")!;
  const scope = placement.counterMutation!.scope;
  if (scope.kind !== "installed_corp_card") throw Error("missing_placement_target");
  const extra = effects.filter(e => e === placement || e.kind === "lose_actions").map((effect, index) => ({
    ...effect,
    sourceDefinitionId: source,
    sourceTitle: cards[source]!.title,
    effectId: effects.length + index,
    ...(effect.counterMutation ? {
      counterMutation: { ...effect.counterMutation, scope: { ...scope, serverId: "r7" as const } },
    } : {}),
  }));
  other.publicPayload.resolvedEffects = [...effects, ...extra];
  const context = { cardPresentationsById: cards };
  expect(formatChronicleEvent(other, side, context).title).toBe(
    formatChronicleEvent(event, side, context).title,
  );
  expectDirectDecision(other, side, cards);
  expect(withChroniclePresentationForTest(other, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, undefined).map(i => i.id)).toEqual(
    extra.map(e => `${event.eventId}:effect:${e.effectId}`),
  );
}
