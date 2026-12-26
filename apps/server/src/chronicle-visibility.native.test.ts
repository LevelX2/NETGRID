import { buildAiDecisionInputDto } from "@netgrid/ai";
import {
  CARD_DEFINITIONS_BY_ID,
  getPlayerView,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { hiddenTwin } from "@netgrid/engine/test-fixtures/hidden-information-twin";
import type { GameState, PublicGameEvent, Side } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import * as anika from "../../../tests/maintenance-window/anika-pell/fixture";
import * as front from "../../../tests/maintenance-window/front-money/fixture";
import { fixtureInstalled } from "../../../tests/cards/interface-upgrade/fixture";
import {
  interceptedBreak,
  publicBreakerSteps,
  settleCrowbar,
  strengthAfterPump,
  respond,
  useWorm,
  wormEncounter,
} from "../../../tests/maintenance-window/final-support/chronicle-worm.fixture";
import { paidPump } from "../../../tests/maintenance-window/final-support/chronicle-pump.fixture";
import * as support from "../../../tests/maintenance-window/final-support/fixture";
import * as reserve from "../../../tests/chrysalid-matrix/lady-butterfield/fixture";
import * as channel from "../../../tests/maintenance-window/return-channel/fixture";
import * as cycles from "../../../tests/maintenance-window/cycles-for-lease/fixture";
import {
  projectEngineEventToServerRecord,
  projectReplayEventsForPerspective,
} from "./event-projection";
import { spectatorEvent } from "./spectator-view";

function projection(state: GameState, start: number) {
  const records = state.eventLog
    .slice(start)
    .map((event) =>
      projectEngineEventToServerRecord(state.matchId, event, false, 7),
    );
  function recipient(side: Side) {
    const view = getPlayerView(state, side);
    const events = view.publicEvents.slice(-records.length);
    const dto = buildAiDecisionInputDto({
      side,
      playerView: view,
      eventTail: events,
      legalActions: view.legalActions,
      difficulty: "normal",
      seed: "public-scenario",
      decisionId: "chronicle-visibility",
      actionNumber: state.stateVersion,
      profileId: "chronicle",
    });
    const tail = dto.eventTail;
    const history = dto.playerView.publicEvents.slice(-records.length);
    for (const feed of [tail, history]) {
      expect(feed.map((e) => e.eventId)).toEqual(events.map((e) => e.eventId));
      for (const { publicPayload } of feed) {
        expect(publicPayload).not.toHaveProperty("chronicleParts");
        expect(publicPayload).not.toHaveProperty("nextTurnSide");
        for (const effect of publicPayload.resolvedEffects ?? [])
          expect(effect).not.toHaveProperty("atTurnStart");
      }
    }
    return {
      events,
      tail,
      history,
      replay: projectReplayEventsForPerspective(records, side),
    };
  }
  return {
    corp: recipient("corp"),
    runner: recipient("runner"),
    observer: records.map((r) => spectatorEvent(r.publicPayload)),
  };
}

function twins(before: GameState, advance: (state: GameState) => GameState) {
  const ice = before.corp.servers.find((s) => s.id === "hq")!.ice[0];
  const first = ice ?? before.corp.rd[0]!;
  if (ice) expect(before.cardInstances[ice]!.rezzed).toBeFalsy();
  const second = before.corp.rd.find(
    (id) =>
      (!ice ||
        CARD_DEFINITIONS_BY_ID[before.cardInstances[id]!.definitionId]!.type ===
          "ice") &&
      before.cardInstances[id]!.definitionId !==
        before.cardInstances[first]!.definitionId,
  )!;
  expect(second).toBeDefined();
  const other = hiddenTwin(before, first, second);
  other.seed = "unpublished-twin-seed";
  const start = before.eventLog.length;
  const left = advance(before);
  const right = advance(other);
  expect(hashState(left)).not.toBe(hashState(right));
  const result = projection(left, start);
  expect(projection(right, start)).toEqual(result);
  expect(left.eventLog.at(-1)!.stateHashAfter).not.toEqual(
    right.eventLog.at(-1)!.stateHashAfter,
  );
  expect(JSON.stringify(result)).not.toMatch(
    /stateHash|privatePayload|ownerBindings|randomDraw|randomCounter|"seed"|unpublished-twin-seed/i,
  );
  for (const id of [first, second])
    expect(JSON.stringify(result)).not.toContain(JSON.stringify(id));
  for (const events of [
    result.observer,
    result.corp.replay,
    result.runner.replay,
  ]) {
    expect(events.every((e) => e.historyRevision === 7)).toBe(true);
    expect(events.map(({ historyRevision: _, ...e }) => e)).toEqual(
      result.runner.events,
    );
    for (const id of Object.keys(before.cardInstances))
      expect(JSON.stringify(events)).not.toContain(JSON.stringify(id));
  }
  return result;
}

describe("chronicle visibility at public and owner boundaries", () => {
  it("binds two origins and the public redirect target without publishing hidden references", () => {
    const { state, sources, bank } = anika.fixture(2, true, true);
    expect(state.corp.servers.find((s) => s.id === "hq")!.ice).toHaveLength(1);
    const shown = twins(state, (s) =>
      anika.choose(anika.choose(anika.run(s), "redirect_1"), "redirect_0"),
    );
    function check(events: PublicGameEvent[], own: boolean) {
      const entries = events
        .map((e) => e.publicPayload)
        .filter((p) => p.chronicleParts);
      const ref = (id: string) =>
        own ? id : state.cardInstances[id]!.publicInstallation;
      const [a, b] = [entries[0]!, entries[1]!].map(
        (e) => e.chronicleParts!.at(-1)!.originStateVersion,
      );
      expect(b).toBeGreaterThan(a!);
      expect(
        entries.map((e) =>
          e.chronicleParts!.map((p) => [
            p.originStateVersion,
            p.step,
            p.sourceDefinitionId,
          ]),
        ),
      ).toEqual([
        [[a, 0, anika.CARD]],
        [
          [a, 1, anika.CARD],
          [b, 0, anika.CARD],
        ],
        [[b, 1, anika.CARD]],
      ]);
      const windows = entries.map((e) => e.creditGainReplacement!);
      const openings = windows
        .slice(0, 2)
        .map((w) => w.opened!.sourceCardInstanceId);
      expect([...openings].sort()).toEqual(sources.map(ref).sort());
      expect(
        windows.slice(1).map((w) => w.resolved!.sourceCardInstanceId),
      ).toEqual(openings);
      expect(windows[1]!.resolved!.targetCardInstanceId).toBe(ref(bank!));
    }
    check(shown.corp.events, true);
    check(shown.runner.events, false);
  });

  it("retains both public income identities across the actual turn boundary", () => {
    const f = cycles.fixture([cycles.CARD, cycles.CARD]);
    const before = cycles.runnerTurn(f.state);
    const shown = twins(before, cycles.endRunnerTurn);
    for (const side of ["corp", "runner"] as const) {
      const { events, history, tail } = shown[side];
      const payload = events.at(-1)!.publicPayload;
      expect(payload.nextTurnSide).toBe("corp");
      const effects = payload.resolvedEffects!.filter(
        (e) => e.sourceDefinitionId === cycles.CARD,
      );
      expect(effects.map((e) => e.atTurnStart)).toEqual([true, true]);
      expect(effects.map((e) => e.sourceCardInstanceId).sort()).toEqual(
        f.sources
          .map((id) =>
            side === "corp" ? id : before.cardInstances[id]!.publicInstallation,
          )
          .sort(),
      );
      for (const feed of [history, tail])
        expect(
          feed.at(-1)!.publicPayload.resolvedEffects!.map((e) => e.effectId),
        ).toEqual(payload.resolvedEffects!.map((e) => e.effectId));
    }
  });
});

it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
  "binds Trace link receipts to public installations in %s",
  (profile) => {
    const f = channel.fixture(2, profile, false, profile !== "modern_open");
    const [first, second] = f.sources as [string, string];
    const paidPosition = f.state.cardInstances[first]!.publicInstallation;
    function complete(state: GameState, bid: number, split: number) {
      let open = channel.amount(channel.beginTrace(state), 0);
      if (profile !== "modern_open")
        open = channel.select(
          open,
          open.pendingChoice!.options.find((o) => o.value === f.link)!.id,
        );
      open = channel.amount(open, bid);
      if (!bid) return open;
      // Keep the paid installation constant across twins, even when the
      // native source menu asks for the contributions in reverse order.
      const current = open.pendingChoice!.sourceCardInstanceId!;
      const chosen =
        state.cardInstances[current]!.publicInstallation === paidPosition
          ? split
          : bid - split;
      const partial = channel.amount(open, chosen);
      for (const pending of [open, partial]) {
        const shown = projection(pending, pending.eventLog.length - 1);
        for (const feed of [
          shown.corp.events,
          shown.runner.events,
          shown.corp.replay,
          shown.runner.replay,
          shown.observer,
        ]) {
          const payload = feed[0]!.publicPayload;
          for (const id of f.sources)
            expect(JSON.stringify(feed)).not.toContain(id);
          expect(payload.traceLinkCreditPayments).toBeUndefined();
          if (profile !== "modern_open") {
            expect(payload.runnerBid).toBeUndefined();
            expect(payload.traceLinkPaymentAmount).toBeUndefined();
            expect(payload.traceLinkPaymentSourceDefinitionId).toBeUndefined();
          } else if (pending === partial) {
            expect(payload.traceLinkPaymentAmount).toBe(chosen);
          }
        }
      }
      return channel.amount(partial, bid - chosen);
    }
    for (const [bid, split] of [
      [2, 2],
      [2, 1],
      [0, 0],
    ] as const) {
      const done = complete(f.state, bid, split);
      const other = complete(hiddenTwin(f.state, first, second), bid, split);
      const replay = replayEvents(
        f.state,
        done.eventLog.slice(f.state.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(done));
      const last = (state: GameState) =>
        projection(state, state.eventLog.length - 1);
      const shown = last(done);
      expect(last(replay.state)).toEqual(shown);
      const expected = f.sources.map((id) => ({
        sourceCardInstanceId: f.state.cardInstances[id]!.publicInstallation!,
        sourceDefinitionId: channel.CHANNEL,
        amount: id === first ? split : bid - split,
        remaining: 2 - (id === first ? split : bid - split),
      }));
      for (const feed of [
        shown.corp.events,
        shown.corp.replay,
        shown.runner.replay,
        shown.observer,
      ]) {
        for (const id of f.sources)
          expect(JSON.stringify(feed)).not.toContain(id);
        expect(feed[0]!.publicPayload.traceLinkCreditPayments).toEqual(
          expect.arrayContaining(expected),
        );
        expect(feed[0]!.publicPayload.traceLinkCreditPayments).toHaveLength(2);
        expect(feed[0]!.publicPayload.traceLinkPaymentAmount).toBeUndefined();
        expect(
          feed[0]!.publicPayload.traceLinkPaymentSourceDefinitionId,
        ).toBeUndefined();
      }
      expect(
        shown.runner.events[0]!.publicPayload.traceLinkCreditPayments,
      ).toEqual(
        expect.arrayContaining(
          expected.map((entry, i) => ({
            ...entry,
            sourceCardInstanceId: f.sources[i],
          })),
        ),
      );
      for (const feed of [shown.corp.history, shown.corp.tail])
        for (const id of f.sources)
          expect(JSON.stringify(feed)).not.toContain(id);
      const swapped = last(other);
      expect(swapped.observer).toEqual(shown.observer);
      expect(swapped.corp).toEqual(shown.corp);
      expect(swapped.runner.replay).toEqual(shown.runner.replay);
    }
  },
);

it("keeps emptied sources and post-bid link payments bound to the installation at payment time", () => {
  const f = channel.fixture(1, "modern_open", false, true);
  const id = f.sources[0]!;
  const ref = f.state.cardInstances[id]!.publicInstallation!;
  const open = channel.runnerBid(channel.beginTrace(f.state), 2);
  const empty = channel.amount(open, 2);
  const zero = channel.runnerBid(channel.beginTrace(f.state), 0);
  const link = channel.select(
    zero,
    zero.pendingChoice!.options.find((o) => o.value === f.link)!.id,
  );
  const post = channel.amount(link, 1);
  for (const [done, amount] of [
    [empty, 2],
    [post, 1],
  ] as const) {
    const start = f.state.eventLog.length;
    const steps = done.eventLog.slice(start);
    const replay = replayEvents(f.state, steps);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(done));
    const shown = projection(done, start);
    expect(
      projection(replay.state, replay.state.eventLog.length - steps.length),
    ).toEqual(shown);
    for (const feed of [
      shown.corp.events,
      shown.corp.replay,
      shown.runner.replay,
      shown.observer,
    ]) {
      for (const source of [id, f.link!])
        expect(JSON.stringify(feed)).not.toContain(source);
      expect(feed.at(-1)!.publicPayload.traceLinkCreditPayments).toEqual([
        {
          sourceCardInstanceId: ref,
          sourceDefinitionId: channel.CHANNEL,
          amount,
          remaining: 2 - amount,
        },
      ]);
    }
    expect(
      shown.runner.events.at(-1)!.publicPayload.traceLinkCreditPayments?.[0]
        ?.sourceCardInstanceId,
    ).toBe(id);
  }
});

