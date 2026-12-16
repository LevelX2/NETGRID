import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  corpTrash,
  install,
  kelpFixture,
  nextRunner,
  toCorp,
} from "../../../../tests/chrysalid-matrix/private-kelp-tank/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1055: {
    title: "Private Kelp Tank",
    type: "resource",
    localizations: { de: { title: "Privater Algentank", rulesText: "" } },
  },
  678: {
    title: "Alibi Contact",
    type: "resource",
    localizations: { de: { title: "Alibi-Kontakt", rulesText: "" } },
  },
};
const f = kelpFixture();
const paid = nextRunner(
  nextRunner(install(install(f.s, f.tanks[0]!), f.ordinary)),
);
paid.runner.tags = 1;
const final = corpTrash(toCorp(paid), f.ordinary);

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows real R018 bank events and the resource departure to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(final, side).publicEvents;
    const effects = events.flatMap(
      (e) => e.publicPayload.resolvedEffects ?? [],
    );
    expect(
      effects.some(
        (e) => e.kind === "add_hosted_credits" && e.sourceDefinitionId === 1055,
      ),
    ).toBe(true);
    expect(
      effects.some(
        (e) =>
          e.kind === "take_hosted_credits" && e.sourceDefinitionId === 1055,
      ),
    ).toBe(true);
    expect(
      effects.some(
        (e) =>
          e.reason === "another_runner_resource_left_play" &&
          e.cardDefinitionId === 1055,
      ),
    ).toBe(true);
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
    expect(html).toContain(
      locale === "de" ? "Privater Algentank" : "Private Kelp Tank",
    );
    expect(html).toContain(
      { de: "hat das Spiel verlassen", en: "left play", fr: "a quitté le jeu" }[
        locale
      ],
    );
  },
);
