import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { riflePass, rifleRoll } from "../../../tests/cards/rifle/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Gewehr", "würfelt 4 und passiert", "1 Hirnschaden droht"],
  ["en", en, "Rifle", "rolls 4 and passes", "1 brain damage is imminent"],
  ["fr", fr, "Rifle", "obtient 4 et franchit", "1 dégât cérébral est imminent"],
] as const)("renders the actual Rifle outcome, payment and Stealth drain in %s for both sides", (locale, messages, title, hit, miss) => {
  const catalog = Object.fromEntries(listPublicCardViews().map((c) => [c.cardDefinitionId, c]));
  for (const [die, text] of [[4, hit], [5, miss]] as const) {
    const f = rifleRoll(die);
    const next = apply(f.encounter, "runner", (a) => a.payload?.runnerAbility === riflePass);
    for (const side of ["corp", "runner"] as const) {
      const e = getPlayerView(next, side).publicEvents.filter((event) => event.publicPayload.resolvedEffects?.some(
        (effect) => effect.reason === (die === 4 ? "rifle_die_pass" : "rifle_die_backfire"),
      ));
      expect(e).toHaveLength(1);
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel events={e} side={side} cardDetailsById={{}} cardPresentationsById={catalog}
            displayMode="text-card" detailMode="full" cardLanguage={locale === "de" ? "de" : "en"} onFocusCard={() => {}} />
        </IntlProvider>,
      );
      const html = markup.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(html).toContain(title);
      expect(html).toContain(text);
      expect(markup).toContain('data-credit-amount="2"');
      expect(markup).toContain('data-credit-amount="7"');
    }
  }
});
