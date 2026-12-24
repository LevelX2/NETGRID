import { agendaPoints } from "../../../../packages/engine/src/game/win-conditions";
import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { paid } from "../../../../tests/chrysalid-matrix/voluntary-recall/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
const messages = { de, en, fr };
const presentations = {
  1034: {
    title: "Voluntary Recall",
    type: "operation",
    localizations: { de: { title: "Freiwilliger Rückruf", rulesText: "" } },
  },
};
const f = paid();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows separately the one actual Agenda Point and one removed Bad Publicity to $side in $locale",
  ({ locale, side }) => {
    expect(agendaPoints(f.opened, "corp")).toBe(agendaPoints(f.state, "corp"));
    expect(f.opened.corp.badPublicity).toBe(f.state.corp.badPublicity);
    expect(agendaPoints(f.after, "corp")).toBe(agendaPoints(f.opened, "corp") - 1);
    expect(f.after.corp.badPublicity).toBe(f.opened.corp.badPublicity - 1);
    const events = getPlayerView(f.after, side).publicEvents;
    const event = events.find(
      (e) => e.publicPayload.badPublicityTradeResolved === true,
    )!;
    expect(event.publicPayload).toMatchObject({
      badPublicityTradeAgendaPaid: 1,
      badPublicityTradeRemoved: 1,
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
    const text = markupText(html).replace(/\s+/gu, " ");
    expect(text).toContain(
      locale === "de" ? "Freiwilliger Rückruf" : "Voluntary Recall",
    );
    for (const fact of {
      de: ["Agendapunkte bezahlt: 1", "Schlechte Publicity entfernt: 1"],
      en: ["Agenda points paid: 1", "Bad Publicity removed: 1"],
      fr: ["points d’Agenda payés : 1", "Mauvaise publicité retirée : 1"],
    }[locale]) expect(text).toContain(fact);
  },
);
