import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  zz37,
  zz37Encounter,
} from "../../../tests/cards/zz37-speed-chip-prototype/fixture";
import {
  apply,
  cardCounterAmount,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows exact public chip payment and eventual loss from both views in %s",
  (locale, messages) => {
    const paid = zz37Encounter();
    const lost = zz37Encounter({ returning: true, pair: true });
    const resolve = (f: typeof paid) =>
      apply(
        f.encounter,
        "runner",
        (a) =>
          a.source === f.breaker &&
          a.type === "break_subroutine" &&
          a.payload?.subroutineIndex === 1,
      );
    const paidState = resolve(paid),
      lostState = resolve(lost);
    expect(paid.encounter.runner.credits - paidState.runner.credits).toBe(1);
    expect(cardCounterAmount(paid.encounter, paid.chip, "bit")).toBe(1);
    expect(cardCounterAmount(paidState, paid.chip, "bit")).toBe(0);
    expect(paidState.runner.rig.hardware).toContain(paid.chip);
    expect(lostState.runner.grip).toContain(lost.breaker);
    expect(lostState.runner.heap).toContain(lost.chip);
    expect(lostState.runner.heap).toContain(lost.paired);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const details = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const eventText = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.event",
    });
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    const chipTitle = cards[zz37]!.title;
    const departureSource =
      lost.encounter.cardInstances[lost.breaker]!.definitionId;
    for (const side of ["corp", "runner"] as const) {
      const payment = getPlayerView(paidState, side).publicEvents.at(
        -1,
      )?.publicPayload;
      expect(payment).toMatchObject({
        breakerCreditSourceDefinitionIds: String(zz37),
        breakerCreditSourceAmounts: "1",
        breakerPoolCreditsPaid: 1,
        breakerCreditsPaid: 2,
      });
      const loss = getPlayerView(lostState, side)
        .publicEvents.at(-1)
        ?.publicPayload.resolvedEffects?.find(
          (effect) =>
            effect.reason === "another_runner_installation_left_play" &&
            effect.cardDefinitionId === zz37,
        );
      expect(loss).toMatchObject({
        sourceDefinitionId: departureSource,
        cardDefinitionId: zz37,
        kind: "trash_card",
      });
      const render = (state: typeof paidState) => {
        const events = getPlayerView(state, side).publicEvents.slice(-1);
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        return normalize(accessibleCreditText(html));
      };
      const shown = render(paidState);
      const shownLoss = render(lostState);
      expect(shown.split(chipTitle)).toHaveLength(2);
      expect(shown).toContain(
        normalize(eventText("breakerReserveLeft", { remaining: 0 })),
      );
      expect(shown).toContain(
        normalize(
          eventText("breakerPaymentSource", { amount: 1, source: chipTitle }),
        ),
      );
      expect(shownLoss).toContain(
        normalize(
          details("runnerDepartureTrashedHardware", {
            source: cards[departureSource]!.title,
            target: chipTitle,
          }),
        ),
      );
    }
  },
);