it("binds Phone Freak to the paying installation when Underworld Mole trashes it in the same event", () => {
  const f = channel.fixture(1);
  const id = f.sources[0]!;
  // Controlled grip, then native installation, turn boundary, operation and payment.
  f.initial.cardInstances[id]!.definitionId = 58;
  const installed = channel.apply(
    f.initial,
    channel.offer(
      f.initial,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    ),
  );
  const ref = installed.cardInstances[id]!.publicInstallation;
  expect(ref).toBeDefined();
  let state = channel.endTurn(installed);
  state = channel.apply(
    state,
    channel.offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state = channel.apply(
    state,
    channel.offer(
      state,
      "corp",
      (a) => a.type === "play_operation" && a.source === f.operation,
    ),
  );
  const done = channel.amount(channel.runnerBid(state, 1), 1);
  expect(done.runner.heap).toContain(id);
  expect(done.runner.tags).toBeGreaterThan(0);
  const steps = done.eventLog.slice(f.initial.eventLog.length);
  const replay = replayEvents(f.initial, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(done));
  const shown = projection(done, done.eventLog.length - 1);
  expect(projection(replay.state, replay.state.eventLog.length - 1)).toEqual(
    shown,
  );
  for (const feed of [
    shown.corp.events,
    shown.corp.replay,
    shown.runner.replay,
    shown.observer,
    shown.runner.events,
  ]) {
    const p = feed[0]!.publicPayload;
    expect(p.trashedCardDefinitionId).toBe(58);
    expect(p.traceLinkCreditPayments).toEqual([
      {
        sourceCardInstanceId: feed === shown.runner.events ? id : ref,
        sourceDefinitionId: 58,
        amount: 1,
        remaining: 2,
      },
    ]);
  }
});

it.each([0, 1, 2])(
  "keeps the physical reserve key private for a withdrawal of %i",
  (amount) => {
    const f = reserve.fixture(10);
    const loaded = reserve.apply(f.state, reserve.load(f.state, f.source));
    const pending = reserve.startNextCorpTurn(loaded);
    const other = pending.corp.rd.find(
      (id) => pending.cardInstances[id]!.definitionId === reserve.CARD,
    )!;
    expect(other).toBeDefined();
    function complete(before: GameState) {
      const choice = before.pendingChoice!;
      const id = choice.sourceCardInstanceId!;
      expect(choice.choiceId).toContain(":" + id + ":");
      const done = reserve.withdraw(before, amount);
      const record = done.eventLog.at(-1)!;
      expect(record.privatePayload?.corp?.action).toMatchObject({
        selectedChoices: { choiceId: choice.choiceId },
      });
      const replay = replayEvents(before, [record]);
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(done));
      const shown = projection(done, done.eventLog.length - 1);
      expect(
        projection(replay.state, replay.state.eventLog.length - 1),
      ).toEqual(shown);
      for (const feed of [
        shown.corp.events,
        shown.runner.events,
        shown.observer,
        shown.runner.replay,
        shown.corp.replay,
      ]) {
        const p = feed[0]!.publicPayload;
        expect(p.hostedCreditWithdrawal?.resolved).toEqual({
          sourceDefinitionId: reserve.CARD,
          effectId: 0,
          maximum: 2,
          amount,
          storedCredits: 2 - amount,
          poolCredits: 10 + amount,
        });
        expect(p).not.toHaveProperty("choiceId");
      }
      expect(JSON.stringify(shown)).not.toContain(":" + id + ":");
      return shown;
    }
    const alternate = hiddenTwin(pending, f.source, other);
    expect(alternate.pendingChoice?.sourceCardInstanceId).toBe(other);
    expect(complete(alternate)).toEqual(complete(pending));
  },
);

