import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { toCorpTurnFromRunnerMain } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  installThreeBridges,
  fillThreeBridges,
  finishThreeBridgesRun,
  bridgeId,
} from "../../../../tests/maintenance-window/three-bridges/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  [bridgeId]: {
    title: "Three Bridges",
    type: "resource",
    localizations: { de: { title: "Dreibrücken", rulesText: "" } },
  },
};
const { installed } = installThreeBridges("three-bridges-chronicle");
const full = fillThreeBridges(installed);
const paid = finishThreeBridgesRun(full);
const after = toCorpTurnFromRunnerMain(paid);

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "zeigt die tatsächlichen Fort-Kreditbewegungen für $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(after, side).publicEvents;
    expect(paid.runner.credits).toBe(full.runner.credits + 2);
    const fill = events.flatMap((e) => e.publicPayload.resolvedEffects ?? [])
      .filter((e) => e.reason === "central_run_credit_bank_filled");
    expect(fill).toMatchObject([
      { serverId: "hq", amount: 2 },
      { serverId: "rd", amount: 2 },
      { serverId: "archives", amount: 2 },
    ]);
    const payout = events.find(
      (e) => typeof e.publicPayload.runnerCentralRunCreditBanksPaidJson === "string",
    );
    expect(JSON.parse(String(payout?.publicPayload.runnerCentralRunCreditBanksPaidJson))).toMatchObject([
      { sourceDefinitionId: bridgeId, serverId: "archives", amount: 2 },
    ]);
    const expiry = events.find(
      (e) => typeof e.publicPayload.runnerCentralRunCreditBanksExpiredJson === "string",
    );
    expect(JSON.parse(String(expiry?.publicPayload.runnerCentralRunCreditBanksExpiredJson))).toMatchObject([
      { sourceDefinitionId: bridgeId, serverId: "hq", amount: 2 },
      { sourceDefinitionId: bridgeId, serverId: "rd", amount: 2 },
    ]);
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
    const copy = markupText(html).replace(/\s+/gu, " ");
    const expected = {
      de: ["werden 2", "zahlt 2", "verfallen"],
      en: ["are placed on", "pays out 2", "expire"],
      fr: ["sont placés", "verse 2", "expirent"],
    };
    expect(copy).toContain(locale === "de" ? "Dreibrücken" : "Three Bridges");
    for (const phrase of expected[locale]) expect(copy).toContain(phrase);
  },
);
