import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { hash } from "../corp-paired-decks.mts";
import { play, type Run } from "../meister-zwischen/capture.mts";
import { load, source } from "../meister-zwischen/design.mts";
import { read } from "../meister-zwischen/pair.mts";

// Two fixed development prefixes. Never pair subsequent decisions after
// the first divergence. The reference arm here is today's regular H.
const [, , directory, output] = process.argv;
assert(directory && output);
const original = load(directory);
assert.equal(original.phase, "compare");
const current = source();
const version = hash(current);
mkdirSync(output, { recursive: true });

function shared(a: Run, b: Run, i: number) {
  const earlierMemoryDifferences: number[] = [];
  for (let k = 0; k <= i; k++) {
    const x = a.journal[k]!,
      y = b.journal[k]!;
    assert.equal(x.input, y.input);
    assert.equal(x.random, y.random);
    if (k === i) assert.equal(x.memory, y.memory);
    else if (x.memory !== y.memory) earlierMemoryDifferences.push(k);
    if (k < i) assert.equal(x.step, y.step);
  }
  return earlierMemoryDifferences;
}

for (const [number, index] of [
  [91, 20],
  [37, 3],
] as const) {
  const left = read(directory, original, number - 1, "pre_stage_2");
  const right = read(directory, original, number - 1, "uniform");
  const originalMemory = shared(left, right, index);
  const result = (["reference", "uniform"] as const).map((method) => {
    const old = method === "uniform" ? right : left;
    const game = play(old.start, method, true, index + 5);
    const at = game.journal[index]!,
      baseline = old.journal[index]!;
    const history = {
      input: at.input === baseline.input,
      memory: at.memory === baseline.memory,
      random: at.random === baseline.random,
      firstCommand: game.journal.findIndex(
        (x, k) => x.action !== old.journal[k]!.action,
      ),
      firstStep: game.journal.findIndex(
        (x, k) => x.step !== old.journal[k]!.step,
      ),
    };
    const until = game.journal.findIndex(
      (x) => x.index >= index && x.type === "end_turn",
    );
    assert(until > index);
    assert(game.result.replay);
    assert(history.input && history.memory && history.random);
    assert(history.firstCommand < 0 || history.firstCommand > until);
    assert(history.firstStep < 0 || history.firstStep > until);
    const windows = game.windows.filter(
      (w) => w.index >= index && w.index <= until,
    );
    const commands = game.journal.slice(index, until + 1);
    console.log(
      number,
      method,
      history,
      commands.map((x) => x.action),
    );
    return {
      history,
      method,
      commands,
      windows,
      replay: game.result.replay,
      journal: game.journal,
      game,
    };
  });
  const currentMemory = shared(result[0]!.game, result[1]!.game, index);
  assert.equal(hash(source()), version);
  const evidence = {
    commit: current.base,
    version,
    changes: current.files.map(({ name, text }) => ({ name, hash: hash(text) })),
    original: original.digest,
    start: left.start,
    index,
    originalMemory,
    currentMemory,
    arms: result.map(({ game: _, ...arm }) => arm),
  };
  writeFileSync(
    join(output, left.start.id + ".json"),
    JSON.stringify({ ...evidence, digest: hash(evidence) }),
    { flag: "wx" },
  );
}
