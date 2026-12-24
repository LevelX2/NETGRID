import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../card-implementations/registry";
import {
  fixture,
  advance,
  choose,
  CARD,
} from "../../../../../tests/maintenance-window/prefabrication-line/fixture";
import { getPlayerView, hashGameState, replayEvents } from "../../index";

afterEach(() => vi.restoreAllMocks());

it.each([
  { price: 0, amount: 2 },
  { price: 2, amount: 3 },
])(
  "uses declared per-copy price $price and amount $amount at the common reward owner",
  ({ price, amount }) => {
    const f = fixture(2);
    const original = registry.cardImplementationForDefinitionId;
    const source = original(CARD)!;
    // A local contract variation exercises the owner, without adding a playable test card.
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) =>
        id === CARD
          ? {
              ...source,
              normalAdvanceReward: {
                ...source.normalAdvanceReward!,
                creditCost: price,
                amount,
              },
            }
          : original(id),
    );
    const before = structuredClone(f.state);
    let state = advance(f.state, f.target);
    expect(state.corp.clicks).toBe(2);
    expect(state.pendingChoice!.options[0]!.metadata).toMatchObject({
      creditCost: 2 * price,
      amount,
    });
    state = choose(state, "pay");
    expect(state.corp.clicks).toBe(2);
    expect(state.cardInstances[f.target]!.advancementCounters).toBe(1 + amount);
    expect(state.corp.credits).toBe(9 - 2 * price);
    state = choose(state, "pay");
    expect(state.corp.clicks).toBe(2);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.pendingNormalAdvanceRewards).toBeUndefined();
    expect(state.corp.credits).toBe(9 - 4 * price);
    expect(state.cardInstances[f.target]!.advancementCounters).toBe(
      1 + 2 * amount,
    );
    expect(state.corpDevelopment.basicAdvanceCount).toBe(1);
    const effects = getPlayerView(state, "runner")
      .publicEvents.slice(before.eventLog.length)
      .flatMap((e) => e.publicPayload.resolvedEffects ?? []);
    expect(
      effects
        .filter((e) => e.counterMutation?.counterType === "advancement")
        .map((e) => e.counterMutation!.amount),
    ).toEqual([amount, amount]);
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashGameState(replay.state)).toBe(hashGameState(state));
  },
);
