import { expect, it } from "vitest";
import { getPlayerView } from "../../../packages/engine/src/index";
import { putCorpIceOnServer } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { effectiveSubtypesForCard } from "../../../packages/engine/src/ability-engine/card-implementation-modifiers";
import {
  endWith,
  metaframeFixture,
  pay,
  score,
  strength,
} from "../project-metaframe/fixture";
import {
  apply,
  breakWith,
  continueRun,
  conversions,
  offer,
  puzzle,
} from "../muzzle-to-puzzle/fixture";
import { encounterFixture, enter } from "../ai-template/fixture";
import { brokenPass } from "../turnstile/fixture";
import { breaks, choice, choices, rainmaker } from "../rainmaker/fixture";

it("pays Metaframe for this exact Fort but cannot increase Turnstile while the neighboring normal ICE do gain strength", () => {
  const f = metaframeFixture(1, [1022]);
  const turnstile = putCorpIceOnServer(f.s, "hq", 1022);
  const old = strength(f.s, f.ice[1]);
  const scored = score(f.s, f.agenda, "hq");
  const paying = pay(scored, f.agenda);
  const runner = endWith(scored, paying);
  expect(scored.corp.credits - runner.corp.credits).toBe(3);
  expect(strength(runner, turnstile)).toBe(0);
  expect(strength(runner, f.ice[1])).toBe(old + 1);
});

it("pays for truly broken Turnstile, but not a real AI Template pass", () => {
  const f = encounterFixture(true, 1022);
  const existing = enter(f.initial, f.ice);
  const skipped = apply(
    existing,
    offer(existing, "runner", (a) => a.source === f.program),
  );
  expect(skipped.run?.fullyBrokenIceIds ?? []).not.toContain(f.ice);
  expect(skipped.corp.credits).toBe(existing.corp.credits);
  const { broken, passed } = brokenPass();
  expect(passed.corp.credits - broken.corp.credits).toBe(1);
});

it("uses the current Hecate roll instead of the default X when applying and comparing a stable Wall conversion", () => {
  const test = (def: number, seed: string) => puzzle(def, false, 28, seed);
  let hecate = test(1020, "cm-group3-0");
  for (
    let i = 1;
    i < 20 &&
    hecate.encounter.cardInstances[hecate.ice]?.encounterRolledIceSubtype !==
      "wall";
    i++
  )
    hecate = test(1020, `cm-group3-${i}`);
  expect(
    hecate.encounter.cardInstances[hecate.ice]?.encounterRolledIceSubtype,
  ).toBe("wall");
  let s = hecate.encounter;
  for (let i = 0; i < 2; i++)
    s = apply(
      s,
      offer(
        s,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === hecate.source,
      ),
    );
  const pass = continueRun(breakWith(s, hecate.source));
  expect(
    conversions(pass).map((a) => a.payload?.convertedIceSubtypeFrom),
  ).toEqual(["wall"]);
  const changed = apply(pass, conversions(pass)[0]!);
  expect(effectiveSubtypesForCard(changed, hecate.ice).sort()).toEqual([
    "code_gate",
    "random",
  ]);
  const stable = test(449, "cm-group3-stable");
  const stablePass = continueRun(breakWith(stable.encounter, stable.source));
  const stableChange = apply(stablePass, conversions(stablePass)[0]!);
  expect(effectiveSubtypesForCard(stableChange, stable.ice)).toEqual([
    "code_gate",
  ]);
});

it("reuses a keyword chosen from a different rezzed ICE without making a second choice", () => {
  const f = rainmaker(435, 462);
  const chosen = apply(f.s, choice(f.s, f.source, f.other, "killer"));
  const encounter = enter(chosen, f.ice);
  expect(breaks(encounter, f.source)).toHaveLength(2);
  expect(choices(encounter, f.source)).toHaveLength(0);
  const own = getPlayerView(encounter, "runner").own.rig?.find(
    (c) => c.instanceId === f.source,
  );
  expect(own?.selectedSubtype).toBe("killer");
});
