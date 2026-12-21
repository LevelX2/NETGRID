import { testCardTitle } from "../../../../tests/fixtures/card-title";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  PlayerView,
  VisibleChoiceRequest,
} from "../../lib/presented-player-view";
import type { AppLocale } from "../../i18n/locale";
import { scoredIceReserveFixture, scoreReserve } from "../../../../packages/engine/src/test-fixtures/scored-ice-reserve-fixture";
import { removeFromAllZones } from "../../../../packages/engine/src/game/state/zone-mutation";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import {
  CardChoicePanel,
  cardChoiceQuestion,
  cardChoiceDisplayOptions,
} from "./CardChoicePanel";
import { DiscardChoicePanel } from "./ChoicePanels";
import { CardImagePreferenceContext } from "../cards/card-display-settings";
import { resolveCardDisplayText } from "../cards/card-display-text";
import {
  materialSampleFixture,
  reachSampleOffer,
  applyChoice,
} from "../../../../packages/engine/src/test-fixtures/material-sample-fixture";
import {
  apply as act,
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  putCorpIceOnServer,
  putRunnerCardOnTopOfStack,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  runWindowActions,
  shouldUseFieldCardChoice,
  shouldUseCardChoicePanel,
  cardChoiceUsesOrderedSelection,
} from "../../app/action-board-ui";
import {
  activation,
  apply,
  fixture,
  trimRd,
} from "../../../../tests/maintenance-window/shift-planner/fixture";

const presentations = {
  255: { title: "Mystery Box" },
  683: {
    title: "Tessa Ried, Dispatch",
    localizations: {
      de: {
        title: "Tessa Ried, Disposition",
        rulesText: "F&E-Spitze anordnen und eine Karte ziehen.",
      },
    },
  },
  29: { title: "Strategic Planning Group" },
  428: {
    title: "Security Purge",
    localizations: {
      de: { title: "Sicherheitssäuberung", rulesText: "" },
    },
  },
  650: {
    title: "Hot-Plug Bay",
    localizations: {
      de: {
        title: "Wechselschacht",
        rulesText: "Deine maximale Handgröße ist um 1 erhöht.",
      },
    },
  },
};

vi.mock("react-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-dom")>()),
  createPortal: (children: unknown) => children,
}));

const view = getPlayerView(
  createGameAfterSetup({ seed: "choice-context" }),
  "corp",
);
const choice: VisibleChoiceRequest = {
  choiceId: 7,
  side: "corp",
  source:
    "card_implementation.strategic_planning_group_draw:source:transaction",
  sourceCardDefinitionId: 29,
  presentationKey: "corp_draw_extra_then_bottom_one",
  prompt: "Technical prompt must not be shown",
  kind: "select_cards",
  options: [
    { id: 1, label: "Keeper", value: "keeper" },
    { id: 2, label: "Data Fort Remapping", value: "remapping" },
  ],
  minSelections: 1,
  maxSelections: 1,
  stateVersion: 6,
  visibility: "hidden_info_barrier",
};

function renderChoice(
  pendingChoice: VisibleChoiceRequest,
  locale: AppLocale,
  messages: typeof de,
  cardLanguage: AppLocale = "en",
  choiceView: PlayerView = view,
): string {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages} timeZone="Europe/Berlin">
      <CatalogCardPresentationsProvider value={presentations}>
        <CardImagePreferenceContext.Provider
          value={{
            cardImageSourcePreference: "netgrid",
            cardLanguage,
            showSetBadges: true,
          }}
        >
          <CardChoicePanel
            choice={pendingChoice}
            action={
              choiceView.legalActions.find(
                (action) => action.type === "resolve_choice",
              ) ?? choiceView.legalActions[0]!
            }
            view={choiceView}
            disabled={false}
            highlighted={false}
            enrichCard={(card) => card}
            onChoiceOptions={() => undefined}
          />
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

