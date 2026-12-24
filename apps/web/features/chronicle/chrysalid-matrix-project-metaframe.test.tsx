import { markupText } from "../../test-utils/markup";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  endWith,
  metaframeFixture,
  pay,
  score,
  strength,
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
    expect(started.corp.credits).toBe(selected.corp.credits - 2);
    expect(strength(started, f.ice[0])).toBe(strength(selected, f.ice[0]) + 1);
    expect(strength(started, f.ice[1])).toBe(strength(selected, f.ice[1]) + 1);
    expect(strength(started, f.ice[2])).toBe(strength(selected, f.ice[2]));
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
    expect(markupText(html)).toContain(
      locale === "de" ? "Projekt Metaframe" : "Project Metaframe",
    );
    expect(markupText(html)).toContain(
      {
        de: "im nächsten Runnerzug",
        en: "on the next Runner turn",
        fr: "au prochain tour du Runner",
      }[locale],
    );
  },
);
