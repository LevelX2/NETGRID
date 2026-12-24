import { chronicleContextByEventId } from "../features/chronicle/ChroniclePanel";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyAction,
  createGame,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import type { GameState, LegalAction, Side } from "@netgrid/shared";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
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

describe("native Unique choice and public chronicle", () => {
  it.each([true, false])(
    "renders keeping either copy in DE/EN/FR from both views (old: %s)",
    (old) => {
      let state = createGame({
        setupMode: "completed",
        seed: "unique-chronicle",
        runnerDeck: {
          id: "unique-chronicle",
          name: "Unique",
          side: "runner",
          identity: 587,
          cards: [{ id: 204, quantity: 2 }],
        },
      });
      state.activeSide = "runner";
      state.phase = "runner_action_phase";
      state.timingPoint = "runner_action.main";
      state.runner.clicks = 4;
      state.runner.credits = 20;
      state = perform(
        state,
        getLegalActions(state, "runner").find(
          (action) => action.type === "install_card",
        )!,
      ).state;
      const oldId = state.runner.rig.resources[0]!;
      state = perform(
        state,
        getLegalActions(state, "runner").find(
          (action) => action.type === "install_card",
        )!,
      ).state;
      const choice = getPlayerView(state, "runner").pendingChoice!;
      const presentations = Object.fromEntries(
        cards.map((card) => [card.cardDefinitionId, { title: card.title }]),
      );
      for (const locale of ["de", "en", "fr"] as const) {
        const prompt = choicePromptPresentationLabel(
          choice,
          locale,
          presentations,
        );
        expect(prompt).toContain("Unique");
        expect(prompt).not.toMatch(
          /Zum Passen|Choose none|Ne choisissez aucune/,
        );
        const labels = choice.options.map((option) =>
          choiceOptionPresentationLabel(choice, option, locale, presentations),
        );
        expect(new Set(labels).size).toBe(2);
        const existing =
          labels[
            choice.options.findIndex(
              (option) => option.metadata?.optionKind === "unique_existing",
            )
          ]!;
        const newlyInstalled =
          labels[
            choice.options.findIndex(
              (option) => option.metadata?.optionKind === "unique_new",
            )
          ]!;
        expect(existing).toMatch(/vorhandene|existing|existant/);
        expect(newlyInstalled).toMatch(
          /neu installierte|newly installed|nouvel/,
        );
      }
      expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
      const keep = state.runner.rig.resources.find((id) =>
        old ? id === oldId : id !== oldId,
      )!;
      const removed = state.runner.rig.resources.find((id) => id !== keep)!;
      expect(state.runner.heap).not.toContain(removed);
      const result = perform(
        state,
        getLegalActions(state, "runner").find(
          (action) => action.type === "resolve_choice",
        )!,
        keep,
      );
      expect(result.state.runner.rig.resources).toContain(keep);
      expect(result.state.runner.rig.resources).not.toContain(removed);
      expect(result.state.runner.heap).toContain(removed);
      for (const locale of ["de", "en", "fr"] as const) {
        const card = cards.find((card) => card.cardDefinitionId === 204)!;
        const title =
          locale === "en" ? card.title : card.localizations![locale]!.title;
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError(error) {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        for (const side of ["runner", "corp"] as Side[]) {
          const view = getPlayerView(result.state, side);
          const visible = view.publicEvents.find(
            (event) => event.eventId === result.event.eventId,
          )!;
          const item = formatChronicleEvent(visible, side, {
            translate,
            cardPresentationsById: { 204: { title } },
          });
          expect(item.title).toContain(title);
          expect(item.title).toContain("Unique");
          expect(item.title).toContain("1");
        }
      }
    },
  );
});

it("resolves Classic titles in card language independently of chronicle language", () => {
  let state = createGame({
    setupMode: "completed",
    seed: "classic-fr-unique-chronicle",
    runnerDeck: {
      id: "classic-fr-unique",
      name: "Classic",
      side: "runner",
      identity: 587,
      cards: [{ id: 48, quantity: 2 }],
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
  const card = cards.find((entry) => entry.cardDefinitionId === 48)!;
  if (!card.localizations?.fr) throw Error("Missing French Crash Space");
  const presentations = {
    48: { title: card.title, localizations: card.localizations },
  };
  const expectedTitles = {
    de: card.localizations.de.title,
    en: "Crash Space",
    fr: "Piaule de secours",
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
