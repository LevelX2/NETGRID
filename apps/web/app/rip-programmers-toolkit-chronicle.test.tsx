import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  toolkit,
  toolkitFixture,
} from "../../../tests/cards/programmers-toolkit/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { localizedActionButtonLabel } from "./action-board/localized-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "binds the numbered copy in the menu and shows actual marker mutations in %s",
  (locale, messages) => {
    const f = toolkitFixture();
    const t = createTranslator({ locale, messages, namespace: "Chronicle" });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const actions = buildMatchPlayerOffer(
      getPlayerView(f.state, "runner"),
    ).legalActions.filter(
      (a) =>
        a.source === f.source &&
        a.payload?.counterType === "breaker_strength_bonus",
    );
    const labels = actions.map((a) =>
      localizedActionButtonLabel(a, locale, cards),
    );
    expect(actions.map(action => action.payload?.targetCardId).sort()).toEqual([f.first, f.second].sort());
    expect(new Set(labels).size).toBe(2);
    expect(labels.every((label) => label.includes("+1"))).toBe(true);
    for (const [type, message, amount, price] of [
      ["rip", "details.counter_rip", 1, 0],
      ["breaker_strength_bonus", "details.counter_strength_bonus", 1, 6],
    ] as const) {
      const result = apply(
        f.state,
        "runner",
        (a) =>
          a.source === f.source &&
          a.payload?.targetCardId === f.first &&
          a.payload?.counterType === type,
      );
      expect(result.runner.credits).toBe(f.state.runner.credits - price);
      expect(result.cardInstances[f.first]!.counters?.[type] ?? 0).toBe(1);
      expect(result.cardInstances[f.second]!.counters?.[type] ?? 0).toBe(f.state.cardInstances[f.second]!.counters?.[type] ?? 0);
      expect(result.cardInstances[f.nonBreaker]!.counters?.rip).toBe(1);
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(result, side).publicEvents.slice(-1);
        expect(events[0]?.publicPayload.resolvedEffects).toContainEqual(
          expect.objectContaining({
            sourceDefinitionId: toolkit,
            amount,
            paidCredits: price,
            remainingCounters: 1,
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
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const plain = html
            .replace(/<[^>]+>/gu, " ")
            .replace(/\s+/gu, " ")
            .replace(/&#x27;/gu, "'");
          expect(plain).toContain(cards[toolkit]!.title);
          expect(plain).toContain(t(message, { amount }));
          expect(plain).not.toContain(t("details.counterUnknown"));
        }
      }
    }
  },
);
