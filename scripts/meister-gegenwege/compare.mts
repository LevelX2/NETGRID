import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { hash } from "../corp-paired-decks.mts";
import { settings, screen, read, save } from "../meister-c3/development.mts";
import {
  compareHistory,
  countWorld,
  original,
  restore,
  runWorld,
  validateWorld,
  variation,
  verifyOrder,
  type Lock,
  type Run,
} from "./worlds.mts";
import { instrument } from "./instrument.mts";

const folder = "docs/Berichte/Projekt-Meister/Gegenwege/";
const [mode, source, id, name] = process.argv.slice(2);
assert(mode === "run" || mode === "check");
assert(
  source &&
    id &&
    name &&
    [source, id, name].every((s) => /^[a-z0-9-]+$/.test(s)),
);
const base = folder + source + "/" + id;
const lock: Lock = read(base + "-before.json");
assert.equal(lock.start.id, id);
const out = folder + name;
const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8" });
if (mode === "run") {
  mkdirSync(out);
  save(out + "/manifest.json", {
    revision: git("rev-parse", "HEAD").trim(),
    aiDiff: hash(git("diff", "HEAD", "--", "packages/ai/src")),
    simulator: hash(
      readFileSync("packages/ai/src/simulation/ai-game-simulator.ts", "utf8"),
    ),
    lock,
    selection:
      "identity + 2 fixed permutations of untouched rows by multiplicity, no replacements",
  });
  const control = screen(lock.start);
  assert.equal(
    hash(control.audit),
    hash(read(base + "-H.json").audit),
    "world:control_drift",
  );
  save(out + "/control.json", control);
}
assert.equal(hash(read(out + "/manifest.json").lock), hash(lock));
const control = read(out + "/control.json");
const identity = original(lock.start);
const seen = new Set<string>();
let baseline: Run | undefined;
for (let n = 0; n < 3; n++) {
  const order =
    n === 0 ? identity : variation(lock.start, baseline!.touched, n);
  verifyOrder(lock.start, order, baseline?.touched ?? []);
  const path = out + "/" + n;
  if (mode === "run") {
    save(path + "-order.json", order);
    save(path + "-H.json", runWorld(lock, order, false));
    save(path + "-retained.json", runWorld(lock, order, true));
  }
  assert.deepEqual(read(path + "-order.json"), order);
  const a: Run = read(path + "-H.json"),
    b: Run = read(path + "-retained.json");
  if (n === 0) {
    baseline = a;
    assert.equal(
      hash(control.audit),
      hash(a.game.audit),
      "world:no_intervention",
    );
    assert.equal(control.result.final, a.game.result.final);
    assert.equal(
      hash(read(base + "-retained.json").audit),
      hash(b.game.audit),
      "world:counterfactual_drift",
    );
  }
  assert(baseline);
  const changes = validateWorld(lock, order, baseline, a, b);
  assert(countWorld(seen, a), "world:duplicate_order");
  assert(!countWorld(seen, b), "world:counted_twice");
  console.log(
    id,
    n,
    changes,
    [a, b].map(({ game }) => ({
      winner: game.result.winner,
      final: game.result.final,
      seconds: game.result.seconds,
      next: game.audit.windows.find((w) => w.index > lock.choice.index)
        ?.resolution,
    })),
  );
  if (n === 1) {
    const altered = structuredClone(a);
    altered.prefix[0]!.runner = "changed";
    assert.throws(
      () => compareHistory(baseline!, altered),
      /world:different_history/,
    );
    const replaced = structuredClone(a);
    replaced.before.runner.reverse();
    assert.throws(() => restore(lock, order, replaced), /world:decision_piles/);
    const displaced = structuredClone(a);
    displaced.game.executed.index++;
    assert.throws(
      () => validateWorld(lock, order, baseline!, displaced, b),
      /origin:displaced/,
    );
    const wrong = structuredClone(order);
    wrong.runner[0] = wrong.runner[1]!;
    assert.throws(
      () => verifyOrder(lock.start, wrong, a.touched),
      /world:permutation/,
    );
    assert.throws(
      () => instrument((c) => c, wrong).simulateAiGame(settings(lock.start)),
      /simulation:invalid_setup_permutation/,
    );
    assert.throws(
      () => validateWorld(lock, identity, baseline!, a, b),
      /world:assignment/,
    );
    const seenOrder = original(lock.start),
      cards = settings(lock.start).deckSnapshots.runner.cards;
    const i = cards.findIndex(
      (c) =>
        a.touched.includes(c.cardId) &&
        cards.some((o) => o !== c && c.quantity === o.quantity),
    );
    assert(i >= 0);
    const j = cards.findIndex(
      (c, k) => k !== i && c.quantity === cards[i]!.quantity,
    );
    [seenOrder.runner[i], seenOrder.runner[j]] = [j, i];
    assert.throws(
      () => verifyOrder(lock.start, seenOrder, a.touched),
      /world:seen_card/,
    );
  }
}
