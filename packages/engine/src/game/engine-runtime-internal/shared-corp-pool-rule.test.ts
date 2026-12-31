import { expect, it } from "vitest";
import { CARD_IMPLEMENTATIONS } from "../../card-implementations/registry";
import type { CardImplementationDefinition } from "../../card-implementations/types";
import { createGameAfterSetup } from "../create-game";
import {
  readCockroachCounterTotal,
  readIncubatorCounterTotal,
  readIncubatorStartCounterRule,
} from "./counter-turn-runtime-services";

/** Controlled malformed declarative entries only; registry is not mutated. */
const incubator = CARD_IMPLEMENTATIONS.find(
  (card) => card.cardDefinitionId === 246,
)!;
const cockroach = CARD_IMPLEMENTATIONS.find(
  (card) => card.cardDefinitionId === 225,
)!;
function pools(incubate: number, cockroach: number) {
  const state = createGameAfterSetup({ seed: "u27-pure-public-rule" });
  state.purgeableRunnerVirusCounters = { corp: { incubate, cockroach } };
  return state;
}
it("keeps the unique broad shared-pool owner and current state separate for each specific effect", () => {
  const state = pools(1, 2);
  expect(readIncubatorCounterTotal(state, [incubator, cockroach])).toBe(1);
  expect(readCockroachCounterTotal(state, [incubator, cockroach])).toBe(2);
  expect(readIncubatorStartCounterRule(state, [incubator, cockroach])).toEqual({
    kind: "positive",
    counterTotal: 1,
    sourceDefinitionId: 246,
  });
  state.purgeableRunnerVirusCounters!.corp!.incubate = 4;
  state.purgeableRunnerVirusCounters!.corp!.cockroach = 1;
  expect(readIncubatorStartCounterRule(state, [incubator, cockroach])).toEqual({
    kind: "positive",
    counterTotal: 4,
    sourceDefinitionId: 246,
  });
  expect(readCockroachCounterTotal(state, [incubator, cockroach])).toBe(1);
  state.purgeableRunnerVirusCounters!.corp!.incubate = 0;
  expect(readIncubatorStartCounterRule(state, [incubator, cockroach])).toEqual({
    kind: "empty",
    counterTotal: 0,
  });
  delete state.purgeableRunnerVirusCounters;
  expect(readIncubatorCounterTotal(state, [incubator, cockroach])).toBe(0);
  expect(readCockroachCounterTotal(state, [incubator, cockroach])).toBe(0);
});
it.each([0, 1])(
  "requires exactly one broad owner before any pool-dependent validation at pool %i",
  (count) => {
    const state = pools(count, count);
    const missingMessage =
      "Expected exactly one shared Corp-pool Incubator effect owner; received 0.";
    const duplicateMessage =
      "Expected exactly one shared Corp-pool Incubator effect owner; received 2.";
    for (const read of [
      readIncubatorCounterTotal,
      readIncubatorStartCounterRule,
    ]) {
      expect(() => read(state, [cockroach])).toThrow(missingMessage);
      expect(() => read(state, [incubator, cockroach, incubator])).toThrow(
        duplicateMessage,
      );
    }
    expect(() => readCockroachCounterTotal(state, [incubator])).toThrow(
      "Expected exactly one shared Corp-pool Cockroach effect owner; received 0.",
    );
    expect(() =>
      readCockroachCounterTotal(state, [cockroach, incubator, cockroach]),
    ).toThrow(
      "Expected exactly one shared Corp-pool Cockroach effect owner; received 2.",
    );
    const nonShared = structuredClone(incubator);
    nonShared.virusCounter!.addOnSuccessfulRun!.counterScope = {
      kind: "source_card",
    };
    expect(() =>
      readIncubatorStartCounterRule(state, [nonShared, cockroach]),
    ).toThrow(missingMessage);
  },
);
it.each([
  { rollPerCounter: false, successDieValue: 6 },
  { rollPerCounter: true, successDieValue: 5 },
])(
  "validates the actual Incubator die rule only for positive pool ($rollPerCounter, $successDieValue)",
  (bad) => {
    const invalid = structuredClone(incubator) as CardImplementationDefinition;
    Object.assign(invalid.virusCounter!.startOfRunnerTurn!, bad);
    expect(readIncubatorCounterTotal(pools(1, 0), [invalid])).toBe(1);
    expect(readIncubatorStartCounterRule(pools(0, 0), [invalid])).toEqual({
      kind: "empty",
      counterTotal: 0,
    });
    expect(() => readIncubatorStartCounterRule(pools(1, 0), [invalid])).toThrow(
      "Expected exactly one installed virus-counter owner for incubator_duplicate_virus_counter; received 0.",
    );
    // Broad ambiguity must still win, even if only one entry would pass the
    // stronger die-parameter check.
    expect(() =>
      readIncubatorStartCounterRule(pools(1, 0), [invalid, incubator]),
    ).toThrow(
      "Expected exactly one shared Corp-pool Incubator effect owner; received 2.",
    );
  },
);
