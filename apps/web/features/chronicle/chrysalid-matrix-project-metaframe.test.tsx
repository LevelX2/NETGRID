import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  endWith,
  metaframeFixture,
  pay,
  score,
} from "../../../../tests/chrysalid-matrix/project-metaframe/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1001: {
    title: "Project Metaframe",
    type: "agenda",
    localizations: { de: { title: "Projekt Metaframe", rulesText: "" } },
  },
};
const f = metaframeFixture();
const selected = score(f.s, f.agenda, "hq");
const started = endWith(selected, pay(selected, f.agenda));

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the C001 Fort price and bounded strength duration to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(started, side).publicEvents;
    const receipt = events.find(
      (e) => e.publicPayload.paidFortIceStrengthResolved === true,
    );
    expect(receipt?.publicPayload.paidFortIceStrengthSourceDefinitionId).toBe(
      1001,
    );
    expect(receipt?.publicPayload.paidFortIceStrengthCost).toBe(2);
    expect(receipt?.publicPayload.paidFortIceStrengthServerId).toBe("hq");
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
    expect(html).toContain(
      locale === "de" ? "Projekt Metaframe" : "Project Metaframe",
    );
    expect(html).toContain(
      {
        de: "im nächsten Runnerzug",
        en: "on the next Runner turn",
        fr: "au prochain tour du Runner",
      }[locale],
    );
  },
);
