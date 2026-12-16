import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { enterShanghai, reachShanghaiPass, shanghaiRoll } from "../../../tests/cards/shanghai-loop/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "kehrt zum ersten ICE", "4 Credits", "hinter dem letzten ICE"],
  ["en", en, "returns to the first ice", "4 extra credits", "continues after the last ice"],
  ["fr", fr, "reprend à la première glace", "4 crédits", "continue après la dernière glace"],
] as const)("shows both public die outcomes and the surcharge in %s", (locale, messages, loop, price, miss) => {
  const hit = shanghaiRoll(1);
  const fail = shanghaiRoll(2);
  const restarted = reachShanghaiPass(enterShanghai(hit.state), 2);
  const passed = reachShanghaiPass(enterShanghai(fail.state), 2);
  const catalog = Object.fromEntries(listPublicCardViews().map((c) => [c.cardDefinitionId, c]));
  for (const side of ["corp", "runner"] as const) {
    for (const [actual, result] of [[restarted, loop], [passed, miss]] as const) {
      const events = getPlayerView(actual, side).publicEvents.filter((e) => e.publicPayload.resolvedEffects?.some(
        (effect) => effect.reason === "corp_fort_last_ice_loop",
      ));
      expect(events).toHaveLength(1);
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={catalog}
            displayMode="text-card" detailMode="full" cardLanguage={locale === "de" ? "de" : "en"} onFocusCard={() => {}} />
        </IntlProvider>,
      );
      const html = markup.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ").replace(/&amp;/gu, "&").replace(/&#x27;/gu, "'");
      expect(html).toContain(result);
      if (result === loop) {
        expect(markup).toContain(`aria-label="${price}"`);
        expect(markup).toContain('data-credit-amount="4"');
      } else {
        expect(markup).not.toContain('data-credit-amount="4"');
      }
      expect(html).not.toContain(hit.ice[1]);
    }
  }
});
