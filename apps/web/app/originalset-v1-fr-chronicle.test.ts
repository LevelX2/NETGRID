import { chronicleContextByEventId } from "../features/chronicle/ChroniclePanel";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyAction,
  createGame,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const cards = listPublicCardViews();
const messages = { de, en, fr };
function perform(state: GameState, action: LegalAction, keep?: string) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(keep
      ? {
          selectedChoices: {
            choiceId: state.pendingChoice!.choiceId,
            selectedOptionIds: [`keep_${keep}`],
          },
        }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result;
}

it("resolves the Originalset card title independently of chronicle language for both players", () => {
  let state = createGame({
    setupMode: "completed",
    seed: "originalset-fr-unique-chronicle",
    runnerDeck: {
      id: "originalset-fr-unique",
      name: "Originalset",
      side: "runner",
      identity: 587,
      cards: [{ id: 369, quantity: 2 }],
    },
  });
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  state.runner.clicks = 4;
  state.runner.credits = 20;
  for (let i = 0; i < 2; i++) {
    state = perform(
      state,
      getLegalActions(state, "runner").find(
        (action) => action.type === "install_card",
      )!,
    ).state;
  }
  expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
  const result = perform(
    state,
    getLegalActions(state, "runner").find(
      (action) => action.type === "resolve_choice",
    )!,
    state.runner.rig.resources[0]!,
  );
  const card = cards.find((entry) => entry.cardDefinitionId === 369)!;
  if (!card.localizations?.fr) throw Error("Missing French Crash Everett");
  const presentations = {
    369: { title: card.title, localizations: card.localizations },
  };
  const expectedTitles = {
    de: card.localizations.de.title,
    en: card.title,
    fr: "Crash Everett, arrangeur inventif",
  };
  for (const locale of ["de", "en", "fr"] as const) {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError(error) {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    for (const side of ["runner", "corp"] as const) {
      const visible = getPlayerView(result.state, side).publicEvents.find(
        (event) => event.eventId === result.event.eventId,
      )!;
      for (const cardLanguage of ["de", "en", "fr"] as const) {
        const context = chronicleContextByEventId(
          [visible],
          {},
          { translate, cardPresentationsById: presentations, cardLanguage },
        )[visible.eventId]!;
        expect(
          formatChronicleEvent(visible, side, { ...context, translate }).title,
        ).toContain(expectedTitles[cardLanguage]);
      }
    }
  }
});