it.each(["mixed", "hidden", "run"] as const)(
  "keeps pump payment sources public and copy-independent for %s",
  (kind) => {
    const { before, after, core, breaker } = paidPump(kind);
    const copy = Object.keys(before.cardInstances).find(
      (id) => id !== core && before.cardInstances[id]!.definitionId === 668,
    )!;
    expect(copy).toBeDefined();
    const twin =
      kind === "hidden"
        ? hiddenTwin(before, "concealed-reserve", "concealed-twin")
        : hiddenTwin(before, core, copy);
    twin.seed = "unpublished-twin-seed";
    const other = support.apply(
      twin,
      support.offered(twin, "runner", (a) => a.type === "pump_breaker" && a.source === breaker),
    );
    expect(hashState(other)).not.toBe(hashState(after));
    if (kind === "hidden") {
      for (const [initial, final, id, definition] of [
        [before, after, "concealed-reserve", 398],
        [twin, other, "concealed-twin", 54],
      ] as const) {
        expect(initial.cardInstances[id]).toMatchObject({
          definitionId: definition,
          faceup: false,
          counters: { recurring_credit: 1 },
        });
        expect(final.cardInstances[id]!.counters?.recurring_credit ?? 0).toBe(0);
      }
    }
    const visible = projection(after, before.eventLog.length);
    const alternate = projection(other, before.eventLog.length);
    expect(alternate.corp).toEqual(visible.corp);
    expect(alternate.observer).toEqual(visible.observer);
    expect(alternate.runner.replay).toEqual(visible.runner.replay);
    for (const feed of [
      visible.corp.events,
      visible.runner.replay,
      visible.corp.replay,
      visible.observer,
    ]) {
      const payload = feed[0]!.publicPayload;
      expect(payload).toMatchObject({
        breakerCreditsPaid: 2,
        breakerCreditSourceDefinitionIds: kind === "mixed" ? "668" : "",
        breakerHiddenHostedCreditsPaid: kind === "hidden" ? 1 : 0,
        breakerTemporaryCreditsPaid: kind === "run" ? 1 : 0,
        breakerBadPublicityCreditsPaid: kind === "run" ? 1 : 0,
      });
      const json = JSON.stringify(feed);
      expect(json).not.toMatch(/unpublished-twin-seed|concealed-reserve|concealed-twin|stateHash|ownerBindings/);
      for (const id of [core, copy, breaker])
        expect(json).not.toContain(JSON.stringify(id));
    }
  },
);

