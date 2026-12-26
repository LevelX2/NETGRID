import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  fixture,
  offered,
} from "../../../../tests/chrysalid-matrix/lady-butterfield/fixture";
import { putCorpRootInRemote } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";

const messages = { de, en, fr };
const source = "Protected Resources";
function transfers(deposit: number) {
  const { state: before } = fixture(10, true, true, [57]);
  const id = putCorpRootInRemote(before, 57);
  Object.assign(before.cardInstances[id]!, { faceup: true, rezzed: true });
  const move = (s: typeof before, amount: number, depositing: boolean) =>
    apply(
      s,
      offered(
        s,
        "corp",
        (a) =>
          a.type === "activated_card_ability" &&
          a.source === id &&
          a.payload?.hostedCreditTransferAmount === amount &&
          a.payload.hostedCreditTransferDirection ===
            (depositing ? "controller_to_source" : "source_to_controller"),
      ),
    );
  const loaded = move(before, deposit, true);
  const partial = move(loaded, deposit - 1, false);
  const final = move(partial, 1, false);
  return { before, id, loaded, partial, final };
}
it.each([3, 9])(
  "distinguishes the fee from a deposit of %i and both withdrawals",
  (deposit) => {
    const { before, id, loaded, partial, final } = transfers(deposit);
    const states = [before, loaded, partial, final];
    expect(states.map((s) => s.corp.credits)).toEqual([10, 9 - deposit, 8, 9]);
    expect(states.map((s) => s.cardInstances[id]!.counters?.bit ?? 0)).toEqual([
      0,
      deposit,
      1,
      0,
    ]);
    expect(states.map((s) => s.corp.clicks)).toEqual([3, 3, 2, 1]);
    const steps = final.eventLog.slice(before.eventLog.length);
    const replay = replayEvents(before, steps);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(final));
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(final, side).publicEvents.slice(-3);
      expect(getPlayerView(replay.state, side).publicEvents.slice(-3)).toEqual(
        events,
      );
      expect(events.map((e) => e.publicPayload.resolvedEffects)).toMatchObject([
        [
          {
            effectId: 0,
            kind: "add_hosted_credits",
            sourceDefinitionId: 57,
            side: "corp",
            amount: deposit,
            paidCredits: 1,
            addedCounterAmount: deposit,
            remainingCounters: deposit,
          },
        ],
        [
          {
            effectId: 0,
            kind: "take_hosted_credits",
            sourceDefinitionId: 57,
            side: "corp",
            amount: deposit - 1,
            removedCounterAmount: deposit - 1,
            remainingCounters: 1,
          },
        ],
        [
          {
            effectId: 0,
            kind: "take_hosted_credits",
            sourceDefinitionId: 57,
            side: "corp",
            amount: 1,
            removedCounterAmount: 1,
            remainingCounters: 0,
          },
        ],
      ]);
      for (const [i, event] of events.entries()) {
        expect(event.publicPayload.creditChanges).toEqual([
          {
            side: "corp",
            before: states[i]!.corp.credits,
            after: states[i + 1]!.corp.credits,
          },
        ]);
        if (i)
          expect(
            event.publicPayload.resolvedEffects![0]!.paidCredits,
          ).toBeUndefined();
        expect(publicChronicleCardDefinitionIds(event)).toContain(57);
        if (!i) {
          const direct = formatChronicleEvent(event, side, {
            cardPresentationsById: { 57: { title: source } },
          });
          expect(direct.title).toContain(
            `1 Credit für die Aktivierung bezahlt und ${deposit} Credits aus dem Creditpool eingelagert`,
          );
        }
        for (const locale of ["de", "en", "fr"] as const) {
          const t = createTranslator({
            locale,
            messages: messages[locale],
            namespace: "Chronicle",
            onError(e) {
              throw e;
            },
          });
          const subject = t(side === "corp" ? "actor.you" : "actor.corp");
          const storage = t("effect.hostedAction", {
            subject,
            source,
            outcome: t("effect.hostedDeposit", { amount: deposit, fee: 1 }),
          });
          if (i === 0) {
            for (const turnSide of ["corp", "runner", undefined] as const) {
              const { title } = formatChronicleEvent(event, side, {
                ...(turnSide ? { turnSide } : {}),
                translate: t as unknown as ChronicleTranslate,
                cardPresentationsById: { 57: { title: source } },
                omitTurnActorPrefix: true,
              });
              expect(title.includes(subject)).toBe(turnSide !== "corp");
              expect(title.split(source)).toHaveLength(2);
            }
          }
          const expected = [
            storage,
            t("effect.hostedCreditsTaken", {
              subject,
              amount: deposit - 1,
              source,
            }),
            t("effect.allHostedCreditsTaken", { subject, amount: 1, source }),
          ];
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
                  cardPresentationsById={{ 57: { title: source } }}
                  displayMode="text-card"
                  detailMode={detailMode}
                  cardLanguage="en"
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            );
            const text = accessibleCreditText(html);
            expect(text.split(expected[i]!)).toHaveLength(2);
            if (i) expect(text).not.toContain(storage);
            if (!i)
              expect(text).not.toContain(
                t("effect.hostedCreditsAdded", {
                  subject,
                  source,
                  amount: deposit,
                }),
              );
            if (detailMode === "full")
              expect(text).toContain(
                t("details.hostedRemaining", { amount: [deposit, 1, 0][i]! }),
              );
          }
        }
      }
    }
  },
);

it("charges the deposit once beside an equally high bank load (controlled combination)", () => {
  const { loaded } = transfers(3);
  const event = getPlayerView(loaded, "corp").publicEvents.at(-1)!;
  const effects = event.publicPayload.resolvedEffects!;
  const deposit = effects[0]!;
  // A separate bank load precedes the deposit. Its effect has no activation fee.
  const bank = { ...deposit, effectId: 0 };
  delete bank.paidCredits;
  effects.splice(0, 1, bank, { ...deposit, effectId: 4, remainingCounters: 6 });
  event.publicPayload.hostedCreditsAfter = 6;
  event.publicPayload.remainingCounters = 6;
  const translate = createTranslator({
    locale: "de",
    messages: de,
    namespace: "Chronicle",
  }) as unknown as ChronicleTranslate;
  const item = formatChronicleEvent(event, "corp", {
    translate,
    cardPresentationsById: { 57: { title: source } },
  });
  expect(item.title.split("1 Credit für die Aktivierung bezahlt")).toHaveLength(
    2,
  );
  expect(item.title.split("3 Credits")).toHaveLength(3);
  expect(item.title.indexOf("auf Protected Resources gelegt")).toBeLessThan(
    item.title.indexOf("aus dem Creditpool eingelagert"),
  );
  expect(item.title).toContain("auf Protected Resources gelegt");
  expect(item.description).toContain("6 Credits");
  const compact = formatChronicleEvent(event, "corp", {
    translate,
    cardPresentationsById: { 57: { title: source } },
    omitTurnActorPrefix: true,
    turnSide: "corp",
  });
  expect(compact.title.split(source)).toHaveLength(2);
  expect(compact.title).not.toContain("Du");
  expect(
    compact.title.split("1 Credit für die Aktivierung bezahlt"),
  ).toHaveLength(2);
  expect(compact.title.split("3 Credits")).toHaveLength(3);
});
