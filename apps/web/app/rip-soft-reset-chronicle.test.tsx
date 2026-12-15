import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  cloak,
  softReset,
  softResetFixture,
} from "../../../tests/cards/soft-reset/fixture";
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
  "shows public source and replenished stock in %s without claiming untouched stocks",
  (locale, messages) => {
    const f = softResetFixture();
    const next = apply(f.state, "runner", (a) => a.source === f.resetSource);
    const t = createTranslator({ locale, messages, namespace: "Chronicle" });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(next, side).publicEvents.slice(-1);
      expect(
        events[0]?.publicPayload.resolvedEffects?.filter(
          (e) => e.sourceDefinitionId === softReset,
        ),
      ).toHaveLength(3);
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage={locale === "de" ? "de" : "en"}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const plain = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
        expect(plain).toContain(cards[softReset]!.title);
        expect(plain).toContain(cards[cloak]!.title);
        expect(plain).not.toContain(cards[260]!.title);
        expect(plain).not.toContain(t("details.counterUnknown"));
      }
    }
  },
);
