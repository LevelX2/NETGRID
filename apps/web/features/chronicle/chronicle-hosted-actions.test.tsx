import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  fixture,
  load,
} from "../../../../tests/chrysalid-matrix/lady-butterfield/fixture";
import {
  withdraw,
  workersFundFixture,
} from "../../../../packages/engine/src/test-fixtures/workers-fund-fixture";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";

const messages = { de, en, fr };
const cards = {
  1016: { title: "lady@butterfield.bm" },
  1222: { title: "Workers' Fund" },
};
function action(take: boolean, amount: number) {
  if (take) {
    const f = workersFundFixture();
    return {
      before: f.state,
      state: withdraw(f.state, f.source, amount),
      id: f.source,
    };
  }
  const f = fixture(amount === 0 ? 4 : amount * 5);
  return {
    before: f.state,
    state: apply(f.state, load(f.state, f.source)),
    id: f.source,
  };
}

for (const take of [false, true]) {
  const title = take ? "withdrawal" : "load";
  const source = cards[take ? 1222 : 1016].title;
  const actor = take ? "runner" : "corp";
  const key = take ? "effect.hostedCreditsTaken" : "effect.hostedCreditsAdded";
  it.each([0, 1, 2])(
    "reports a native " + title + " of %i exactly once",
    (amount) => {
      const { before, state, id } = action(take, amount);
      expect(state[actor].credits).toBe(
        before[actor].credits + (take ? amount : 0),
      );
      expect(state.cardInstances[id]!.counters?.bit ?? 0).toBe(
        take ? 8 - amount : amount,
      );
      const replay = replayEvents(
        before,
        state.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(getPlayerView(replay.state, side).publicEvents.at(-1)).toEqual(
          event,
        );
        const effects = event.publicPayload.resolvedEffects!;
        expect(effects).toMatchObject([
          {
            effectId: 0,
            kind: take ? "take_hosted_credits" : "add_hosted_credits",
            amount,
            remainingCounters: take ? 8 - amount : amount,
          },
        ]);
        const declined = take && amount === 0;
        if (declined) {
          expect(state.runner.clicks).toBe(before.runner.clicks - 1);
          const plain = formatChronicleEvent(event, side, {
            cardPresentationsById: cards,
          });
          expect(plain.title).toContain("keine Entnahme");
          expect(plain.chips).not.toContain("+0 Credits");
          expect(plain.chips).toContain(source);
          expect(state.cardInstances[id]!.counters).toEqual(before.cardInstances[id]!.counters);
        }
        for (const locale of ["de", "en", "fr"] as const) {
          const t = createTranslator({
            locale,
            messages: messages[locale],
            namespace: "Chronicle",
            onError(e) {
              throw e;
            },
          }) as unknown as ChronicleTranslate;
          const subject = t(actor === side ? "actor.you" : `actor.${actor}`);
          const expected = declined
            ? t("effect.hostedAction", {
                subject,
                source,
                outcome: t("effect.hostedWithdrawalDeclined"),
              })
            : t(key, { subject, amount, source });
          expect(
            formatChronicleEvent(event, side, {
              translate: t,
              cardPresentationsById: cards,
            }).title,
          ).toBe(expected);
          if (take && amount === 2) {
            // Only the catalogue title is synthetic. Use the actual withdrawal
            // and its public source binding for the embedded-name regression.
            const compact = formatChronicleEvent(event, side, {
              translate: t,
              cardPresentationsById: { 1222: { title: "Du: Signal" } },
              turnSide: actor,
              omitTurnActorPrefix: true,
            });
            expect(compact.title).toBe({
              de: "2 Credits von Du: Signal erhalten.",
              en: "Gained 2 credits from Du: Signal.",
              fr: "A reçu 2 crédits de Du: Signal.",
            }[locale]);
            expect(compact.cardDefinitionId).toBe(1222);
          }
          if (declined)
            expect(
              formatChronicleEvent(event, side, {
                translate: t,
                cardPresentationsById: cards,
                turnSide: actor,
                omitTurnActorPrefix: true,
              }).title,
            ).toBe(
              source +
                " · " +
                {
                  de: "keine Entnahme.",
                  en: "no withdrawal.",
                  fr: "aucun retrait.",
                }[locale],
            );
          expect(withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, t)).toEqual([]);
          for (const detailMode of ["simple", "medium", "full"] as const) {
            const html = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
              >
                <ChroniclePanel
                  events={[event]}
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
            const text = accessibleCreditText(html);
            expect(text.split(expected)).toHaveLength(2);
            if (declined) expect(html).not.toContain('data-credit-amount="0"');
            if (detailMode === "full")
              expect(text).toContain(
                t("details.hostedRemaining", {
                  amount: take ? 8 - amount : amount,
                }),
              );
          }
        }
      }
    },
  );
  it(
    "keeps a second equal " +
      title +
      " from the same source (controlled effects)",
    () => {
      const event = getPlayerView(action(take, 2).state, actor).publicEvents.at(
        -1,
      )!;
      const p = event.publicPayload;
      const effects = p.resolvedEffects!;
      effects.push({ ...effects[0]!, effectId: 7, remainingCounters: 4 });
      p.hostedCreditsAfter = 4;
      p.remainingCounters = 4;
      if (take)
        effects.push({
          ...effects[0]!,
          effectId: 9,
          amount: 0,
          removedCounterAmount: 0,
          remainingCounters: 4,
        });
      for (const locale of ["de", "en", "fr"] as const) {
        const t = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
        }) as unknown as ChronicleTranslate;
        for (const side of ["corp", "runner"] as const) {
          for (const omitTurnActorPrefix of [true, false]) {
            const item = formatChronicleEvent(event, side, {
              translate: t,
              cardPresentationsById: cards,
              omitTurnActorPrefix,
            });
            expect(item.title.match(/2 (?:credits|crédits)/gi)).toHaveLength(2);
            if (omitTurnActorPrefix)
              expect(item.title.split(source)).toHaveLength(2);
            expect(item.description).toContain(
              t("details.hostedRemaining", { amount: 4 }),
            );
            if (take)
              expect(
                item.title.split(
                  {
                    de: "keine Entnahme",
                    en: "no withdrawal",
                    fr: "aucun retrait",
                  }[locale],
                ),
              ).toHaveLength(2);
          }
        }
      }
    },
  );
}
