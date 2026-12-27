import { testCardTitle } from "../../../../tests/fixtures/card-title";
import { createTranslator } from "use-intl/core";
import { accessibleCreditText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { paid } from "../../../../tests/chrysalid-matrix/recombinant-source-code/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { formatChronicleEvent } from "./model/event";
import type { ChronicleTranslate } from "./model/types";
const messages = { de, en, fr };
const presentations = {
  268: { title: "Replicator" },
  1068: {
    title: "Recombinant Source Code",
    type: "event",
    localizations: { de: { title: "Rekombinanter Quellcode", rulesText: "" } },
  },
};
it.each(["de", "en", "fr"] as const)(
  "keeps a separate public reveal out of a declined installation in %s (controlled facts)",
  locale => {
    const translate = createTranslator({
      locale, messages: messages[locale], namespace: "Chronicle",
    }) as unknown as ChronicleTranslate;
    for (const side of ["runner", "corp"] as const) {
      const item = formatChronicleEvent({
        type: "resolve_choice", eventId: 1, stateVersionBefore: 0, stateVersionAfter: 1,
        publicPayload: {
          actor: "runner", runnerRecombinedSourceDefinitionId: 1068,
          runnerRecombinedInstallResolved: true, runnerRecombinedInstalled: false,
          runnerRecombinedReserveSpent: 0, runnerRecombinedReserveReturned: 2,
          publicRevealDefinitionId: 268,
        },
      }, side, { translate, cardPresentationsById: presentations });
      expect(item.title).toContain(translate("details.runnerRecombinedNotInstalled", {
        source: presentations[1068].title,
      }));
      expect(item.title).not.toContain(presentations[268].title);
    }
  },
);

const f = paid();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the bound reserve actually spent on the installed program to $side in $locale",
  ({ locale, side }) => {
    expect(f.searched.runner.credits - f.after.runner.credits).toBe(3);
    expect(f.after.runner.rig.programs).toContain(f.expensive);
    expect(f.after.runner.stack).not.toContain(f.expensive);
    expect(f.after.runner.stack).toContain(f.other);
    for (const id of f.programs.slice(0, 2)) {
      expect(f.after.runner.stack).toContain(id);
      expect(f.after.runner.rig.programs).not.toContain(id);
    }
    const events = getPlayerView(f.after, side).publicEvents;
    const event = events.find(
      (e) => e.publicPayload.runnerRecombinedInstallResolved === true,
    )!;
    expect(event.publicPayload).toMatchObject({
      runnerRecombinedSourceDefinitionId: 1068,
      publicRevealDefinitionId: 268,
      runnerRecombinedInstalled: true,
      installCostPaid: 3,
      runnerRecombinedReserveSpent: 2,
      runnerRecombinedReserveReturned: 0,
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
      locale === "de" ? "Rekombinanter Quellcode" : "Recombinant Source Code";
    expect(text).toContain(
      normalize(
        details("runnerRecombinedInstalled", {
          source,
          card: testCardTitle(268, locale === "de" ? "de" : "en"),
          used: 2,
          returned: 0,
        }),
      ).replace(/\.$/u, ""),
    );
  },
);
