import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  hardwiredFixture,
  hardwiredId,
  stimulatorId,
} from "../../../tests/cards/hardwired/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board/card-menu";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Kernschaden entfernen", "Handkartenlimit"],
  ["en", en, "remove 1 core damage", "hand size limit"],
  ["fr", fr, "retirer 1 dégât cérébral", "limite de main"],
] as const)(
  "displays payment, recovered capacity and the free Cybernetics install in both views (%s)",
  (locale, messages, button, hand) => {
    const f = hardwiredFixture(`hardwired-web-${locale}`);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const runner = getPlayerView(f.state, "runner");
    const legal = runner.legalActions.find(
      (a) => a.payload?.runnerCoreDamageRepair === true,
    )!;
    expect(boardCardActionLabel(runner, legal, cards, locale)).toContain(
      button,
    );
    expect(boardCardActionLabel(runner, legal, cards, locale)).toContain("6");
    const healed = apply(
      f.state,
      "runner",
      (a) => a.actionId === legal.actionId,
    );
    const installed = apply(
      healed,
      "runner",
      (a) => a.type === "install_card" && a.source === f.hand.cheap,
    );
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(installed, side).publicEvents.slice(-2);
      expect(events.at(-1)?.publicPayload).toMatchObject({
        hardwareInstallDiscountAmount: 1,
        hardwareInstallDiscountPaidCredits: 0,
        hardwareInstallDiscountTargetDefinitionId: stimulatorId,
      });
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const plain = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      for (const phrase of [
        cards[hardwiredId]!.title,
        cards[stimulatorId]!.title,
        hand,
        "6",
        "3",
        "2",
        "0",
      ])
        expect(plain).toContain(phrase);
      for (const hidden of [f.hand.costed, f.hand.plain])
        expect(html).not.toContain(hidden);
    }
  },
);
