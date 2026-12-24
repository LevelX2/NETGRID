import { afterEach, expect, it, vi } from "vitest";
import * as engineCards from "@netgrid/cards/engine";
import * as registry from "../card-implementations/registry";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "../index";
import {
  apply,
  applyChoice,
  applyChoices,
  moveRunnerCardToGrip,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  handDiscardFixture,
  setHandAndStackSize,
} from "../test-fixtures/hand-discard-fixture";
import type { CardEffectImplementation } from "./definition-types";
import { removeFromAllZones } from "../game/state/zone-mutation";

vi.mock("@netgrid/cards/engine", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/engine")>();
  return {
    ...actual,
    engineCardByDefinitionId: vi.fn(actual.engineCardByDefinitionId),
    cardSpecImplementationById: vi.fn(actual.cardSpecImplementationById),
  };
});
const originalEngineCard = vi
  .mocked(engineCards.engineCardByDefinitionId)
  .getMockImplementation()!;
const originalSpecImplementation = vi
  .mocked(engineCards.cardSpecImplementationById)
  .getMockImplementation()!;
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(engineCards.engineCardByDefinitionId).mockImplementation(
    originalEngineCard,
  );
  vi.mocked(engineCards.cardSpecImplementationById).mockImplementation(
    originalSpecImplementation,
  );
});

it.each(["activated", "on_play"] as const)(
  "carries independent ordered amounts through native %s and paid continuation",
  (path) => {
    for (const variant of [
      { draw: 3, discard: 2, gain: 4, crash: false, hand: 2, stack: 10 },
      { draw: 1, discard: 2, gain: 0, crash: true, hand: 2, stack: 10 },
      { draw: 2, discard: 2, gain: 4, crash: false, hand: 1, stack: 0 },
      { draw: 3, discard: 2, gain: 0, crash: true, hand: 0, stack: 1 },
      { draw: 0, discard: 2, gain: 4, crash: false, hand: 2, stack: 10 },
    ]) {
      const definitionId = path === "activated" ? 1244 : 307;
      const effects: CardEffectImplementation[] = [
        ...(variant.draw > 0
          ? [
              {
                kind: "draw_cards",
                recipient: "controller",
                amount: variant.draw,
                visibility: "public",
              } as const,
            ]
          : []),
        {
          kind: "discard_from_grip",
          amount: variant.discard,
          visibility: "hidden_info_barrier",
        },
        ...(variant.gain > 0
          ? [
              {
                kind: "gain_credits",
                recipient: "controller",
                amount: variant.gain,
                visibility: "public",
              } as const,
            ]
          : []),
      ];
      const originalImplementation = registry.cardImplementationForDefinitionId;
      const implementationSpy = vi
        .spyOn(registry, "cardImplementationForDefinitionId")
        .mockImplementation((id) => {
          const rule = originalImplementation(id);
          if (id !== definitionId || !rule) return rule;
          return {
            ...rule,
            abilities: rule.abilities!.map((a) => ({ ...a, effects })),
          };
        });
      vi.mocked(engineCards.engineCardByDefinitionId).mockImplementation(
        (id) => {
          const card = originalEngineCard(id);
          if (id !== definitionId || !card) return card;
          return {
            ...card,
            engine: {
              ...card.engine,
              abilities: card.engine.abilities!.map((a) => ({ ...a, effects })),
            },
          };
        },
      );
      vi.mocked(engineCards.cardSpecImplementationById).mockImplementation(
        (id) => {
          const rule = originalSpecImplementation(id);
          if (id !== definitionId || !rule) return rule;
          return {
            ...rule,
            abilities: rule.abilities!.map((a) => ({ ...a, effects })),
          };
        },
      );
      let { state, sourceId } = handDiscardFixture(variant.crash);
      setHandAndStackSize(state, 0, 100);
      if (path === "on_play") sourceId = moveRunnerCardToGrip(state, 307);
      for (let i = 0; i < variant.hand; i++) {
        const id = Object.values(state.cardInstances).find(
          (c) =>
            c.definitionId === 595 && !state.runner.grip.includes(c.instanceId),
        )!.instanceId;
        removeFromAllZones(state, id);
        state.runner.grip.push(id);
        state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
      }
      setHandAndStackSize(
        state,
        variant.hand + (path === "on_play" ? 1 : 0),
        variant.stack,
      );
      const initial = structuredClone(state),
        start = state.eventLog.length;
      const credits = state.runner.credits,
        clicks = state.runner.clicks;
      const gross =
        variant.draw > 0
          ? Math.min(
              state.runner.stack.length,
              variant.draw + (variant.crash ? 1 : 0),
            )
          : 0;
      const replacement = variant.crash && gross > 0 ? 1 : 0;
      const discarded = Math.min(
        variant.discard,
        variant.hand + gross - replacement,
      );
      const offered = getLegalActions(state, "runner").find(
        (a) =>
          a.source === sourceId &&
          a.type ===
            (path === "activated" ? "activated_card_ability" : "play_event"),
      )!;
      expect(offered.payload).toMatchObject({
        projectedGrossDrawCount: gross,
        projectedPostDrawDispositionCount: replacement + discarded,
        projectedNetHandDelta: gross - replacement - discarded,
      });
      state = apply(state, "runner", (a) => a.actionId === offered.actionId);
      if (replacement) {
        expect(state.pendingChoice?.continuation?.family).toBe(
          "runner_hidden_draw_keep_or_top_replacement",
        );
        state = applyChoice(
          state,
          "runner",
          state.pendingChoice!.options.find((o) => o.id.startsWith("trash_"))!
            .id,
        );
      }
      if (discarded > 0) {
        expect(state.pendingChoice).toMatchObject({
          source: "card_effect.discard_from_grip",
          minSelections: discarded,
          maxSelections: discarded,
        });
        expect(state.runner.credits).toBe(credits);
        const choiceAction = getLegalActions(state, "runner").find(
          (a) => a.type === "resolve_choice",
        )!;
        const wrong = applyAction(state, {
          matchId: state.matchId,
          side: "runner",
          actionId: choiceAction.actionId,
          clientKnownStateVersion: state.stateVersion,
          selectedChoices: { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: [] },
        });
        expect(wrong.ok).toBe(false);
        const choices = state.pendingChoice!.options.slice(0, discarded);
        const selected = choices.map((option) => option.value);
        const held = state.runner.grip.slice();
        const heap = state.runner.heap.slice();
        state = applyChoices(state, "runner", choices.map((option) => option.id));
        expect(state.runner.grip).toEqual(held.filter((id) => !selected.includes(id)));
        expect([...state.runner.heap].sort()).toEqual([...heap, ...selected].sort());
      }
      expect(state.runner.grip).toHaveLength(
        variant.hand + gross - replacement - discarded,
      );
      expect(state.runner.credits).toBe(credits + variant.gain);
      expect(state.runner.clicks).toBe(clicks - 1);
      expect(state.pendingChoice).toBeUndefined();
      expect(state.pendingCardEffectDiscardContinuation).toBeUndefined();
      const replay = replayEvents(initial, state.eventLog.slice(start));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
      implementationSpy.mockRestore();
      vi.mocked(engineCards.cardSpecImplementationById).mockImplementation(
        originalSpecImplementation,
      );
      vi.mocked(engineCards.engineCardByDefinitionId).mockImplementation(
        originalEngineCard,
      );
    }
  },
);
