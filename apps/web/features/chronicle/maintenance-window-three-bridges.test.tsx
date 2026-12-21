import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { toCorpTurnFromRunnerMain } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  installThreeBridges,
  fillThreeBridges,
  finishThreeBridgesRun,
  bridgeId,
} from "../../../../tests/maintenance-window/three-bridges/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  [bridgeId]: {
    title: "Three Bridges",
    type: "resource",
    localizations: { de: { title: "Dreibrücken", rulesText: "" } },
  },
};
const { installed } = installThreeBridges("three-bridges-chronicle");
const after = toCorpTurnFromRunnerMain(
  finishThreeBridgesRun(fillThreeBridges(installed)),
);

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "zeigt die tatsächlichen Fort-Kreditbewegungen für $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(after, side).publicEvents;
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
    const copy = markupText(html).replace(/\s+/gu, " ");
    const expected = {
      de: ["werden 2", "zahlt 2", "verfallen"],
      en: ["are placed on", "pays out 2", "expire"],
      fr: ["sont placés", "verse 2", "expirent"],
    };
    expect(copy).toContain(locale === "de" ? "Dreibrücken" : "Three Bridges");
    for (const phrase of expected[locale]) expect(copy).toContain(phrase);
  },
);
