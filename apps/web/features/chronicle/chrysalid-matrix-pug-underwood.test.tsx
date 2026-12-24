import { markupText } from "../../test-utils/markup";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  buy,
  pug,
  pugInstall,
} from "../../../../tests/chrysalid-matrix/pug-underwood/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1060: {
    title: "Pug Underwood, Rogue Mechanic",
    type: "resource",
    localizations: {
      de: {
        title: "Pug Underwood, Mechaniker auf eigene Faust",
        rulesText: "",
      },
    },
  },
  1053: { title: "TENEBRUM™ Runabout", type: "hardware" },
  1013: {
    title: "Word on the Street",
    type: "asset",
    localizations: { de: { title: "Stadtgespräch", rulesText: "" } },
  },
};
const f = pug(1, true);
const start = apply(f.s, pugInstall(f.s, f.mechanic));
const bought = buy(start, f.mechanic);
const installed = apply(bought, pugInstall(bought, f.hardware, true));

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows R023's actual purchased and spent hardware-only action to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(installed, side).publicEvents;
    expect(bought.runner.credits).toBe(start.runner.credits - 1);
    expect(bought.runner.clicks).toBe(start.runner.clicks);
    expect(installed.runner.credits).toBe(bought.runner.credits - 6);
    expect(installed.runner.clicks).toBe(bought.runner.clicks);
    expect(installed.runner.rig.hardware).toContain(f.hardware);
    const purchase = events.find(e => e.publicPayload.runnerHardwareInstallGrantBought === true);
    const spend = events.find(e => e.publicPayload.runnerHardwareInstallGrantSpent === true);
    expect(purchase?.publicPayload.runnerHardwareInstallGrantSourceDefinitionId).toBe(1060);
    expect(spend?.publicPayload).toMatchObject({
      runnerHardwareInstallGrantSourceDefinitionId: 1060,
      cardDefinitionId: 1053,
    });
    expect(events.indexOf(purchase!)).toBeLessThan(events.indexOf(spend!));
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
      {
        de: "nur für Hardware gekauft",
        en: "Bought one hardware-only install action",
        fr: "réservée à l’installation de matériel",
      }[locale],
    );
    expect(markupText(html).replace(/\s+/gu, " ")).toContain(
      {
        de: "Hardware-Zusatzaktion von",
        en: "Used the hardware-only install action",
        fr: "Action d’installation de matériel",
      }[locale],
    );
  },
);
