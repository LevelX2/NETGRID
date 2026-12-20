import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  choose,
  markusFixture,
  markusRun,
  throughMarkusAccess,
} from "../../../../tests/chrysalid-matrix/markus-sysop/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const cases = {
  de: [
    "Fracter erhält einen −1-Stärkemarker",
    "Die Korp installiert und rezzt Bastion gratis ganz außen",
    "Grundkosten entfallen; Zusatzkosten: 1 Credit für die Installation, 0 Credits fürs Rezzen und 1 Agendapunkt.",
  ],
  en: [
    "Put a −1 strength counter on Fracter",
    "The Corp installed and rezzed Bastion for free in the outermost position",
    "Base costs waived; additional costs: 1 install credit, 0 rez credits, 1 agenda point.",
  ],
  fr: [
    "un pion −1 de force sur Fracter",
    "la Corpo installe et rezze gratuitement Bastion en position extérieure",
    "Frais de base annulés ; suppléments : 1 crédit d’installation, 0 crédit de rez, 1 point d’Agenda.",
  ],
};
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the printed payment and actual Corp installation to $side in $locale",
  ({ locale, side }) => {
    const f = markusFixture();
    const opened = throughMarkusAccess(markusRun(f.state, f.markus, f.breaker));
    const option = opened.pendingChoice!.options.find(
      (o) => o.metadata?.targetServerId === "archives",
    )!;
    const after = choose(opened, option.id);
    function render(state: typeof after) {
      return renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={getPlayerView(state, side).publicEvents}
            cardDetailsById={{}}
            cardPresentationsById={{
              1059: {
                title:
                  locale === "de"
                    ? "Markus, Sysop in Ausbildung"
                    : "Markus, Apprentice Sysop",
                type: "resource",
              },
              597: { title: "Fracter", type: "program" },
              635: { title: "Bastion", type: "ice" },
              15: {
                title: locale === "de" ? "Gletscher" : "Glacier",
                type: "ice",
              },
            }}
            side={side}
            cardLanguage={locale === "de" ? "de" : "en"}
            displayMode="text-card"
            detailMode="simple"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
    }
    const text = (state: typeof after) =>
      markupText(render(state)
        .replace(
          /<span[^>]*aria-label="([^"]+)"[^>]*data-credit-amount="[^"]+"[^>]*>[\s\S]*?<\/span>/g,
          "$1",
        ));
    expect(text(opened)).toContain(cases[locale][0]);
    expect(text(opened)).not.toContain(cases[locale][1]);
    expect(text(after)).toContain(cases[locale][1]);

    const taxed = markusFixture({ glacier: true });
    taxed.state.corpBonusAgendaPoints = 1;
    taxed.state.corp.credits = 1;
    taxed.state.poxCountersByServer = { archives: 2 };
    const taxedChoice = throughMarkusAccess(
      markusRun(taxed.state, taxed.markus, taxed.breaker),
    );
    const taxedOption = taxedChoice.pendingChoice!.options.find(
      (o) => o.metadata?.targetServerId === "archives",
    )!;
    const afterTaxed = choose(taxedChoice, taxedOption.id);
    expect(text(taxedChoice)).not.toContain(cases[locale][2]);
    expect(text(afterTaxed)).toContain(cases[locale][2]);
  },
);
