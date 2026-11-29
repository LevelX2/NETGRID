import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import type {
  GameState,
  VisibleCorpIcePostInstallFortRunQuote,
} from "../../../packages/shared/src/index";
import {
  apply,
  handCard,
  install,
  main,
  offer,
  rezzed,
  runnerMain,
  start,
  visible,
} from "./fixture";

function replayMatches(initial: GameState, state: GameState) {
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
}
function encounter(definitionId: number, breaker?: number) {
  const f = install(main(), definitionId);
  let state = runnerMain(f.state, breaker);
  state = start(state);
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "rez_ice" && a.source === f.id),
  );
  return { state, id: f.id };
}

it.each([
  [654, 4, 1],
  [655, 2, 3],
] as const)(
  "updates %i immediately after a real outer installation, counting hidden ICE",
  (definitionId, alone, layered) => {
    const f = install(main(), definitionId);
    rezzed(f.state, f.id);
    expect(visible(f.state, f.id).strength).toBe(alone);
    handCard(f.state, 491);
    const initial = structuredClone(f.state),
      credits = f.state.corp.credits;
    const outer = install(f.state, 491);
    const quote = JSON.parse(
      String(outer.action.payload?.postInstallFortRunQuoteJson),
    ) as VisibleCorpIcePostInstallFortRunQuote;
    expect(quote.complete).toBe(true);
    if (!quote.complete) throw Error(quote.reason);
    expect(quote.rezComposition).toEqual(
      definitionId === 655
        ? { status: "independent_fixed_branches" }
        : {
            status: "not_certified",
            // The existing joint-rez domain does not certify credit-loss
            // routines. Its single-layer strength quote is still exact.
            reason: "non_fixed_run_facts",
          },
    );
    const oldLayer = quote.ice.find((ice) => ice.instanceId === f.id)!;
    if (!oldLayer.rezzed)
      throw Error("Expected the already rezzed inner source");
    expect(oldLayer.effectiveRunQuote.effectiveStrength).toBe(layered);
    expect(outer.action.costs).toEqual([{ clicks: 1, credits: 1 }]);
    expect(outer.state.corp.credits).toBe(credits - 1);
    for (const side of ["runner", "corp"] as const)
      expect(visible(outer.state, f.id, side).strength).toBe(layered);
    const hidden = getPlayerView(outer.state, "runner")
      .servers.find((s) => s.id === "hq")!
      .ice.find((c) => !c.known)!;
    expect(hidden.definitionId).toBeUndefined();
    expect(hidden.strength).toBeUndefined();
    expect(JSON.stringify(hidden)).not.toContain("Wall of Static");
    replayMatches(initial, outer.state);
  },
);

it("counts only the same fort and gives neither Monitor Lizard a shared bonus", () => {
  const first = install(main(), 654, "hq"),
    second = install(first.state, 654, "rd");
  rezzed(second.state, first.id);
  rezzed(second.state, second.id);
  expect(visible(second.state, first.id).strength).toBe(4);
  expect(visible(second.state, second.id).strength).toBe(4);
  const third = install(second.state, 655, "hq");
  expect(visible(third.state, first.id).strength).toBe(1);
  expect(visible(third.state, second.id).strength).toBe(4);
});

it("counts every outside Layered Wall independently without counting itself or inner ICE", () => {
  let f = install(main(), 655);
  const first = f.id;
  f = install(f.state, 655);
  const second = f.id;
  f = install(f.state, 491);
  rezzed(f.state, first);
  rezzed(f.state, second);
  expect(visible(f.state, first).strength).toBe(4);
  expect(visible(f.state, second).strength).toBe(3);
  expect(
    visible(f.state, first, "corp").effectiveRunQuote?.effectiveStrength,
  ).toBe(4);
});

it.each([
  [654, 4, 4],
  [655, 6, 2],
] as const)(
  "uses the real %i rez cost, window, side and current strength",
  (definitionId, cost, strength) => {
    const f = install(main(), definitionId);
    let state = start(runnerMain(f.state));
    state.corp.credits = cost - 1;
    expect(
      getLegalActions(state, "corp").some((a) => a.type === "rez_ice"),
    ).toBe(false);
    state.corp.credits = cost;
    const action = offer(
      state,
      "corp",
      (a) => a.type === "rez_ice" && a.source === f.id,
    );
    expect(action.costs).toEqual([{ credits: cost }]);
    const initial = structuredClone(state);
    const wrongSide = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(wrongSide.ok).toBe(false);
    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
    });
    expect(stale.ok).toBe(false);
    state = apply(state, action);
    expect(state.corp.credits).toBe(0);
    expect(state.run?.encounteredIceId).toBe(f.id);
    expect(visible(state, f.id).strength).toBe(strength);
    replayMatches(initial, state);
  },
);

