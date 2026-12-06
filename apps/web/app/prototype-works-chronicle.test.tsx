import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  installNew,
  nextCorpTurn,
  advance,
  overload,
  place,
  apply,
  offered,
} from "../../../tests/maintenance-window/prototype-works/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import {
  boardCardActionLabel,
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders native discounts, overload selection, placement and maintenance in %s without hidden identities",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const f = fixture();
    let state = f.state;
    const views = [getPlayerView(state, "corp")];
    const count = state.eventLog.length;
    state = apply(state, advance(state, f.agenda));
    state = apply(state, overload(state, f.source));
    const open = state;
    state = place(state, f.agenda);
    state = apply(
      state,
      offered(
        state,
        "corp",
        (a) => a.type === "repair_card" && a.source === f.source,
      ),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(state, side).publicEvents.slice(count);
      expect(events).toHaveLength(4);
      const items = events.map((event) =>
        formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        }),
      );
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={presentations}
            displayMode="text-card"
            detailMode="simple"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(html).toContain(
        renderToStaticMarkup(<>{presentations[721]!.title}</>),
      );
      expect(html).toContain("2");
      expect(html).toMatch(/Remote 2|À distance 2|Außenfort 2/);
      expect(html).not.toContain(
        renderToStaticMarkup(<>{presentations[432]!.title}</>),
      );
      expect(html).not.toMatch(
        /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
      );
      expect(items[0]!.title).toContain(presentations[721]!.title);
      expect(items[0]!.title).toContain("0");
      expect(items[1]!.title).toContain(presentations[721]!.title);
      expect(items[2]!.title).toContain(presentations[721]!.title);
      expect(items[2]!.title).toMatch(/Remote 2|À distance 2|Außenfort 2/);
      expect(items[3]!.title).toContain(presentations[721]!.title);
    }
    const action = overload(f.state, f.source);
    const label = boardCardActionLabel(
      views[0]!,
      action,
      presentations,
      locale,
    );
    expect(label).not.toContain(presentations[721]!.title);
    expect(label).toContain("2");
    expect(label).toMatch(/Überlasten|Overload|Surcharger/);
    expect(getPlayerView(open, "runner").pendingChoice).toBeUndefined();
    expect(getPlayerView(open, "corp").pendingChoice!.options).toHaveLength(2);
  },
);
it.each(["de", "en", "fr"] as const)(
  "distinguishes identical installed targets in native and numbered %s choices",
  (locale) => {
    const f = fixture();
    const installed = installNew(f.state, 432);
    let state = nextCorpTurn(installed.state);
    state = apply(state, overload(state, f.source));
    const native = getPlayerView(state, "corp");
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
    );
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const choice = view.pendingChoice!;
      expect(
        choicePromptPresentationLabel(choice, locale, catalog),
      ).not.toMatch(/Choose none|Passen|[[]missing/);
      const labels = choice.options
        .filter(
          (option) => option.metadata?.placements?.[0]?.definitionId === 432,
        )
        .map((option) =>
          choiceOptionPresentationLabel(choice, option, locale, catalog),
        );
      expect(labels).toHaveLength(2);
      expect(new Set(labels).size).toBe(2);
      for (const label of labels)
        expect(label).toMatch(/Außenfort|Remote|Serveur distant/);
    }
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
  },
);
