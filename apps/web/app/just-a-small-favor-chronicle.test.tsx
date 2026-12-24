import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  CARD,
  CITY,
  fixture,
  play,
} from "../../../tests/maintenance-window/just-a-small-favor/fixture";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders native gain/draw and draw-tax results in %s from both sides without hidden identities",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const mode of [
      "normal",
      "maintained",
      "empty",
      "pay_credit",
      "take_tag",
    ] as const) {
      const { state, sources } = fixture({
        emptyStack: mode === "empty",
        drawTax: mode === "pay_credit" || mode === "take_tag",
      });
      if (mode === "maintained")
        state.normalMaintenanceThisTurn = {
          controllers: ["runner"],
          turnSerial: state.turnSerial!,
        };
      const top = state.runner.stack[0];
      const start = state.eventLog.length;
      const opened = play(state, sources[0]!);
      expect(opened.runner.credits).toBe(state.runner.credits + 1);
      expect(opened.runner.clicks).toBe(state.runner.clicks - 1);
      const taxed = mode === "pay_credit" || mode === "take_tag";
      if (taxed) {
        expect(
          getPlayerView(opened, "runner").pendingChoice?.presentationKey,
        ).toBe("runner_draw_tax");
        expect(getPlayerView(opened, "corp").pendingChoice).toBeUndefined();
      }
      const completed =
        mode === "pay_credit" || mode === "take_tag"
          ? applyChoice(opened, "runner", mode)
          : opened;
      expect(completed.pendingChoice).toBeUndefined();
      expect(completed.runner.credits).toBe(
        state.runner.credits + (mode === "pay_credit" ? 0 : 1),
      );
      expect(completed.runner.tags).toBe(
        state.runner.tags + (mode === "take_tag" ? 1 : 0),
      );
      expect(
        completed.runner.heap.filter((id) => id === sources[0]),
      ).toHaveLength(1);
      expect(completed.runner.stack).toHaveLength(
        state.runner.stack.length - (top ? 1 : 0),
      );
      if (top) expect(completed.runner.grip).toContain(top);
      for (const snapshot of new Set([opened, completed])) {
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(snapshot, side).publicEvents.slice(
            start,
          );
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = accessibleCreditText(html);
          expect(text).toContain(presentations[CARD]!.title);
          expect(text).toContain(
            side === "corp"
              ? "Runner"
              : { de: "Du:", en: "You:", fr: "Vous" }[locale],
          );
          expect(text).toMatch(/1.*(Credit|credit|crédit)/);
          expect(text).not.toMatch(/3 (Credits|credits|crédits)/);
          if (mode === "empty") {
            expect(text).not.toMatch(/1 (Karte gezogen|card|carte piochée)/);
          } else {
            expect(text).toMatch(/1 (Karte gezogen|card|carte piochée)/);
          }
          if (snapshot === completed && completed !== opened) {
            expect(
              getPlayerView(snapshot, side).publicEvents.at(-1)?.publicPayload,
            ).toMatchObject({
              drawTaxCreditsPaid: mode === "pay_credit" ? 1 : 0,
              drawTaxTagsAdded: mode === "take_tag" ? 1 : 0,
            });
            expect(text).toContain(presentations[CITY]!.title);
            expect(text).toMatch(
              mode === "pay_credit"
                ? /1.*(Credit|credit|crédit)/
                : /1.*(Tag|tag|marquage)/,
            );
          }
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
          );
          if (top) {
            expect(html).not.toContain(top);
            expect(JSON.stringify(events)).not.toContain(top);
          }
        }
      }
    }
  },
);
