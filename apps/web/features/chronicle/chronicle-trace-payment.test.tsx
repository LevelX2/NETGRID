import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  amount,
  apply,
  offer,
  beginTrace,
  endTurn,
  fixture,
  runnerBid,
  select,
} from "../../../../tests/maintenance-window/return-channel/fixture";
import {
  moveRunnerCardToGrip,
  putCorpRootInRemote,
  installRunnerProgramForTest,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import * as spike from "../../../../tests/chrysalid-matrix/selective-power-spike/fixture";
import { ChroniclePanel } from "./ChroniclePanel";
import { runnerLinkPayment } from "./model/trace-link-payment-chronicle";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };
const spoken = {
  de: {
    bid: "Der Runner bezahlt für sein Gebot 3 Credits",
    pool: "2 aus dem Creditpool",
    contribution: "1 von",
    left: "1 Credit übrig",
    unused: "nicht genutzt",
    zero: "Der Runner bietet 0 Credits",
    poolOnly: "3 Credits aus dem Creditpool",
    link: "1 Credit aus dem Creditpool",
  },
  en: {
    bid: "The Runner paid 3 credits",
    pool: "2 from the credit pool",
    contribution: "1 from",
    left: "1 credit left",
    unused: "not used",
    zero: "The Runner bid 0 credits",
    poolOnly: "3 credits from the credit pool",
    link: "1 credit from the credit pool",
  },
  fr: {
    bid: "Le Runner a payé 3 crédits",
    pool: "2 de la réserve de crédits",
    contribution: "1 de",
    left: "1 crédit restant",
    unused: "non utilisé",
    zero: "Le Runner a misé 0 crédit",
    poolOnly: "3 crédits de la réserve de crédits",
    link: "1 crédit de la réserve de crédits",
  },
};
const cards = listPublicCardViews();
it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
  "shows exactly the settled amounts with two link sources in %s",
  (profile) => {
    const blind = profile !== "modern_open";
    const f = fixture(2, profile, false, true);
    let s = amount(beginTrace(f.state), 1);
    s = select(
      s,
      blind
        ? s.pendingChoice!.options.find((o) => o.value === f.link)!.id
        : "pass",
    );
    const open = amount(s, 3);
    const partial = amount(open, 1);
    const paid = amount(partial, 0);
    expect(paid.runner.credits).toBe(open.runner.credits - 2);
    const steps = paid.eventLog.slice(f.state.eventLog.length);
    const replay = replayEvents(f.state, steps);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(paid));
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(paid, side).publicEvents.slice(
        -steps.length,
      );
      expect(
        getPlayerView(replay.state, side).publicEvents.slice(-steps.length),
      ).toEqual(events);
      const end = events.at(-1)!;
      expect(runnerLinkPayment(end)).toMatchObject({
        kind: "runnerBid",
        payer: "runner",
        total: 3,
        poolCredits: 2,
        hostedCredits: 1,
        temporaryCredits: 0,
      });
      expect(runnerLinkPayment(events.at(-2)!)).toBeUndefined();
      for (const locale of ["de", "en", "fr"] as const) {
        const { render, name } = panel(locale, side);
        const words = spoken[locale];
        const channel = name(1216);
        for (const detail of ["simple", "medium", "full"] as const) {
          const text = render([end], detail);
          expect(text.split(words.bid)).toHaveLength(2);
          expect(text).toContain(words.pool);
          expect(text).toContain(words.contribution + " " + channel);
          expect(text).toContain(words.left);
          expect(text).toContain(words.unused);
          expect(text).toContain(channel);
          for (const id of f.sources) expect(text).not.toContain(id);
          expect(text).not.toMatch(
            /Auswahl aufgelöst|Choice resolved|Choix résolu/i,
          );
          const early = render(events.slice(-3, -1), detail);
          expect(early).not.toContain(words.bid);
          if (blind) expect(early).not.toContain(channel);
          else expect(early).toContain(channel);
        }
      }
    }
  },
);
it("separates pool-only bids, zero bids, and the next paid link ability", () => {
  const f = fixture(0, "modern_open", false, true);
  const paid = runnerBid(beginTrace(f.state), 3);
  const link = select(
    paid,
    paid.pendingChoice!.options.find((o) => o.value === f.link)!.id,
  );
  expect(link.runner.credits).toBe(paid.runner.credits - 1);
  const pass = select(link, "pass");
  const two = fixture(2);
  const zero = runnerBid(beginTrace(two.state), 0);
  for (const side of ["runner", "corp"] as const) {
    const events = getPlayerView(pass, side).publicEvents.slice(-3);
    const noBid = getPlayerView(zero, side).publicEvents.slice(-1);
    expect(runnerLinkPayment(events[0]!)).toMatchObject({
      kind: "runnerBid",
      total: 3,
      poolCredits: 3,
    });
    expect(runnerLinkPayment(events[1]!)).toMatchObject({
      kind: "postBidLink",
      total: 1,
      poolCredits: 1,
    });
    expect(runnerLinkPayment(events[2]!)).toBeUndefined();
    for (const locale of ["de", "en", "fr"] as const) {
      const words = spoken[locale];
      const { render, name } = panel(locale, side);
      const bidText = render([events[0]!]);
      expect(bidText).toContain(words.poolOnly);
      const linkText = render([events[1]!]);
      expect(linkText).toContain(name(215));
      expect(linkText).toContain(words.link);
      expect(linkText.match(/1 (Credit|credit|crédit)\b/g)).toHaveLength(1);
      const full = render(events);
      expect(full.split(words.link)).toHaveLength(2);
      expect(full.split(words.poolOnly)).toHaveLength(2);
      const zeroText = render(noBid);
      expect(zeroText).toContain(words.zero);
      expect(zeroText.split(words.unused)).toHaveLength(3);
      expect(zeroText).not.toMatch(
        /0 (Credits bezahlt|credits paid|crédits payés)/,
      );
    }
  }
});
function panel(locale: keyof typeof messages, side: "corp" | "runner") {
  const name = (id: number) => {
    const c = cards.find((card) => card.cardDefinitionId === id)!;
    return c.localizations?.[locale]?.title ?? c.title;
  };
  return {
    name,
    render: (
      events: ReturnType<typeof getPlayerView>["publicEvents"],
      detailMode: "simple" | "medium" | "full" = "simple",
    ) =>
      accessibleCreditText(
        renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={Object.fromEntries(
                events
                  .flatMap(publicChronicleCardDefinitionIds)
                  .map((id) => [id, { title: name(id) }]),
              )}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        ),
      ),
  };
}

