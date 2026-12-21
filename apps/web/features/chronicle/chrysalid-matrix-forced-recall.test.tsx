import { testCardTitle } from "../../../../tests/fixtures/card-title";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  chosenProgram,
  forcedRecallFixture,
  offer,
  recall,
  singleHardware,
} from "../../../../tests/chrysalid-matrix/forced-recall/fixture";
import { actionButtonLabel } from "../../app/action-board/action-label";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  [recall]: {
    title: "Forced Recall",
    type: "operation",
    localizations: { de: { title: "Erzwungener Rückruf", rulesText: "" } },
  },
  [chosenProgram]: { title: "Snowball", type: "program" },
  [singleHardware]: { title: "TENEBRUM™ Sidecar", type: "hardware" },
};

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows chosen title, exact total and additional payments in $locale to $side",
  ({ locale, side }) => {
    const f = forcedRecallFixture();
    const picked = offer(
      f.state,
      "corp",
      (a) => a.payload?.runnerTitleRecallTargetDefinitionId === chosenProgram,
    );
    expect(actionButtonLabel(picked, presentations, locale)).toBe(
      {
        de: "Schneeball zurückrufen (2)",
        en: "Recall Snowball (2)",
        fr: `Rappeler ${testCardTitle(chosenProgram, "fr")} (2)`,
      }[locale],
    );
    const after = apply(f.state, picked);
    const receipts = getPlayerView(after, side).publicEvents;
    expect(receipts.at(-1)?.publicPayload).toMatchObject({
      runnerTitleRecallTargetDefinitionId: chosenProgram,
      runnerTitleRecallPaidCredits: 7,
      runnerTitleRecallCredits: 2,
      runnerTitleRecallReturned: 2,
    });
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          side={side}
          events={receipts}
          cardDetailsById={{}}
          cardPresentationsById={presentations}
          cardLanguage={locale === "de" ? "de" : "en"}
          displayMode="text-card"
          detailMode="simple"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
    expect(html).toContain(locale === "de" ? "Schneeball" : "Snowball");
    expect(html).toContain('data-credit-amount="7"');
    expect(html).toContain(
      {
        de: "bezahlt, davon 2 für die Kopien.",
        en: "including 2 for the copies.",
        fr: "payés, dont 2 pour les exemplaires.",
      }[locale],
    );
  },
);

it("prints that a singleton stays installed instead of claiming a return", () => {
  const f = forcedRecallFixture({ credits: 5 });
  const after = apply(
    f.state,
    offer(
      f.state,
      "corp",
      (a) => a.payload?.runnerTitleRecallTargetDefinitionId === singleHardware,
    ),
  );
  const html = renderToStaticMarkup(
    <IntlProvider locale="en" messages={en} timeZone="UTC">
      <ChroniclePanel
        side="runner"
        events={getPlayerView(after, "runner").publicEvents}
        cardDetailsById={{}}
        cardPresentationsById={presentations}
        cardLanguage="en"
        displayMode="text-card"
        detailMode="simple"
        onFocusCard={() => {}}
      />
    </IntlProvider>,
  );
  expect(html).toContain("has one installed copy and stays in play");
  expect(after.runner.rig.hardware).toContain(f.hardware);
});
