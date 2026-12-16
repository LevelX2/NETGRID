import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  rezPosition,
  think,
} from "../../../tests/cards/think-outside-the-box/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Rezrabatt", "gleichnamiges ICE"],
  ["en", en, "Rez discount", "same name"],
  ["fr", fr, "Réduction du coût", "même nom"],
] as const)(
  "explains both the applied discount and the actual public no-discount event in %s",
  (locale, messages, applied, blocked) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const copyRezzed of [false, true]) {
      const f = rezPosition({ copyRezzed, credits: 3 });
      const after = apply(
        f.approach,
        "corp",
        (a) => a.type === "rez_ice" && a.source === f.ice,
      );
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(after, side);
        const events = view.publicEvents.slice(-1);
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale === "de" ? "de" : "en"}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        )
          .replace(/<[^>]+>/gu, " ")
          .replace(/\s+/gu, " ");
        expect(html).toContain(cards[think]!.title);
        expect(html).toContain(copyRezzed ? blocked : applied);
        if (copyRezzed) {
          expect(events[0]?.publicPayload.rezCostReductionAmount).not.toBe(1);
          expect(after.corp.credits).toBe(0);
        } else {
          expect(events[0]?.publicPayload.rezCostReductionAmount).toBe(1);
          expect(after.corp.credits).toBe(1);
        }
      }
    }
  },
);
