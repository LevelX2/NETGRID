import { describe, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import { creditGainCount } from "./credit-gain-count";
import { projectedCreditGain } from "./installed-unrezzed-ice-condition";
import {
  apply,
  MECHANIC_SMOKE_GAMES,
} from "../test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../test-fixtures/index-test-helpers";

describe("counted credit gains", () => {
  function corpMain(seed: string): GameState {
    return apply(
      MECHANIC_SMOKE_GAMES.assetNodeEffects(seed),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
  }

  it("counts each public unit from the current state", () => {
    const state = corpMain("credit-gain-count");
    const count = (per: Parameters<typeof creditGainCount>[2]) =>
      creditGainCount(state, "runner", per);
    expect(count({ of: "rezzed_corp_root_cards" })).toBe(0);
    const node = addRezzedCorpRootForTest(state, 1160, "r2", "count-node");
    addRezzedCorpRootForTest(state, 1173, "hq", "count-upgrade");
    expect(count({ of: "rezzed_corp_root_cards" })).toBe(2);
    state.cardInstances[node]!.rezzed = false;
    expect(count({ of: "rezzed_corp_root_cards" })).toBe(1);

    Object.assign(state.runnerTurnFlags!, {
      runAttemptsThisTurn: 3,
      corpRezzedIceThisTurn: 2,
      stolenAgendaAdvancementCountersLastTurn: 5,
    });
    expect(count({ of: "runner_runs_this_turn" })).toBe(3);
    expect(count({ of: "corp_ice_rezzed_this_turn" })).toBe(2);
    expect(count({ of: "stolen_agenda_advancement_last_runner_turn" })).toBe(5);
  });

  it("counts a source's counters before its own costs, and never guesses a source", () => {
    const state = corpMain("credit-gain-count-source");
    const source = addRezzedCorpRootForTest(state, 1160, "r2", "source");
    state.cardInstances[source]!.advancementCounters = 2;
    const per = { of: "source_advancement_counters" } as const;
    expect(creditGainCount(state, "corp", per, { sourceCardId: source })).toBe(
      2,
    );
    expect(
      creditGainCount(state, "corp", per, {
        sourceCardId: source,
        sourceAdvancementCountersBeforeCosts: 4,
      }),
    ).toBe(4);
    expect(() => creditGainCount(state, "corp", per)).toThrow(
      "credit_gain_count_source_missing",
    );
  });

  it.each([0, 1, 4])("pays the printed rate %i per unit", (amount) => {
    const state = corpMain(`credit-gain-rate-${amount}`);
    state.runnerTurnFlags!.runAttemptsThisTurn = 3;
    expect(
      projectedCreditGain(state, "runner", {
        kind: "gain_credits",
        recipient: "controller",
        amount,
        per: { of: "runner_runs_this_turn" },
        visibility: "public",
      }),
    ).toBe(3 * amount);
  });

  it("rejects a count that is not a whole nonnegative number", () => {
    const state = corpMain("credit-gain-count-invalid");
    state.runnerTurnFlags!.runAttemptsThisTurn = -1;
    expect(() =>
      creditGainCount(state, "runner", { of: "runner_runs_this_turn" }),
    ).toThrow("credit_gain_count_invalid:runner_runs_this_turn");
  });
});
