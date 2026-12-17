import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { roberto, robertoIncomeAndTrashFixture } from "../../../tests/cards/roberto-obvious-hacker/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Roberto, unübersehbarer Hacker"],
  ["en", en, "Roberto, Obvious Hacker"],
  ["fr", fr, "Roberto, Obvious Hacker"],
] as const)("projects the paid removal and the remaining copy's income to both sides in %s", (locale, messages, title) => {
  const f = robertoIncomeAndTrashFixture();
  const catalog = Object.fromEntries(listPublicCardViews().map((c) => [c.cardDefinitionId, c]));
  for (const side of ["corp", "runner"] as const) {
    const gain = getPlayerView(f.next, side).publicEvents.filter((e) => e.publicPayload.resolvedEffects?.some(
      (effect) => effect.kind === "gain_credits" && effect.sourceDefinitionId === roberto,
    ));
    const trash = getPlayerView(f.removed, side).publicEvents.slice(-1);
    expect(gain).toHaveLength(1);
    for (const [events, paid] of [[trash, 2], [gain, 1]] as const) {
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={catalog}
            displayMode="text-card" detailMode="full" cardLanguage={locale === "de" ? "de" : "en"} onFocusCard={() => {}} />
        </IntlProvider>,
      );
      const html = markup.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      expect(html).toContain(title);
      expect(markup).toContain(`data-credit-amount="${paid}"`);
    }
  }
});
