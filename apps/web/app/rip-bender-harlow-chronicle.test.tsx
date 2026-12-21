import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  bender,
  benderEncounter,
} from "../../../tests/cards/bender-harlow/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "reports the public Trace-specific source and amount in %s without inventing a surcharge on a normal break",
  (locale, messages) => {
    const { encounter, breaker } = benderEncounter();
    const t = createTranslator({ locale, messages, namespace: "Chronicle" });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const [indexes, tax] of [
      ["0,3", 2],
      ["3", 0],
    ] as const) {
      const next = apply(
        encounter,
        "runner",
        (a) =>
          a.type === "break_subroutine" &&
          a.source === breaker &&
          a.subroutineIndexes?.join(",") === indexes,
      );
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(next, side).publicEvents.slice(-1);
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const markup = renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = markup
            .replace(/<[^>]+>/gu, " ")
            .replace(/\s+/gu, " ")
            .replace(/\s+([:.;])/gu, "$1");
          if (tax)
            expect(text).toContain(
              t("details.breakSelectiveSurcharge", {
                source: cards[bender]!.title,
                amount: tax,
              })
                .replace(/\s+([:.;])/gu, "$1")
                .replace(/ (?:credits?|crédits?)\b/giu, ""),
            );
          else expect(text).not.toContain(cards[bender]!.title);
        }
      }
    }
  },
);
