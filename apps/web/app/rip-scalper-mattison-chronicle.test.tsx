import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { mattisonChooseAccess, reachMattisonAccess, scalperFixture } from "../../../tests/cards/fort-trash-protection/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "1 entwickelte Karte", "bis zum Ende dieses Runs"],
  ["en", en, "1 advanced card", "until the end of this run"],
  ["fr", fr, "1 carte avancée", "la fin de ce piratage"],
] as const)("shows the returned count and lasting protection in %s without identifying the returned card", (locale, messages, count, ends) => {
  const f = scalperFixture();
  const after = apply(mattisonChooseAccess(reachMattisonAccess(f.state), f.source), "runner", (a) => a.type === "trash_accessed_card");
  const catalog = Object.fromEntries(listPublicCardViews().map((c) => [c.cardDefinitionId, c]));
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(after, side).publicEvents.filter((e) => e.publicPayload.resolvedEffects?.some(
      (effect) => effect.reason === "corp_fort_trash_protection_source_trashed",
    ));
    expect(events).toHaveLength(1);
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages} timeZone="UTC">
        <ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={catalog}
          displayMode="text-card" detailMode="full" cardLanguage={locale === "de" ? "de" : "en"} onFocusCard={() => {}} />
      </IntlProvider>,
    ).replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
    expect(html).toContain("Scalper Mattison");
    expect(html).toContain(count);
    expect(html).toContain(ends);
    expect(html).not.toContain(f.advanced);
    expect(html).not.toContain("Theorem Proof");
  }
});
