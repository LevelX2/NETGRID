import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { RandomPurposeCode } from "../../../packages/shared/src/index";
import { effectiveSubtypesForCard } from "../../../packages/engine/src/ability-engine/card-implementation-modifiers";
import {
  apply,
  assertReplay,
  enter,
  findRoll,
  finishRun,
  offer,
  subtypeFor,
} from "./fixture";

it.each([1, 2, 3, 4, 5, 6])(
  "consumes one verified encounter draw for result %s and offers only its currently correct breaker",
  (die) => {
    const f = findRoll(die);
    const desired = subtypeFor(die);
    expect(f.s.cardInstances[f.ice]!.encounterRolledIceSubtype).toBeUndefined();
    expect(effectiveSubtypesForCard(f.s, f.ice)).toEqual([
      "code_gate",
      "random",
    ]);
    const previous = getPlayerView(f.s, "runner").servers.find(
      (s) => s.id === "hq",
    )!.ice[0]!;
    expect(
      previous.effectiveRunQuote?.conditionalEncounterEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "random_encounter_subtype",
        dieFaces: 6,
        subtypesByPair: ["sentry", "wall", "code_gate"],
      }),
    );
    const rolled = f.encounter;
    expect(rolled.randomCounter).toBe(f.s.randomCounter + 1);
    expect(rolled.randomDrawRecords!.at(-1)!.purpose).toEqual([
      RandomPurposeCode.IceEncounterDie,
      1020,
      rolled.run!.runId,
      f.ice,
    ]);
    expect(effectiveSubtypesForCard(rolled, f.ice)).toEqual(
      [desired, "random"].sort(),
    );
    const current = getPlayerView(rolled, "runner").servers.find(
      (s) => s.id === "hq",
    )!.ice[0]!;
    expect(
      current.effectiveRunQuote?.conditionalEncounterEffects ?? [],
    ).toHaveLength(0);
    expect(current.subtypes).toContain(desired);
    const moves = getLegalActions(rolled, "runner").filter(
      (a) => a.type === "break_subroutine",
    );
    expect(moves.map((a) => a.source)).toEqual([f.breakers[desired]]);
    const broken = apply(rolled, moves[0]!);
    expect(broken.randomCounter).toBe(rolled.randomCounter);
    expect(broken.run?.brokenSubroutineIndexes).toEqual([0]);
    assertReplay(f.s, broken);
  },
);

it("a second encounter draws again rather than keeping its previous breaker requirement", () => {
  const f = findRoll(1);
  const first = apply(
    f.encounter,
    offer(
      f.encounter,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.breakers.sentry,
    ),
  );
  const between = finishRun(first);
  expect(between.cardInstances[f.ice]!.encounterRolledIceSubtype).toBe(
    "sentry",
  );
  const second = enter(between, f.ice);
  expect(second.randomCounter).toBe(between.randomCounter + 1);
  const rec = second.randomDrawRecords!.at(-1)!;
  const live = subtypeFor(Math.floor(rec.value * 6) + 1);
  expect(second.cardInstances[f.ice]!.encounterRolledIceSubtype).toBe(live);
  expect(
    getLegalActions(second, "runner")
      .filter((a) => a.type === "break_subroutine")
      .map((a) => a.source),
  ).toEqual([f.breakers[live]]);
  assertReplay(between, second);
});
