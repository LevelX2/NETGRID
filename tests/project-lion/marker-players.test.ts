import { paidStressTestFixture } from "../../packages/engine/src/test-fixtures/paid-stress-test";
import { setCardCounterForTest } from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { setGripCount } from "../../packages/engine/src/test-fixtures/first-damage-reward-fixture";
import { it, expect } from "vitest";
import {
  getPlayerView,
  applyMatchActionOffer,
  applyAction,
  hashState,
  buildMatchPlayerOffer,
} from "../../packages/engine/src/index";
import type { GameState } from "../../packages/shared/src/index";
import { markerFixture, start, answer, concealedPair } from "./marker-fixture";
import { checked, offersFor, compareMove, human } from "./players";
import { scriptedPlayer } from "./scripted-player";
import { chroniclePerspectives } from "./schlaghund-chronicle";
import { nativeInput } from "../maintenance-window/final-support/fixture";

const privateFacts =
  /executionStack|startDamage|windowAmount|firstRunnerDamageThisTurn|pendingFirstDamageRewards|counter_\d+_start_damage|drawSequenceId|returnTo"|finish_damage|continue_effects|"damageId":|"sourceOrder":/;
function inspect(s: GameState) {
  for (const side of ["runner", "corp"] as const) {
    const outputs = offersFor(s, side);
    expect(
      JSON.stringify([outputs, chroniclePerspectives(s, 0, side)]),
    ).not.toMatch(privateFacts);
    if (side === "corp") {
      const shown = JSON.stringify([
        outputs,
        chroniclePerspectives(s, 0, side),
      ]);
      for (const card of Object.values(s.cardInstances))
        if (card.definitionId === 732)
          expect(shown).not.toContain(card.instanceId);
    }
    if (s.pendingChoice && s.pendingChoice.side !== side) {
      expect(outputs.web.pendingChoice).toBeUndefined();
      expect(outputs.web.legalActions).toEqual([]);
    }
  }
}
it.each([true, false])(
  "same human, scripted and AI choices at each stop (hold %s)",
  (hold) => {
    const initial = markerFixture({ hold });
    let state = compareMove(initial, "runner", {
      type: "start_run",
      server: "rd",
    });
    for (let i = 0; i < 8 && state.pendingChoice; i++) {
      inspect(state);
      const c = state.pendingChoice;
      const id = c.source === "damage.first_suffered_draw" ? "draw" : "pass";
      const optionIndex = c.options.findIndex((o) => o.id === id);
      expect(optionIndex).toBeGreaterThanOrEqual(0);
      state = compareMove(state, c.side, {
        type: "resolve_choice",
        optionIndex,
      });
    }
    expect(state.run?.approachedIceId).toBeTruthy();
    expect(state.runner.grip).toHaveLength(0);
    expect(state.randomCounter - initial.randomCounter).toBe(4);
    inspect(state);
  },
);
it("keeps the extra Runner confirmation personal when no turn-end ability is available", () => {
  const automatic = markerFixture();
  const held = { ...automatic, reinforcedWindowHold: { runner: true } };
  const end = { type: "end_turn", source: "game_rule" } as const;
  const { view, web, ai } = offersFor(held, "runner");
  expect(ai).toEqual(nativeInput(automatic, "runner"));
  expect(held.runner.clicks).toBeGreaterThan(0);
  expect(web.legalActions.filter((a) => a.type === "end_turn")).toMatchObject([
    { ...end, payload: { runnerEndTurnActionsForgone: held.runner.clicks } },
  ]);
  const closing = checked(
    held,
    applyMatchActionOffer(held, human(held.matchId, web, end)),
  );
  const scripted = checked(
    held,
    applyAction(held, scriptedPlayer(held.matchId, view, end)),
  );
  expect(hashState(scripted)).toBe(hashState(closing));
  expect(closing.activeSide).toBe("runner");
  expect(closing.runner.clicks).toBe(0);
  expect(getPlayerView(closing, "runner").legalActions).toMatchObject([
    { ...end, payload: { runnerEndTurnFinal: true } },
  ]);
  expect(compareMove(closing, "runner", end).activeSide).toBe("corp");
  expect(compareMove(automatic, "runner", end).activeSide).toBe("corp");
});

