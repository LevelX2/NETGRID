import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ninjaEncounter, ninjaTrash } from "../../../tests/cards/ninja/fixture";
import { actionButtonLabel } from "./action-board/action-label";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "opfert", "Stärke", "Unsichtbarkeit"],
  ["en", en, "sacrifices", "strength", "Invisibility"],
  ["fr", fr, "sacrifie", "force", "Invisibilité"],
] as const)(
  "renders the numbered actual costs and exact trash in %s",
  (locale, messages, phrase, strength, costName) => {
    const f = ninjaEncounter({ alternative: 276 });
    let s = f.encounter;
    for (let i = 0; i < 2; i++)
      s = apply(
        s,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const offers = getPlayerView(s, "runner").legalActions.filter(
      (a) => a.payload?.runnerAbility === ninjaTrash,
    );
    expect(offers).toHaveLength(2);
    expect(offers.map((a) => actionButtonLabel(a, cards, locale))).toEqual(
      expect.arrayContaining([
        expect.stringContaining("(1/2)"),
        expect.stringContaining("(2/2)"),
      ]),
    );
    const selected = offers.find(
      (a) => a.costs[1]?.trashInstalledCardId === f.stealthSources[1],
    )!;
    const label = actionButtonLabel(selected, cards, locale);
    expect(label).toContain(cards[247]!.title);
    expect(label).toContain(cards[491]!.title);
    const englishCards = {
      247: { title: "Invisibility", displayTitle: "Invisibility" },
      491: { title: "Wall of Static", displayTitle: "Wall of Static" },
    };
    const mixed = actionButtonLabel(selected, englishCards, locale);
    expect(mixed).toContain("Invisibility");
    expect(mixed).toContain("Wall of Static");
    expect(selected.costs[0]?.credits).toBe(0);
    s = apply(s, "runner", (a) => a.actionId === selected.actionId);
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(s, side).publicEvents.slice(-1)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      for (const word of [
        phrase,
        strength,
        costName,
        cards[491]!.title,
        "Ninja",
      ])
        expect(html).toContain(word);
      expect(html).toMatch(
        /data-credit-amount="0"|0 (Credits|credits|crédits)/,
      );
    }
  },
);