it("rejects contradictory link receipts and ignores unrelated spending (controlled payloads)", () => {
  const f = fixture(2);
  const state = amount(amount(runnerBid(beginTrace(f.state), 3), 1), 0);
  const event = getPlayerView(state, "corp").publicEvents.at(-1)!;
  for (const actionType of ["remove_tag", "trash_accessed_card"] as const)
    expect(
      runnerLinkPayment({
        ...event,
        type: actionType,
        publicPayload: { actionType, runnerCreditsSpent: 1 },
      }),
    ).toBeUndefined();
  const p = event.publicPayload;
  const source = p.traceLinkCreditPayments![0]!;
  for (const corruption of [
    { runnerCreditsSpent: 3 },
    { traceLinkCreditsSpent: 2 },
    { bonusTraceLinkCreditsSpent: 2 },
    { traceLinkCreditPayments: [source, source] },
    { traceLinkCreditSourceDefinitionIds: "" },
    { traceBidsRevealed: false },
    { traceLinkPaymentChoiceOpened: true },
  ])
    expect(() =>
      runnerLinkPayment({ ...event, publicPayload: { ...p, ...corruption } }),
    ).toThrow(/chronicle_trace_link/);
});

it("reveals the trashed Link source only at payment and keeps the previous bid separate", () => {
  const f = fixture(1);
  const resource = Object.values(f.state.cardInstances).find(
    (c) => c.definitionId === 631,
  )!;
  resource.definitionId = 212;
  const id = moveRunnerCardToGrip(f.state, 212);
  const start = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    ),
  );
  const bid = amount(runnerBid(beginTrace(start), 2), 1);
  const paid = select(
    bid,
    bid.pendingChoice!.options.find((o) => o.value === id)!.id,
  );
  expect(paid.runner.heap).toContain(id);
  expect(paid.runner.credits).toBe(bid.runner.credits);
  const replay = replayEvents(
    start,
    paid.eventLog.slice(start.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(paid));
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(paid, side).publicEvents.slice(-2);
    expect(getPlayerView(replay.state, side).publicEvents.slice(-2)).toEqual(
      events,
    );
    const end = events.at(-1)!;
    expect(end.publicPayload).toMatchObject({
      sourceTrashed: true,
      trashedCardDefinitionId: 212,
      postBidTraceLinkSourceDefinitionId: 212,
      postBidTraceLinkCostPaid: 0,
      postBidTraceLinkDelta: 3,
      runnerBid: 2,
    });
    for (const locale of ["de", "en", "fr"] as const) {
      const { render, name } = panel(locale, side);
      if (side === "corp")
        expect(render([events[0]!])).not.toContain(name(212));
      for (const detail of ["simple", "medium", "full"] as const) {
        const text = render([end], detail);
        expect(text).toContain(name(212));
        expect(text).toMatch(/\+3|um 3|by 3|de 3/);
        expect(
          text.match(/trasht|trashes|trash(?:ed)?\b|détruit|efface/gi),
        ).toHaveLength(1);
        expect(text).not.toMatch(/bezahlt dafür 0|paid 0|payé 0/);
      }
    }
  }
});

