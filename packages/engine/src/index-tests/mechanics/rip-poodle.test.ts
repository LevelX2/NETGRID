import { expect, it } from "vitest";
import { getPlayerView, hashState, replayEvents } from "../../index";
import {
  apply,
  cardCounterAmount,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  poodleEncounter,
  poodle,
} from "../../../../../tests/cards/poodle/fixture";
import { gladiatorEncounter } from "../../../../../tests/cards/gladiator-2-0/fixture";

it.each(
  [false, true].flatMap((temporary) =>
    [false, true].map((funded) => ({ temporary, funded })),
  ),
)(
  "drains exactly one per active funded source (funded $funded, Dreff $temporary)",
  ({ temporary, funded }) => {
    const f = poodleEncounter({
      amount: 2,
      temporary,
      credits: 0,
      stealth: funded ? [2, 1, 0] : [0, 0, 0],
    });
    expect(f.encounter.corp.credits).toBe(0);
    expect(f.encounter.run?.encounteredIceId).toBe(f.ice);
    expect(f.encounter.cardInstances[f.ice]?.definitionId).toBe(poodle);
    expect(f.stealthSources.map((id) => cardCounterAmount(f.encounter, id, "bit"))).toEqual(funded ? [2, 1, 0] : [0, 0, 0]);
    for (const side of ["corp", "runner"] as const) {
      const shown = getPlayerView(f.encounter, side);
      if (side === "runner")
        expect(JSON.stringify(shown)).not.toContain(f.secondCopy);
      const quote = shown.run?.encounteredIce?.effectiveRunQuote;
      expect(quote?.encounterStrength ?? quote?.effectiveStrength).toBe(2);
      expect(quote?.subroutines[1]).toMatchObject({
        type: "runner_lose_stealth_credits_from_each_source",
        amount: funded ? 2 : 0,
      });
    }
    const after = apply(
      f.encounter,
      "runner",
      (a) => a.type === "continue_run",
    );
    expect(after.runner.credits).toBe(0);
    expect(after.runner.rig.programs).toEqual(f.encounter.runner.rig.programs);
    expect(
      f.stealthSources.map((id) => cardCounterAmount(after, id, "bit")),
    ).toEqual(funded ? [1, 0, 0] : [0, 0, 0]);
    expect(after.run?.futureEncounterIceStrengthBonus ?? 0).toBe(1);
    expect(after.pendingChoice).toBeUndefined();
    const publicEffects = after.eventLog.at(-1)?.publicPayload.resolvedEffects;
    expect(publicEffects).toBeDefined();
    for (const id of f.stealthSources)
      expect(after.cardInstances[id]?.hostedCreditsSpentSinceRefresh ?? 0).toBe(
        0,
      );
    const replay = replayEvents(
      f.before,
      after.eventLog.slice(f.before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  },
);

it("preserves the independent +1 encounter strength on an inner ICE after draining the stealth sources", () => {
  const { before, encounter, outerIce, ice, stealthSources } =
    gladiatorEncounter({
      outer: { definitionId: poodle, rezCost: 0 },
      stealth: [2, 1, 0],
    });
  let state = encounter;
  expect(state.run?.encounteredIceId).toBe(outerIce);
  state = apply(state, "runner", (a) => a.type === "continue_run");
  expect(
    stealthSources.map((id) => cardCounterAmount(state, id, "bit")),
  ).toEqual([1, 0, 0]);
  state = apply(state, "runner", (a) => a.type === "continue_run");
  state = apply(state, "corp", (a) => a.type === "rez_ice" && a.source === ice);
  expect(
    getPlayerView(state, "runner").run?.encounteredIce?.effectiveRunQuote
      ?.encounterStrength,
  ).toBe(5);
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(state));
});
