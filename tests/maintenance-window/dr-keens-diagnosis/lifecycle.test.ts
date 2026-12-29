import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { expect, it } from "vitest";
import { cardSpec as nightjar } from "../../../packages/cards/src/specs/maintenance-window/mw_r04_nightjar.card-spec";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { toRunnerTurnFromCorpMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { visibleRunnerBreakExchangeFacts } from "../../../packages/engine/src/game/view/visible-runner-break-exchange";
import {
  apply,
  choose,
  offer,
  fixture,
  strength,
  strengthChanges,
  assertReplay,
} from "./fixture";

it("includes natively hosted source and recipient and keeps Afreet's independent penalty", () => {
  const f = fixture({ strain: 1, hosted: true });
  expect(f.state.cardInstances[f.sources[0]!]!.hostedOn).toBe(f.host);
  expect(f.state.cardInstances[f.breaker]!.hostedOn).toBe(f.host);
  expect(strength(f.before, f.breaker)).toBe(1);
  expect(strength(f.state, f.breaker)).toBe(3);
  f.state = apply(f.state, offer(f.state, "runner", "pump_breaker"));
  const action = offer(
    f.state,
    "runner",
    "break_subroutine",
    (a) => a.subroutineIndexes?.length === 2,
  );
  const after = apply(f.state, action);
  expect(after.run!.brokenSubroutineIndexes).toEqual([0, 1]);
  assertReplay(f.before, after);
});

it("supports the normal single break and finishes a paid overload after recipient deactivation", () => {
  const f = fixture({ ice: 691, breaker: 660 });
  let state = choose(f.state, "use");
  expect(strength(state, f.breaker)).toBe(3);
  const ordinary = offer(
    state,
    "runner",
    "break_subroutine",
    (a) => !a.costs.some((c) => c.maintenanceSourceCardId),
  );
  state = apply(state, ordinary);
  const [normal, , emergency] = nightjar.engine.icebreakerAbilities;
  expect(state.runner.credits).toBe(
    f.state.runner.credits - normal!.cost.amount,
  );
  const overload = offer(state, "runner", "break_subroutine", (a) =>
    a.costs.some((c) => c.maintenanceSourceCardId === f.breaker),
  );
  state = apply(state, overload);
  expect(state.cardInstances[f.breaker]!.maintenance).toBe(true);
  expect(state.run!.brokenSubroutineIndexes).toHaveLength(2);
  expect(state.runner.credits).toBe(
    f.state.runner.credits - normal!.cost.amount - emergency!.cost.amount,
  );
  expect(strength(state, f.breaker)).toBe(1);
  expect(
    strengthChanges(state).map((e) => [
      e.sourceCardInstanceId,
      e.targetCardInstanceId,
      e.amount,
    ]),
  ).toEqual([
    [publicInstallationOf(f.state, f.sources[0]!), publicInstallationOf(f.state, f.breaker), 2],
    [publicInstallationOf(f.state, f.sources[0]!), publicInstallationOf(f.state, f.breaker), -2],
  ]);
  expect(
    getLegalActions(state, "runner").some((a) => a.source === f.breaker),
  ).toBe(false);
  assertReplay(f.before, state);
});

it("quotes conditional break costs before/after the last marker and pays native repair outside the run", () => {
  const f = fixture({ strain: 1 });
  const quote = (state: typeof f.state) => {
    const ice = getPlayerView(state, "runner").run!.encounteredIce!;
    return visibleRunnerBreakExchangeFacts(
      state,
      f.ice,
      ice,
      ice.effectiveRunQuote!,
      2,
    );
  };
  expect(quote(f.state)).toMatchObject({
    complete: true,
    runnerBreak: { pumpCredits: 0 },
  });
  const repaired = structuredClone(f.state);
  repaired.cardInstances[f.ice]!.counters = {};
  expect(quote(repaired)).toMatchObject({
    complete: true,
    runnerBreak: { pumpCredits: 6 },
  });
  let state = structuredClone(f.before);
  const source = addRezzedCorpRootForTest(
    state,
    624,
    "rd",
    "diagnosis-regulator",
  );
  const before = structuredClone(state);
  state = apply(state, offer(state, "runner", "end_turn"));
  while (state.pendingChoice?.source === "discard_phase")
    state = choose(state, state.pendingChoice.options[0]!.id);
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  const credits = state.corp.credits,
    clicks = state.corp.clicks;
  state = apply(
    state,
    offer(state, "corp", "activated_card_ability", (a) => a.source === source),
  );
  expect(state.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
  expect(state.corp.credits).toBe(credits - 1);
  expect(state.corp.clicks).toBe(clicks - 1);
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
  );
  state = apply(
    state,
    offer(state, "corp", "rez_ice", (a) => a.source === f.ice),
  );
  if (state.activeSide === "corp")
    state = apply(state, offer(state, "corp", "continue_run"));
  expect(strength(state, f.breaker)).toBe(2);
  assertReplay(before, state);
});
