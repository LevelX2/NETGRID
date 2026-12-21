import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { approachArena, arenaFixture, enterArena } from "../../../tests/cards/arena/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "kostenlos gerezzt an Stelle 2", "bleibt offen oben auf"],
  ["en", en, "rezzed at no cost in slot 2", "stays face up on top"],
  ["fr", fr, "activée sans frais en position 2", "reste face visible au sommet"],
] as const)("shows the exact public reveal and replacement in %s without the next R&D card", (locale, messages, swap, up) => {
  const catalog = Object.fromEntries(listPublicCardViews().map((c) => [c.cardDefinitionId, c]));
  for (const [mode, expected] of [["ice", swap], ["other", up]] as const) {
    const f = arenaFixture(mode);
    const after = enterArena(approachArena(f.state));
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(after, side).publicEvents.filter((e) => e.publicPayload.resolvedEffects?.some(
        (effect) => effect.reason === "corp_encounter_rd_exchange",
      ));
      expect(events).toHaveLength(1);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={catalog}
            displayMode="text-card" detailMode="full" cardLanguage={locale} onFocusCard={() => {}} />
        </IntlProvider>,
      ).replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(html).toContain(locale === "fr" ? "Arène" : "Arena");
      expect(html).toContain(expected);
      expect(html).not.toContain(f.secret);
      expect(html).not.toContain("Shanghai");
    }
  }
});
