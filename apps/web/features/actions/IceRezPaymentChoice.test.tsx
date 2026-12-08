import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import type { VisibleChoiceRequest } from "../../lib/presented-player-view";
import { IceRezPaymentChoice } from "./IceRezPaymentChoice";
import { CardImagePreferenceContext } from "../cards/card-display-settings";

function markup(cash: number, locale: "de" | "en" = "de") {
  const sources: NonNullable<
    VisibleChoiceRequest["corpIceRezPayment"]
  >["sources"] = [
    {
      sourceCardInstanceId: "agenda",
      sourceDefinitionId: 656,
      available: 2,
      onEmpty: "retain" as const,
      availability: "corp_scored" as const,
      automaticAmount: 2,
    },
    {
      sourceCardInstanceId: "node",
      sourceDefinitionId: 657,
      available: 2,
      onEmpty: "trash_source" as const,
      availability: "corp_rezzed_root" as const,
    },
  ];
  const choice: VisibleChoiceRequest = {
    choiceId: 2,
    side: "corp",
    source: "corp.ice_rez_payment",
    prompt: "",
    kind: "select_option",
    minSelections: 0,
    maxSelections: 1,
    stateVersion: 1,
    visibility: "private_to_side",
    corpIceRezPayment: {
      schemaVersion: "corp-ice-rez-payment-v1",
      actionId: "rez",
      originActionId: "rez",
      stateVersion: 1,
      targetCardInstanceId: "ice",
      targetDefinitionId: 1,
      serverId: "hq",
      creditCost: 3,
      regularCreditsAvailable: cash,
      sources,
    },
    options: sources
      .filter((s) => s.automaticAmount === undefined)
      .map((source, i) => ({
        id: i + 1,
        label: "Reserve Substation",
        metadata: { corpIceRezPaymentSource: source },
      })),
  };
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      timeZone="Europe/Berlin"
      messages={locale === "de" ? de : en}
    >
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
    </IntlProvider>,
  );
}
it("shows the compulsory contribution and offers only the optional remainder", () => {
  const html = markup(1);
  expect(html.match(/type="number"/g)).toHaveLength(1);
  expect(html.match(/value="0"/g)).toHaveLength(1);
  expect(html).toContain("Verpflichtender Reservebeitrag: 2");
  expect(html).toContain("Reserve Substation");
  expect(html).not.toContain("Reservestation");
  expect(html).toContain("Normaler Creditpool: 1 von 1");
  expect(html).not.toContain('type="submit" disabled=""');
});
it("requires sufficient chosen funding before confirming and uses English labels", () => {
  expect(markup(0)).toContain('type="submit" disabled=""');
  expect(markup(0)).toContain("mindestens 1 Credit aus Vorräten");
  expect(markup(0)).not.toContain("freiwillig");
  expect(markup(1)).toContain("freiwillig");
  expect(markup(0, "en")).toContain("at least 1 credit from reserves");
  expect(markup(1, "en")).toContain("Normal credit pool: 1 of 1");
  expect(markup(1, "en")).toContain("Compulsory reserve contribution: 2");
  expect(markup(1, "en")).toContain("Reservestation");
  expect(markup(1, "en")).not.toContain("Reserve Substation");
});