it("keeps the identity of an unrezzed reaction private through both paid breaker actions", () => {
  const { before, aardvarkId } = wormEncounter();
  const copy = Object.keys(before.cardInstances).find(
    (id) => id !== aardvarkId && before.cardInstances[id]!.definitionId === 561,
  )!;
  expect(copy).toBeDefined();
  const other = hiddenTwin(before, aardvarkId, copy);
  other.seed = "private-reacting-card";
  function act(initial: GameState, source: string) {
    const first = useWorm(initial, "pump_breaker");
    expect(first.pendingAardvarkBreakerContinuation?.aardvarkId).toBe(source);
    expect(getPlayerView(first, "corp").pendingChoice?.options).toHaveLength(2);
    expect(getPlayerView(first, "runner").pendingChoice?.options ?? []).toEqual(
      [],
    );
    const second = useWorm(respond(first, "decline"), "break_subroutine");
    const final = respond(second, "decline");
    expect(final.cardInstances[source]!.rezzed).toBe(false);
    const steps = final.eventLog.slice(initial.eventLog.length);
    const replay = replayEvents(initial, steps);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(final));
    const visible = projection(final, initial.eventLog.length);
    expect(
      projection(replay.state, replay.state.eventLog.length - steps.length),
    ).toEqual(visible);
    for (const feed of [
      visible.corp.events,
      visible.runner.events,
      visible.observer,
      visible.corp.replay,
      visible.runner.replay,
      visible.corp.tail,
      visible.runner.tail,
    ]) {
      expect(feed).toHaveLength(4);
      expect(JSON.stringify(feed)).not.toMatch(
        /aardvark|private-reacting-card|:561\b/iu,
      );
      for (const id of [aardvarkId, copy])
        expect(JSON.stringify(feed)).not.toContain(JSON.stringify(id));
    }
    expect(visible.observer.map((e) => e.publicPayload.resumedBreaker)).toEqual(
      [
        undefined,
        {
          kind: "strength",
          breakerDefinitionId: 286,
          amount: 1,
          duration: "current_encounter",
          strengthAfter: 3,
        },
        undefined,
        {
          kind: "broken",
          breakerDefinitionId: 286,
          iceDefinitionId: 491,
          subroutineIndexes: [0],
        },
      ],
    );
    expect(
      visible.observer.map((e) => e.publicPayload.hiddenZoneAction),
    ).toEqual([
      "breaker_reaction_opened",
      "breaker_reaction_declined",
      "breaker_reaction_opened",
      "breaker_reaction_declined",
    ]);
    for (const e of visible.observer)
      expect(e.publicPayload.abilityId).toBe(e.publicPayload.hiddenZoneAction);
    return visible;
  }
  expect(act(before, aardvarkId)).toEqual(act(other, copy));
});

