import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import {
  apply,
  applyChoice,
  moveRunnerCardToGrip,
  ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  putCorpRootInRemote,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const PANZER_RUN_ID = 46;
const CITY_SURVEILLANCE_ID = 525;
const messages = { de, en, fr };

describe.each([1, 2])("Panzer Run with %i cards left in the Stack", (count) => {
  it.each(["de", "en", "fr"] as const)(
    "reports completed draws at the play checkpoint and preserves the tax continuation in %s",
    (locale) => {
      let state = toRunnerTurn(
        createGameAfterSetup({
          seed: `panzer-city-chronicle-${count}`,
          runnerDeck: {
            ...ONR_V1_RUNNER_DECK,
            cards: [
              ...ONR_V1_RUNNER_DECK.cards,
              { id: PANZER_RUN_ID, quantity: 1 },
            ],
          },
          corpDeck: ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
        }),
      );
      const cityId = putCorpRootInRemote(state, CITY_SURVEILLANCE_ID);
      state.cardInstances[cityId] = {
        ...state.cardInstances[cityId]!,
        faceup: true,
        rezzed: true,
      };
      state.runner.credits = 10;
      const panzerId = moveRunnerCardToGrip(state, PANZER_RUN_ID);
      while (state.runner.stack.length > count) {
        const cardId = state.runner.stack.pop()!;
        state.runner.heap.push(cardId);
        state.cardInstances[cardId] = {
          ...state.cardInstances[cardId]!,
          zone: { side: "runner", zone: "heap" },
        };
      }
      const initial = structuredClone(state);
      const replayStart = state.eventLog.length;
      const gripBefore = state.runner.grip.length;
      const drawnIds = [...state.runner.stack];
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "play_event" && action.payload?.cardId === panzerId,
      );
      const playId = getPlayerView(state, "runner").publicEvents.find(
        (event) =>
          event.publicPayload.actionType === "play_event" &&
          event.publicPayload.cardDefinitionId === PANZER_RUN_ID,
      )!.eventId;
      let decisions = 0;
      while (state.pendingChoice) {
        expect(state.pendingChoice.presentationKey).toBe("runner_draw_tax");
        state = applyChoice(state, "runner", "pay_credit");
        decisions += 1;
        if (decisions > count)
          throw new Error("Unexpected extra draw-tax decision");
      }
      expect(decisions).toBe(count);
      expect(state.runner.stack).toHaveLength(0);
      expect(state.runner.grip).toHaveLength(gripBefore - 1 + count);
      for (const id of drawnIds) expect(state.runner.grip).toContain(id);
      expect(state.runner.heap).toContain(panzerId);
      expect(state.runner.credits).toBe(10 - 1 + 4 - count);
      expect(state.runner.tags).toBe(0);
      expect(state.runnerDrawSequence).toBeUndefined();
      const replay = replayEvents(initial, state.eventLog.slice(replayStart));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));

      const translate = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
        onError: (error) => {
          throw error;
        },
      }) as unknown as ChronicleTranslate;
      const drawText = translate("details.compactDraw", { amount: 1 });
      const plannedDrawText = translate("details.compactDraw", { amount: 2 });
      const cardPresentationsById = Object.fromEntries(
        listPublicCardViews().map((card) => [
          card.cardDefinitionId,
          { title: card.localizations?.[locale]?.title ?? card.title },
        ]),
      );
      const sequenceIds = new Set(
        state.eventLog.slice(replayStart).map((event) => event.eventId),
      );
      for (const side of ["corp", "runner"] as const) {
        const { publicEvents } = getPlayerView(state, side);
        const sequence = publicEvents.filter((event) =>
          sequenceIds.has(event.eventId),
        );
        const play = sequence.find((event) => event.eventId === playId)!;
        expect(play.publicPayload.drawCardsAmount).toBe(count);
        expect(play.publicPayload.resolvedEffects).toContainEqual(
          expect.objectContaining({ kind: "draw_cards", amount: 1 }),
        );
        // Synthetic reason metadata tests independence from AI narration.
        const presentedPlay = {
          ...play,
          publicPayload: {
            ...play.publicPayload,
            aiReasonCode: "plan_first.engine_window",
          },
        };
        const item = formatChronicleEvent(presentedPlay, side, {
          translate,
          cardPresentationsById,
        });
        expect(item.title).toContain(drawText);
        expect(item.title).not.toContain(plannedDrawText);
        expect(item.title).toContain(
          cardPresentationsById[PANZER_RUN_ID]!.title,
        );
        expect(
          withChroniclePresentationForTest(presentedPlay, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, undefined, translate).some(
            (effect) =>
              effect.title.includes(drawText) ||
              effect.title.includes(plannedDrawText),
          ),
        ).toBe(false);

        const taxEvents = sequence.filter(
          (event) => event.publicPayload.drawTaxDecision === "pay",
        );
        expect(taxEvents).toHaveLength(count);
        for (const event of taxEvents) {
          expect(event.publicPayload.sourceDefinitionId).toBe(
            CITY_SURVEILLANCE_ID,
          );
          expect(
            formatChronicleEvent(event, side, {
              translate,
              cardPresentationsById,
            }).title,
          ).toContain(cardPresentationsById[CITY_SURVEILLANCE_ID]!.title);
        }
        const performedDraws = sequence.flatMap((event) =>
          typeof event.publicPayload.drawnCount === "number"
            ? [event.publicPayload.drawnCount]
            : [],
        );
        expect(performedDraws).toHaveLength(count);
        expect(performedDraws.every((amount) => amount === 1)).toBe(true);
        expect(performedDraws.reduce((sum, amount) => sum + amount, 0)).toBe(
          count,
        );
        for (const cardId of drawnIds)
          expect(JSON.stringify(sequence)).not.toContain(cardId);
      }
    },
  );
});
