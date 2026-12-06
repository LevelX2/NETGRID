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
      const result = perform(
        state,
        getLegalActions(state, "runner").find(
          (action) => action.type === "resolve_choice",
        )!,
        keep,
      );
      for (const locale of ["de", "en", "fr"] as const) {
        const title =
          locale === "de"
            ? (cards.find((card) => card.cardDefinitionId === 204)!
                .localizations?.de?.title ?? "Precision Bribery")
            : "Precision Bribery";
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
