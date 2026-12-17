import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  camouflage,
  camouflageEncounter,
  camoBoost,
  camoPass,
} from "../../../tests/cards/camouflage/fixture";
import { actionButtonLabel } from "./action-board/action-label";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Tarncredits", "Stärke", "passiert", "Credit", "Credits"],
  ["en", en, "stealth credits", "strength", "passes", "credit", "credits"],
  ["fr", fr, "crédits furtifs", "force", "passe", "crédit", "crédits"],
] as const)(
  "shows both real strength boosts and the paid pass in %s to both players",
  (locale, messages, credits, strength, passWord, single, plural) => {
    const f = camouflageEncounter();
    const offer = (s: typeof f.encounter, kind: string) =>
      getPlayerView(s, "runner").legalActions.find(
        (a) => a.payload?.runnerAbility === kind,
      )!;
    let state = f.encounter;
    for (let i = 0; i < 2; i++) {
      const boost = offer(state, camoBoost);
      expect(
        actionButtonLabel(boost, undefined, locale).toLowerCase(),
      ).toContain(credits.toLowerCase());
      expect(boost.costs).toEqual([{ credits: 2 }]);
      state = apply(state, "runner", (a) => a.actionId === boost.actionId);
    }
    const pass = offer(state, camoPass);
    expect(actionButtonLabel(pass, undefined, locale).toLowerCase()).toContain(
      credits.toLowerCase(),
    );
    expect(pass.costs).toEqual([{ credits: 1 }]);
    state = apply(state, "runner", (a) => a.actionId === pass.actionId);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(state, side).publicEvents.slice(-3)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(html).toContain(cards[camouflage]!.title);
      expect(html).toContain(cards[491]!.title);
      expect(html).toContain(strength);
      expect(html).toContain(passWord);
      expect(html).toContain(locale === "fr" ? " furtifs." : credits);
      expect(html.toLowerCase()).toContain(
        `aria-label="1 ${single.toLowerCase()}"`,
      );
      expect(html.toLowerCase()).toContain(
        `aria-label="2 ${plural.toLowerCase()}"`,
      );
    }
  },
);