it.each([0, 1])(
  "retains the Runner bid of %i alongside a paid-break countertrace",
  (bid) => {
    const f = spike.spikeFixture();
    const paid = spike.apply(
      f.encountered,
      spike.breaks(f.encountered, f.breaker)[0]!,
    );
    const traced = spike.choose(paid, f.source);
    const settled = spike.finishTrace(traced, 1, bid);
    expect(settled.runner.credits).toBe(traced.runner.credits - bid);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(settled, side).publicEvents.slice(-1);
      expect(events[0]!.publicPayload).toMatchObject({
        paidBreakerCountertraceSettled: true,
        runnerCreditsSpent: bid,
      });
      for (const locale of ["de", "en", "fr"] as const) {
        const { render, name } = panel(locale, side);
        for (const detail of ["simple", "medium", "full"] as const) {
          const text = render(events, detail);
          expect(text).toContain(name(1037));
          expect(
            text.split(bid ? spoken[locale].link : spoken[locale].zero),
          ).toHaveLength(2);
        }
      }
    }
  },
);

it("keeps the trashed Link source separate from the resource lost to the trace", () => {
  const f = fixture(2);
  const target = f.sources[0]!,
    link = f.sources[1]!;
  let state = f.initial;
  state.cardInstances[target]!.definitionId = 58;
  state.cardInstances[link]!.definitionId = 212;
  for (const id of [target, link])
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
  state = endTurn(state);
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) =>
        a.type === "play_operation" &&
        a.source === f.operation &&
        a.payload?.traceSuccessTargetCardId === target,
    ),
  );
  const bid = runnerBid(state, 0);
  const paid = select(
    bid,
    bid.pendingChoice!.options.find((o) => o.value === link)!.id,
  );
  expect(paid.runner.heap).toEqual(expect.arrayContaining([target, link]));
  expect(paid.runner.credits).toBe(bid.runner.credits);
  const replay = replayEvents(
    f.initial,
    paid.eventLog.slice(f.initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(paid));
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(paid, side).publicEvents.slice(-1);
    expect(getPlayerView(replay.state, side).publicEvents.slice(-1)).toEqual(
      events,
    );
    expect(events[0]!.publicPayload).toMatchObject({
      sourceTrashed: true,
      postBidTraceLinkSourceDefinitionId: 212,
      postBidTraceLinkDelta: 3,
      traceSuccessful: true,
      sourceDefinitionId: 111,
      trashedCardDefinitionId: 58,
      trashedCount: 1,
      tagsAdded: 1,
    });
    for (const locale of ["de", "en", "fr"] as const) {
      const { render, name } = panel(locale, side);
      for (const detail of ["simple", "medium", "full"] as const) {
        const text = render(events, detail);
        const verb = { de: "trasht", en: "trashed", fr: "a détruit" }[locale];
        expect(text).toContain(verb + " " + name(212));
        expect(text).toContain(name(111) + " " + verb + " " + name(58));
        expect(text.split(verb)).toHaveLength(3);
      }
    }
  }
});

it.each([72, 440, 458, 461])(
  "shows the bank credit on Hacker Tracker exactly when the engine adds it for %i",
  (ice) => {
    const f = fixture(ice === 440 ? 2 : 1);
    f.state.cardInstances[f.ice]!.definitionId = ice;
    f.state.cardInstances[f.operation]!.definitionId = 537;
    const id = putCorpRootInRemote(f.state, 537);
    Object.assign(f.state.cardInstances[id]!, {
      faceup: true,
      rezzed: true,
      counters: { bit: 0 },
    });
    if (ice === 458) installRunnerProgramForTest(f.state, 591);
    if (ice === 72) {
      Object.values(f.state.cardInstances).find(
        (c) => c.definitionId === 631,
      )!.definitionId = 340;
      const buffer = moveRunnerCardToGrip(f.state, 340);
      f.state = apply(
        f.state,
        offer(
          f.state,
          "runner",
          (a) => a.type === "install_card" && a.source === buffer,
        ),
      );
    }
    const bid = ice === 461 ? 6 : 1;
    const corpBid = amount(beginTrace(f.state), 1);
    let state = amount(corpBid, bid);
    for (const [index] of f.sources.entries())
      state = amount(state, index === 0 ? 1 : 0);
    if (ice === 72)
      expect(state.pendingChoice?.source).toBe("v120.event_modification.prevent");
    const index = ice === 458 ? 1 : 0;
    const final =
      ice === 461 ? state : select(state, state.pendingChoice!.options[0]!.id);
    expect(state.cardInstances[id]!.counters?.bit).toBe(index === 1 ? 0 : 1);
    expect(final.cardInstances[id]!.counters?.bit).toBe(1);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(final, side).publicEvents.slice(
        ice === 461 ? -1 : -2,
      );
      expect(events[index]!.publicPayload.hackerTrackerCountersAdded).toBe(1);
      if (ice === 461)
        expect(events[0]!.publicPayload.traceSuccessful).toBe(false);
      for (const locale of ["de", "en", "fr"] as const) {
        const { render, name } = panel(locale, side);
        const line =
          name(537) +
          {
            de: " erhält 1 Credit aus der Bank",
            en: " gains 1 credit from the bank",
            fr: " reçoit 1 crédit de la banque",
          }[locale];
        for (const detail of ["simple", "medium", "full"] as const) {
          expect(render([events[index]!], detail).split(line)).toHaveLength(2);
          expect(render(events, detail).split(line)).toHaveLength(2);
        }
      }
    }
  },
);
