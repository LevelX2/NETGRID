import { getPlayerView } from "../../../../packages/engine/src/index";
import { rezzing, swapped } from "../../../../tests/chrysalid-matrix/top-down/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1032: {
    title: "Top-Down Micromanagement",
    type: "operation",
    localizations: { de: { title: "Mikromanagement von oben", rulesText: "" } },
  },
  449: {
    title: "Data Wall",
    type: "ice",
    localizations: { de: { title: "Datenwall", rulesText: "" } },
  },
  435: {
    title: "Banpei",
    type: "ice",
    localizations: { de: { title: "Banpei", rulesText: "" } },
  },
};
const f = swapped();
const paid = rezzing(f.after, f.a);
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the real CM-C032 exchange and only the later paid rez to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(paid, side).publicEvents;
    const receipt = events.find(
      (e) => e.publicPayload.installedIceSwapSourceDefinitionId === 1032,
    );
    expect(
      receipt?.publicPayload.installedIceSwapFirstDefinitionId,
    ).toBeUndefined();
    expect(
      receipt?.publicPayload.installedIceSwapSecondDefinitionId,
    ).toBeUndefined();
    expect(
      events.some(
        (e) => e.publicPayload.installedIceSwapRezDefinitionId === 449,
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
    expect(html).toContain(
      locale === "de" ? "Mikromanagement von oben" : "Top-Down Micromanagement",
    );
    expect(html).not.toContain("Banpei");
    expect(html).toContain(
      {
        de: "vertauscht zwei installierte ICE",
        en: "swaps two installed pieces of ICE",
        fr: "échange deux glaces installées",
      }[locale],
    );
  },
);
