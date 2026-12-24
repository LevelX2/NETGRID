import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { bindMatchActionOffer } from "../../game/player-offer";
import {
  apply,
  cardCounterAmount,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  softReset,
  softResetFixture,
} from "../../../../../tests/cards/soft-reset/fixture";

it("charges exactly two and restores the same stealth capacity as the rules' own turn start", () => {
  const f = softResetFixture();
  expect(f.state.runner.grip).toContain(f.resetSource);
  expect([f.empty, f.partly, f.full].map((id) => cardCounterAmount(f.state, id, "bit"))).toEqual([0, 1, 3]);
  const offer = buildMatchPlayerOffer(
    getPlayerView(f.state, "runner"),
  ).legalActions.find((a) => a.source === f.resetSource)!;
  expect(offer.costs).toEqual([{ clicks: 1, credits: 2 }]);
  const binding = bindMatchActionOffer(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: offer.actionId,
    clientKnownStateVersion: f.state.stateVersion,
    clientKnownMatchVersion: 1,
    idempotencyKey: "soft-reset-numbered",
  });
  if (!("action" in binding)) throw Error(binding.errorCode);
  const old = structuredClone(f.state);
  old.runner.credits = 1;
  expect(applyAction(old, binding.action).ok).toBe(false);
  const result = applyAction(f.state, binding.action);
  if (!result.ok) throw Error(result.error.message);
  const next = result.state;
  const natural = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(f.state));
  const balance = (id: string) => cardCounterAmount(next, id, "bit");
  expect([f.empty, f.partly, f.full].map(balance)).toEqual([3, 3, 3]);
  expect([f.empty, f.partly, f.full].map(balance)).toEqual(
    [f.empty, f.partly, f.full].map((id) =>
      cardCounterAmount(natural, id, "bit"),
    ),
  );
  expect(balance(f.first)).toBe(3);
  expect(balance(f.nonStealth!)).toBe(0);
  expect(cardCounterAmount(natural, f.nonStealth!, "bit")).toBeGreaterThan(0);
  expect(cardCounterAmount(natural, f.first, "bit")).toBe(3);
  expect(next.runner.credits).toBe(0);
  expect(next.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(next.runner.heap).toContain(f.resetSource);
  expect(next.runner.grip).toEqual(f.state.runner.grip.filter((id) => id !== f.resetSource));
  expect(next.cardInstances[f.resetSource]?.zone).toEqual({ side: "runner", zone: "heap" });
  expect(next.runner.rig.programs).toEqual(f.state.runner.rig.programs);
  for (const side of ["corp", "runner"] as const) {
    const effects =
      getPlayerView(next, side).publicEvents.at(-1)?.publicPayload
        .resolvedEffects ?? [];
    expect(
      effects
        .filter((effect) => effect.sourceDefinitionId === softReset)
        .map((effect) => effect.counterMutation?.amount)
        .sort(),
    ).toEqual([2, 3, 3]);
  }
  expect(
    replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
});

it("never guesses a refresh for a depleted nonrenewing stealth pool or a card face-down", () => {
  const f = softResetFixture();
  f.state.cardInstances[f.empty]!.faceup = false;
  const result = apply(f.state, "runner", (a) => a.source === f.resetSource);
  expect(cardCounterAmount(result, f.empty, "bit")).toBe(0);
  expect(cardCounterAmount(result, f.partly, "bit")).toBe(3);
  expect(cardCounterAmount(result, f.source, "bit")).toBe(0);
});