describe("card choice context above the cards", () => {
  beforeEach(() => vi.stubGlobal("document", { body: {} }));
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["de", de, "aus HQ", "aus dem Archiv", "Keine Ersatzteile einlagern"],
    ["en", en, "from HQ", "from Archives", "Do not store any spare parts"],
    ["fr", fr, "du QG", "des Archives", "Ne stocker aucune pièce de rechange"],
  ] as const)(
    "renders separate source captions for actual equal-name reserve ICE and allows empty decline in %s",
    (locale, messages, hq, archives, decline) => {
      for (const empty of [false, true]) {
        const f = scoredIceReserveFixture();
        if (empty) {
          for (const card of Object.values(f.state.cardInstances)) {
            if (card.definitionId === 1243 ||
              (card.zone.zone !== "hq" && card.zone.zone !== "archives")) continue;
            removeFromAllZones(f.state, card.instanceId);
            f.state.corp.rd.push(card.instanceId);
            card.zone = { side: "corp", zone: "rd" };
          }
        } else {
          const id = f.targets[0]!;
          removeFromAllZones(f.state, id);
          f.state.corp.hq.push(id);
          f.state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
        }
        const player = buildMatchPlayerOffer(getPlayerView(scoreReserve(f.state, f.source), "corp"));
        expect(shouldUseCardChoicePanel(player.pendingChoice!)).toBe(true);
        const markup = renderChoice(player.pendingChoice!, locale, messages, locale, player);
        expect(markup).toContain(decline);
        expect(markup).toMatch(/<button(?![^>]*disabled)[^>]*data-testid="card-choice-submit"/);
        const captions = [...markup.matchAll(/data-testid="card-choice-ice-reserve-source">([^<]+)/g)].map((m) => m[1]);
        if (empty) {
          expect(player.pendingChoice!.maxSelections).toBe(0);
          expect(captions).toHaveLength(0);
        } else {
          expect(captions.some((caption) => caption?.includes(hq))).toBe(true);
          expect(captions.some((caption) => caption?.includes(archives))).toBe(true);
        }
      }
    },
  );

  it("shows the private stack and only enables legal hardware after committing to Material Sample", () => {
    const f = materialSampleFixture();
    const offer = reachSampleOffer(f);
    const before = buildMatchPlayerOffer(getPlayerView(offer, "runner"));
    expect(shouldUseCardChoicePanel(before.pendingChoice!)).toBe(false);
    expect(runWindowActions(before, before.legalActions)).toContainEqual(
      expect.objectContaining({ type: "resolve_choice" }),
    );
    const state = applyChoice(offer, "runner", "search");
    const player = buildMatchPlayerOffer(getPlayerView(state, "runner"));
    const pending = player.pendingChoice!;
    expect(runWindowActions(player, player.legalActions)).toEqual([]);
    expect(shouldUseCardChoicePanel(pending)).toBe(true);
    const cards = cardChoiceDisplayOptions(pending, false).visibleOptions;
    expect(cards.map((o) => o.card!.instanceId).sort()).toEqual(
      [...state.runner.stack].sort(),
    );
    expect(
      cardChoiceDisplayOptions(pending, true)
        .visibleOptions.map((o) => o.card!.instanceId)
        .sort(),
    ).toEqual([f.aster, f.pico].sort());
    const html = renderChoice(pending, "de", de, "de", player);
    expect(html).toContain("Stack durchsuchen");
    expect(html).toContain("Auswählbar");
    expect(html).toContain("Ohne Einbau mischen");
    expect(html.match(/data-testid="card-choice-option"/g)).toHaveLength(
      state.runner.stack.length,
    );
  });

  it.each([
    ["Self-Modifying Code", 271],
    ["Airport Locker", 186],
  ] as const)("keeps %s in the card dialog during an encounter", (_, id) => {
    const { state } = materialSampleFixture([id, 226]);
    const source =
      id === 271
        ? installRunnerProgramForTest(state, id)
        : installRunnerResourceForTest(state, id);
    if (id === 186)
      Object.assign(state.cardInstances[source]!, {
        faceup: false,
        rezzed: false,
      });
    state.runner.credits = 30;
    const ice = putCorpIceOnServer(state, "hq", 589);
    Object.assign(state.cardInstances[ice]!, { faceup: true, rezzed: true });
    const encounter = act(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const search = act(
      encounter,
      "runner",
      (a) => a.payload?.cardId === source,
    );
    const native = getPlayerView(search, "runner");
    for (const player of [native, buildMatchPlayerOffer(native)]) {
      const pending = player.pendingChoice!;
      expect(player.run?.phase).toBe("encounter_ice");
      expect(runWindowActions(player, player.legalActions)).not.toContainEqual(
        expect.objectContaining({ type: "resolve_choice" }),
      );
      expect(shouldUseFieldCardChoice(pending, player)).toBe(false);
      expect(shouldUseCardChoicePanel(pending)).toBe(true);
      expect(renderChoice(pending, "de", de, "de", player)).toContain(
        "Stack durchsuchen",
      );
    }
  });

  it("shows the top five for Corp review before the Runner selects a Mystery Box program", () => {
    const { state } = materialSampleFixture([255, 226]);
    const box = installRunnerProgramForTest(state, 255);
    putRunnerCardOnTopOfStack(state, 226);
    const run = act(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    const shown = act(run, "runner", (a) => a.payload?.cardId === box);
    const corp = buildMatchPlayerOffer(getPlayerView(shown, "corp"));
    expect(runWindowActions(corp, corp.legalActions)).toEqual([]);
    const review = renderChoice(corp.pendingChoice!, "de", de, "en", corp);
    expect(review).toContain("5 Stack-Karten für die Korp");
    expect(review).not.toContain('data-testid="card-choice-option"');
    expect(review).toMatch(
      /<button(?![^>]*disabled)[^>]*data-testid="card-choice-submit"/,
    );
    const pick = applyChoice(shown, "corp", "done");
    const runner = buildMatchPlayerOffer(getPlayerView(pick, "runner"));
    expect(runWindowActions(runner, runner.legalActions)).toEqual([]);
    expect(
      renderChoice(runner.pendingChoice!, "de", de, "en", runner),
    ).toContain('data-testid="card-choice-option"');
  });

  it("uses the chosen card name in the reveal heading and confirmation prompt", () => {
    const review: VisibleChoiceRequest = {
      ...choice,
      source:
        "card_implementation.agenda_purge_runner_review:agenda:revealed:6",
      prompt: "Aufgedeckte F&E-Karten ansehen.",
      options: [
        {
          id: "agenda_purge_revealed_card",
          label: "Keeper",
          value: "keeper",
          selectable: false,
          card: { instanceId: "keeper", title: "Keeper", known: true },
        },
        { id: "done", label: "Ansehen beenden", value: "done" },
      ],
    };
    delete review.presentationKey;
    delete review.sourceCardDefinitionId;
    const germanUi = renderChoice(review, "de", de, "en");
    expect(germanUi).toContain("Security Purge: oberste F&amp;E-Karte");
    expect(germanUi).toContain("durch Security Purge gezeigt");
    expect(germanUi).not.toContain("Sicherheitssäuberung");
    const englishUi = renderChoice(review, "en", en, "de");
    expect(englishUi).toContain("Sicherheitssäuberung: top R&amp;D card");
    expect(englishUi).toContain("shown to you by Sicherheitssäuberung");
    expect(englishUi).not.toContain("Security Purge");
  });

  it.each([
    [2, 2],
    [3, 3],
    [4, 3],
  ])(
    "routes Tessa Ried, Dispatch with %i cards in R&D through the ordered dialog for %i cards",
    (rdSize, count) => {
      const f = fixture();
      trimRd(f.state, rdSize);
      const state = apply(f.state, activation(f.state, f.source));
      const offered = buildMatchPlayerOffer(getPlayerView(state, "corp"));
      const pending = offered.pendingChoice!;
      expect(cardChoiceUsesOrderedSelection(pending)).toBe(true);
      expect(pending.options).toHaveLength(count);
      expect(pending.deckTopOrderPresentation).toEqual({
        deck: "rd",
        drawCount: 1,
      });
      const markup = renderChoice(pending, "de", de, "en", offered);
      const header = markup.slice(
        markup.indexOf("<header"),
        markup.indexOf("</header>"),
      );
      expect(header).toContain(
        'id="card-choice-source">Tessa Ried, Dispatch</strong>',
      );
      expect(header).toContain('class="cardChoiceInstruction"');
      expect(header).toContain(
        "Wähle die Karten nacheinander in der gewünschten Reihenfolge.",
      );
      expect(header).toContain(
        `1 ist danach die oberste Karte von F&amp;E; ${count} ist die unterste`,
      );
      expect(header).toContain("Anschließend ziehst du 1 Karte");
      expect(header).toContain("beginnend mit der Karte auf Position 1");
      expect(markup).toContain(`${count} Karten anordnen`);
      expect(markup).toContain("Reihenfolge übernehmen");
      expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    },
  );

  it.each([
    [
      "de",
      de,
      "Spielregel",
      "Karten anordnen",
      "Wähle die Karten nacheinander",
    ],
    ["en", en, "Game rule", "Arrange cards", "Select the cards one by one"],
    [
      "fr",
      fr,
      "Règle du jeu",
      "Disposer les cartes",
      "Sélectionnez les cartes une par une",
    ],
  ] as const)(
    "explains an ordered rule choice in %s without a source-name allowlist",
    (locale, messages, source, title, instruction) => {
      const { sourceCardDefinitionId: _sourceDefinitionId, ...ruleChoice } =
        choice;
      const pending: VisibleChoiceRequest = {
        ...ruleChoice,
        source: "generic_rule_order",
        presentationKey: "generic_select_cards",
        selectionOrdering: "ordered",
        minSelections: 2,
        maxSelections: 2,
      };
      const markup = renderChoice(pending, locale, messages);
      expect(markup).toContain(source);
      expect(markup).toContain(title);
      expect(markup).toContain(instruction);
      expect(
        cardChoiceUsesOrderedSelection({
          ...pending,
          selectionOrdering: "unordered",
          source: "v1922.corp_rd_arrange_top5:source",
        }),
      ).toBe(false);
    },
  );

  it.each([
    [
      "de",
      de,
      "Die gewählte Karte wird unter F&amp;E",
      "alle übrigen gezeigten Karten kommen in HQ",
    ],
    [
      "en",
      en,
      "The selected card goes on the bottom of R&amp;D",
      "all other cards shown go to HQ",
    ],
    [
      "fr",
      fr,
      "La carte choisie est placée sous R&amp;D",
      "toutes les autres cartes présentées rejoignent le QG",
    ],
  ] as const)(
    "explains the source and the selection outcome in %s",
    (locale, messages, destination, remaining) => {
      const markup = renderChoice(choice, locale, messages);
      const header = markup.slice(
        markup.indexOf("<header"),
        markup.indexOf("</header>"),
      );
      expect(header).toContain("Strategic Planning Group");
      expect(header).toContain(destination);
      expect(header).toContain(remaining);
      expect(markup).toContain('aria-describedby="card-choice-context"');
      expect(markup).not.toContain(choice.prompt);
    },
  );

  it("also puts an existing search effect before its cards", () => {
    const markup = renderChoice(
      {
        ...choice,
        side: "runner",
        source: "runner.stack_search_to_grip:source:1",
        presentationKey: "generic_select_cards",
        cardSearchPresentation: {
          sourceZone: "stack",
          selectableFilter: "any_card",
          destination: "grip",
          reveal: "public",
          shuffleAfter: true,
          showNonMatchingCards: true,
        },
      },
      "de",
      de,
    );
    const header = markup.slice(
      markup.indexOf("<header"),
      markup.indexOf("</header>"),
    );
    const footer = markup.slice(markup.indexOf("<footer"));
    expect(header).toContain(
      "Die gewählte Karte wird vorgezeigt und auf die Hand genommen",
    );
    expect(header).toContain("danach wird der Stack gemischt");
    expect(footer).not.toContain("danach wird der Stack gemischt");
  });

  it.each(["de", "en", "fr"] as const)(
    "uses %s card names in the header and confirmation",
    (language) => {
      const option = {
        id: 1,
        presentation: "card" as const,
        label: "Hot-Plug Bay",
        value: "selected-card",
        card: {
          instanceId: "selected-card",
          definitionId: 650,
          known: true,
          title: "Hot-Plug Bay",
          type: "hardware" as const,
        },
      };
      const pending = {
        ...choice,
        sourceCardDefinitionId: 650,
        options: [option],
      };
      const original = structuredClone(pending);
      const title = testCardTitle(650, language);
      const markup = renderChoice(pending, "en", en, language);
      const header = markup.slice(
        markup.indexOf("<header"),
        markup.indexOf("</header>"),
      );
      expect(header).toContain(title);
      expect(markup).toContain(`Card ${title}`);
      const question = cardChoiceQuestion(
        pending,
        [option],
        (key, values) => `${key}: ${values?.title}`,
        (selected) =>
          resolveCardDisplayText(
            selected.card?.definitionId,
            selected.label,
            "",
            language,
            presentations,
          ).title,
      );
      expect(question).toContain(title);
      expect(pending).toEqual(original);
    },
  );

  it.each([
    ["de", de, "en", "Hot-Plug Bay"],
    ["en", en, "de", "Wechselschacht"],
  ] as const)(
    "uses the selected card names in the discard list with %s UI and hides unknown cards",
    (locale, messages, cardLanguage, title) => {
      const options = [
        {
          id: 1,
          presentation: "card" as const,
          label: "Hot-Plug Bay",
          card: {
            instanceId: "known",
            definitionId: 650,
            known: true,
            title: "Hot-Plug Bay",
          },
        },
        {
          id: 2,
          presentation: "card" as const,
          label: "Hidden card",
          card: { instanceId: "hidden", definitionId: 650, known: false },
        },
      ];
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <CatalogCardPresentationsProvider value={presentations}>
            <CardImagePreferenceContext.Provider
              value={{
                cardImageSourcePreference: "netgrid",
                cardLanguage,
                showSetBadges: true,
              }}
            >
              <DiscardChoicePanel
                choice={{ ...choice, source: "discard_phase", options }}
                action={view.legalActions[0]!}
                selected={[]}
                disabled={false}
                highlighted={false}
                onToggle={() => undefined}
                onChoiceOptions={() => undefined}
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(markup).toContain(title);
      expect(markup).toContain("Hidden card");
      expect(markup.split(title)).toHaveLength(2);
      expect(markup).not.toContain(
        cardLanguage === "de" ? "Hot-Plug Bay" : "Wechselschacht",
      );
    },
  );
});
