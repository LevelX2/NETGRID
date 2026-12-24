import { accessibleCreditText } from "../../test-utils/markup";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  encounter,
  breakOffers,
} from "../../../../tests/chrysalid-matrix/infinity-jest/fixture";
import { apply } from "../../../../tests/chrysalid-matrix/lobe-yank/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1040: {
    title: "Infinity Jest",
    type: "program",
    localizations: { de: { title: "Unendlicher Spaß", rulesText: "" } },
  },
  151: { title: "Redecorator", type: "program" },
  492: { title: "Zombie", type: "ice" },
};
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows source, target and actual one-use price to $side in $locale",
  ({ locale, side }) => {
    const f = encounter(1, 3, true);
    const two = breakOffers(f.current, f.breaker).find(
      (a) => a.subroutineIndexes?.length === 2,
    )!;
    const after = apply(f.current, two);
    expect(after.runner.credits).toBe(f.current.runner.credits - 3);
    const events = getPlayerView(after, side).publicEvents;
    const receipt = events.find(
      (e) => e.publicPayload.breakAbilityUseAdditionalCost === 2,
    );
    expect(receipt?.publicPayload.breakAbilityUseCostSourceDefinitionIds).toBe(
      "1040",
    );
    expect(receipt?.publicPayload.targetIceDefinitionId).toBe(492);
    expect(receipt?.publicPayload.breakSubroutineTotalCost).toBe(3);
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={[receipt!]}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={presentations}
          cardLanguage={locale === "de" ? "de" : "en"}
          displayMode="text-card"
          detailMode="simple"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
    const line = accessibleCreditText(html).replace(/\s+/gu, " ");
    expect(line).toContain("Zombie");
    const title = locale === "de" ? "Unendlicher Spaß" : "Infinity Jest";
    const payment = {
      de: "2 zusätzliche Credits",
      en: "2 extra credits",
      fr: "2 crédits",
    }[locale];
    expect(line).toContain(title);
    expect(line).toContain(payment);
    expect(line).toMatch(/\b3 (?:Credits?|credits?|crédits?)\b/u);
  },
);
