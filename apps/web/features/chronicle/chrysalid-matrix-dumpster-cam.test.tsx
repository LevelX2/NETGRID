import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  camFixture,
  installCamera,
  finishCameraRun,
  startCameraRun,
  corpBeforeDiscard,
  corpDiscard,
} from "../../../../tests/chrysalid-matrix/dumpster-cam/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const cases = {
  de: [
    "Nach dem erfolgreichen Archiv-Run",
    "Ab drei Kameramarkern",
    "Bastion wurde offen vom HQ ins Archiv abgeworfen",
  ],
  en: [
    "After the successful Archives run",
    "With at least three Cam counters",
    "Bastion was discarded from HQ to Archives face up",
  ],
  fr: [
    "après le piratage réussi des Archives",
    "À partir de trois pions Caméra",
    "Bastion est défaussée du HQ aux Archives face visible",
  ],
} as const;

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows safe public Cam counter and actual HQ discard to $side in $locale",
  ({ locale, side }) => {
    const f = camFixture();
    const installed = installCamera(f.state, f.camera);
    installed.purgeableRunnerVirusCounters = { corp: { cam: 2 } };
    const active = finishCameraRun(startCameraRun(installed));
    const hidden = corpDiscard(corpBeforeDiscard(installed), f.hand[0]);
    const shown = corpDiscard(corpBeforeDiscard(active), f.hand[0]);
    function render(state: typeof shown) {
      return renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={getPlayerView(state, side).publicEvents}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={{
              1048: {
                title: locale === "de" ? "Müllcontainerkamera" : "Dumpster Cam",
                type: "program",
              },
              635: { title: "Bastion", type: "ice" },
            }}
            cardLanguage={locale === "de" ? "de" : "en"}
            displayMode="text-card"
            detailMode="simple"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
    }
    const html = render(shown);
    for (const phrase of cases[locale]) expect(html).toContain(phrase);
    expect(render(hidden)).not.toContain(cases[locale][2]);
  },
);
