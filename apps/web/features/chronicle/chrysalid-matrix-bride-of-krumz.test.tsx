import { accessibleCreditText, markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { ready } from "../../../../tests/chrysalid-matrix/bride-of-krumz/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1012: {
    title: "Bride of Krumz",
    type: "asset",
    localizations: { de: { title: "Krumz’ Braut", rulesText: "" } },
  },
};
const f = ready();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the real C012 Rez and one-bit award to $side in $locale",
  ({ locale, side }) => {
    expect(f.rezzed.cardInstances[f.bride]!.rezzed).toBe(true);
    expect(f.s.cardInstances[f.bride]!.counters?.bit ?? 0).toBe(0);
    expect(f.rezzed.cardInstances[f.bride]!.counters?.bit).toBe(1);
    expect(f.rezzed.corp.credits).toBe(f.s.corp.credits - 2);
    const events = getPlayerView(f.rezzed, side).publicEvents;
    const rez = events.find(
      (e) =>
        e.publicPayload.actionType === "rez_card" &&
        e.publicPayload.cardDefinitionId === 1012,
    );
    expect(
      rez?.publicPayload.resolvedEffects?.some(
        (e) =>
          e.kind === "add_hosted_credits" &&
          e.side === "corp" &&
          e.amount === 1,
      ),
    ).toBe(true);
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={[rez!]}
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
    const visible = markupText(html).replace(/\s+/gu, " ");
    expect(accessibleCreditText(html)).toMatch(/1 [Cc]r[eé]dit/u);
    expect(visible).toContain(
      locale === "de" ? "Krumz’ Braut" : "Bride of Krumz",
    );
    expect(visible).toContain(
      { de: "gerezzt", en: "Rezzed", fr: "Activation" }[locale],
    );
  },
);