it.each([
  { breaker: 242, countertrace: false },
  { breaker: 710, countertrace: false },
  { breaker: 710, countertrace: true },
] as const)(
  "binds the actual resumed breaker outcome for $breaker with another reaction $countertrace",
  ({ breaker, countertrace }) => {
    const { before, paid, pumped, attempt, continued } = publicBreakerSteps(
      breaker,
      countertrace,
    );
    const end = continued ?? pumped;
    expect(pumped.runner.credits).toBe(paid.runner.credits);
    if (breaker === 710) {
      expect(continued!.runner.credits).toBe(attempt!.runner.credits);
      expect(continued!.run!.brokenSubroutineIndexes).toEqual(
        countertrace ? [] : [0],
      );
      expect(continued!.pendingChoice?.presentationKey).toBe(
        countertrace ? "paid_break_countertrace" : undefined,
      );
      expect(
        continued!.cardInstances[
          attempt!.pendingAardvarkBreakerContinuation!.breakerId
        ]!.maintenance,
      ).toBe(true);
    } else {
      const id = paid.pendingAardvarkBreakerContinuation!.breakerId;
      expect(
        pumped.run!.breakerState!.strengthModifiersByBreakerInstanceId[id],
      ).toEqual([{ amount: 1, duration: "current_run", source: "paid_pump" }]);
    }
    const start = before.eventLog.length;
    const steps = end.eventLog.slice(start);
    const replay = replayEvents(before, steps);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
    const visible = projection(end, start);
    expect(
      projection(replay.state, replay.state.eventLog.length - steps.length),
    ).toEqual(visible);
    for (const feed of [
      visible.corp.events,
      visible.runner.events,
      visible.observer,
      visible.corp.replay,
      visible.runner.replay,
    ]) {
      expect(JSON.stringify(feed)).not.toMatch(
        /aardvark|power spike|:561\b|:1037\b/iu,
      );
      expect(feed.map((e) => e.publicPayload.resumedBreaker)).toEqual([
        undefined,
        {
          kind: "strength",
          breakerDefinitionId: breaker,
          amount: breaker === 242 ? 1 : 2,
          duration: breaker === 242 ? "current_run" : "current_encounter",
          strengthAfter: breaker === 242 ? 1 : 4,
        },
        ...(breaker === 710
          ? [
              undefined,
              {
                kind: countertrace ? "reaction" : "broken",
                breakerDefinitionId: 710,
                iceDefinitionId: 491,
                subroutineIndexes: [0],
              },
            ]
          : []),
      ]);
      for (const event of feed.filter((e) => e.publicPayload.resumedBreaker)) {
        expect(event.publicPayload.actor).toBe("corp");
        expect(event.publicPayload.breakerCreditsPaid).toBeUndefined();
        expect(event.publicPayload.creditChanges).toBeUndefined();
      }
    }
  },
);

