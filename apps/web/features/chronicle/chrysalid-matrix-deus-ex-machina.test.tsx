import { accessibleCreditText } from "../../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { cardCounterAmount } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  approach,
  deusExMachina,
  nextEncounter,
  offer,
  settleEncounter,
} from "../../../../tests/chrysalid-matrix/deus-ex-machina/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1019: {
    title: "Deus Ex Machina",
    type: "ice",
    localizations: { de: { title: "Deus ex Machina", rulesText: "" } },
  },
};

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows paid reserve rolls, spent markers, and exhaustion to $side in $locale",
  ({ locale, side }) => {
    const f = deusExMachina({ credits: 2, seed: "cm-c019-main-v2-0" });
    const ready = approach(f.state, f.ice);
    let state = settleEncounter(
      apply(
        ready,
        offer(ready, "corp", (a) => a.type === "rez_ice"),
      ),
    );
    expect(ready.corp.credits - state.corp.credits).toBe(2);
    expect(cardCounterAmount(state, f.ice, "deus")).toBe(1);
    state = settleEncounter(nextEncounter(state, f.ice));
    expect(cardCounterAmount(state, f.ice, "deus")).toBe(0);
    expect(state.corp.servers.find((s) => s.id === "hq")?.ice).toContain(f.ice);
    state = settleEncounter(nextEncounter(state, f.ice));
    expect(state.corp.archives).toContain(f.ice);
    expect(state.corp.servers.find((s) => s.id === "hq")?.ice).not.toContain(
      f.ice,
    );
    const events = getPlayerView(state, side).publicEvents;
    const roll = events.find(
      (e) => e.publicPayload.counterReserveDiceResults === "6,2",
    )?.publicPayload;
    expect(roll).toMatchObject({
      counterReserveEncounterDefinitionId: 1019,
      counterReserveDiceCount: 2,
      counterReserveDiceEndedRun: true,
    });
    expect(
      events.some(
        (e) =>
          e.publicPayload.counterReserveDecayDefinitionId === 1019 &&
          e.publicPayload.counterReserveDecayRemoved === 1 &&
          e.publicPayload.counterReserveDecayRemaining === 1,
      ),
    ).toBe(true);
    expect(
      events.some(
        (e) =>
          e.publicPayload.counterReserveDecayDefinitionId === 1019 &&
          e.publicPayload.counterReserveDecayTrashed === true,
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
    const text = accessibleCreditText(html)
      .replace(/\s+/gu, " ")
      .replace(/\s+([:.;])/gu, "$1");
    const details = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.details",
    });
    const source = locale === "de" ? "Deus ex Machina" : "Deus Ex Machina";
    for (const expected of [
      details("iceReserveRollEndsRun", { source, dice: 2, rolls: "6,2" }),
      details("iceReserveDecayed", { source, count: 1, remaining: 1 }),
      details("iceReserveExhausted", { source }),
    ])
      expect(text).toContain(
        expected
          .replace(/\s+/gu, " ")
          .replace(/\s+([:.;])/gu, "$1")
          .replace(/\.$/u, ""),
      );
  },
);
