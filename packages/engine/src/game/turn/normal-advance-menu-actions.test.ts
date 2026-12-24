import { afterEach, expect, it, vi } from "vitest";
import {
  applyAction,
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashGameState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  fixture,
  fundedAdvanceSource,
  apply,
  advance,
  choose,
  ON_CALL,
} from "../../../../../tests/maintenance-window/prefabrication-line/fixture";
import * as registry from "../../card-implementations/registry";
import { resumeNormalAdvanceRewards } from "./normal-advance-rewards";

afterEach(() => vi.restoreAllMocks());

function variants(f: ReturnType<typeof fixture>) {
  return getLegalActions(f.state, "corp").filter(
    (action) =>
      action.type === "advance_card" &&
      action.source === f.target &&
      action.payload?.normalAdvanceSelectedSourceIds !== undefined,
  );
}

it.each([
  ["native", 1],
  ["native", 2],
  ["native", 3],
  ["numbered", 1],
  ["numbered", 2],
  ["numbered", 3],
] as const)(
  "executes every independently chosen subset using its exact %s offer with %i active copies",
  (mode, copies) => {
    const f = fixture(copies, ON_CALL);
    const actions = variants(f);
    expect(actions).toHaveLength(2 ** copies);
    expect(new Set(actions.map((a) => a.actionId)).size).toBe(2 ** copies);
    for (const action of actions) {
      const paidCount = String(action.payload!.normalAdvanceSelectedSourceIds)
        .split(",")
        .filter(Boolean).length;
      expect(action.costs).toEqual([
        { clicks: 1, credits: 1 + copies * paidCount },
      ]);
      const before = hashGameState(f.state);
      let result;
      if (mode === "native")
        result = applyAction(f.state, {
          matchId: f.state.matchId,
          side: "corp",
          actionId: action.actionId,
          clientKnownStateVersion: f.state.stateVersion,
        });
      else {
        const offered = buildMatchPlayerOffer(
          getPlayerView(f.state, "corp"),
        ).legalActions.find(
          (a) =>
            a.type === "advance_card" &&
            a.source === f.target &&
            a.payload?.normalAdvanceSelectedSourceIds ===
              action.payload!.normalAdvanceSelectedSourceIds,
        )!;
        result = applyMatchActionOffer(f.state, {
          matchId: f.state.matchId,
          side: "corp",
          actionId: offered.actionId,
          clientKnownStateVersion: f.state.stateVersion,
          clientKnownMatchVersion: 1,
          idempotencyKey: `advance-${offered.actionId}`,
        });
      }
      if (!result.ok) throw Error(result.error.code);
      const state = result.state;
      expect(hashGameState(f.state)).toBe(before);
      expect(state.corp.credits).toBe(9 - copies * paidCount);
      expect(state.corp.clicks).toBe(2);
      expect(state.corpDevelopment.basicAdvanceCount).toBe(1);
      expect(state.cardInstances[f.target]!.advancementCounters).toBe(
        1 + paidCount,
      );
      expect(state.pendingChoice).toBeUndefined();
      expect(state.pendingNormalAdvanceRewards).toBeUndefined();
      const event = getPlayerView(state, "runner").publicEvents.at(-1)!;
      const effects = event.publicPayload.resolvedEffects ?? [];
      expect(
        effects
          .filter((e) => e.counterMutation?.counterType === "advancement")
          .map((e) => [e.counterMutation!.before, e.counterMutation!.after]),
      ).toEqual(
        Array.from({ length: paidCount }, (_, index) => [index + 1, index + 2]),
      );
      expect(event.publicPayload.normalAdvanceOutcomes).toHaveLength(copies);
      expect(
        event.publicPayload.normalAdvanceTargetDefinitionId,
      ).toBeUndefined();
      const publicJson = JSON.stringify(event.publicPayload);
      expect(publicJson).not.toContain(f.target);
      for (const id of f.sources) expect(publicJson).not.toContain(id);
      expect(publicJson).not.toContain("normalAdvanceSelectedSourceIds");
      expect(validateGameState(state).ok).toBe(true);
      expect(
        getLegalActions(state, "corp").filter(
          (a) => a.payload?.normalAdvanceSelectedSourceIds !== undefined,
        ),
      ).toEqual([]);
      const replay = replayEvents(
        f.state,
        state.eventLog.slice(f.state.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashGameState(replay.state)).toBe(hashGameState(state));
    }
  },
);

it.each([
  { price: 0, amount: 2 },
  { price: 2, amount: 3 },
])(
  "keeps basic discounts and source price $price / amount $amount independent in the quote and execution",
  ({ price, amount }) => {
    const f = fixture(2);
    const bank = fundedAdvanceSource(f.state);
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const value = original(id);
        return id === 722
          ? {
              ...value!,
              normalAdvanceReward: {
                ...value!.normalAdvanceReward!,
                creditCostBasis: "fixed",
                creditCost: price,
                amount,
              },
            }
          : value;
      },
    );
    const actions = variants(f);
    expect(actions.map((a) => a.costs[0]!.credits).sort()).toEqual([
      0,
      price,
      price,
      2 * price,
    ]);
    const selected = actions.find(
      (a) => a.payload!.normalAdvanceCounterAmount === 1 + 2 * amount,
    )!;
    const state = apply(f.state, selected);
    expect(state.corp.credits).toBe(10 - 2 * price);
    expect(bank.balance(state)).toBe(bank.before - 1);
    expect(state.cardInstances[f.target]!.advancementCounters).toBe(
      1 + 2 * amount,
    );
    expect(state.corpDevelopment.basicAdvanceCount).toBe(1);
    expect(state.eventLog.at(-1)!.publicPayload.basicAdvanceCreditCost).toBe(0);
  },
);

