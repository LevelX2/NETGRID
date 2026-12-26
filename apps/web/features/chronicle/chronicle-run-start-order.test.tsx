import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import {
  basicInjectionRun,
  celeritineAutoInjectFixture,
} from "../../../../tests/cards/celeritine-auto-inject/fixture";
import { addRezzedCorpRootForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";

const cards = listPublicCardViews();
it.each([
  [false, false],
  [false, true],
  [true, false],
  [true, true],
] as const)(
  "reports advance and loss in execution order (scored toll %s, tax %s)",
  (scored, tax) => {
    const { state } = celeritineAutoInjectFixture({
      credits: Number(tax),
      tags: 1,
      installedCopies: 1,
      scored,
      loss: tax,
    });
    addRezzedCorpRootForTest(state, 30, "rd", "street");
    const after = basicInjectionRun(state);
    expect(after.runner.credits).toBe(scored ? 3 : 2);
    const replay = replayEvents(
      state,
      after.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(after, side).publicEvents.at(-1)!;
      expect(getPlayerView(replay.state, side).publicEvents.at(-1)).toEqual(
        event,
      );
      expect(event.publicPayload).toMatchObject({
        runStartLossApplied: scored ? 0 : 1,
        runStartAdvanceGrantedCredits: 3,
        runStartLossAfterAdvance: !scored,
      });
      for (const locale of ["de", "en", "fr"] as const) {
        const messages = { de, en, fr }[locale];
        const translate = createTranslator({
          locale,
          messages,
          namespace: "Chronicle",
          onError(e) {
            throw e;
          },
        }) as unknown as ChronicleTranslate;
        const ids = publicChronicleCardDefinitionIds(event);
        const cardPresentationsById = Object.fromEntries(
          cards
            .filter((c) => ids.includes(c.cardDefinitionId))
            .map((c) => [
              c.cardDefinitionId,
              { title: c.localizations?.[locale]?.title ?? c.title },
            ]),
        );
        const title = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById,
        }).title;
        const order = [
          ...(tax ? [544] : []),
          ...(scored ? [30, 1277, 1106] : [1277, 30]),
        ];
        const check = (text: string) => {
          let position = -1;
          for (const id of order) {
            const name = cardPresentationsById[id]!.title;
            expect(text.split(name), text).toHaveLength(2);
            expect(text.indexOf(name), text).toBeGreaterThan(position);
            position = text.indexOf(name);
          }
        };
        check(title);
        if (locale === "de")
          check(
            formatChronicleEvent(event, side, { cardPresentationsById }).title,
          );
        const incomplete = structuredClone(event);
        delete incomplete.publicPayload.runStartLossAfterAdvance;
        expect(() =>
          formatChronicleEvent(incomplete, side, {
            translate,
            cardPresentationsById,
          }),
        ).toThrow("chronicle_run_loss_order_invalid");
        for (const detailMode of ["simple", "medium", "full"] as const)
          check(
            accessibleCreditText(
              renderToStaticMarkup(
                <IntlProvider
                  messages={messages}
                  locale={locale}
                  timeZone="UTC"
                >
                  <ChroniclePanel
                    side={side}
                    events={[event]}
                    cardLanguage={locale}
                    cardDetailsById={{}}
                    cardPresentationsById={cardPresentationsById}
                    displayMode="text-card"
                    detailMode={detailMode}
                    onFocusCard={() => {}}
                  />
                </IntlProvider>,
              ),
            ),
          );
      }
    }
  },
);
