import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { lincCorpFixture } from "../../../tests/cards/linc-patchman/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "automatisch verhindert",
    "Schutz für diesen Zug übrig: 0",
    "verbleibender Schaden: 1",
  ],
  [
    "en",
    en,
    "automatically prevented 3",
    "Protection left this turn: 0",
    "damage remaining: 1",
  ],
  [
    "fr",
    fr,
    "évités automatiquement",
    "Protection restante ce tour : 0",
    "dégâts restants : 1",
  ],
] as const)(
  "shows real Linc prevention, the exhausted budget and the residual damage in %s",
  (locale, messages, prevented, allowance, residual) => {
    const f = lincCorpFixture();
    const after = apply(
      f.corp,
      "corp",
      (a) => a.type === "play_operation" && a.source === f.earth,
    );
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
    );
    for (const side of ["corp", "runner"] as const) {
      const publicView = getPlayerView(after, side);
      expect(publicView.publicEvents.at(-1)?.publicPayload).toMatchObject({
        automaticDamagePrevention: "1299:meat:3:0:1",
      });
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={publicView.publicEvents.slice(-1)}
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
      expect(html).toContain("Linc");
      expect(html).toContain(prevented);
      expect(html).toContain(allowance);
      expect(html).toContain(residual);
    }
  },
);
