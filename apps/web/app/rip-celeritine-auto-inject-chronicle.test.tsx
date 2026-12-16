import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  basicInjectionRun,
  celeritineAutoInjectFixture,
} from "../../../tests/cards/celeritine-auto-inject/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Celeritine™-Autoinjektor",
    "Run 2",
    "Vorschuss",
    "3 von 3 fälligen Credits zurückgezahlt",
    "1 nicht verhinderbarer Fleischschaden",
  ],
  [
    "en",
    en,
    "Celeritine™ Auto-Inject",
    "run 2",
    "advanced",
    "repaid 3 of 3 due",
    "1 unpreventable meat damage",
  ],
  [
    "fr",
    fr,
    "Celeritine™ Auto-Inject",
    "piratage 2",
    "avancés",
    "3 remboursés sur les 3 dus",
    "1 dégât(s) physique(s) impossible(s) à prévenir",
  ],
] as const)(
  "shows the distinct start and second-run repayment receipts in %s",
  (locale, messages, title, runTwo, advance, paid, damage) => {
    const f = celeritineAutoInjectFixture({
      credits: 0,
      tags: 2,
      installedCopies: 1,
    });
    const once = applyChoice(basicInjectionRun(f.state), "runner", "end");
    const second = basicInjectionRun(once);
    const runner = getPlayerView(second, "runner");
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const options of [
      runner.pendingChoice!,
      buildMatchPlayerOffer(runner).pendingChoice!,
    ]) {
      expect(options.options.map((o) => o.value)).toEqual(["pay", "end"]);
      expect(
        options.options
          .map((o) =>
            choiceOptionPresentationLabel(options, o, locale, catalog),
          )
          .every(Boolean),
      ).toBe(true);
    }
    const ended = applyChoice(second, "runner", "end");
    for (const side of ["runner", "corp"] as const) {
      const view = getPlayerView(ended, side);
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={view.publicEvents.slice(-4)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={catalog}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const shown = markup.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(shown).toContain(title);
      expect(shown).toContain(runTwo);
      expect(shown).toContain(advance);
      expect(shown).toContain(paid);
      expect(shown).toContain(damage);
    }
  },
);
