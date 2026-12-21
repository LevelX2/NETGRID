import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { prepareNash } from "../../../tests/cards/negotiated-exchange/installed-resource-shield-fixture";
import {
  apply,
  toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "für 2 getrasht"],
  ["en", en, "for 2"],
  ["fr", fr, "pour 2"],
] as const)(
  "shows confirmed Nash trash and the actual cost in %s without naming protected cards",
  (locale, messages, paid) => {
    const f = prepareNash(1);
    const corp = toCorpTurnFromRunnerMain(f.runner);
    corp.corp.credits = 6;
    corp.runner.tags = 0;
    const after = apply(
      corp,
      "corp",
      (a) =>
        a.source === f.copies[0] &&
        a.payload?.abilityKind === "corp_trash_installed_runner_resource",
    );
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
    );
    expect(after.corp.credits).toBe(corp.corp.credits - 2);
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(after, side);
      expect(view.publicEvents.at(-1)?.publicPayload).toMatchObject({
        actionCostClicks: 1,
        amounts: { trashCostPaid: 2 },
        targets: { trashedCardDefinitionId: 1297 },
      });
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={view.publicEvents.slice(-1)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      )
        .replace(/<[^>]+>/gu, " ")
        .replace(/\s+/gu, " ");
      expect(html).toContain("Nash");
      expect(html).toContain(paid);
      expect(html).not.toContain("Hollow Victory");
      expect(html).not.toContain(cards[1293]!.localizations![locale]!.title);
      expect(html).not.toContain(f.hidden);
    }
  },
);
