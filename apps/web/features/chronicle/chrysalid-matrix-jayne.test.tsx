import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  BANK,
  choose,
  HQ_LOOK,
  jayneFixture,
  offer,
  prevent,
  startMeatDamage,
  successfulHq,
} from "../../../../tests/chrysalid-matrix/jayne/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const cases = {
  de: [
    "Zusatzaktion gilt in diesem Zug für ein Neben-Datenfort",
    "Agenden aber gestohlen werden",
    "2 Karten aus HQ privat angesehen",
    "4 Schaden verhindert; 0 Schaden bleibt übrig",
  ],
  en: [
    "gain a subsidiary-fort run action this turn",
    "agendas can still be stolen",
    "privately looked at 2 cards from HQ",
    "prevented 4 damage with Jayne, Apprentice Cynic; 0 damage remains",
  ],
  fr: [
    "action de piratage d’un fort de données secondaire ce tour-ci",
    "les Agendas peuvent être volés",
    "consultation privée de 2 cartes de HQ",
    "4 dégâts évités avec Jayne, Apprentice Cynic ; il reste 0 dégâts",
  ],
};
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows real restricted-run and private HQ receipt to $side in $locale",
  ({ locale, side }) => {
    const f = jayneFixture();
    const paid = apply(
      f.state,
      offer(f.state, "runner", (a) => a.payload?.runnerAbility === BANK),
    );
    const run = apply(
      paid,
      offer(
        paid,
        "runner",
        (a) => a.payload?.resourceSacrificeStoredGrant === true,
      ),
    );
    const success = successfulHq(f.state);
    const look = apply(
      success,
      offer(
        success,
        "runner",
        (a) => a.payload?.cardImplementationAbilityKey === HQ_LOOK,
      ),
    );
    const done = choose(look, "done");
    function render(events: ReturnType<typeof getPlayerView>["publicEvents"]) {
      return markupText(renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={events}
            cardDetailsById={{}}
            cardPresentationsById={{
              1062: {
                title:
                  locale === "de"
                    ? "Jayne, angehende Zynikerin"
                    : "Jayne, Apprentice Cynic",
                type: "resource",
              },
              628: { title: "Supply Requisition", type: "operation" },
              635: { title: "Bastion", type: "ice" },
            }}
            side={side}
            cardLanguage={locale === "de" ? "de" : "en"}
            displayMode="text-card"
            detailMode="simple"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      ));
    }
    const whole = render(getPlayerView(run, side).publicEvents);
    expect(whole).toContain(cases[locale][0]);
    expect(whole).toContain(cases[locale][1]);
    const all = getPlayerView(done, side).publicEvents;
    const receipt = all.filter(
      (event) => event.publicPayload.hiddenZoneAction === "p3_33_private_look",
    );
    expect(receipt.length).toBeGreaterThan(0);
    const message = render(receipt);
    expect(message).toContain(cases[locale][2]);
    expect(message).not.toContain("Bastion");
    expect(message).not.toContain("Supply Requisition");

    const meat = startMeatDamage(f.state);
    const protectedState = prevent(meat.pending, f.jayne, 0, 4);
    expect(render(getPlayerView(protectedState, side).publicEvents)).toContain(
      cases[locale][3],
    );
  },
);
