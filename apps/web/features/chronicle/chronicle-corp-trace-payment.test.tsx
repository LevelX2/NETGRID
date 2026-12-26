import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, PublicGameEvent } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  amount,
  apply,
  beginTrace,
  fixture,
  offer,
} from "../../../../tests/maintenance-window/return-channel/fixture";
import {
  cardCounterAmount,
  putCorpRootInRemote,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { corpTracePayment } from "./model/corp-trace-payment";
import { listPublicCardViews } from "@netgrid/cards/server";
import { tracePanel } from "./trace-payment.test-support";
const panel = tracePanel(listPublicCardViews());

const locales = ["de", "en", "fr"] as const;
const modes = ["simple", "medium", "full"] as const;
const paid = {
  de: "Die Korp bezahlt für ihr Gebot",
  en: "The Corp paid",
  fr: "La Corpo a payé",
};
const pool = {
  de: "1 aus dem Creditpool",
  en: "1 from the credit pool",
  fr: "1 de la réserve de crédits",
};
const pending = {
  de: "wählt die Zahlungsquellen",
  en: "choosing how to pay",
  fr: "choisit comment payer",
};
const secret = {
  de: "verdeckte Auswahl",
  en: "hidden choice",
  fr: "choix secret",
};

function views(initial: GameState, final: GameState) {
  const steps = final.eventLog.slice(initial.eventLog.length);
  const replay = replayEvents(initial, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(final));
  return (["corp", "runner"] as const).map((side) => {
    const events = getPlayerView(final, side).publicEvents.slice(-steps.length);
    expect(
      getPlayerView(replay.state, side).publicEvents.slice(-steps.length),
    ).toEqual(events);
    return { side, events };
  });
}

function selectSource(open: GameState, credits = 1) {
  const choice = open.pendingChoice!;
  expect(choice.traceCorpPayment).toBeDefined();
  return apply(
    open,
    offer(open, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: choice.choiceId,
      selectedOptionIds: credits ? [choice.options[0]!.id] : [],
      selectedOptionAmounts: credits ? [credits] : [],
    },
  );
}
function specialized(
  profile: GameState["traceRulesProfile"],
  source: 537 | 542,
) {
  const f = fixture(0, profile);
  const initial = f.state;
  initial.cardInstances[f.ice]!.definitionId = 453;
  initial.cardInstances[f.operation]!.definitionId = source;
  const id = putCorpRootInRemote(initial, source);
  Object.assign(initial.cardInstances[id]!, {
    faceup: true,
    rezzed: true,
    counters: { bit: source === 537 ? 2 : 1 },
  });
  initial.corp.credits = 10;
  return { initial, id, open: amount(beginTrace(initial), 2) };
}

it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
  "separates allocation, settlement and the Tracker refill in %s",
  (profile) => {
    const blind = profile !== "modern_open";
    const { initial, id, open } = specialized(profile, 537);
    const chosen = selectSource(open);
    const done = amount(chosen, 0);
    expect([open, chosen, done].map((s) => s.corp.credits)).toEqual([
      4,
      blind ? 4 : 3,
      3,
    ]);
    expect(
      [open, chosen, done].map((s) => cardCounterAmount(s, id, "bit")),
    ).toEqual([2, blind ? 2 : 1, 2]);
    for (const { side, events } of views(initial, done)) {
      const [opening, selection, result] = events.slice(-3) as [
        PublicGameEvent,
        PublicGameEvent,
        PublicGameEvent,
      ];
      const debit = blind ? result : selection;
      expect(events.map(corpTracePayment).filter(Boolean)).toEqual([
        expect.objectContaining({
          total: 2,
          poolCredits: 1,
          trackerCredits: 1,
          payer: "corp",
        }),
      ]);
      expect(corpTracePayment(debit)?.total).toBe(2);
      expect(result.publicPayload.hackerTrackerCountersAdded).toBe(1);
      if (blind) {
        for (const e of [opening, selection]) {
          expect(e.publicPayload.traceBidsRevealed).toBe(false);
          for (const key of [
            "corpTracePaymentChoiceOpened",
            "corpBid",
            "corpCreditBid",
            "hackerTrackerCountersSpent",
            "traceLimitAndValueBoost",
          ])
            expect(e.publicPayload).not.toHaveProperty(key);
        }
      } else
        expect(opening.publicPayload).toMatchObject({
          corpTracePaymentChoiceOpened: true,
          corpBid: 2,
        });
      for (const locale of locales) {
        const { render, name } = panel(locale, side);
        for (const mode of modes) {
          const before = render(blind ? [opening, selection] : [opening], mode);
          expect(before).toContain(blind ? secret[locale] : pending[locale]);
          expect(before).not.toContain(paid[locale]);
          expect(before).not.toContain(name(537));
          if (blind) expect(before).not.toMatch(/2 cr[eé]dit/i);
          const receipt = render([debit], mode);
          expect(receipt).toContain(paid[locale] + " 2");
          expect(receipt).toContain(pool[locale]);
          expect(receipt).toContain(
            { de: "1 von ", en: "1 from ", fr: "1 de " }[locale] + name(537),
          );
          expect(
            render([opening, selection, result], mode).split(paid[locale]),
          ).toHaveLength(2);
        }
      }
    }
  },
);