it.each([
  { breaker: 286, strength: 4 },
  { breaker: 664, strength: 6 },
] as const)(
  "uses the legal encounter strength for direct and resumed pumps of $breaker",
  ({ breaker, strength }) => {
    for (const reaction of [true, false]) {
      const { before, wallId, after, paid } = strengthAfterPump(
        breaker,
        reaction,
      );
      expect(paid.pendingChoice?.presentationKey).toBe(
        reaction ? "aardvark_rez" : undefined,
      );
      // The highest wall that can be broken establishes the actual encounter
      // strength independently of both the chronicle and the printed strength.
      for (const delta of [0, 1]) {
        const threshold = structuredClone(after);
        const ice = threshold.cardInstances[wallId]!;
        ice.strengthModifier =
          strength +
          delta -
          CARD_DEFINITIONS_BY_ID[ice.definitionId]!.strength!;
        expect(
          getPlayerView(threshold, "runner").run!.encounteredIce!.strength,
        ).toBe(strength + delta);
        expect(
          getLegalActions(threshold, "runner").some(
            (a) =>
              a.type === "break_subroutine" &&
              threshold.cardInstances[String(a.source)]?.definitionId ===
                breaker,
          ),
        ).toBe(delta === 0);
      }
      const steps = after.eventLog.slice(before.eventLog.length);
      const replay = replayEvents(before, steps);
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(after));
      const visible = projection(after, before.eventLog.length);
      expect(
        projection(replay.state, replay.state.eventLog.length - steps.length),
      ).toEqual(visible);
      for (const feed of [
        visible.corp.events,
        visible.runner.events,
        visible.observer,
        visible.corp.replay,
        visible.runner.replay,
      ]) {
        const p = feed.at(-1)!.publicPayload;
        if (reaction)
          expect(p.resumedBreaker).toEqual({
            kind: "strength",
            breakerDefinitionId: breaker,
            amount: breaker === 664 ? 3 : 1,
            duration: "current_encounter",
            strengthAfter: strength,
          });
        else expect(p.breakerStrengthAfter).toBe(strength);
      }
    }
  },
);

