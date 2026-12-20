import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  accessSource,
  apply,
  finishRun,
  fixture,
  offer,
} from "../../../../tests/chrysalid-matrix/lobe-yank/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1004: {
    title: "Lobe Yank",
    type: "asset",
    localizations: { de: { title: "Hirnriss", rulesText: "" } },
  },
};
const f = fixture("rd", "rd");
let s = finishRun(accessSource(f));
s = apply(
  s,
  offer(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "archives",
  ),
);
s = finishRun(s);
s = apply(
  s,
  offer(s, "runner", (a) => a.type === "end_turn"),
);

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "renders native Yank access, damage and expiry events for $side in $locale",
  ({ locale, side }) => {
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={getPlayerView(s, side).publicEvents}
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
    expect(html).toContain(locale === "de" ? "Hirnriss" : "Lobe Yank");
    expect(html).toContain(
      locale === "de"
        ? "Hirnrissmarker"
        : locale === "en"
          ? "Yank counter"
          : "pions Arrachement",
    );
    expect(html).toMatch(
      locale === "de"
        ? /Kernschaden|Hirnschaden/
        : locale === "en"
          ? /core damage|brain damage/i
          : /cérébra|noyau/i,
    );
    expect(html).toMatch(
      locale === "de"
        ? /entfernt; 0 übrig/
        : locale === "en"
          ? /removed .*; 0 remaining/
          : /retiré.*reste : 0/,
    );
  },
);
