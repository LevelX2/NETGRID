import { expect, it } from "vitest";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
} from "../../packages/engine/src/index";
import { normalAdvanceChoiceFacts } from "../../packages/ai/src/corp/normal-advance-choice";
import { currentSideOffers } from "../../apps/server/src/current-side-offers";
import { addRezzedCorpRootForTest } from "../../packages/engine/src/test-fixtures/index-test-helpers";
import { paidStressTestFixture } from "../../packages/engine/src/test-fixtures/paid-stress-test";
import {
  fixture as traceFixture,
  beginTrace,
} from "../maintenance-window/ventriloquist/fixture";
import {
  fixture as tollFixture,
  run,
} from "../maintenance-window/identification-please/fixture";
import { paidCleanupFixture } from "../chrysalid-matrix/berlin-city-grid/fixture";
import {
  fixture as development,
  fundedAdvanceSource,
  ON_CALL,
  CARD,
  nativeInput,
} from "../maintenance-window/prefabrication-line/fixture";
import { checked, compareMove, human, offersFor } from "./players";

it.each(["runner", "corp"] as const)(
  "executes the same main action for the %s seat",
  (side) => {
    const state = side === "runner" ? tollFixture().state : development().state;
    const next = compareMove(state, side, { type: "gain_credit" });
    expect(next[side].credits).toBe(state[side].credits + 1);
    expect(next[side].clicks).toBe(state[side].clicks - 1);
  },
);

it("keeps both seats' offers while the server schedules the active seat first", () => {
  const { state, sources } = tollFixture(4, 1, "rd", false, false);
  const simultaneous = currentSideOffers(state);
  expect(simultaneous.aiDecisionSide).toBe("runner");
  for (const side of ["runner", "corp"] as const) {
    const { ai } = offersFor(state, side);
    const ids = simultaneous.bySide[side].map((a) => a.actionId);
    expect(ids.length).toBeGreaterThan(0);
    expect(ai.legalActions.map((a) => a.actionId)).toEqual(ids);
  }
  expect(simultaneous.aiDecisionActions).toEqual(simultaneous.bySide.runner);
  const next = compareMove(state, "corp", {
    type: "rez_card",
    source: sources[0]!,
  });
  expect(next.cardInstances[sources[0]!]!.rezzed).toBe(true);
});

it("keeps the paid cleanup private and rejects an unoffered answer without mutation", () => {
  const { state, node, target, capacity } = paidCleanupFixture();
  const before = hashState(state);
  const web = buildMatchPlayerOffer(getPlayerView(state, "corp"));
  expect(web.pendingChoice!.options.map((o) => o.value)).toEqual([node]);
  expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
  expect(nativeInput(state, "runner").playerView.pendingChoice).toBeUndefined();
  const move = { type: "resolve_choice", option: node } as const;
  const rejected = human(state.matchId, web, move);
  rejected.selectedChoices!.selectedOptionIds = [2];
  expect(applyMatchActionOffer(state, rejected)).toMatchObject({
    ok: false,
    error: { code: "ERR_INVALID_CHOICE" },
  });
  expect(hashState(state)).toBe(before);
  const next = compareMove(state, "corp", move);
  expect(next.corp.archives).toEqual(expect.arrayContaining([capacity, node]));
  expect(next.corp.credits).toBe(state.corp.credits);
  expect(next.pendingChoice?.advancementDistribution?.sourceServerId).toBe(
    "r1",
  );
  expect(next.cardInstances[target]!.advancementCounters).toBe(2);
  const placement = offersFor(next, "corp");
  const fort = placement.ai.playerView.servers.find((s) => s.id === "r1")!;
  const position = fort.root.findIndex((c) => c.instanceId === target);
  expect(position).toBeGreaterThanOrEqual(0);
  expect(
    placement.ai.playerView.pendingChoice!.options.map((o) => o.value),
  ).toContain(target + ":1");
  expect(
    placement.web.pendingChoice!.options.find((o) => o.value === target + ":1")!
      .metadata,
  ).toMatchObject({
    targetServerId: fort.id,
    placements: [
      {
        amount: 1,
        definitionId: fort.root[position]!.definitionId,
        rootPosition: position + 1,
        serverId: fort.id,
      },
    ],
  });
  const placed = compareMove(next, "corp", {
    type: "resolve_choice",
    option: target + ":1",
  });
  expect(placed.corp.credits).toBe(state.corp.credits);
  expect(placed.cardInstances[target]!.advancementCounters).toBe(3);
  expect(placed.pendingChoice).toBeUndefined();
});