it.each([false, true])(
  "binds trash prevention to a public packet across all windows (protect %s)",
  (protect) => {
    const { before, aardvarkId } = wormEncounter({
      matchId: "chronicle-prevention",
      extraBreaker: 710,
      protection: true,
    });
    const copy = Object.keys(before.cardInstances).find(
      (id) => id !== aardvarkId && before.cardInstances[id]!.definitionId === 561,
    )!;
    const other = hiddenTwin(before, aardvarkId, copy);
    other.seed = "private-reacting-card";
    function act(initial: GameState, source: string) {
      const { paid, revealed, target, end } = settleCrowbar(initial, protect);
      expect(end.corp.credits).toBe(paid.corp.credits);
      expect(end.runner.credits).toBe(paid.runner.credits);
      expect(revealed.runner.rig.programs).toContain(target);
      expect(revealed.pendingAardvarkBreakerContinuation).toBeUndefined();
      expect(revealed.cardInstances[source]!.rezzed).toBe(true);
      expect(end.runner.rig.programs.includes(target)).toBe(protect);
      expect(end.imminentEvent).toBeUndefined();
      const steps = end.eventLog.slice(initial.eventLog.length);
      const replay = replayEvents(initial, steps);
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(end));
      const visible = projection(end, initial.eventLog.length);
      expect(
        projection(replay.state, replay.state.eventLog.length - steps.length),
      ).toEqual(visible);
      const packet = `imminent_runner_trash_${revealed.stateVersion}`;
      expect(revealed.imminentEvent?.eventId).toBe(packet);
      for (const feed of [
        visible.runner.events,
        visible.corp.events,
        visible.observer,
        visible.corp.replay,
        visible.runner.replay,
      ]) {
        expect(feed.slice(1).map((e) => e.publicPayload.imminentEventId)).toEqual(
          protect ? [packet, packet, packet] : [packet, packet],
        );
        const rez = feed[1]!.publicPayload;
        expect(rez).toMatchObject({
          actor: "corp",
          cardDefinitionId: 561,
          rezCostPaid: 0,
          canceledBreaker: { kind: "strength", breakerDefinitionId: 710 },
          eventModificationWindowOpened: true,
        });
        expect(rez.trashedCount).toBeUndefined();
        expect(rez.breakerCreditsPaid).toBeUndefined();
        for (const e of feed.slice(1)) {
          expect(e.publicPayload.trashPreventionCauseDefinitionId).toBe(561);
          expect(e.publicPayload.trashPreventionTargetDefinitionIds).toBe("710");
          expect(e.publicPayload.resumedBreaker).toBeUndefined();
        }
        for (const e of feed.slice(2)) {
          expect(e.publicPayload.rezCostPaid).toBeUndefined();
          expect(e.publicPayload.canceledBreaker).toBeUndefined();
        }
        expect(feed.at(-1)!.publicPayload).toMatchObject({
          trashedCount: protect ? 0 : 1,
          preventedTrashCount: protect ? 1 : 0,
          trashedCardDefinitionId: protect ? 398 : 710,
        });
      }
      for (const id of [aardvarkId, copy, "private-reacting-card"])
        expect(JSON.stringify(visible)).not.toContain(id);
      return visible;
    }
    expect(act(before, aardvarkId)).toEqual(act(other, copy));
  },
);

