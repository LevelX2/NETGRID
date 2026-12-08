import { listPublicCardViews } from "@netgrid/cards/server";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  apply,
  applyChoice,
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  putCorpCardOnTopOfRd,
  putCorpIceCopyOnServer,
  putCorpIceOnServer,
  toRunnerTurn,
  v181CardReleaseGame,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { continueRunThroughMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { choiceOptionPresentationLabel } from "../app/action-board-ui";
import { LegalActionsPanel } from "../features/actions/LegalActionsPanel";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import type { PlayerView } from "../lib/presented-player-view";
import de from "../messages/de.json";

const definitions = listPublicCardViews();
const cards = Object.fromEntries(
  definitions.map((card) => [card.cardDefinitionId, card]),
);
const noop = () => {};

function renderDialog(view: PlayerView) {
  return renderToStaticMarkup(
    <IntlProvider locale="de" messages={de} timeZone="UTC">
      <CatalogCardPresentationsProvider value={cards}>
        <CardImagePreferenceContext.Provider
          value={{
            cardImageSourcePreference: "netgrid",
            cardLanguage: "en",
            showSetBadges: true,
          }}
        >
          <LegalActionsPanel
            view={view}
            primaryActions={view.legalActions}
            contextualActions={[]}
            selectedContext={null}
            hasHiddenContextActions={false}
            actionCapacities={{ corp: 3, runner: 4 }}
            priorityWindowHoldEnabled={false}
            disabled={false}
            selectedDiscardOptionIds={[]}
            selectedFieldCardChoiceOptionIds={[]}
            onAction={noop}
            onChoiceOption={noop}
            onChoiceOptions={noop}
            onDiscardChoiceToggle={noop}
            onFieldCardChoiceClear={noop}
            onPriorityWindowHoldEnabled={noop}
            enrichCard={(card) => card}
            connection="online"
            onClearContext={noop}
          />
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

function pawnshopChoice() {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "german-pawnshop-choice",
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [
          ...DEMO_DECKS.demo_runner_001.cards,
          { id: 392, quantity: 1 },
          { id: 366, quantity: 1 },
        ],
      },
    }),
  );
  const source = installRunnerResourceForTest(state, 392);
  const target = installRunnerResourceForTest(state, 366);
  state = apply(state, "runner", (action) => action.type === "end_turn");
  state = toRunnerTurn(state);
  if (state.pendingChoice?.presentationKey === "turn_start_order") {
    const option = state.pendingChoice.options.find(
      (entry) => entry.value === source,
    );
    if (!option) throw Error("Missing Pawnshop turn-start offer");
    state = applyChoice(state, "runner", option.id);
  }
  expect(state.pendingChoice?.presentationKey).toBe(
    "resource_trash_for_credits",
  );
  return { state, target };
}

function brokenIceChoice() {
  let state = toRunnerTurn(v181CardReleaseGame("german-broken-ice-choice"));
  state.runner.credits = 40;
  state.corp.credits = 40;
  const source = installRunnerProgramForTest(state, 258);
  const breaker = installRunnerProgramForTest(state, 233);
  putCorpIceOnServer(state, "rd", 491);
  putCorpIceCopyOnServer(state, "rd", 491);
  putCorpCardOnTopOfRd(state, 596);
  state = apply(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "rd",
  );
  for (let index = 0; index < 2; index++) {
    state = apply(state, "corp", (action) => action.type === "rez_ice");
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "pump_breaker" && action.payload?.breakerId === breaker,
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        action.payload?.breakerId === breaker,
    );
    state = apply(state, "runner", (action) => action.type === "continue_run");
    state = continueRunThroughMovementWindow(state);
  }
  state = apply(state, "runner", (action) => action.type === "access_card");
  expect(state.pendingChoice?.source).toMatch(/^broken_ice\.virus_counter:/);
  return { state, source };
}

