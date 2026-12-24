import { gladiatorEncounter } from "../../../../tests/cards/gladiator-2-0/fixture";
import { installationQuotePrivateBoundaryCrossed, projectLegalActionTransitionForQuote } from "../game/action-quote-projection";
import { expect, it } from "vitest";
import { getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../index";
import { apply, applyChoice, cardCounterAmount, setCardCounterForTest } from "../test-fixtures/mechanic-smoke-fixtures";
import { rollDeterministicDie } from "../game/state/draw-random";
import { RandomPurposeCode, type GameState } from "@netgrid/shared";
import { murphy, murphyAccessTranscript, murphyAccessFixture, murphyRunFixture } from "../../../../tests/cards/murphy/fixture";

function replay(before: GameState, end: GameState) {
  expect(validateGameState(end).ok).toBe(true);
  expect(replayEvents(before, end.eventLog.slice(before.eventLog.length)).actualFinalStateHash).toBe(hashState(end));
}
function receipts(state: GameState, side: "runner" | "corp") {
  return getPlayerView(state, side).publicEvents.flatMap((e) => e.publicPayload.resolvedEffects ?? []);
}
it("reveals the accessed Murphy from R&D and binds a single exact installed program", () => {
  const f = murphyAccessTranscript();
  expect(f.offered.pendingChoice).toMatchObject({
    side: "corp",
    sourceCardDefinitionId: murphy,
    presentationKey: "murphy_program_counter_target",
  });
  const chosen = f.offered.pendingChoice!.options.map((o) => o.value);
  expect(chosen).toEqual(expect.arrayContaining(f.breakers));
  expect(cardCounterAmount(f.after, f.target, "murphy")).toBe(1);
  expect(cardCounterAmount(f.after, f.breakers[0]!, "murphy")).toBe(0);
  expect(f.state.corp.rd[0]).toBe(f.source);
  expect(f.after.runner.rig.programs).toEqual(f.offered.runner.rig.programs);
  expect(f.after.cardInstances[f.target]!.zone).toEqual({ side: "runner", zone: "rig" });
  expect(chosen.slice().sort()).toEqual(f.offered.runner.rig.programs.slice().sort());
  expect(cardCounterAmount(f.after, f.nonBreaker, "murphy")).toBe(0);
  for (const side of ["corp", "runner"] as const) {
    expect(receipts(f.after, side)).toEqual(expect.arrayContaining([
      expect.objectContaining({ sourceDefinitionId: murphy, cardDefinitionId: 248, reason: "murphy_program_counter_assigned", remainingCounters: 1 }),
    ]));
    expect(getPlayerView(f.offered, side).publicEvents.some((e) => Number(e.publicPayload.publicRevealDefinitionId ?? e.publicPayload.accessCardDefinitionId ?? e.publicPayload.cardDefinitionId) === murphy ||
      String(e.publicPayload.publicRevealDefinitionIds ?? "").split(",").includes(String(murphy)),
    )).toBe(true);
  }
  replay(f.state, f.after);
});
it("offers the program target from HQ but not from Archives", () => {
  const archive = murphyAccessFixture("archives");
  expect(archive.offered.pendingChoice?.source ?? "").not.toContain("murphy");
  expect(archive.breakers.every((id) => !cardCounterAmount(archive.offered,id,"murphy"))).toBe(true);
  replay(archive.state, archive.offered);
  const hq = murphyAccessFixture("hq");
  expect(hq.offered.pendingChoice?.source).toContain("murphy");
  replay(hq.state, hq.offered);
});
it("charges one click and five credits to remove exactly one marker, not to activate the program", () => {
  const f = murphyAccessFixture();
  const state = f.state;
  const target = f.breakers[0]!;
  state.runner.credits = 5;
  setCardCounterForTest(state, target, "murphy", 2);
  const remove = (a: ReturnType<typeof getLegalActions>[number]) =>
    a.payload?.runnerAbility === "remove_program_murphy_counter" && a.source === target;
  const poor = structuredClone(state);
  poor.runner.credits = 4;
  expect(getLegalActions(poor, "runner").some(remove)).toBe(false);
  const cleaned = apply(state, "runner", remove);
  expect(cleaned.runner.credits).toBe(0);
  expect(cleaned.runner.clicks).toBe(state.runner.clicks - 1);
  expect(cardCounterAmount(cleaned, target, "murphy")).toBe(1);
  expect(cleaned.randomCounter).toBe(state.randomCounter);
  replay(state, cleaned);
});
function getSeed(returns: boolean, hit: boolean) {
  for (let i = 0; i < 40; i++) {
    const f = murphyRunFixture(i, 2, returns);
    const probe = structuredClone(f.encounter);
    const values = [0, 1].map((n) => rollDeterministicDie(probe, [
      RandomPurposeCode.MurphyProgramDie, f.breaker, probe.stateVersion, n,
    ]));
    if (values.some((v) => v >= 5) === hit) return { f, values };
  }
  throw Error("No deterministic Murphy seed");
}
it.each([false, true])("rolls both markers after a paid activation even if the first die hits (%s)", (hit) => {
  const { f, values } = getSeed(false, hit);
  const end = apply(f.encounter, "runner", (a) => a.type === "pump_breaker" && a.source === f.breaker);
  expect(end.runner.credits).toBe(f.encounter.runner.credits - 1);
  expect(end.randomCounter).toBe(f.encounter.randomCounter + 2);
  expect(end.randomDrawRecords.slice(f.encounter.randomCounter).map((draw) => draw.purpose))
    .toEqual([0, 1].map((n) => [RandomPurposeCode.MurphyProgramDie, f.breaker, f.encounter.stateVersion, n]));

  expect(end.runner.heap.includes(f.breaker)).toBe(hit);
  for (const side of ["corp", "runner"] as const) {
    expect(receipts(end, side)).toEqual(expect.arrayContaining([
      expect.objectContaining({ reason: "murphy_program_paid_ability_roll", dieRolls: values.join(","), randomEffectOutcome: hit ? "trashed" : "safe" }),
    ]));
  }
  replay(f.before, end);
});
it("records both paid-use rolls when Icepick returns without chasing it into Grip", () => {
  const { f, values } = getSeed(true, true);
  const end = apply(f.encounter, "runner", (a) => a.type === "break_subroutine" && a.source === f.breaker);
  expect(end.runner.grip).toContain(f.breaker);
  expect(end.runner.heap).not.toContain(f.breaker);
  expect(end.run?.brokenSubroutineIndexes).toHaveLength(1);
  expect(end.randomCounter).toBe(f.encounter.randomCounter + 2);
  expect(end.randomDrawRecords.slice(f.encounter.randomCounter).map((draw) => draw.purpose))
    .toEqual([0, 1].map((n) => [RandomPurposeCode.MurphyProgramDie, f.breaker, f.encounter.stateVersion, n]));

  expect(receipts(end, "runner")).toEqual(expect.arrayContaining([
    expect.objectContaining({ reason: "murphy_program_paid_ability_roll", dieRolls: values.join(","), randomEffectOutcome: "source_left" }),
  ]));
  replay(f.before, end);
});

it("does not roll or assert future hidden dice in deterministic action quotes", () => {
  const { f } = getSeed(false, true);
  const a = getLegalActions(f.encounter, "runner").find(
    (row) => row.type === "pump_breaker" && row.source === f.breaker,
  )!;
  const projection = projectLegalActionTransitionForQuote(f.encounter, a);
  expect(projection.state.randomCounter).toBe(f.encounter.randomCounter);
  expect(installationQuotePrivateBoundaryCrossed(f.encounter, projection.state, f.breaker)).toBe(true);
  expect(projection.action.resolvedEffects?.some((effect) => effect.reason === "murphy_program_paid_ability_roll")).toBeFalsy();
});

it("does not roll for an actually free paid-ability offer with no additional cost", () => {
  const f = gladiatorEncounter({
    definitionId: 1114,
    rezCost: 4,
    breakerDefinitionId: 248,
    credits: 0,
    caseId: "murphy-zero",
    configure(state, _, breaker) { setCardCounterForTest(state, breaker, "murphy", 2); },
  });
  const start = f.encounter;
  start.cardInstances[f.breaker]!.strengthModifier = 9;
  const cut = getLegalActions(start, "runner").find((a) =>
    a.type === "break_subroutine" && a.source === f.breaker,
  )!;
  expect(cut.costs).toEqual([{ credits: 0 }]);
  const end = apply(start, "runner", (a) => a.actionId === cut.actionId);
  expect(end.runner.credits).toBe(0);
  expect(end.randomCounter).toBe(start.randomCounter);
  expect(cardCounterAmount(end, f.breaker, "murphy")).toBe(2);
  replay(start, end);
});
