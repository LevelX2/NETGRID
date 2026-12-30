import { setCorpRunBudgetForTest } from "../test-fixtures/index-test-helpers";
import { getPlayerView, hashState, replayEvents, validateGameState } from "../index";
import { expect, it } from "vitest";
import { mirrorsFixture } from "../../../../tests/cards/house-of-mirrors/fixture";
import { apply, applyChoice } from "../test-fixtures/mechanic-smoke-fixtures";
import { definitionFor } from "../game/state/card-server-lookup";
import { currentEffectiveIceStrength } from "../game/state/current-effective-ice-strength";
import { effectiveSubtypesForCard } from "../ability-engine/card-implementation-modifiers";
import { effectiveIceRunSubroutines } from "../game/run/effective-ice-run-subroutines";

it("does not treat a copy priced by rez cost as a rez payment", () => {
  const f = mirrorsFixture(false, 12, (state) => {
    setCorpRunBudgetForTest(state, "install_rez", 12);
    return state;
  });
  const targets = f.offered.pendingChoice?.options ?? [];
  expect(targets.some((o) => Number(o.metadata?.creditCost) > 0)).toBe(false);
  expect(f.offered.corpTemporaryInstallRezCredits?.remaining).toBe(12);
  expect(replayEvents(f.state, f.offered.eventLog.slice(f.state.eventLog.length))
    .actualFinalStateHash).toBe(hashState(f.offered));
});

it("quotes each public target separately and copies the live ICE profile without copying another card", () => {
  // Synthetic board modifier distinguishes the same-definition physical target.
  const f = mirrorsFixture(false, 12, (state) => {
    const twin = state.corp.servers.find((server) => server.id === "hq")!.ice[0]!;
    state.cardInstances[twin]!.strengthModifier += 2;
    return state;
  });
  const choices = f.offered.pendingChoice!.options;
  const option = choices.find((o) => o.value === f.trace)!;
  const twinChoice = choices.find((o) => o.value === f.traceTwin)!;
  expect(option.label).not.toBe(twinChoice.label);
  expect(f.trace).not.toBe(f.traceTwin);
  expect(f.offered.cardInstances[f.trace]!.definitionId).toBe(f.offered.cardInstances[f.traceTwin]!.definitionId);
  expect(currentEffectiveIceStrength(f.offered, f.trace)).not.toBe(currentEffectiveIceStrength(f.offered, f.traceTwin));
  expect(choices.some((o) => o.value === f.hidden)).toBe(false);
  const cost = Math.floor((definitionFor(f.offered, f.trace).rezCost ?? 0) / 2);
  expect(option.metadata?.creditCost).toBe(cost);
  const copied = applyChoice(f.offered, "corp", option.id);
  expect(copied.corp.credits).toBe(f.state.corp.credits - cost);
  expect(copied.run?.encounteredIceId).toBe(f.source);
  expect(copied.cardInstances[f.source]?.definitionId).toBe(1312);
  expect(copied.run?.encounterIceProfileCopy?.targetDefinitionId).toBe(440);
  expect(effectiveSubtypesForCard(copied, f.source)).toEqual(effectiveSubtypesForCard(f.offered, f.trace));
  expect(currentEffectiveIceStrength(copied, f.source)).toBe(currentEffectiveIceStrength(f.offered, f.trace));
  const twinCopied = applyChoice(f.offered, "corp", twinChoice.id);
  expect(twinCopied.run?.encounteredIceId).toBe(f.source);
  expect(currentEffectiveIceStrength(twinCopied, f.source)).toBe(currentEffectiveIceStrength(f.offered, f.traceTwin));
  expect(currentEffectiveIceStrength(twinCopied, f.source)).not.toBe(currentEffectiveIceStrength(copied, f.source));
  expect(effectiveIceRunSubroutines(copied, f.source, definitionFor(copied, f.source)).map((x) => x.type)).toContain("initiate_trace");
  expect(JSON.stringify(getPlayerView(copied, "runner").publicEvents)).not.toContain(f.hidden);
  expect(validateGameState(copied).ok).toBe(true);
  expect(replayEvents(f.state, copied.eventLog.slice(f.state.eventLog.length)).actualFinalStateHash).toBe(hashState(copied));
  const decline = applyChoice(f.offered, "corp", "decline");
  expect(decline.corp.credits).toBe(f.state.corp.credits);
  expect(decline.run?.encounterIceProfileCopy).toBeUndefined();
  expect(effectiveSubtypesForCard(decline, f.source)).toEqual(["wall"]);
  expect(effectiveIceRunSubroutines(decline, f.source, definitionFor(decline, f.source))).toEqual([]);
});

it("shows the copied trace through the real temporary Dr. Dreff encounter without rezzing the source", () => {
  const f = mirrorsFixture(true);
  expect(JSON.stringify(getPlayerView(f.approach, "runner"))).not.toContain(f.source);
  const choice = f.offered.pendingChoice!.options.find((o) => o.value === f.trace)!;
  const copied = applyChoice(f.offered, "corp", choice.id);
  expect(copied.cardInstances[f.source]).toMatchObject({ faceup: true, rezzed: false, zone: { zone: "set_aside" } });
  expect(copied.corp.servers.find((s) => s.id === "r1")?.ice).toEqual([]);
  expect(effectiveIceRunSubroutines(copied, f.source, definitionFor(copied, f.source)).map((x) => x.type)).toContain("initiate_trace");
  const enteredTrace = apply(copied, "runner", (a) => a.type === "continue_run");
  expect(enteredTrace.trace).toMatchObject({
    sourceRunId: copied.run!.runId, sourceCardInstanceId: f.source, subroutineIndex: 0,
  });
  expect(JSON.stringify(getPlayerView(enteredTrace, "runner").publicEvents)).not.toContain(f.hidden);
  expect(replayEvents(f.state, enteredTrace.eventLog.slice(f.state.eventLog.length)).actualFinalStateHash).toBe(hashState(enteredTrace));
});

it("copies Arena's Sentry keyword and end-the-run subroutine, but not its R&D exchange", () => {
  const f = mirrorsFixture();
  const chosen = f.offered.pendingChoice!.options.find((o) => o.value === f.arena)!;
  const after = applyChoice(f.offered, "corp", chosen.id);
  expect(after.corp.credits).toBe(f.state.corp.credits - 2);
  expect(after.corp.rd).toEqual(f.state.corp.rd);
  expect(after.corp.archives).not.toContain(f.source);
  expect(after.run?.encounteredIceId).toBe(f.source);
  expect(effectiveSubtypesForCard(after, f.source)).toEqual(["sentry"]);
  expect(effectiveIceRunSubroutines(after, f.source, definitionFor(after, f.source)).map((x) => x.type)).toEqual(["end_the_run"]);
  expect(after.eventLog.flatMap((event) => event.publicPayload.resolvedEffects ?? [])
    .some((effect) => effect.reason === "corp_encounter_rd_exchange")).toBe(false);
});
