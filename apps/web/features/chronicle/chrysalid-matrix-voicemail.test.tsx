import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  choose,
  enter,
  proceed,
  voicemail,
} from "../../../../tests/chrysalid-matrix/voicemail/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1024: {
    title: "Voicemail",
    type: "ice",
    localizations: { de: { title: "Sprachbox", rulesText: "" } },
  },
};
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows both choices, the actual paid credit, and the random fort to $side in $locale",
  ({ locale, side }) => {
    const f = voicemail();
    const moved = choose(choose(proceed(enter(f.s, f.ice)), "pay"), "redirect");
    const events = getPlayerView(moved, side).publicEvents;
    expect(
      events.some(
        (e) =>
          e.publicPayload.randomFortRedirected === true &&
          e.publicPayload.selectedServerId === moved.run?.attackedServerId,
      ),
    ).toBe(true);
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={events}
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
    expect(html).toContain(locale === "de" ? "Sprachbox" : "Voicemail");
    expect(
      events.some(
        (e) =>
          e.publicPayload.randomFortRunnerChoiceOpened === true &&
          e.publicPayload.paidCredits === 1,
      ),
    ).toBe(true);
    expect(html).toContain('data-credit-amount="1"');
    expect(html).toContain(
      {
        de: "Der Runner muss den Run abbrechen oder sich zufällig umleiten lassen",
        en: "The Runner chooses between jacking out",
        fr: "Le Runner choisit entre se déconnecter",
      }[locale],
    );
    expect(html).toContain(
      {
        de: "leitet den Run zufällig",
        en: "randomly redirects the run",
        fr: "redirige aléatoirement le piratage",
      }[locale],
    );
  },
);