it("keeps the pooled recurring debit aggregated and allows an ordinary payment instead", () => {
  const { initial, id, open } = specialized("modern_open", 542);
  for (const use of [0, 1]) {
    const final = selectSource(open, use);
    expect(cardCounterAmount(final, id, "bit")).toBe(1 - use);
    for (const { side, events } of views(initial, final)) {
      const debit = events.at(-1)!;
      expect(corpTracePayment(debit)).toMatchObject({
        total: 2,
        poolCredits: 2 - use,
        recurringCredits: use,
      });
      for (const locale of locales) {
        const { render, name } = panel(locale, side);
        const text = render([debit]);
        expect(text).toContain(paid[locale] + " 2");
        expect(text).not.toContain(name(542));
        expect(text.includes(pool[locale])).toBe(Boolean(use));
        expect(
          text.includes(
            { de: "wiederkehrendem", en: "recurring", fr: "récurrents" }[
              locale
            ],
          ),
        ).toBe(Boolean(use));
      }
    }
  }
});

it.each([1, 3])(
  "settles %i temporary encounter credits without charging the Corp pool",
  (bid) => {
    const f = fixture(0);
    f.state.cardInstances[f.ice]!.definitionId = 472;
    const start = beginTrace(f.state);
    const done = amount(start, bid);
    expect(done.corp.credits).toBe(start.corp.credits);
    for (const { side, events } of views(f.state, done)) {
      const debit = events.at(-1)!;
      expect(corpTracePayment(debit)).toMatchObject({
        total: bid,
        poolCredits: 0,
        temporary: { amount: bid, source: 472, remaining: 4 - bid },
      });
      for (const locale of locales) {
        const { render, name } = panel(locale, side);
        const text = render([debit]);
        expect(text).toContain(name(472));
        if (locale === "fr")
          expect(text).toContain(
            bid === 1 ? "1 crédit temporaire de" : "3 crédits temporaires de",
          );
        expect(text).toContain(paid[locale] + " " + bid);
        expect(text).toContain(
          (bid === 3
            ? {
                de: "1 Credit übrig",
                en: "1 credit left",
                fr: "1 crédit restant",
              }
            : {
                de: "3 Credits übrig",
                en: "3 credits left",
                fr: "3 crédits restants",
              })[locale],
        );
      }
    }
  },
);

