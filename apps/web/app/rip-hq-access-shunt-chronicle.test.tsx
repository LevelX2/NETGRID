import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { installShuntAfterHq, reachCentralBreach, shuntFixture } from "../../../tests/cards/central-access-shunt/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Karten aus dem HQ statt aus F&E", "installierte F&E-Upgrades"],
  ["en", en, "access cards from HQ instead of R&D", "installed R&D upgrades"],
  ["fr", fr, "accès aux cartes du QG plutôt qu’à celles de R&D", "extensions installées en R&D"],
] as const)("shows different pile and root destinations in both %s views", (locale, messages, pile, root) => {
  const f = shuntFixture(locale);
  const { installed } = installShuntAfterHq(f);
  const reached = reachCentralBreach(installed, "rd");
  const catalog = Object.fromEntries(listPublicCardViews().map((c) => [c.cardDefinitionId, c]));
  const hidden = reached.run!.breach!.queue.find((e) => e.zone === "hq")!.cardInstanceId;
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(reached, side);
    expect(view.run?.successfulServerId).toBe("rd");
    expect(view.run?.breach).toMatchObject({ serverId: "rd", pileServerId: "hq" });
    const events = view.publicEvents.filter((e) =>
      e.publicPayload.resolvedEffects?.some((effect) => effect.reason === "runner_central_pile_shunt"),
    );
    expect(events).toHaveLength(1);
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages} timeZone="UTC">
        <ChroniclePanel events={events} side={side} cardDetailsById={{}}
          cardPresentationsById={catalog} displayMode="text-card" detailMode="full"
          cardLanguage={locale === "de" ? "de" : "en"} onFocusCard={() => {}} />
      </IntlProvider>,
    ).replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ").replace(/&amp;/gu, "&").replace(/&#x27;/gu, "'");
    expect(html).toContain(pile);
    expect(html).toContain(root);
    expect(html).not.toContain(hidden);
  }
});
