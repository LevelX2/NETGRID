import { markupText } from "../../test-utils/markup";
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
    const label = actionButtonLabel(action, presentations, locale);
    expect(label).toContain(
      { de: "Fest verdrahtet", en: "Hardwired Customization", fr: testCardTitle(1050, "fr") }[locale],
    );
    expect(label).toContain(
      { de: "Pflicht-Run", en: "required run", fr: "piratage obligatoire" }[locale],
    );
    expect(label).toContain(locale === "fr" ? "QG" : "HQ");
    const after = apply(f.state, action);
    expect(after.runnerTurnFlags?.runOnlyActionUsedSourceIdsThisTurn).toContain(f.source);
    const events = getPlayerView(after, side).publicEvents;
    expect(events.at(-1)?.publicPayload).toMatchObject({
      mandatoryRunOnlyAction: true,
      mandatoryRunSourceDefinitionId: hardwired,
    });
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={[events.at(-1)!]}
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
      {
        de: "Pflichtaktion von ",
        en: "Used the required run action from ",
        fr: "Action de piratage obligatoire de ",
      }[locale],
    );
    expect(markupText(html)).toContain(
      locale === "de" ? "Fest verdrahtet" : "Hardwired Customization",
    );
  },
);
