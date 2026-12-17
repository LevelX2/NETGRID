import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { insideInformationFixture, preventSubroutine } from "../../../tests/cards/inside-information/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Interna", "ohne sie zu brechen"],
  ["en", en, "Inside Information", "without breaking it"],
  ["fr", fr, "Inside Information", "sans la briser"],
] as const)("shows prevention distinct from break on both sides in %s", (locale, messages, title, expected) => {
  const f = insideInformationFixture({ copies: 2 });
  const used = apply(f.encountered, "runner", (a) => a.source === f.resource && a.payload?.runnerAbility === preventSubroutine);
  const catalog = Object.fromEntries(listPublicCardViews().map((c) => [c.cardDefinitionId, c]));
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(used, side).publicEvents.filter((e) => e.publicPayload.resolvedEffects?.some(
      (effect) => effect.kind === "prevent_ice_subroutine",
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
    expect(markup).toContain('data-credit-amount="2"');
    expect(markup).not.toContain(f.resources[1]!);
  }
});
