import { spacedMarkupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  cashEsa,
  esaFixture,
  esaQuality,
  installEsa,
  nextEsaCorpTurn,
  rezEsa,
} from "../../../tests/cards/esa-quality/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Qualitätsmarker ausgeben",
    "Beim Rezzen",
    "Qualitätsmarker ausgegeben",
    "verbrauchten Qualitätsmarker ersetzt",
  ],
  [
    "en",
    en,
    "Spend a quality counter",
    "on rez",
    "quality counter for 1 unrestricted credit",
    "spent quality counter at the start",
  ],
  [
    "fr",
    fr,
    "Dépenser un pion Qualité",
    "placé lors du rez",
    "pion Qualité dépensé",
    "remplacé au début du tour de la Corpo",
  ],
] as const)(
  "shows setup, actual zero-click cashout and Corp-turn replacement in %s",
  (locale, messages, button, onRez, cashout, refill) => {
    const f = esaFixture();
    const installed = installEsa(f.state, f.id);
    const rezzed = rezEsa(installed, f.id);
    const paid = cashEsa(rezzed, f.id);
    const returned = nextEsaCorpTurn(paid);
    const quality = (state: typeof installed) => state.cardInstances[f.id]?.counters?.quality ?? 0;
    expect(quality(installed)).toBe(0);
    expect(quality(rezzed)).toBe(1);
    expect(quality(paid)).toBe(0);
    expect(paid.corp.credits).toBe(rezzed.corp.credits + 1);
    expect(paid.corp.clicks).toBe(rezzed.corp.clicks);
    expect(quality(returned)).toBe(1);
    expect(getPlayerView(paid, "corp").legalActions.some(a =>
      a.source === f.id && a.payload?.cardImplementationSourceCounterType === "quality"
    )).toBe(false);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const ready = getPlayerView(rezzed, "corp");
    for (const list of [
      ready.legalActions,
      buildMatchPlayerOffer(ready).legalActions,
    ] as const) {
      const action = list.find(
        (a) => a.payload?.cardImplementationSourceCounterType === "quality",
      )!;
      expect(action.costs.reduce((sum,cost) => sum + (cost.credits ?? 0) + (cost.clicks ?? 0), 0)).toBe(0);
      expect(actionButtonLabel(action, cards, locale)).toContain(button);
    }
    const nameless = getPlayerView(installed, "runner")
      .servers.flatMap((s) => s.root)
      .find((c) => c.instanceId === f.id);
    expect(nameless?.definitionId).toBeUndefined();
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(returned, side);
      const display = view.servers
        .flatMap((s) => s.root)
        .find((c) => c.definitionId === esaQuality)?.counterDisplays;
      expect(display).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ counterType: "quality", amount: 1 }),
        ]),
      );
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={view.publicEvents.filter(
              (e) =>
                e.publicPayload.counterType === "quality" ||
                e.publicPayload.resolvedEffects?.some(
                  (effect) => effect.counterType === "quality",
                ),
            )}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const displayText = spacedMarkupText(html);
      expect(displayText).toContain(
        cards[esaQuality]!.localizations![locale === "de" ? "de" : "en"].title,
      );
      expect(displayText).toContain(onRez);
      expect(displayText).toContain(cashout);
      expect(displayText).toContain(refill);
      expect(html).not.toContain(f.second);
    }
  },
);
