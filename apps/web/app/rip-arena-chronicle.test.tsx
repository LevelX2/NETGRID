import { spacedMarkupText } from "../test-utils/markup";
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
    const approached = approachArena(f.state);
    expect(f.state.cardInstances[f.top]?.faceup).toBe(false);
    const after = enterArena(approached);
    expect(after.cardInstances[f.top]?.faceup).toBe(true);
    expect(after.cardInstances[f.secret]?.faceup).toBe(false);
    expect(after.corp.credits).toBe(f.state.corp.credits);
    expect(after.run?.encounteredIceId).toBe(mode === "ice" ? f.top : f.source);
    if (mode === "ice") expect(after.corp.servers.find(s => s.id === "r1")?.ice[1]).toBe(f.top);
    else expect(after.corp.rd[0]).toBe(f.top);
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
      );
      const visible = spacedMarkupText(html);
      expect(visible).toContain(locale === "fr" ? "Arène" : "Arena");
      expect(visible).toContain(expected);
      expect(html).not.toContain(f.secret);
      expect(html).not.toContain("Shanghai");
      expect(html).not.toMatch(/\/api\/card-images\/1309(?:[?"'/]|$)/u);
      expect(JSON.stringify(events)).not.toContain(f.secret);
    }
  }
});