it.each([false, true])(
  "offers Loan from Chiba trash only after entering turn end for every player (hold %s)",
  (hold) => {
    const initial = markerFixture({ hold, install: [380] });
    const loan = initial.runner.rig.resources.find(
      (id) => initial.cardInstances[id]!.definitionId === 380,
    );
    if (!loan) throw Error("missing_loan_from_chiba");
    const end = { type: "end_turn", source: "game_rule" } as const;
    expect(initial.runner.clicks).toBeGreaterThan(0);
    const before = offersFor(initial, "runner");
    for (const offer of [before.web, before.view, before.ai]) {
      expect(
        offer.legalActions.filter((a) => a.type === "end_turn"),
      ).toMatchObject([
        {
          ...end,
          payload: { runnerEndTurnActionsForgone: initial.runner.clicks },
        },
      ]);
    }
    const closing = compareMove(initial, "runner", end);
    expect(closing.runner.clicks).toBe(0);
    expect(closing.runner.credits).toBe(initial.runner.credits);
    const after = offersFor(closing, "runner");
    for (const offer of [after.web, after.view, after.ai]) {
      expect(offer.legalActions.every((a) => a.type === "end_turn")).toBe(true);
      expect(offer.legalActions.filter((a) => a.source === loan)).toMatchObject(
        [
          {
            payload: {
              cardId: loan,
              cardImplementationLifecycleAction: "end_of_runner_turn",
            },
          },
        ],
      );
    }
    const trashed = compareMove(closing, "runner", {
      type: "end_turn",
      source: loan,
    });
    expect(trashed.runner.heap).toContain(loan);
    expect(trashed.runner.credits).toBe(initial.runner.credits - 10);
    expect(compareMove(trashed, "runner", end).activeSide).toBe("corp");
  },
);