it.each([286, 710] as const)(
  "reports the canceled break and immediate loss of %s without another Runner payment",
  (breaker) => {
    const { before, attempt, end } = interceptedBreak(breaker);
    const target = attempt.pendingAardvarkBreakerContinuation!.breakerId;
    expect(end.runner.heap).toContain(target);
    expect(end.runner.credits).toBe(attempt.runner.credits);
    expect(end.corp.credits).toBe(attempt.corp.credits);
    expect(end.run!.brokenSubroutineIndexes).toEqual([]);
    const steps = end.eventLog.slice(before.eventLog.length);
    const replay = replayEvents(before, steps);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
    const visible = projection(end, before.eventLog.length);
    expect(
      projection(replay.state, replay.state.eventLog.length - steps.length),
    ).toEqual(visible);
    for (const feed of [
      visible.corp.events,
      visible.runner.events,
      visible.observer,
      visible.corp.replay,
      visible.runner.replay,
    ]) {
      const p = feed.at(-1)!.publicPayload;
      expect(p).toMatchObject({
        actor: "corp",
        cardDefinitionId: 561,
        rezCostPaid: 0,
        canceledBreaker: {
          kind: "break",
          breakerDefinitionId: breaker,
          iceDefinitionId: breaker === 286 ? 491 : 635,
          subroutineIndexes: breaker === 286 ? [0] : [0, 1],
        },
        trashedCount: 1,
        trashedCardDefinitionId: breaker,
      });
      expect(p.resumedBreaker).toBeUndefined();
      expect(p.breakerCreditsPaid).toBeUndefined();
      for (const prior of feed.slice(0, -1)) {
        expect(prior.publicPayload.canceledBreaker).toBeUndefined();
        expect(prior.publicPayload.rezCostPaid).toBeUndefined();
      }
    }
  },
);

it("attributes the visible part of a run tax and keeps the remaining payer hidden", () => {
  const { state } = front.fixture(1);
  for (const [i, server] of ["hq", "rd", "archives", "hq", "rd"].entries())
    front.placeCorpRoot(state, 544, server, i);
  // Controlled counters. No claim that these cards print unrestricted recurring credits.
  const visible = fixtureInstalled(state, "visible-reserve", 631, "program");
  const other = fixtureInstalled(state, "other-visible", 631, "program");
  const hidden = fixtureInstalled(state, "hidden-reserve", 398, "resource");
  const copy = fixtureInstalled(state, "hidden-other", 54, "resource");
  for (const id of [hidden, copy])
    Object.assign(state.cardInstances[id]!, { faceup: false, rezzed: false });
  for (const id of [visible, hidden])
    state.cardInstances[id]!.counters = { recurring_credit: 1 };
  state.cardInstances[other]!.counters = { recurring_credit: 2 };
  const twin = hiddenTwin(hiddenTwin(state, hidden, copy), visible, other);
  twin.seed = "unpublished-twin-seed";
  const start = (s: GameState) => {
    const action = support.offered(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    const after = support.apply(s, action);
    expect(after.runner.credits).toBe(0);
    for (const id of [visible, other, hidden, copy])
      expect(after.cardInstances[id]!.counters?.recurring_credit ?? 0).toBe(0);
    const replay = replayEvents(s, after.eventLog.slice(s.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
    const feeds = projection(after, s.eventLog.length);
    expect(after.eventLog.length - s.eventLog.length).toBe(1);
    expect(projection(replay.state, replay.state.eventLog.length - 1)).toEqual(
      feeds,
    );
    for (const feed of [
      feeds.corp.events,
      feeds.runner.events,
      feeds.corp.replay,
      feeds.runner.replay,
      feeds.observer,
    ]) {
      expect(feed[0]!.publicPayload.runCreditPayments).toEqual([
        {
          purpose: "startTax",
          amount: 5,
          poolCredits: 1,
          hiddenHostedCredits: 1,
          causeDefinitionIds: [544, 544, 544, 544, 544],
          reserves: [
            {
              sourceDefinitionId: 631,
              amount: 1,
              remaining: 0,
              counterType: "recurring_credit",
            },
            {
              sourceDefinitionId: 631,
              amount: 2,
              remaining: 0,
              counterType: "recurring_credit",
            },
          ],
        },
      ]);
      expect(JSON.stringify(feed)).not.toMatch(
        /hidden-reserve|hidden-other|visible-reserve|other-visible|unpublished-twin-seed/,
      );
    }
    for (const dto of [feeds.corp, feeds.runner])
      for (const e of [...dto.tail, ...dto.history])
        expect(e.publicPayload).not.toHaveProperty("runCreditPayments");
    return feeds;
  };
  const first = start(state),
    second = start(twin);
  expect(second.corp).toEqual(first.corp);
  expect(second.observer).toEqual(first.observer);
  expect(second.runner.replay).toEqual(first.runner.replay);
});
