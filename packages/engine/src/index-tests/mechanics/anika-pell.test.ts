import { describe, expect, it } from "vitest";
import { toRunnerTurnFromCorpMain } from "../../test-fixtures/mechanic-smoke-fixtures";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { getPlayerView, hashState } from "../../index";
import {
  CARD,
  fixture,
  run,
  choose,
  assertReplay,
  endRunnerTurn,
  nextRunnerTurn,
  rez,
  base,
  install,
  apply,
  offer,
} from "../../../../../tests/maintenance-window/anika-pell/fixture";

describe("local first unsuccessful-run income", () => {
  it("uses the same trigger for native ICE end-the-run and preserves unlimited original income beside the limited copy", () => {
    let state = base();
    const ice = install(state, 445, "hq", false);
    state = ice.state;
    state = install(state, 583).state;
    state = install(state).state;
    state = toRunnerTurnFromCorpMain(state);
    const initial = structuredClone(state);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) => a.type === "rez_ice" && a.source === ice.source,
      ),
    );
    const before = state.corp.credits;
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "continue_run"),
    );
    expect(state.run).toBeUndefined();
    expect(state.corp.credits).toBe(before + 4);
    state = run(state);
    expect(state.corp.credits).toBe(before + 6);
    assertReplay(initial, state);
  });
  it("counts failures independently for each fort and turn, stacks copies and preserves replay", () => {
    const f = fixture(2);
    const initial = structuredClone(f.state);
    let state = run(f.state, "rd");
    const before = state.corp.credits;
    state = run(state, "hq", false);
    expect(state.corp.credits).toBe(before);
    state = run(state);
    expect(state.corp.credits).toBe(before + 4);
    state = run(state);
    state = run(state, "hq", false);
    expect(state.corp.credits).toBe(before + 4);
    expect(state.unsuccessfulRunnerTurnRuns?.serverIds).toEqual(["hq", "rd"]);
    const serialized = JSON.parse(JSON.stringify(state));
    expect(hashState(serialized)).toBe(hashState(state));
    state = nextRunnerTurn(endRunnerTurn(state));
    state = run(state);
    expect(state.corp.credits).toBe(before + 8);
    assertReplay(initial, state);
  });
  it("never pays retroactively after a missed first event and keeps unrezzed sources private", () => {
    const f = fixture(1, false);
    const rezCost = CARD_DEFINITIONS_BY_ID[CARD]!.rezCost!;
    const before = f.state.corp.credits;
    let state = run(f.state);
    expect(state.corp.credits).toBe(before);
    expect(
      JSON.stringify(getPlayerView(state, "runner").publicEvents.at(-1)),
    ).not.toContain("Anika");
    state = rez(state, f.sources[0]!);
    state = run(state);
    expect(state.corp.credits).toBe(before - rezCost);
    state = nextRunnerTurn(endRunnerTurn(state));
    state = run(state);
    expect(state.corp.credits).toBe(before - rezCost + 2);
  });
  it("resolves each copy through Investment Firm exactly once and restores the runner", () => {
    const f = fixture(2, true, true);
    const initial = structuredClone(f.state);
    const before = f.state.corp.credits;
    let state = run(f.state);
    expect(state.run).toBeUndefined();
    expect(state.pendingCorpCreditGainReplacement?.sourceDefinitionId).toBe(
      CARD,
    );
    expect(state.corp.credits).toBe(before);
    const firstSource = state.pendingCorpCreditGainReplacement?.sourceCardId;
    expect(f.sources).toContain(firstSource);
    expect(state.pendingCorpCreditGainReplacement?.requestedAmount).toBe(2);
    const reserveBefore = state.cardInstances[f.bank!]!.counters?.recurring_credit ?? 0;
    state = choose(state, "redirect_1");
    expect(state.corp.credits).toBe(before + 1);
    expect(state.pendingCorpCreditGainReplacement?.requestedAmount).toBe(2);
    expect(state.pendingCorpCreditGainReplacement?.sourceCardId).toBe(f.sources.find((id) => id !== firstSource));
    expect(state.cardInstances[f.bank!]!.counters?.recurring_credit).toBe(reserveBefore + 2);
    state = choose(state, "redirect_0");
    expect(state.corp.credits).toBe(before + 3);
    expect(state.cardInstances[f.bank!]!.counters?.recurring_credit).toBe(2);
    expect(state.activeSide).toBe("runner");
    expect(state.pendingRunEndCreditRewards).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    state = run(state);
    expect(state.corp.credits).toBe(before + 3);
    assertReplay(initial, state);
  });
});
