import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  choose,
  offer,
  jukeboxFixture,
  nextRunnerTurn,
  pile,
} from "../../../../tests/chrysalid-matrix/tenebrum-jukebox/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1052: {
    title: "TENEBRUM™ Jukebox",
    type: "hardware",
    localizations: { de: { title: "TENEBRUM™ Musikbox", rulesText: "" } },
  },
  273: {
    title: "Shield",
    type: "program",
    localizations: { de: { title: "Schutzschild", rulesText: "" } },
  },
  257: {
    title: "Newsgroup Filter",
    type: "program",
    localizations: { de: { title: "Newsgroup-Filter", rulesText: "" } },
  },
};

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows install, paid rotation, and upkeep to $side in $locale",
  ({ locale, side }) => {
    const f = jukeboxFixture();
    const before = pile(f.state, f.host, f.filter, f.shield);
    const paid = apply(
      before,
      offer(
        before,
        "runner",
        (a) => a.source === f.host && a.type === "activated_card_ability",
      ),
    );
    const start = nextRunnerTurn(paid);
    const after = choose(start, "rotate");
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={getPlayerView(after, side).publicEvents}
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
    expect(html).toContain(
      {
        de: "wurde oben installiert",
        en: "was installed on top",
        fr: "est installé au-dessus",
      }[locale],
    );
    expect(html).toContain('data-credit-amount="1"');
    const effects = getPlayerView(after, side).publicEvents.flatMap(
      (e) => e.publicPayload.resolvedEffects ?? [],
    );
    expect(effects).toContainEqual(
      expect.objectContaining({
        reason: "ordered_program_paid_rotation",
        paidCredits: 1,
        cardDefinitionId: 257,
      }),
    );
    expect(html).toContain(
      {
        de: "rotiert ohne Zahlung",
        en: "to the bottom without paying",
        fr: "en dessous sans paiement",
      }[locale],
    );
  },
);
