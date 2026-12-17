import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { mirrorsFixture } from "../../../tests/cards/house-of-mirrors/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Spiegelkabinett", "Schlüsselwörter, Subroutinen und Stärke", "Kein ICE-Profil übernommen"],
  ["en", en, "House of Mirrors", "keywords, subroutines, and strength", "No ICE profile was copied"],
  ["fr", fr, "House of Mirrors", "mots-clés, les sous-routines et la force", "aucun profil de glace copié"],
] as const)("names the actual paid profile and real decline on both sides in %s", (locale, messages, title, effectText, declineText) => {
  const f = mirrorsFixture(true);
  const quote = f.offered.pendingChoice?.options.find((o) => o.value === f.trace)!;
  const catalog = Object.fromEntries(listPublicCardViews().map((c) => [c.cardDefinitionId, c]));
  for (const [option, expected] of [[quote.id, effectText], ["decline", declineText]] as const) {
    const result = applyChoice(f.offered, "corp", option);
    const reason = option === "decline" ? "profile_copy_declined" : "profile_copy_resolved";
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(result, side).publicEvents.filter((e) => e.publicPayload.resolvedEffects?.some(
        (effect) => effect.reason === reason,
      ));
      expect(events).toHaveLength(1);
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={catalog}
            displayMode="text-card" detailMode="full" cardLanguage={locale === "de" ? "de" : "en"} onFocusCard={() => {}} />
        </IntlProvider>,
      );
      const html = markup.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(html).toContain(title);
      expect(html).toContain(expected);
      expect(html).not.toContain(f.hidden);
      if (option !== "decline") expect(markup).toContain(`data-credit-amount="${quote.metadata!.creditCost}"`);
    }
  }
});
