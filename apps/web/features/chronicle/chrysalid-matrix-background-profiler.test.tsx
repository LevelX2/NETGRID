import { markupText } from "../../test-utils/markup";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { exposed } from "../../../../tests/chrysalid-matrix/background-profiler/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1007: {
    title: "Background Profiler",
    type: "asset",
    localizations: { de: { title: "Hintergrundanalyse", rulesText: "" } },
  },
  190: {
    title: "Bolt-Hole",
    type: "resource",
    localizations: { de: { title: "Unterschlupf", rulesText: "" } },
  },
};
const { after, rezzed, b } = exposed();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the native CM-C007 source and chosen reveal to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(after, side).publicEvents;
    const receipt = events.find(
      (e) => e.publicPayload.concealedRunnerResourceExposed === true,
    );
    expect(getPlayerView(rezzed, side).publicEvents.some(e => e.publicPayload.concealedRunnerResourceExposed === true)).toBe(false);
    expect(after.cardInstances[b]!.faceup).toBe(false);
    expect(receipt?.publicPayload).toMatchObject({
      concealedRunnerResourceExposureSourceDefinitionId: 1007,
      publicRevealDefinitionId: 190,
      hiddenResourceSlotId: "s1",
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
    expect(markupText(html).replace(/\s+/gu, " ")).toContain(
      locale === "de" ? "Hintergrundanalyse" : "Background Profiler",
    );
    expect(markupText(html).replace(/\s+/gu, " ")).toContain(
      {
        de: "verborgene Ressource Unterschlupf wurde exponiert",
        en: "hidden resource Bolt-Hole was exposed",
        fr: "ressource cachée Bolt-Hole est exposée",
      }[locale],
    );
  },
);