describe("German selection dialogs", () => {
  it("uses German rule terms and canonical source names in every fixed choice message", () => {
    const file = ts.createSourceFile(
      "action-presentation.ts",
      readFileSync(
        new URL("./action-presentation.ts", import.meta.url),
        "utf8",
      ),
      ts.ScriptTarget.Latest,
      true,
    );
    const messages: { key: string; value: string }[] = [];
    const visit = (node: ts.Node) => {
      if (
        ts.isVariableDeclaration(node) &&
        node.name.getText(file) === "DE_ACTION_PRESENTATION_MESSAGES"
      ) {
        const object = node.initializer;
        if (!object || !ts.isObjectLiteralExpression(object))
          throw Error("Missing German choice messages");
        for (const property of object.properties) {
          if (
            !ts.isPropertyAssignment(property) ||
            !ts.isStringLiteral(property.initializer)
          )
            continue;
          const key = property.name.getText(file);
          if (key.startsWith("choice"))
            messages.push({ key, value: property.initializer.text });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
    expect(messages.length).toBeGreaterThan(200);
    const normalizeName = (value: string) =>
      value
        .replace(/[™®]/gu, "")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim()
        .toLowerCase();
    const untranslated = messages.flatMap(({ key, value }) =>
      definitions
        .filter(
          (card) =>
            card.title.length >= 5 &&
            card.localizations?.de?.title &&
            normalizeName(card.localizations.de.title) !==
              normalizeName(card.title) &&
            ` ${normalizeName(value)} `.includes(
              ` ${normalizeName(card.title)} `,
            ),
        )
        .map((card) => ({
          key,
          title: card.title,
          german: card.localizations!.de!.title,
        })),
    );
    expect(untranslated).toEqual([]);
    for (const { key, value } of messages)
      expect(value, key).not.toMatch(
        /\b(?:Meat Damage|Bad Publicity|Hidden Resource|Advancement-Counter|Post-Bid-Link|Base[ -]Link|Run-Bits?|Damage-Replacement|Prevention|Economy|Access-Fähigkeit|Trace-Bid|jack-outen|canceln|Expos(?:e|en))\b/,
      );
  });

  it("localizes native and numbered Pawnshop options in the real dialog", () => {
    const { state, target } = pawnshopChoice();
    const native = getPlayerView(state, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const before = structuredClone(view);
      const choice = view.pendingChoice!;
      const option = choice.options.find((entry) => entry.value === target)!;
      expect(option.card).toMatchObject({ known: true, definitionId: 366 });
      expect(choiceOptionPresentationLabel(choice, option, "de", cards)).toBe(
        "Makler",
      );
      const html = renderDialog(view);
      expect(html).toContain('data-testid="generic-choice-panel"');
      expect(html).toContain("Broker");
      expect(html).not.toContain("Makler");
      expect(view).toEqual(before);
    }
  });

  it("localizes native and numbered broken-ICE targets while preserving source variants", () => {
    const { state, source } = brokenIceChoice();
    const native = getPlayerView(state, "runner");
    const title = cards[491]!.localizations!.de!.title;
    expect(title).not.toBe(cards[491]!.title);
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const before = structuredClone(view);
      const choice = view.pendingChoice!;
      expect(choice.options).toHaveLength(2);
      for (const option of choice.options) {
        expect(option.card).toMatchObject({ known: true, definitionId: 491 });
        expect(choiceOptionPresentationLabel(choice, option, "de", cards)).toBe(
          `${title} (${source})`,
        );
      }
      const original = choice.options[0]!;
      expect(
        choiceOptionPresentationLabel(
          choice,
          {
            ...original,
            label: "Unbekanntes ICE",
            card: {
              instanceId: original.card!.instanceId,
              known: false,
              type: "ice",
            },
          },
          "de",
          cards,
        ),
      ).toBe("Unbekanntes ICE");
      const html = renderDialog(view);
      expect(html).toContain('data-testid="generic-choice-panel"');
      expect(html).toContain(cards[491]!.title);
      expect(html).not.toContain(title);
      expect(view).toEqual(before);
    }
  });
});
