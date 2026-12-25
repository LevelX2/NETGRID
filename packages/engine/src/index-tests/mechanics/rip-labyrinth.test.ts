import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../index";
import { bindMatchActionOffer } from "../../game/player-offer";
import {
  apply,
  cardCounterAmount,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { labyrinthEncounter } from "../../../../../tests/cards/labyrinth/fixture";

it.each(
  [false, true].flatMap((temporary) =>
    [0, 3].map((amount) => ({ temporary, amount })),
  ),
)(
  "offers two separate breaks at the same per-routine price ($amount counters, Dreff $temporary)",
  ({ temporary, amount }) => {
    const { before, encounter, ice, breaker, secondCopy } = labyrinthEncounter({
      amount,
      temporary,
      credits: 4 + 2 * (1 + amount),
    });
    expect(encounter.corp.credits).toBe(0);
    expect(encounter.run?.encounteredIceId).toBe(ice);
    const runnerIceRef = (state: typeof encounter) => {
      if (temporary) {
        const position = state.specialZones!.setAside.indexOf(ice);
        expect(position).toBeGreaterThanOrEqual(0);
        return `hs${position.toString(36)}`;
      }
      const installation = state.cardInstances[ice]!.publicInstallation;
      expect(installation).toMatch(/^installed-position-v2:\d+$/);
      return installation;
    };
    for (const side of ["corp", "runner"] as const) {
      const shown = getPlayerView(encounter, side);
      if (side === "runner") {
        expect(JSON.stringify(shown)).not.toContain(secondCopy);
        expect(JSON.stringify(shown)).not.toContain(JSON.stringify(ice));
      }
      const ref = side === "corp" ? ice : runnerIceRef(encounter);
      expect(shown.run?.encounteredIce).toMatchObject({
        instanceId: ref,
        known: true,
        definitionId: 1125,
        effectiveRunQuote: { iceInstanceId: ref },
      });
      const quote = shown.run?.encounteredIce?.effectiveRunQuote;
      expect(quote?.breakSubroutineAdditionalCostPerSubroutine ?? 0).toBe(
        amount,
      );
      expect(quote?.subroutines).toMatchObject(
        [0, 1].map(() => ({
          type: "end_the_run_if_runner_icebreaker_counter",
          runnerIcebreakerCounterConditionMet: amount > 0,
        })),
      );
    }
    const unbroken = apply(
      encounter,
      "runner",
      (a) => a.type === "continue_run",
    );
    expect(Boolean(unbroken.run)).toBe(amount === 0);
    let funded = encounter;
    for (let i = 0; i < 4; i++)
      funded = apply(
        funded,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === breaker,
      );
    const play = (state: typeof funded, index: number) => {
      const view = getPlayerView(state, "runner");
      const ref = runnerIceRef(state);
      expect(view.run?.encounteredIce?.instanceId).toBe(ref);
      const numbered = buildMatchPlayerOffer(view);
      expect(JSON.stringify(numbered)).not.toContain(JSON.stringify(ice));
      const cuts = numbered.legalActions.filter(
        (a) => a.type === "break_subroutine",
      );
      const cut = cuts.find(
        (action) =>
          action.payload?.iceId === ref &&
          action.payload?.breakerId === breaker &&
          action.payload?.subroutineIndex === index,
      );
      expect(cut).toBeDefined();
      if (!cut) throw Error("Missing exact Labyrinth subroutine offer");
      expect(cut.costs).toEqual([{ credits: 1 + amount }]);
      expect(cut.payload?.breakSubroutinePurpose).toBe(
        amount === 0 ? "unmet_end_run_no_secondary_effect" : undefined,
      );
      const binding = bindMatchActionOffer(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: cut.actionId,
        clientKnownStateVersion: state.stateVersion,
        clientKnownMatchVersion: 1,
        idempotencyKey: "labyrinth-cut-" + state.stateVersion,
      });
      if (!("action" in binding)) throw Error(binding.errorCode);
      expect(
        getLegalActions(state, "runner").find(
          (action) => action.actionId === binding.action.actionId,
        ),
      ).toMatchObject({
        type: "break_subroutine",
        payload: { iceId: ice, breakerId: breaker, subroutineIndex: index },
      });
      const played = applyAction(state, binding.action);
      if (!played.ok) throw Error(played.error.message);
      expect(played.state.run?.encounteredIceId).toBe(ice);
      expect(played.state.run?.brokenSubroutineIndexes).toContain(index);
      expect(played.state.runner.credits).toBe(
        state.runner.credits - 1 - amount,
      );
      expect(
        applyAction(played.state, {
          ...binding.action,
          idempotencyKey: "labyrinth-stale",
        }).ok,
      ).toBe(false);
      return played.state;
    };
    for (const first of [0, 1]) {
      const brokenOne = play(funded, first);
      const afterOne = apply(
        brokenOne,
        "runner",
        (a) => a.type === "continue_run",
      );
      expect(Boolean(afterOne.run)).toBe(amount === 0);
      const both = play(brokenOne, 1 - first);
      expect([...both.run!.brokenSubroutineIndexes].sort()).toEqual([0, 1]);
      expect(both.runner.credits).toBe(0);
      expect(cardCounterAmount(both, breaker, "rip")).toBe(
        amount ? amount - 1 : 0,
      );
      const after = apply(both, "runner", (a) => a.type === "continue_run");
      expect(after.run).toBeDefined();
      expect(cardCounterAmount(after, breaker, "rip")).toBe(amount || 1);
      if (temporary) expect(after.corp.archives).toContain(ice);
      const replay = replayEvents(
        before,
        after.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(after));
    }
  },
);

it("carries the marker from Variable Access Code into both inner Labyrinth break payments", () => {
  const { before, encounter, outerIce, ice, breaker } = labyrinthEncounter({
    credits: 11,
    outer: { definitionId: 1142, rezCost: 5 },
  });
  let state = encounter;
  expect(state.run?.encounteredIceId).toBe(outerIce);
  const pump = () => {
    state = apply(
      state,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === breaker,
    );
  };
  pump();
  pump();
  state = apply(
    state,
    "runner",
    (a) => a.type === "break_subroutine" && a.source === breaker,
  );
  state = apply(state, "runner", (a) => a.type === "continue_run");
  expect(cardCounterAmount(state, breaker, "rip")).toBe(1);
  state = apply(state, "runner", (a) => a.type === "continue_run");
  state = apply(state, "corp", (a) => a.type === "rez_ice" && a.source === ice);
  expect(state.corp.credits).toBe(0);
  for (let i = 0; i < 4; i++) pump();
  for (let i = 0; i < 2; i++) {
    const offer = getPlayerView(state, "runner").legalActions.find(
      (a) => a.type === "break_subroutine" && a.source === breaker,
    );
    expect(offer?.costs).toEqual([{ credits: 2 }]);
    state = apply(state, "runner", (a) => a.actionId === offer?.actionId);
  }
  expect(state.runner.credits).toBe(0);
  const passed = apply(state, "runner", (a) => a.type === "continue_run");
  expect(passed.run).toBeDefined();
  expect(cardCounterAmount(passed, breaker, "rip")).toBe(2);
  expect(
    replayEvents(before, passed.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(passed));
});
