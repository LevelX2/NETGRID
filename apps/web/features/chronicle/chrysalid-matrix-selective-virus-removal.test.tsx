import { accessibleCreditText } from "../../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  mediaWipe,
  mediaWipeFixture,
  remove,
  wipe,
} from "../../../../tests/chrysalid-matrix/selective-virus-removal/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  [mediaWipe]: {
    title: "Quick and Dirty Media Wipe",
    type: "operation",
    localizations: {
      de: { title: "Medienbereinigung auf die Schnelle", rulesText: "" },
    },
  },
};
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the six-credit no-click route and exact removal outcome in $locale for $side",
  ({ locale, side }) => {
    const f = mediaWipeFixture();
    const opened = wipe(f.state, f.source);
    expect(f.state.corp.credits - opened.corp.credits).toBe(6);
    expect(opened.corp.clicks).toBe(f.state.corp.clicks);
    const choice = opened.pendingChoice!;
    const selected = choice.options
      .filter((o) => o.metadata?.optionKind === "skivviss")
      .map((o) => o.id);
    const after = remove(opened, ...selected);
    expect(after.corp.credits).toBe(opened.corp.credits);
    expect(after.corp.clicks).toBe(opened.corp.clicks);
    expect(after.corp.rd).toEqual(f.state.corp.rd);
    expect(after.purgeableRunnerVirusCounters?.corp?.skivviss ?? 0).toBe(0);
    expect(after.purgeableRunnerVirusCounters?.corp?.thought).toBe(1);
    expect(after.cardInstances[f.ice]?.counters?.virus).toBe(1);
    const events = getPlayerView(after, side).publicEvents;
    expect(events.at(-1)?.publicPayload).toMatchObject({
      selectiveVirusRemovalDefinitionId: mediaWipe,
      selectiveVirusRemovalPaid: 6,
      selectiveVirusRemovalCount: 2,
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
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    const text = normalize(accessibleCreditText(html));
    const details = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.details",
    });
    const source =
      locale === "de"
        ? "Medienbereinigung auf die Schnelle"
        : "Quick and Dirty Media Wipe";
    expect(text).toContain(
      normalize(
        details("selectiveVirusRemovalStart", { source, credits: 6 }),
      ).replace(/\.$/u, ""),
    );
    expect(text).toContain(
      normalize(
        details("selectiveVirusRemovalComplete", { source, count: 2 }),
      ).replace(/\.$/u, ""),
    );
  },
);
