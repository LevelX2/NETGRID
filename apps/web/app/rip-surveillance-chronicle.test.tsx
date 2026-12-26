import { accessibleCreditText } from "../test-utils/markup";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  finishSurveillanceRun,
  surveillance,
  surveillanceFixture,
} from "../../../tests/cards/surveillance/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { runAwareActionButtonLabel } from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "prints the real number of runs and payout to both sides in %s",
  (locale, messages) => {
    const { start } = surveillanceFixture();
    const f = finishSurveillanceRun(finishSurveillanceRun(start, false), true);
    expect(f.runnerTurnFlags?.runAttemptsThisTurn).toBe(2);
    const view = getPlayerView(f, "runner");
    const end = view.legalActions.find(
      (a) => a.type === "end_turn" && a.source === "game_rule",
    )!;
    expect(runAwareActionButtonLabel(view, end, {}, locale)).toContain(
      {
        de: "Einkommen aus Runs: 2",
        en: "run income: 2",
        fr: "revenu des piratages : 2",
      }[locale],
    );
    const next = apply(f, "runner", (a) => a.type === "end_turn");
    expect(next.runner.credits - f.runner.credits).toBe(2);
    const cardLanguage = locale === "de" ? "de" : "en";
    const t = createTranslator({ locale, messages, namespace: "Chronicle" });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[cardLanguage]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(next, side).publicEvents.slice(-1);
      expect(events[0]?.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({
          sourceDefinitionId: surveillance,
          runCount: 2,
          amount: 2,
        }),
      );
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage={cardLanguage}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const normalize = (text: string) =>
          text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
        expect(normalize(accessibleCreditText(html))).toContain(
          normalize(
            t("details.runnerRunHistoryIncome", {
              source: cards[surveillance]!.title,
              amount: 2,
              runCount: 2,
            }),
          ),
        );
      }
    }
  },
);