it("preserves the Runner decision after damage and the following Corp window", () => {
  const { initial, event } = paidStressTestFixture(1, true);
  const damaged = compareMove(initial, "runner", {
    type: "play_event",
    source: event,
  });
  const choice = damaged.pendingChoice!;
  expect(choice.side).toBe("runner");
  expect(getPlayerView(damaged, "corp").pendingChoice).toBeUndefined();
  const after = compareMove(damaged, "runner", {
    type: "resolve_choice",
    option: "draw",
  });
  expect(after.runner.credits).toBe(0);
  expect(offersFor(after, "corp").web.pendingChoice!.options).toHaveLength(2);
  expect(getPlayerView(after, "runner").pendingChoice).toBeUndefined();
});

it("keeps the support action accessible while the original toll answer is suspended", () => {
  const state = run(tollFixture(1, 1, "rd", true, true, 191));
  const pay = { type: "resolve_choice", option: "pay" } as const;
  const support = compareMove(state, "runner", pay);
  expect(support.pendingChoice?.source).toBe("successful_run.tag_toll");
  expect(
    offersFor(support, "runner").web.legalActions.map((a) => a.type),
  ).toEqual(["activated_card_ability"]);
  const funded = compareMove(support, "runner", {
    type: "activated_card_ability",
  });
  const paid = compareMove(funded, "runner", pay);
  expect(paid.runner.credits).toBe(2);
  expect(paid.runner.tags).toBe(0);
  expect(paid.runnerCostPenaltySupportWindow).toBeUndefined();
});

it("keeps the extra rez alongside the Corp's bid before the trace", () => {
  const state = beginTrace(traceFixture([]));
  const ldl = addRezzedCorpRootForTest(state, 119, "r2", "lion");
  Object.assign(state.cardInstances[ldl]!, {
    rezzed: false,
    faceup: false,
    advancementCounters: 1,
  });
  expect(state.trace?.status).toBe("corp_bid");
  expect(
    offersFor(state, "corp")
      .web.legalActions.map((a) => a.type)
      .sort(),
  ).toEqual(["resolve_choice", "rez_card"]);
  const rezzed = compareMove(state, "corp", { type: "rez_card", source: ldl });
  expect(rezzed.trace?.status).toBe("corp_bid");
  expect(rezzed.cardInstances[ldl]!.rezzed).toBe(true);
  const bid = compareMove(state, "corp", { type: "resolve_choice", option: 1 });
  expect(bid.trace?.corpBid).toBe(1);
});

it("isolates a personal Corp pass from the automatic path and the waiting Runner", () => {
  const { state } = tollFixture(4, 0);
  const agenda = addRezzedCorpRootForTest(state, 415, "r1", "lion");
  Object.assign(state.cardInstances[agenda]!, { rezzed: false, faceup: false });
  const move = { type: "start_run", server: "r1" } as const;
  const automatic = compareMove(state, "runner", move);
  expect(automatic.timingPoint).toBe("access.resolve_card");
  const held = checked(
    state,
    applyMatchActionOffer(
      state,
      human(
        state.matchId,
        buildMatchPlayerOffer(getPlayerView(state, "runner")),
        move,
      ),
      { reinforcedWindowHold: { corp: true } },
    ),
  );
  const waiting = getPlayerView(held, "runner");
  expect(waiting.legalActions).toEqual([]);
  expect(waiting.pendingChoice).toBeUndefined();
  expect(JSON.stringify(waiting)).not.toContain(agenda);
  expect(getPlayerView(held, "corp").legalActions).toHaveLength(1);
  const pass = buildMatchPlayerOffer(getPlayerView(held, "corp"));
  const prompt = pass.pendingChoice!;
  expect(prompt.options).toHaveLength(1);
  const passed = checked(
    held,
    applyMatchActionOffer(held, {
      matchId: held.matchId,
      side: "corp",
      actionId: pass.legalActions[0]!.actionId,
      clientKnownMatchVersion: 101,
      clientKnownStateVersion: held.stateVersion,
      idempotencyKey: "personal-pass",
      selectedChoices: {
        choiceId: prompt.choiceId,
        selectedOptionIds: [prompt.options[0]!.id],
      },
    }),
  );
  expect(getPlayerView(passed, "corp").legalActions.map((a) => a.type)).toEqual(
    ["decline_rez"],
  );
  expect(getPlayerView(passed, "runner").legalActions).toEqual([]);
  let resumed = passed;
  for (
    let n = 0;
    n < 10 && resumed.timingPoint !== "access.resolve_card";
    n++
  ) {
    const action = [
      ...getPlayerView(resumed, "corp").legalActions,
      ...getPlayerView(resumed, "runner").legalActions,
    ].find((a) => a.type === "decline_rez" || a.type === "continue_run");
    if (!action) throw Error("missing_progress");
    resumed = checked(
      resumed,
      applyMatchActionOffer(
        resumed,
        human(
          resumed.matchId,
          buildMatchPlayerOffer(getPlayerView(resumed, action.side)),
          { type: action.type },
        ),
      ),
    );
  }
  expect(resumed.timingPoint).toBe(automatic.timingPoint);
  expect(resumed.runner.credits).toBe(automatic.runner.credits);
  expect(
    getPlayerView(resumed, "runner").legalActions.map((a) => a.type),
  ).toEqual(getPlayerView(automatic, "runner").legalActions.map((a) => a.type));
  expect(
    nativeInput({ ...state, reinforcedWindowHold: { corp: true } }, "runner"),
  ).toEqual(nativeInput(state, "runner"));
});