it("keeps Paris City Grid tied to the actual fort and pool share", () => {
  const initial = fixture(0).state;
  const ids = Object.values(initial.cardInstances)
    .filter((c) => c.definitionId === 111)
    .map((c) => c.instanceId);
  const [paris, turbeau] = ([577, 584] as const).map((definitionId, i) => {
    initial.cardInstances[ids[i]!]!.definitionId = definitionId;
    const id = putCorpRootInRemote(initial, definitionId);
    Object.assign(initial.cardInstances[id]!, {
      faceup: true,
      rezzed: true,
      ...(definitionId === 577 ? { counters: { bit: 3 } } : {}),
    });
    return id;
  });
  initial.corp.servers.find((s) => s.id === "r1")!.root = [turbeau!, paris!];
  const run = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
  const start = apply(
    run,
    offer(run, "runner", (a) => a.type === "access_card"),
  );
  const done = amount(start, 6);
  expect(done.corp.credits).toBe(start.corp.credits - 3);
  for (const { side, events } of views(initial, done)) {
    const debit = events.at(-1)!;
    expect(corpTracePayment(debit)).toMatchObject({
      total: 6,
      poolCredits: 3,
      fort: { amount: 3, server: "r1", remaining: 0 },
    });
    for (const locale of locales) {
      const text = panel(locale, side).render([debit]);
      expect(text).toContain(paid[locale] + " 6");
      expect(text).toContain(pool[locale].replace("1", "3"));
      expect(text).toContain(
        { de: "Trace-Guthaben", en: "trace reserve", fr: "réserve de traque" }[
          locale
        ],
      );
      expect(text).toMatch(/ 1 \(0 /);
    }
  }
});

it("rejects contradictory receipts and ignores independent bid comparisons (controlled payloads)", () => {
  const { open } = specialized("modern_open", 537);
  const event = getPlayerView(selectSource(open), "runner").publicEvents.at(
    -1,
  )!;
  for (const invalid of [
    { corpCreditBid: undefined },
    { corpCreditBid: 2 },
    { corpBid: 0 },
    { traceBidsRevealed: false },
    { corpTracePaymentChoiceOpened: true },
    { traceLimitAndValueBoost: 2 },
    { recurringTraceCreditPoolSpent: -1 },
    { fortTraceBitPoolRemaining: 1 },
    { temporaryTraceCreditsRemaining: 1 },
  ])
    expect(() =>
      corpTracePayment({
        ...event,
        publicPayload: { ...event.publicPayload, ...invalid },
      }),
    ).toThrow(/chronicle_corp_trace/);
  expect(
    corpTracePayment({
      ...event,
      publicPayload: { corpBid: 2, traceStep: "runner_bid" },
    }),
  ).toBeUndefined();
});

it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
  "separates LDL in the Corp pool from Pocket Virtual Reality and any simultaneous return in %s",
  (profile) => {
    const f = fixture(0, profile);
    const initial = f.state;
    initial.cardInstances[f.ice]!.definitionId = 472;
    initial.cardInstances[f.operation]!.definitionId = 119;
    const ldl = putCorpRootInRemote(initial, 119);
    Object.assign(initial.cardInstances[ldl]!, {
      faceup: true,
      rezzed: true,
      advancementCounters: 1,
    });
    const opening = beginTrace(initial);
    const start = apply(
      opening,
      offer(
        opening,
        "corp",
        (a) => a.type === "activated_card_ability" && a.source === ldl,
      ),
    );
    expect(start.corp.credits).toBe(opening.corp.credits + 5);
    for (const bid of [3, 6]) {
      const chosen = amount(start, bid);
      const done = amount(chosen, 0);
      const blind = profile !== "modern_open";
      const grant = Math.min(5, bid);
      expect(chosen.corp.credits).toBe(
        start.corp.credits - (blind ? 0 : grant),
      );
      expect(done.corp.credits).toBe(opening.corp.credits);
      expect(done.run?.encounterTemporaryTraceCredits?.remaining).toBe(
        bid === 3 ? 4 : 3,
      );
      for (const { side, events } of views(initial, done)) {
        const [choice, reveal] = events.slice(-2) as [
          PublicGameEvent,
          PublicGameEvent,
        ];
        if (blind) {
          expect(corpTracePayment(choice)).toBeUndefined();
          for (const key of [
            "traceGrantCreditsSpent",
            "traceGrantCreditsRemaining",
            "traceGrantPaymentSourceDefinitionId",
            "temporaryTraceCreditsSpent",
            "temporaryTraceCreditsRemaining",
            "encounterPaymentSourceDefinitionId",
          ])
            expect(choice.publicPayload).not.toHaveProperty(key);
        }
        expect(reveal.publicPayload).toMatchObject({
          temporaryTraceCreditsReturned: 5 - grant,
          temporaryTraceCreditsSourceDefinitionId: 119,
        });
        const debit = blind ? reveal : choice;
        const receipt = corpTracePayment(debit);
        expect(receipt).toMatchObject({
          total: bid,
          poolCredits: 0,
          poolDebit: grant,
          grant: { amount: grant, source: 119, remaining: 5 - grant },
        });
        expect(receipt?.temporary).toEqual(
          bid === 3 ? undefined : { source: 472, amount: 1, remaining: 3 },
        );
        for (const locale of locales) {
          const { render, name } = panel(locale, side);
          const text = render([debit]);
          expect(text).toContain(paid[locale] + " " + bid);
          expect(text).toContain(name(119) + " (" + (5 - grant) + " ");
          if (bid === 6) {
            expect(text).toContain(name(472) + " (3 ");
            expect(text).toContain(
              {
                de: "1 temporärer Credit von ",
                en: "1 temporary credit from ",
                fr: "1 crédit temporaire de ",
              }[locale] + name(472),
            );
          }
        }
      }
    }
  },
);
