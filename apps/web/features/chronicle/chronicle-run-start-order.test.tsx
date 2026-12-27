import { RandomPurposeCode } from "@netgrid/shared";
import { rollDeterministicDie } from "../../../../packages/engine/src/game/state/draw-random";
import { deriveOpponentActionCues } from "../../app/action-cues";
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
  [false, false, 0],
  [false, true, 0],
  [true, false, 0],
  [true, true, 0],
  [false, false, 3],
  [true, false, 3],
  [false, false, 4],
  [true, false, 4],
] as const)(
  "reports advance and loss in execution order (scored toll %s, tax %s, die %i)",
  (scored, tax, die) => {
    const { state } = celeritineAutoInjectFixture({
      credits: die ? 1 : Number(tax),
      tags: 1,
      installedCopies: 1,
      scored,
      loss: tax,
    });
    addRezzedCorpRootForTest(state, 30, "rd", "street");
    if (die) {
      state.runnerCyberPsychosis = { sourceDefinitionId: 1308, markers: 1 };
      const purpose = [RandomPurposeCode.CyberPsychosisRunDie, 1308, state.stateVersion + 1] as const;
      for (let n = 0; n < 80; n++) {
        state.seed = "loss-roll-" + n;
        if (rollDeterministicDie(structuredClone(state), purpose) === die) break;
      }
    }
    const after = basicInjectionRun(state);
    const aborted = die === 3;
    expect(after.runner.credits).toBe(aborted ? 0 : scored || die ? 3 : 2);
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
      const p = event.publicPayload;
      expect(p.runStartLossApplied).toBe(scored && !die ? 0 : 1);
      if (aborted) {
        expect(p.runStartAdvanceGrantedCredits).toBeUndefined();
        expect(p.result).toBe("ended");
      } else expect(p).toMatchObject({
        runStartAdvanceGrantedCredits: 3, runStartLossAfterAdvance: !scored,
      });
      if (die) {
        const effects = p.resolvedEffects!;
        const roll = effects.find(e => e.reason === "cyber_psychosis_run_die")!;
        expect(roll.dieRoll).toBe(die);
        expect(effects.indexOf(roll) > effects.findIndex(e => e.reason === "start_of_run")).toBe(scored);
      }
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
          ...(scored ? [30] : []),
          ...(die ? [1308] : []),
          ...(aborted ? [] : [1277]),
          ...(scored ? aborted ? [] : [1106] : [30]),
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
        const cue = deriveOpponentActionCues({
          viewerSide: side, playerView: getPlayerView(after, side), events: [event],
          translate, includeOwnActions: true, contextByEventId: { [event.eventId]: { cardPresentationsById } },
        })[0]!;
        check(cue.title);
        if (locale === "de")
          check(
            formatChronicleEvent(event, side, { cardPresentationsById }).title,
          );
        if (!aborted) {
          const incomplete = structuredClone(event);
          delete incomplete.publicPayload.runStartLossAfterAdvance;
          expect(() =>
            formatChronicleEvent(incomplete, side, {
              translate,
              cardPresentationsById,
            }),
          ).toThrow("chronicle_run_loss_order_invalid");
        }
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
