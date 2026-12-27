import assert from "node:assert/strict";
import { test } from "node:test";
import { design } from "./design.mts";
import { predictors, project, observe } from "./capture.mts";
import type { CorpStrategyBatch } from "../../packages/ai/src/simulation";
import type { CorpPositionFeatures } from "../../packages/ai/src/simulation/corp-position-features";

test("separates deck families, all origins and repeated known pairs", () => {
  const { starts, checks, deckInfo } = design();
  assert.equal(Object.keys(deckInfo).length, 22);
  const known = new Set<string>(),
    owners = new Map<string, string>(),
    seeds = new Set<string>();
  for (const s of [...starts, ...checks]) {
    for (const seed of [s.seed, s.simulationRngSeed]) {
      assert(!seeds.has(seed));
      seeds.add(seed);
    }
    if (s.split === "check") continue;
    const pair = s.corp + "/" + s.runner;
    const group = s.split === "known" ? "train" : s.split;
    if (s.split === "train" && Number(s.id.slice(-3)) <= 100) known.add(pair);
    if (s.split === "known") assert(known.has(pair));
    for (const family of [s.corp, s.runner]) {
      const content = deckInfo[family]!.content;
      if (owners.has(content)) assert.equal(owners.get(content), group);
      owners.set(content, group);
    }
  }
  assert.equal(known.size, 36);
  assert.equal(owners.size, 22);
});

const features = Object.fromEntries(
  predictors.map((k) => [k, k === "remoteEventShare" ? null : 0]),
) as CorpPositionFeatures;

test("retains unknown pressure but rejects future, ID or secret fields", () => {
  assert.equal(project(features)[predictors.indexOf("remoteEventShare")], null);
  for (const key of ["seed", "deckId", "winner", "action", "runnerGrip"]) {
    assert.throws(
      () => project({ ...features, [key]: 1 }),
      /unexpected_feature/,
    );
  }
});

test("a later free choice never changes the frozen first main window", () => {
  function frame(index: number, block: string | null) {
    return {
      kind: "plan",
      features,
      before: { stateVersion: index },
      index,
      domain: {
        search: {
          strategicChoice: {
            index,
            version: index,
            block,
            selected: 0,
            reference: 0,
            values: null,
            options: [{}, {}],
          },
        },
      },
    };
  }
  const fixture = {
    study: {
      schema: "corp-position-v1",
      positions: [{ features, stateVersion: 1, actionIndex: 1 }],
    },
    windows: [frame(1, "single_purpose"), frame(2, null)],
  };
  const parse = () => observe(fixture as unknown as CorpStrategyBatch);
  assert.deepEqual(
    parse().map((r) => [r.first, r.open]),
    [
      [true, false],
      [false, true],
    ],
  );
  fixture.windows[1]!.domain.search.strategicChoice.options.pop();
  assert.throws(parse);
  fixture.windows[1] = frame(2, null);
  fixture.study.positions[0]!.stateVersion++;
  assert.throws(parse);
  fixture.study.positions[0]!.stateVersion--;
  fixture.study.positions[0]!.features = { ...features, corpCredits: 1 };
  assert.throws(parse);
});
