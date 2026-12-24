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
import { spacedMarkupText } from "../../test-utils/markup";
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
const accessed = accessSource(f);
let s = finishRun(accessed);
const beforeDamage = s;
s = apply(
  s,
  offer(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "archives",
  ),
);
const damaged = s;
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
    expect(accessed.run?.accessedCardId).toBe(f.source);
    expect(
      accessed.cardInstances[accessed.runner.identity]!.counters?.yank,
    ).toBe(1);
    expect(
      (damaged.runner.coreDamage ?? 0) - (beforeDamage.runner.coreDamage ?? 0),
    ).toBe(1);
    expect(damaged.runner.heap.length - beforeDamage.runner.heap.length).toBe(
      1,
    );
    expect(damaged.cardInstances[damaged.runner.identity]!.counters?.yank).toBe(
      1,
    );
    expect(s.cardInstances[s.runner.identity]!.counters?.yank ?? 0).toBe(0);
    const html = spacedMarkupText(
      renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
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
      ),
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