it.each([0, 1, 2, 3])(
  "loses exactly min(2, %i) Runner credits once and still resolves the independent end-run",
  (credits) => {
    const f = encounter(654);
    f.state.runner.credits = credits;
    const initial = structuredClone(f.state),
      corpCredits = f.state.corp.credits;
    const state = apply(
      f.state,
      offer(f.state, "runner", (a) => a.type === "continue_run"),
    );
    expect(state.runner.credits).toBe(Math.max(0, credits - 2));
    expect(state.corp.credits).toBe(corpCredits);
    expect(state.run).toBeUndefined();
    replayMatches(initial, state);
  },
);

it.each([5, 6, 7])(
  "executes Raptor's real partial-break passage from %i credits, rather than requiring a full break",
  (credits) => {
    const f = encounter(654, 266);
    let state = f.state;
    state.runner.credits = credits;
    const initial = structuredClone(state);
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "break_subroutine",
      ),
    ).toBe(false);
    for (let i = 0; i < 3; i++)
      state = apply(
        state,
        offer(state, "runner", (a) => a.type === "pump_breaker"),
      );
    const etr = offer(
      state,
      "runner",
      (a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 1,
    );
    state = apply(state, etr);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "continue_run"),
    );
    expect(state.run).toBeDefined();
    expect(state.runner.credits).toBe(0);
    expect(state.run?.lastPassedIceId).toBe(f.id);
    replayMatches(initial, state);
  },
);

it.each([1, 2])(
  "requires both Layered Wall ETRs to be broken: %i selected",
  (count) => {
    const f = encounter(655, 286);
    let state = f.state;
    const initial = structuredClone(state),
      credits = state.runner.credits;
    for (let i = 0; i < count; i++)
      state = apply(
        state,
        offer(state, "runner", (a) => a.type === "break_subroutine"),
      );
    expect(state.runner.credits).toBe(credits);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "continue_run"),
    );
    if (count === 1) expect(state.run).toBeUndefined();
    else expect(state.run?.lastPassedIceId).toBe(f.id);
    replayMatches(initial, state);
  },
);

it.each([
  [654, 4, 1],
  [655, 2, 3],
] as const)(
  "recomputes %i in the actual Switchyard quote, movement and following encounter",
  (definitionId, before, after) => {
    const source = install(main(), 652, "new_remote");
    let state = apply(
      source.state,
      offer(
        source.state,
        "corp",
        (a) => a.type === "rez_card" && a.source === source.id,
      ),
    );
    const passed = install(state, 491, source.serverId),
      donor = install(passed.state, definitionId, "new_remote");
    state = donor.state;
    rezzed(state, donor.id);
    expect(visible(state, donor.id).strength).toBe(before);
    state = start(runnerMain(state), source.serverId);
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "decline_rez"),
    );
    const action = offer(
      state,
      "corp",
      (a) =>
        a.payload?.fortRunWindowAbility ===
        "move_rezzed_ice_from_other_fort_to_innermost",
    );
    const quote = JSON.parse(
      String(action.payload!.corpPostPassIceMoveQuoteJson),
    );
    expect(quote.movedIce.effectiveRunQuote.effectiveStrength).toBe(after);
    const initial = structuredClone(state);
    state = apply(state, action);
    expect(
      state.corp.servers.find((s) => s.id === source.serverId)!.ice,
    ).toEqual([donor.id, passed.id]);
    expect(
      state.corp.servers.find((s) => s.id === donor.serverId)!.ice,
    ).toEqual([]);
    expect(visible(state, donor.id).strength).toBe(after);
    expect(state.cardInstances[source.id]!.maintenance).toBe(true);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "continue_run"),
    );
    expect(state.run?.encounteredIceId).toBe(donor.id);
    expect(visible(state, donor.id).effectiveRunQuote?.effectiveStrength).toBe(
      after,
    );
    replayMatches(initial, state);
  },
);
