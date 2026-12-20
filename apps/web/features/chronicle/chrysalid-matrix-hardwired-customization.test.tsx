import { testCardTitle } from "../../../../tests/fixtures/card-title";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  hardwired,
  hardwiredFixture,
  offer,
} from "../../../../tests/chrysalid-matrix/hardwired-customization/fixture";
import { actionButtonLabel } from "../../app/action-board/action-label";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  [hardwired]: {
    title: "Hardwired Customization",
    type: "hardware",
    localizations: { de: { title: "Fest verdrahtet", rulesText: "" } },
  },
};
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the required run source and binding for $side in $locale",
  ({ locale, side }) => {
    const f = hardwiredFixture();
    const action = offer(
      f.state,
      "runner",
      (a) =>
        a.payload?.mandatoryRunOnlyAction === true &&
        a.payload?.serverId === "hq",
    );
    expect(actionButtonLabel(action, presentations, locale)).toBe(
      {
        de: "Fest verdrahtet: Pflicht-Run auf HQ",
        en: "Hardwired Customization: required run on HQ",
        fr: `${testCardTitle(1050, "fr")} : piratage obligatoire sur HQ`,
      }[locale],
    );
    const after = apply(f.state, action);
    const events = getPlayerView(after, side).publicEvents;
    expect(events.at(-1)?.publicPayload).toMatchObject({
      mandatoryRunOnlyAction: true,
      mandatoryRunSourceDefinitionId: hardwired,
    });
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
      {
        de: "Pflichtaktion von ",
        en: "Used the required run action from ",
        fr: "Action de piratage obligatoire de ",
      }[locale],
    );
    expect(html).toContain(
      locale === "de" ? "Fest verdrahtet" : "Hardwired Customization",
    );
  },
);
