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
  encounterIce,
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  putCorpCardOnTopOfRd,
  putCorpIceCopyOnServer,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurn,
  v162CardReleaseGame,
  v181CardReleaseGame,
  v199CardReleaseGame,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  MOBIUS,
  mobiusFixture,
} from "../../../packages/engine/src/test-fixtures/mw-mobius-fixture";
import {
  choose,
  enter,
  proceed,
  voicemail,
} from "../../../tests/chrysalid-matrix/voicemail/fixture";
import { continueRunThroughMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "../app/action-board-ui";
import type { AppLocale } from "./locale";
import { LegalActionsPanel } from "../features/actions/LegalActionsPanel";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import type { PlayerView } from "../lib/presented-player-view";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const definitions = listPublicCardViews();
const cards = Object.fromEntries(
  definitions.map((card) => [card.cardDefinitionId, card]),
);
const noop = () => {};
const messages = { de, en, fr };

function renderDialog(
  view: PlayerView,
  locale: AppLocale = "de",
  cardLanguage: AppLocale = "en",
) {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <CatalogCardPresentationsProvider value={cards}>
        <CardImagePreferenceContext.Provider
          value={{
            cardImageSourcePreference: "netgrid",
            cardLanguage,
            showSetBadges: true,
          }}
        >
          <LegalActionsPanel
            cardPreview={{
              cardDetailsById: {},
              cardDetailRequests: { failedDetailIds: new Set(), requestCardDetail: () => {} },
              displayMode: "placeholder",
              onFocusCard: () => {},
            }}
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

function aardvarkChoice() {
  let state = toRunnerTurn(v199CardReleaseGame("card-language-aardvark"));
  state.runner.credits = 20;
  state.corp.credits = 20;
  const worm = installRunnerProgramForTest(state, 286);
  putCorpRootInRemote(state, 561);
  const ice = putCorpIceOnServer(state, "r1", 491);
  Object.assign(state.cardInstances[ice]!, { faceup: true, rezzed: true });
  state = apply(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "r1",
  );
  state = apply(
    state,
    "corp",
    (action) =>
      action.type === "decline_rez" && action.payload?.runRootRezPass !== true,
  );
  return apply(
    state,
    "runner",
    (action) =>
      action.type === "pump_breaker" && action.payload?.breakerId === worm,
  );
}

function drawTaxChoices() {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "card-language-city-surveillance",
      runnerDeck: ONR_V1_RUNNER_DECK,
      corpDeck: ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
      agendaPointsToWin: 7,
    }),
  );
  const source = putCorpRootInRemote(state, 525);
  const draw = moveRunnerCardToGrip(state, 307);
  state.corp.credits = 1;
  state.runner.credits = 3;
  const rez = apply(
    state,
    "runner",
    (action) => action.type === "play_event" && action.payload?.cardId === draw,
  );
  return { rez, tax: applyChoice(rez, "corp", `rez_${source}`) };
}

function freeRezChoice() {
  let state = apply(
    v162CardReleaseGame("card-language-priority-requisition"),
    "corp",
    (action) => action.type === "mandatory_draw",
  );
  state.corp.credits = 30;
  state.corp.clicks = 10;
  state.corp.maxHandSize = 100;
  const agenda = moveCorpCardToHq(state, 424);
  putCorpIceOnServer(state, "rd", 442);
  state = apply(
    state,
    "corp",
    (action) => action.type === "install_card" && action.source === agenda,
  );
  for (let index = 0; index < 5; index += 1)
    state = apply(
      state,
      "corp",
      (action) => action.type === "advance_card" && action.source === agenda,
    );
  return apply(
    state,
    "corp",
    (action) => action.type === "score_agenda" && action.source === agenda,
  );
}

