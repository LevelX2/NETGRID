import { installRunnerProgramForTest } from "../../test-fixtures/mechanic-smoke-fixtures";
import { afterEach, expect, it, vi } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
} from "../../index";
import type { GameState } from "@netgrid/shared";
import {
  fixture,
  play,
  prevent,
} from "../../../../../tests/maintenance-window/paid-stress-test/fixture";
const parameters = vi.hoisted(() => ({
  damage: undefined as number | undefined,
  credits: undefined as number | undefined,
}));
vi.mock("@netgrid/cards/engine", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/engine")>();
  return {
    ...actual,
    engineCardByDefinitionId: (id: number) => {
      const card = actual.engineCardByDefinitionId(id);
      if (id !== 730 || !card || parameters.damage === undefined) return card;
      return {
        ...card,
        engine: {
          ...card.engine,
          abilities: (card.engine.abilities ?? []).map((a) =>
            a.kind === "on_play"
              ? {
                  ...a,
                  effects: a.effects.map((e) =>
                    e.kind === "damage"
                      ? { ...e, amount: parameters.damage! }
                      : e.kind === "gain_credits"
                        ? { ...e, amount: parameters.credits! }
                        : e,
                  ),
                }
              : a,
          ),
        },
      };
    },
  };
});
afterEach(() => {
  parameters.damage = undefined;
  parameters.credits = undefined;
});
function quote(state: GameState, source: string) {
  const hash = hashState(state);
  const action = getLegalActions(state, "runner").find(
    (a) => a.type === "play_event" && a.source === source,
  )!;
  const q = action.runnerSelfDamageEconomyQuote!;
  expect(hashState(state)).toBe(hash);
  expect(q.complete).toBe(true);
  if (!q.complete) throw Error(q.reason);
  expect(q).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source,
  });
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, "runner"))),
  ).not.toContain("runnerSelfDamageEconomyQuote");
  expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
    "runnerSelfDamageEconomyQuote",
  );
  return q;
}
it.each([
  {
    shield: false,
    paidPrevention: false,
    credits: 0,
    handAfterPlay: 3,
    cost: 0,
    damage: 2,
  },
  {
    shield: true,
    paidPrevention: false,
    credits: 0,
    handAfterPlay: 0,
    cost: 0,
    damage: 0,
  },
  {
    shield: false,
    paidPrevention: true,
    credits: 2,
    handAfterPlay: 1,
    cost: 2,
    damage: 1,
  },
])(
  "quotes real source and prevention costs: %j",
  ({ cost, damage, ...options }) => {
    const { state, sources } = fixture(options);
    const q = quote(state, sources[0]!);
    const beforeCorpView = getPlayerView(state, "corp");
    for (const id of state.runner.grip)
      expect(JSON.stringify(beforeCorpView)).not.toContain(JSON.stringify(id));
    const best = q.outcomes
      .filter((o) => !o.flatline)
      .sort(
        (a, b) => b.creditsAfter - a.creditsAfter || b.handAfter - a.handAfter,
      )[0]!;
    expect(best).toMatchObject({
      creditCost: cost,
      creditGain: 5,
      creditsAfter: options.credits + 5 - cost,
      damage,
      handAfter: options.handAfterPlay - damage,
    });
    let after = play(state, sources[0]!);
    for (const response of best.responses) {
      if (response.amount > 0) after = prevent(after, response.amount);
      else {
        const a = getLegalActions(after, "runner").find(
          (a) => a.type === "resolve_choice",
        )!;
        const result = applyAction(after, {
          matchId: after.matchId,
          side: "runner",
          actionId: a.actionId,
          clientKnownStateVersion: after.stateVersion,
          selectedChoices: {
            choiceId: after.pendingChoice!.choiceId,
            selectedOptionIds: ["pass"],
          },
        });
        if (!result.ok) throw Error(JSON.stringify(result.error));
        after = result.state;
      }
    }
    expect(after.runner.credits).toBe(best.creditsAfter);
    expect(after.runner.grip).toHaveLength(best.handAfter);
    const afterCorpView = getPlayerView(after, "corp");
    const afterRunnerView = getPlayerView(after, "runner");
    expect(afterCorpView.opponent.credits).toBe(best.creditsAfter);
    expect(afterCorpView.opponent.handCount).toBe(best.handAfter);
    expect(afterRunnerView.own.gripOrHq.map((card) => card.instanceId))
      .toEqual(after.runner.grip);
    for (const id of after.runner.grip)
      expect(JSON.stringify(afterCorpView)).not.toContain(JSON.stringify(id));
  },
);
it("does not borrow the later payout to prevent fatal earlier damage", () => {
  const { state, sources } = fixture({
    paidPrevention: true,
    credits: 0,
    handAfterPlay: 0,
  });
  const q = quote(state, sources[0]!);
  expect(
    q.outcomes.every(
      (o) =>
        o.flatline &&
        o.creditGain === 0 &&
        o.creditCost === 0 &&
        o.creditsAfter === 0,
    ),
  ).toBe(true);
  expect(play(state, sources[0]!).winner).toBe("corp");
});
it("retains consumed per-turn prevention when quoting the next source", () => {
  const { state, sources } = fixture({
    shield: true,
    copies: 2,
    handAfterPlay: 4,
  });
  const after = prevent(play(state, sources[0]!), 2);
  const q = quote(after, sources[1]!);
  expect(q.outcomes).toEqual([
    expect.objectContaining({ damage: 2, creditGain: 5, responses: [] }),
  ]);
});
it.each([
  [1, 7],
  [3, 4],
] as const)("keeps damage %i and income %i independent", (damage, credits) => {
  parameters.damage = damage;
  parameters.credits = credits;
  const { state, sources } = fixture({ handAfterPlay: 4 });
  const q = quote(state, sources[0]!);
  expect(q.damageAmount).toBe(damage);
  expect(q.outcomes).toEqual([
    expect.objectContaining({
      damage,
      creditGain: credits,
      handAfter: 4 - damage,
    }),
  ]);
  expect(play(state, sources[0]!).runner.credits).toBe(credits);
});

it("keeps a native replacement response explicitly unquoted", () => {
  const { state, sources } = fixture({ handAfterPlay: 1 });
  installRunnerProgramForTest(state, 234);
  const action = getLegalActions(state, "runner").find(
    (a) => a.type === "play_event" && a.source === sources[0],
  )!;
  expect(action.runnerSelfDamageEconomyQuote).toMatchObject({
    complete: false,
    reason: "response_required",
  });
});
