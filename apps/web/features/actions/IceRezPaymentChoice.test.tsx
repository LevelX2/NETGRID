import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { apply } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { reserveFixture } from "../../../../tests/cards/rez-reserves/fixture";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { IceRezPaymentChoice } from "./IceRezPaymentChoice";
import { CardImagePreferenceContext } from "../cards/card-display-settings";

const rack = listPublicCardViews().find(
  (card) => card.cardDefinitionId === 657,
)!;
const presentations = { [rack.cardDefinitionId]: rack };

function payment(cash: number) {
  const { state, ice } = reserveFixture({
    iceTitle: "Tribunal",
    station: true,
    cash,
  });
  const pending = apply(
    state,
    "corp",
    (a) => a.type === "rez_ice" && a.source === ice,
  );
  const choice = buildMatchPlayerOffer(
    getPlayerView(pending, "corp"),
  ).pendingChoice!;
  expect(choice.presentationKey).toBe("corp_ice_rez_payment");
  expect(
    choice.options.map(
      (option) => option.metadata?.corpIceRezPaymentSource?.sourceDefinitionId,
    ),
  ).toEqual([rack.cardDefinitionId]);
  return choice;
}

function markup(
  choice: ReturnType<typeof payment>,
  locale: "de" | "en" = "de",
) {
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      timeZone="Europe/Berlin"
      messages={locale === "de" ? de : en}
    >
      <CatalogCardPresentationsProvider value={presentations}>
        <CardImagePreferenceContext.Provider
          value={{
            cardImageSourcePreference: "netgrid",
            cardLanguage: locale === "de" ? "en" : "de",
            showSetBadges: true,
          }}
        >
          <IceRezPaymentChoice
            choice={choice}
            disabled={false}
            onSubmit={() => undefined}
          />
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

it("shows the compulsory contribution and offers only the optional remainder", () => {
  const choice = payment(6);
  const html = markup(choice);
  expect(html.match(/type="number"/g)).toHaveLength(1);
  expect(html.match(/value="0"/g)).toHaveLength(1);
  expect(html).toContain('max="3"');
  expect(html).toContain("Verpflichtender Reservebeitrag: 5");
  expect(html).toContain("Normaler Creditpool: 6 von 6");
  expect(html).toContain("freiwillig");
  expect(html).not.toContain('type="submit" disabled=""');
  const english = markup(choice, "en");
  expect(english).toContain("Normal credit pool: 6 of 6");
  expect(english).toContain("Compulsory reserve contribution: 5");
});

it("requires sufficient chosen funding before confirming in either UI language", () => {
  const choice = payment(5);
  const german = markup(choice);
  expect(german).toContain('type="submit" disabled=""');
  expect(german).toContain("mindestens 1 Credit aus Vorräten");
  expect(german).not.toContain("freiwillig");
  const english = markup(choice, "en");
  expect(english).toContain("at least 1 credit from reserves");
  expect(english).toContain('type="submit" disabled=""');
});

it("uses the catalog title in the chosen card language independently of the UI", () => {
  const choice = payment(4);
  const germanTitle = rack.localizations!.de!.title!;
  expect(germanTitle).not.toBe(rack.title);
  const germanUI = markup(choice);
  expect(germanUI).toContain(rack.title);
  expect(germanUI).not.toContain(germanTitle);
  const englishUI = markup(choice, "en");
  expect(englishUI).toContain(germanTitle);
  expect(englishUI).not.toContain(rack.title);
});
