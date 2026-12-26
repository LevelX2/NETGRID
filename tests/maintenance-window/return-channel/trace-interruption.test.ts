import { expect, it } from "vitest";
import {
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  moveRunnerCardToGrip,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  amount,
  apply,
  beginTrace,
  CHANNEL,
  fixture,
  offer,
  select,
} from "./fixture";

it.each([
  {
    ice: 458,
    next: /^card_implementation\.trash_installed_program:/,
    profile: "modern_open",
  },
  {
    ice: 72,
    next: /^v120\.event_modification\.prevent$/,
    profile: "modern_open",
  },
  {
    ice: 440,
    next: /^trace_success\.hardware_wrecker:/,
    profile: "modern_open",
  },
  {
    ice: 458,
    next: /^card_implementation\.trash_installed_program:/,
    profile: "classic_blind",
  },
  {
    ice: 440,
    next: /^trace_success\.hardware_wrecker:/,
    profile: "classic_blind_corp_ties",
  },
] as const)(
  "keeps the payment on the reveal before $ice suspends ($profile)",
  ({ ice, next, profile }) => {
    const blind = profile !== "modern_open";
    const f = fixture(ice === 440 ? 2 : 1, profile, false, blind);
    let initial = f.state;
    // Controlled starting position. Run, bids, payment and continuation use legal actions.
    initial.cardInstances[f.ice]!.definitionId = ice;
    if (ice === 72)
      Object.values(initial.cardInstances).find(
        (c) => c.definitionId === 631,
      )!.definitionId = 340;
    for (const def of ice === 458 ? [591, 598] : ice === 72 ? [340] : []) {
      const id = moveRunnerCardToGrip(initial, def);
      initial = apply(
        initial,
        offer(
          initial,
          "runner",
          (a) => a.type === "install_card" && a.source === id,
        ),
      );
    }
    initial.cardInstances[f.operation]!.definitionId = 537;
    const tracker = putCorpRootInRemote(initial, 537);
    Object.assign(initial.cardInstances[tracker]!, {
      faceup: true,
      rezzed: true,
      counters: { bit: 0 },
    });
    const corpBid = blind ? 4 : 1;
    const started = beginTrace(initial);
    const origin = {
      traceId: started.trace!.traceId,
      traceSourceRunId: started.run!.runId,
    };
    let state = amount(started, corpBid);
    if (blind)
      state = select(
        state,
        state.pendingChoice!.options.find((o) => o.value === f.link)!.id,
      );
    else if (state.trace?.status === "base_link") state = select(state, "pass");
    state = amount(state, 1);
    for (const [index] of f.sources.entries()) {
      if (blind) {
        const hidden = getPlayerView(state, "corp").publicEvents.at(
          -1,
        )!.publicPayload;
        expect(hidden.traceBidsRevealed).toBe(false);
        expect(hidden.runnerBid).toBeUndefined();
        expect(hidden.traceLinkCreditPayments).toBeUndefined();
      }
      state = amount(state, index === 0 ? 1 : 0);
    }
    expect(state.pendingChoice?.source).toMatch(next);
    expect(
      f.sources.map((id) => state.cardInstances[id]!.counters?.bit).sort(),
    ).toEqual(ice === 440 ? [1, 2] : [1]);
    const final = select(state, state.pendingChoice!.options[0]!.id);
    expect(state.cardInstances[tracker]!.counters?.bit).toBe(
      ice === 458 ? 0 : 1,
    );
    expect(final.cardInstances[tracker]!.counters?.bit).toBe(1);
    const steps = final.eventLog.slice(initial.eventLog.length);
    const replay = replayEvents(initial, steps);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(final));
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(final, side).publicEvents.slice(
        -steps.length,
      );
      expect(
        getPlayerView(replay.state, side).publicEvents.slice(-steps.length),
      ).toEqual(events);
      const paid = events.at(-2)!.publicPayload;
      expect(paid).toMatchObject({
        ...origin,
        sourceDefinitionId: ice,
        traceStep: "runner_bid",
        traceBidsRevealed: true,
        traceSuccessful: true,
        corpBid,
        runnerBid: 1,
        runnerCreditsSpent: 0,
        traceLinkCreditsSpent: 1,
      });
      expect(paid.traceLinkPaymentAmount).toBeUndefined();
      expect(
        paid.traceLinkCreditPayments
          ?.map((p) => [p.sourceDefinitionId, p.amount, p.remaining])
          .sort(),
      ).toEqual(
        ice === 440
          ? [
              [CHANNEL, 0, 2],
              [CHANNEL, 1, 1],
            ]
          : [[CHANNEL, 1, 1]],
      );
      expect(
        events.filter((e) => e.publicPayload.traceLinkCreditPayments),
      ).toHaveLength(1);
      const resumed = events.at(-1)!.publicPayload;
      const increment = ice === 458 ? resumed : paid;
      expect(increment).toMatchObject({
        hackerTrackerCountersAdded: 1,
        traceHostedCreditsAdded: 1,
      });
      for (const key of [
        "hackerTrackerCountersAdded",
        "traceHostedCreditsAdded",
      ] as const)
        expect(
          events.filter((e) => e.publicPayload[key] !== undefined),
        ).toHaveLength(1);
      expect(resumed.traceLinkCreditsSpent).toBeUndefined();
      expect(resumed.runnerBid).toBeUndefined();
      expect(resumed.corpBid).toBeUndefined();
      expect(resumed).toMatchObject(
        ice === 72
          ? { damageAmount: 1 }
          : ice === 458
            ? {
                ...origin,
                traceStep: "program_trash",
                trashedCardType: "program",
                runnerRunLockCreditCost: 1,
              }
            : { trashedCardType: "hardware", damageAmount: 2 },
      );
    }
  },
);
