import { accessibleCreditText } from "../test-utils/markup";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  bender,
  benderEncounter,
} from "../../../tests/cards/bender-harlow/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "reports the public Trace-specific source and amount in %s without inventing a surcharge on a normal break",
  (locale, messages) => {
    const { encounter, breaker } = benderEncounter();
    const t = createTranslator({ locale, messages, namespace: "Chronicle" });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const [indexes, tax] of [
      [[0, 3], 2],
      [[3], 0],
    ] as const) {
      const offer = getLegalActions(encounter, "runner").find(
        (a) =>
          a.type === "break_subroutine" &&
          a.source === breaker &&
          a.subroutineIndexes?.length === indexes.length &&
          indexes.every((index) => a.subroutineIndexes!.includes(index)),
      )!;
      expect(offer.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(
        1 + tax,
      );
      const next = apply(
        encounter,
        "runner",
        (a) => a.actionId === offer.actionId,
      );
      expect(next.runner.credits).toBe(encounter.runner.credits - (1 + tax));
      expect([...next.run!.brokenSubroutineIndexes].sort()).toEqual(
        [...indexes].sort(),
      );
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(next, side).publicEvents.slice(-1);
        expect(
          events[0]!.publicPayload.breakSubroutineSelectedAdditionalCost ?? 0,
        ).toBe(tax);
        expect(
          events[0]!.publicPayload
            .breakSubroutineSelectedCostSourceDefinitionIds,
        ).toBe(tax ? String(bender) : undefined);
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const markup = renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = accessibleCreditText(markup);
          if (tax)
            expect(text).toContain(
              t("details.breakSelectiveSurcharge", {
                source: cards[bender]!.title,
                amount: tax,
              }),
            );
          else expect(text).not.toContain(cards[bender]!.title);
        }
      }
    }
  },
);
