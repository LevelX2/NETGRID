import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import type { VisibleChoiceRequest } from "../../lib/presented-player-view";
import { IceRezPaymentChoice } from "./IceRezPaymentChoice";

function markup(cash: number, locale: "de" | "en" = "de") {
  const sources = [
    {
      sourceCardInstanceId: "agenda",
      sourceDefinitionId: 656,
      available: 5,
      onEmpty: "retain" as const,
    },
    {
      sourceCardInstanceId: "node",
      sourceDefinitionId: 657,
      available: 2,
      onEmpty: "trash_source" as const,
    },
  ];
  const choice: VisibleChoiceRequest = {
    choiceId: 2,
    side: "corp",
    source: "corp.ice_rez_payment",
    prompt: "",
    kind: "select_option",
    minSelections: 0,
    maxSelections: 2,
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
    options: sources.map((source, i) => ({
      id: i + 1,
      label: i === 0 ? "Startup Reserve" : "Reserve Substation",
      metadata: { corpIceRezPaymentSource: source },
    })),
  };
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      timeZone="Europe/Berlin"
      messages={locale === "de" ? de : en}
    >
      <IceRezPaymentChoice
        choice={choice}
        disabled={false}
        onSubmit={() => undefined}
      />
    </IntlProvider>,
  );
}
it("offers one bounded amount per source, starting at voluntary zero", () => {
  const html = markup(3);
  expect(html.match(/type="number"/g)).toHaveLength(2);
  expect(html.match(/value="0"/g)).toHaveLength(2);
  expect(html).toContain("Normaler Creditpool: 3 von 3");
  expect(html).not.toContain('type="submit" disabled=""');
});
it("requires sufficient chosen funding before confirming and uses English labels", () => {
  expect(markup(0)).toContain('type="submit" disabled=""');
  expect(markup(3, "en")).toContain("Normal credit pool: 3 of 3");
});