describe("German selection dialogs", () => {
  it("uses the chosen card names for native and numbered legacy decisions", () => {
    const { rez, tax } = drawTaxChoices();
    const aardvark = aardvarkChoice();
    expect(getPlayerView(aardvark, "runner").pendingChoice).toBeUndefined();
    const cases = [
      {
        native: getPlayerView(aardvark, "corp"),
        key: "aardvark_rez",
        en: "Aardvark",
        de: "Erdferkel",
        prompt: "Aardvark rezzen und Worm trashen?",
        button: "Aardvark rezzen",
      },
      {
        native: getPlayerView(rez, "corp"),
        key: "runner_draw_tax_rez",
        en: "City Surveillance",
        de: "Stadtüberwachung",
        prompt: "City Surveillance unmittelbar vor dem Ziehen rezzen?",
        button: "City Surveillance für 1 Credit rezzen",
      },
      {
        native: getPlayerView(tax, "runner"),
        key: "runner_draw_tax",
        en: "City Surveillance",
        de: "Stadtüberwachung",
        prompt: "City Surveillance: 1 Credit zahlen oder 1 Tag nehmen?",
        button: "1 Credit zahlen",
      },
      {
        native: getPlayerView(freeRezChoice(), "corp"),
        key: "free_rez_ice",
        en: "Priority Requisition",
        de: "Priorisierte Anforderung",
        prompt: "Priority Requisition: ICE kostenlos rezzen",
      },
    ];
    for (const sample of cases) {
      expect(sample.native.pendingChoice?.presentationKey).toBe(sample.key);
      for (const view of [
        sample.native,
        buildMatchPlayerOffer(sample.native),
      ]) {
        const original = structuredClone(view);
        const germanUi = renderDialog(view, "de", "en");
        expect(germanUi).toContain(sample.prompt);
        if (sample.button) expect(germanUi).toContain(sample.button);
        expect(germanUi).not.toContain(sample.de);
        const englishUi = renderDialog(view, "en", "de");
        expect(englishUi).toContain(sample.de);
        expect(englishUi).not.toContain(sample.en);
        const frenchUi = renderDialog(view, "fr", "en");
        expect(frenchUi).toContain(sample.en);
        expect(frenchUi).not.toContain(sample.de);
        expect(view).toEqual(original);
      }
    }
  });

  it("reports unresolved named choices visibly", () => {
    const choice = getPlayerView(aardvarkChoice(), "corp").pendingChoice!;
    expect(() => choicePromptPresentationLabel(choice, "en", {})).toThrow(
      "choice_card_title_missing: 561",
    );
  });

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

  it("offers a run abort and a distinct restart on Möbius in both offer formats", () => {
    const encounter = encounterIce(mobiusFixture(1).state, "rd", MOBIUS);
    const state = apply(encounter, "runner", (a) => a.type === "continue_run");
    const native = getPlayerView(state, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const choice = view.pendingChoice!;
      expect(choicePromptPresentationLabel(choice, "de", cards)).toBe(
        "Run abbrechen oder vor dem äußersten ICE fortsetzen?",
      );
      const labels = choice.options.map((option) =>
        choiceOptionPresentationLabel(choice, option, "de", cards),
      );
      expect(labels).toContain("Run vor dem äußersten ICE fortsetzen");
      expect(labels).toContain("Run abbrechen");
      const html = renderDialog(view, "de", "de");
      expect(html).toContain("Run abbrechen");
      expect(html).toContain("Run vor dem äußersten ICE fortsetzen");
      expect(html).not.toMatch(/stöps|ausjack|jack[ -]out/i);
    }
  });

  it("keeps the offered abort cost visible on Voicemail in both offer formats", () => {
    const { s, ice } = voicemail();
    const encounter = enter(s, ice);
    encounter.run!.jackOutAdditionalCostForRun = 3;
    const state = choose(proceed(encounter), "pay");
    const native = getPlayerView(state, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const choice = view.pendingChoice!;
      for (const [locale, abort] of [
        ["de", "Run abbrechen (3 Credits)"],
        ["en", "Jack out (3 credits)"],
        ["fr", "Se déconnecter (3 crédits)"],
      ] as const) {
        const labels = choice.options.map((option) =>
          choiceOptionPresentationLabel(choice, option, locale, cards),
        );
        expect(labels).toContain(abort);
        expect(labels.join(" ")).not.toContain("[missing choice option");
      }
      const html = renderDialog(view, "de", "de");
      expect(html).toContain("Run abbrechen (3 Credits)");
      expect(html).toContain("Run an einem zufälligen anderen Datenfort fortsetzen");
    }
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
