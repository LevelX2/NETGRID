import { spacedMarkupText } from "../../test-utils/markup";
import { testCardTitle } from "../../../../tests/fixtures/card-title";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  perpetual,
  resolve,
  start,
} from "../../../../tests/chrysalid-matrix/perpetual-motion/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1030: {
    title: "Perpetual Motion Machine",
    type: "ice",
    localizations: {
      de: { title: "Perpetuum mobile", rulesText: "" },
      fr: { title: testCardTitle(1030, "fr"), rulesText: "" },
    },
  },
  1001: {
    title: "Project Metaframe",
    type: "agenda",
    localizations: {
      de: { title: "Projekt Metaframe", rulesText: "" },
      fr: { title: testCardTitle(1001, "fr"), rulesText: "" },
    },
  },
};
const f = perpetual();
const opened = start(f.s);
const paid = resolve(opened, f.target);
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the real CM-C030 payment without disclosing the face-down target to $side in $locale",
  ({ locale, side }) => {
    expect(
      getPlayerView(opened, "corp")
        .pendingChoice!.options.map((o) => o.id)
        .sort(),
    ).toEqual(["decline", f.target].sort());
    expect(
      getPlayerView(opened, "runner").pendingChoice?.options ?? [],
    ).toHaveLength(0);
    expect(opened.corp.credits).toBe(f.s.corp.credits);
    expect(paid.corp.credits).toBe(opened.corp.credits - 1);
    expect(paid.cardInstances[f.target]!.advancementCounters).toBe(1);
    expect(paid.cardInstances[f.wrong]!.advancementCounters).toBe(0);
    expect(paid.timingPoint).toBe("run.jack_out_window");
    const events = getPlayerView(paid, side).publicEvents;
    const receipt = events.find(
      (e) => e.publicPayload.printedFortAdvanceResolved === true,
    );
    expect(receipt?.publicPayload.printedFortAdvanceSourceDefinitionId).toBe(
      1030,
    );
    expect(receipt?.publicPayload.targetCardDefinitionId).toBeUndefined();
    expect(receipt?.publicPayload.creditChanges).toContainEqual(
      expect.objectContaining({
        side: "corp",
        before: opened.corp.credits,
        after: paid.corp.credits,
      }),
    );
    expect(JSON.stringify(receipt?.publicPayload)).not.toContain(f.target);
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={events}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={presentations}
          cardLanguage={locale}
          displayMode="text-card"
          detailMode="simple"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
    expect(html).toContain(testCardTitle(1030, locale));
    expect(spacedMarkupText(html)).not.toContain(testCardTitle(1001, locale));
    expect(html).toContain(
      {
        de: "legt einen Entwicklungsmarker in diesem Fort",
        en: "places one advancement counter in this fort",
        fr: "place un pion Avancement dans ce fort",
      }[locale],
    );
  },
);