it("compares actual costs, nested draw tax, tag damage and the second copy", () => {
  let s = markerFixture({
    hardware: 340,
    copies: 2,
    tax: true,
    agendas: [724],
    hand: 4,
  });
  const credits = s.runner.credits;
  s = compareMove(s, "runner", { type: "start_run", server: "rd" });
  for (const id of [
    "pass",
    "draw",
    "take_tag",
    "pass",
    "draw",
    "pay_credit",
    "pass",
  ]) {
    const optionIndex = s.pendingChoice!.options.findIndex((o) => o.id === id);
    expect(optionIndex).toBeGreaterThanOrEqual(0);
    inspect(s);
    s = compareMove(s, "runner", { type: "resolve_choice", optionIndex });
  }
  expect(s.runner.credits).toBe(credits - 1);
  expect(s.runner.tags).toBe(1);
  expect(s.runner.grip).toHaveLength(0);
});
it("compares the Corp allocation and Runner continuation at numbered offers", () => {
  const { initial } = paidStressTestFixture(2, true);
  setGripCount(initial, 5);
  setCardCounterForTest(initial, initial.runner.identity, "cerberus", 2);
  let state = start(initial);
  for (const id of ["draw", "redirect_1", "decline"]) {
    const c = state.pendingChoice!;
    expect(c.side).toBe(id === "redirect_1" ? "corp" : "runner");
    inspect(state);
    state = compareMove(state, c.side, {
      type: "resolve_choice",
      optionIndex: c.options.findIndex((o) => o.id === id),
    });
  }
  expect(state.runner.grip).toHaveLength(2);
});
it("rejects foreign, stale, duplicate, mistargeted and unaffordable replies", () => {
  const initial = markerFixture({ tax: true });
  const choice = start(initial);
  const move = { type: "resolve_choice", option: "draw" } as const;
  const { view, web } = offersFor(choice, "runner");
  const input = human(choice.matchId, web, move);
  const native = scriptedPlayer(choice.matchId, view, move);
  const before = structuredClone(choice);
  for (const invalid of [
    { side: "corp" as const },
    { clientKnownStateVersion: choice.stateVersion - 1 },
    { selectedTargets: { serverId: "hq" } },
  ]) {
    expect(applyMatchActionOffer(choice, { ...input, ...invalid }).ok).toBe(
      false,
    );
    expect(applyAction(choice, { ...native, ...invalid }).ok).toBe(false);
  }
  const { selectedChoices: _webSelection, ...withoutWebChoice } = input;
  const { selectedChoices: _nativeSelection, ...withoutNativeChoice } = native;
  expect(applyMatchActionOffer(choice, withoutWebChoice).ok).toBe(false);
  expect(applyAction(choice, withoutNativeChoice).ok).toBe(false);
  expect(applyMatchActionOffer(choice, { ...input, actionId: 99 }).ok).toBe(
    false,
  );
  expect(applyAction(choice, { ...native, actionId: "not-offered" }).ok).toBe(
    false,
  );
  for (const selection of [
    { choiceId: 99 },
    { selectedOptionIds: [99] },
    { selectedOptionIds: [1, 1] },
  ])
    expect(
      applyMatchActionOffer(choice, {
        ...input,
        selectedChoices: { ...input.selectedChoices!, ...selection },
      }).ok,
    ).toBe(false);
  expect(
    applyAction(choice, {
      ...native,
      selectedChoices: { choiceId: "old", selectedOptionIds: ["draw"] },
    }).ok,
  ).toBe(false);
  expect(choice).toEqual(before);
  const tax = answer(choice, "draw");
  const same = structuredClone(tax);
  expect(applyMatchActionOffer(tax, input).ok).toBe(false);
  expect(applyAction(tax, native).ok).toBe(false);
  expect(
    applyAction(tax, { ...native, clientKnownStateVersion: tax.stateVersion })
      .ok,
  ).toBe(false);
  expect(tax).toEqual(same);
  const pay = { type: "resolve_choice", option: "pay_credit" } as const;
  const nativePay = scriptedPlayer(
    tax.matchId,
    getPlayerView(tax, "runner"),
    pay,
  );
  const webPay = human(
    tax.matchId,
    buildMatchPlayerOffer(getPlayerView(tax, "runner")),
    pay,
  );
  tax.runner.credits = 0;
  const hash = hashState(tax);
  expect(applyAction(tax, nativePay).ok).toBe(false);
  expect(applyMatchActionOffer(tax, webPay).ok).toBe(false);
  expect(hashState(tax)).toBe(hash);
});
it.each([false, true])(
  "keeps 373 versus 397 hidden through the first draw (hold %s)",
  (hold) => {
    const [a, b] = concealedPair(hold);
    const corp = (s: GameState) => [
      getPlayerView(s, "corp"),
      buildMatchPlayerOffer(getPlayerView(s, "corp")),
      nativeInput(s, "corp"),
      chroniclePerspectives(s, 0, "corp"),
    ];
    expect(corp(a)).toEqual(corp(b));
    function beforeDraw(s: GameState) {
      const open = start(s);
      return hold ? answer(open, "pass") : open;
    }
    const [l, r] = [beforeDraw(a), beforeDraw(b)];
    expect(corp(l)).toEqual(corp(r));
    const offers = buildMatchPlayerOffer(getPlayerView(l, "runner"));
    expect(offers.pendingChoice?.options.map((o) => o.id)).toEqual([1, 2]);
    expect(getPlayerView(l, "corp").pendingChoice).toBeUndefined();
    const next = answer(l, "draw"),
      other = answer(r, "draw");
    if (hold) {
      expect(next.pendingChoice?.source).toContain("prevent");
      expect(corp(next)).toEqual(corp(other));
      expect(next.runner.grip).not.toEqual(other.runner.grip);
    }
  },
);

it("offers the same numbered mixed marker decisions after either entry, without leaking the stack", () => {
  for (const ordered of [true, false]) {
    const initial = markerFixture({
      count: 2,
      copies: 0,
      hand: 5,
      install: ordered ? [214, 396] : [],
    });
    setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
    const opened = start(initial);
    const state = ordered ? answer(opened, "order") : opened;
    expect(state.runner.grip).toEqual(initial.runner.grip);
    expect(state.pendingChoice?.side).toBe("corp");
    inspect(state);
    const first = compareMove(state, "corp", {
      type: "resolve_choice",
      option: "cerberus",
    });
    expect(first.runner.grip).toHaveLength(3);
    inspect(first);
    const second = compareMove(first, "corp", {
      type: "resolve_choice",
      option: "mastiff",
    });
    expect(second.runner.grip).toHaveLength(0);
    expect(second.runner.clicks).toBe(initial.runner.clicks - 1);
    expect(second.runner.credits).toBe(state.runner.credits);
    expect(second.run?.approachedIceId).toBeTruthy();
    expect(second.run?.startDamage).toBeUndefined();
  }
});
