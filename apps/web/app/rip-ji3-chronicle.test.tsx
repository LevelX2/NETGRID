import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { ji3, ji3Fixture } from "../../../tests/cards/ji3/fixture";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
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
  "shows a localized, priced exact-target offer and the public receipt in %s",
  (locale, messages) => {
    const { state, source, first, second } = ji3Fixture();
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const t = createTranslator({ locale, messages, namespace: "Chronicle" });
    const offer = buildMatchPlayerOffer(
      getPlayerView(state, "corp"),
    ).legalActions;
    const buttons = [first, second].map((id) => {
      const action = offer.find(
        (a) =>
          a.source === source &&
          a.payload?.singleVirusCounterTargetCardId === publicInstallationOf(state, id),
      )!;
      expect(action.payload?.singleVirusCounterTargetCardId).not.toBe(id);
      return localizedActionButtonLabel(action, locale, titles);
    });
    expect(new Set(buttons).size).toBe(2);
    const cardRemoval = apply(state, "corp", a =>
      a.source === source && a.payload?.singleVirusCounterTargetCardId === second);
    expect(cardRemoval.corp.credits).toBe(state.corp.credits - 3);
    expect(cardRemoval.cardInstances[first]!.counters?.virus).toBe(2);
    expect(cardRemoval.cardInstances[second]!.counters?.virus ?? 0).toBe(0);
    expect(cardRemoval.cardInstances[second]!.counters?.rip).toBe(1);
    expect(
      buttons.every(
        (label) => label.includes(titles[226]!.title) && label.includes("3"),
      ),
    ).toBe(true);
    const next = apply(
      state,
      "corp",
      (a) => a.source === source && a.payload?.virusCounterType === "skivviss",
    );
    expect(next.corp.credits).toBe(state.corp.credits - 3);
    expect(next.purgeableRunnerVirusCounters?.corp?.skivviss).toBe(1);
    expect(next.cardInstances[first]!.counters?.virus).toBe(2);
    expect(next.cardInstances[second]!.counters?.virus).toBe(1);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(next, side).publicEvents.slice(-1);
      expect(events[0]?.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({
          sourceDefinitionId: ji3,
          paidCredits: 3,
          removedCounterAmount: 1,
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
              cardPresentationsById={titles}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const plain = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
        expect(plain).toContain("JI3");
        expect(plain).toContain(t("details.counter_skivviss", { amount: 1 }));
        expect(plain).toMatch(/\b3\b/);
        expect(plain).not.toContain(t("details.counterUnknown"));
      }
    }
  },
);
