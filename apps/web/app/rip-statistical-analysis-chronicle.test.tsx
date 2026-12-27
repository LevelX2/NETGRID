import { spacedMarkupText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  statisticalAnalysis,
  statisticalFixture,
} from "../../../tests/cards/statistical-analysis/fixture";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { cardChoiceUsesOrderedSelection } from "./action-board/card-choice";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "gewählter Reihenfolge"],
  ["en", en, "chosen order"],
  ["fr", fr, "ordre choisi"],
] as const)(
  "orders the private menu and shows only public draw and placement counts in %s",
  (locale, messages, order) => {
    const f = statisticalFixture();
    const s = apply(
      f.state,
      "corp",
      (a) => a.source === f.analysis && a.type === "play_operation",
    );
    const view = getPlayerView(s, "corp");
    expect(cardChoiceUsesOrderedSelection(view.pendingChoice!)).toBe(true);
    expect(view.pendingChoice?.deckTopOrderPresentation?.deck).toBe("rd");
    expect(s.corp.hq).toEqual(expect.arrayContaining(f.top.slice(0, 3)));
    expect(s.corp.rd.length).toBe(f.state.corp.rd.length - 3);
    expect(getPlayerView(s, "runner").pendingChoice).toBeUndefined();
    const chosen = [f.two, f.one];
    const finished = applyChoices(
      s,
      "corp",
      chosen.map(
        (id) => view.pendingChoice!.options.find((o) => o.value === id)!.id,
      ),
    );
    expect(finished.corp.rd.slice(0, 3)).toEqual([...chosen, f.top[3]]);
    expect(finished.corp.hq.length).toBe(s.corp.hq.length - 2);
    expect(finished.randomCounter).toBe(s.randomCounter);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(finished, side).publicEvents.slice(-2);
      expect(events.map((e) => e.publicPayload)).toMatchObject([
        {
          sourceDefinitionId: statisticalAnalysis,
          orderedHqOnRdStatus: "offered",
          orderedHqOnRdDrawnCount: 3,
        },
        {
          sourceDefinitionId: statisticalAnalysis,
          orderedHqOnRdStatus: "placed",
          orderedHqOnRdCount: 2,
        },
      ]);
      for (const id of chosen) expect(JSON.stringify(events)).not.toContain(id);
      const render = (sequence: typeof events) => spacedMarkupText(renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={sequence}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      ));
      const plain = render(events);
      expect(plain).toContain(cards[statisticalAnalysis]!.title);
      expect(plain).toContain(order);
      const question = translate("orderedHqOnRdOffered", {
        source: cards[statisticalAnalysis]!.title, draw: translate("compactDraw", { amount: 3 }) + ". ", count: 2,
      });
      expect(render(events.slice(0, 1))).toContain(question);
      expect(plain).not.toContain(question);
      expect(plain).toContain(translate("compactDraw", { amount: 3 }));
      expect(plain).toContain(
        translate("orderedHqOnRdPlaced", { source: "", count: 2 }).replace(
          /^\s*:\s*/u,
          "",
        ),
      );
      expect(plain).not.toContain(cards[1140]!.title);
    }
  },
);