it("matches every advance subset to the same basic credit source and individual bonus payments", () => {
  const { state, target, sources } = development(2, ON_CALL);
  const bank = fundedAdvanceSource(state);
  const { web, ai } = offersFor(state, "corp");
  const variants = web.legalActions.filter(
    (a) =>
      a.type === "advance_card" &&
      a.payload?.normalAdvanceSelectedSourceIds !== undefined,
  );
  expect(variants).toHaveLength(4);
  const basic = web.legalActions.find(
    (a) =>
      a.type === "advance_card" &&
      a.payload?.normalAdvanceSelectedSourceIds === undefined,
  )!;
  const quote = ai.playerView.servers.find(
    (s) => s.id === "r1",
  )!.corpAdvancePlanQuote!;
  expect(quote.assumedActiveSourceCardIds).toHaveLength(1);
  expect(quote.assumedActiveSourceCardIds.join(",")).toBe(
    basic.payload!.basicAdvanceDiscountSourceCardIds,
  );
  expect(quote.basicCreditCosts[0]).toBe(basic.payload!.basicAdvanceCreditCost);
  expect(ai.legalActions.filter((a) => a.type === "advance_card")).toHaveLength(
    1,
  );
  const move = { type: "advance_card", source: target } as const;
  const advanced = compareMove(state, "corp", move);
  expect(bank.balance(advanced)).toBe(bank.before - 1);
  expect(advanced.corp.credits).toBe(state.corp.credits);
  expect(advanced.cardInstances[target]!.advancementCounters).toBe(1);
  for (const variant of variants) {
    const bundle = String(variant.payload!.normalAdvanceSelectedSourceIds);
    const selected = bundle.split(",").filter(Boolean);
    const direct = checked(
      state,
      applyMatchActionOffer(state, human(state.matchId, web, move, bundle)),
    );
    let step = advanced;
    for (const source of [...sources].sort()) {
      expect(step.pendingChoice!.sourceCardInstanceId).toBe(source);
      const facts = normalAdvanceChoiceFacts(nativeInput(step, "corp"));
      expect(facts?.source.instanceId).toBe(source);
      expect(facts?.target.instanceId).toBe(target);
      expect(facts?.target.advancementCounters).toBe(
        step.cardInstances[target]!.advancementCounters,
      );
      expect(facts?.reward).toEqual({ amount: 1, creditCost: 2 });
      const before = step;
      step = compareMove(step, "corp", {
        type: "resolve_choice",
        option: selected.includes(source) ? "pay" : "decline",
      });
      expect(bank.balance(step)).toBe(bank.balance(before));
      expect(before.corp.credits - step.corp.credits).toBe(
        selected.includes(source) ? 2 : 0,
      );
      expect(
        step.cardInstances[target]!.advancementCounters -
          before.cardInstances[target]!.advancementCounters,
      ).toBe(selected.includes(source) ? 1 : 0);
    }
    for (const end of [direct, step]) {
      expect(end.corp.credits).toBe(state.corp.credits - 2 * selected.length);
      expect(bank.balance(end)).toBe(bank.before - 1);
      expect(end.corp.clicks).toBe(state.corp.clicks - 1);
      expect(end.cardInstances[target]!.advancementCounters).toBe(
        1 + selected.length,
      );
      expect(end.pendingChoice).toBeUndefined();
    }
    expect(direct.corp).toEqual(step.corp);
    expect(direct.cardInstances).toEqual(step.cardInstances);
    for (const side of ["runner", "corp"] as const) {
      function effectsAndOffers(end: typeof state) {
        const view = getPlayerView(end, side);
        const outcomes = view.publicEvents
          .slice(state.eventLog.length)
          .flatMap((e) => {
            const values = e.publicPayload.normalAdvanceOutcomes;
            if (values === undefined) return [];
            if (!Array.isArray(values)) throw Error("invalid_outcomes");
            return values;
          });
        return {
          outcomes: outcomes.map((o) => [
            o.sourceDefinitionId,
            o.status,
            o.paidCredits,
          ]),
          offers: view.legalActions.map((a) => [
            a.type,
            a.source,
            a.costs,
            a.targetRequirements,
            a.payload,
          ]),
        };
      }
      const combined = effectsAndOffers(direct);
      expect(combined.outcomes).toEqual(
        [...sources]
          .sort()
          .map((source) => [
            CARD,
            selected.includes(source) ? "paid" : "declined",
            selected.includes(source) ? 2 : 0,
          ]),
      );
      expect(effectsAndOffers(step)).toEqual(combined);
    }
  }
});