it("offers only affordable bonuses and consumes the fort occasion on ordinary development", () => {
  const f = fixture(2);
  f.state.corp.credits = 1;
  const [normal] = variants(f);
  expect(variants(f)).toHaveLength(1);
  expect(normal!.payload!.normalAdvanceSelectedSourceIds).toBe("");
  const state = apply(f.state, normal!);
  expect(state.corp.credits).toBe(0);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.normalRootAdvanceThisTurn!.serverIds).toContain("r1");
});

it("rejects stale, newly unaffordable and no longer active bound variants without mutation", () => {
  for (const reason of ["stale", "budget", "source"] as const) {
    const f = fixture(1);
    const action = variants(f).find(
      (a) => a.payload!.normalAdvanceCounterAmount === 2,
    )!;
    if (reason === "budget") f.state.corp.credits = 1;
    if (reason === "source")
      f.state.cardInstances[f.sources[0]!]!.rezzed = false;
    const before = hashGameState(f.state);
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion:
        f.state.stateVersion - (reason === "stale" ? 1 : 0),
    });
    expect(result.ok).toBe(false);
    expect(hashGameState(result.state)).toBe(before);
    expect(hashGameState(f.state)).toBe(before);
  }
});

it("discards preselection at an intervening choice and retains the actual remaining decisions", () => {
  const f = fixture(2);
  let state = advance(f.state, f.target);
  expect(state.corp.clicks).toBe(2);
  state.pendingNormalAdvanceRewards!.selectedSourceCardIds = [...f.sources];
  const action = getLegalActions(state, "corp")[0]!;
  resumeNormalAdvanceRewards(state, action);
  expect(
    state.pendingNormalAdvanceRewards!.selectedSourceCardIds,
  ).toBeUndefined();
  expect(state.pendingChoice).toBeDefined();
  state = choose(state, "decline");
  expect(state.corp.clicks).toBe(2);
  state = choose(state, "pay");
  expect(state.corp.clicks).toBe(2);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.pendingNormalAdvanceRewards).toBeUndefined();
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(2);
  expect(state.corp.credits).toBe(7);
});
