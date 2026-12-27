import assert from "node:assert/strict";
import { read } from "../meister-c3/development.mts";
import { verifyPair, type Played } from "./paired.mts";
import { hash } from "../corp-paired-decks.mts";

// Use the actual pair produced by the experiment. No fixture with a frozen
// board, action index or outcome is needed to exercise the rejection paths.
const [name, id] = process.argv.slice(2);
assert(name && id && [name, id].every((x) => /^[a-z0-9-]+$/.test(x)));
const base = "docs/Berichte/Projekt-Meister/Gegenwege/" + name + "/" + id;
const saved = read(base + "-before.json");
const a: Played = read(base + "-H.json");
const b: Played = read(base + "-retained.json");
assert.equal(hash(saved), hash({ start: a.start, choice: a.choice }));
verifyPair(a, b);

function reject(change: (p: Played) => void, cause: RegExp) {
  const copy = structuredClone(b);
  change(copy);
  assert.throws(() => verifyPair(a, copy), cause);
}
reject((g) => (g.audit.steps[0] = "changed"), /origin:split/);
reject(
  (g) => (g.executed.executed.input = "changed"),
  /origin:different_input/,
);
reject((g) => g.comparison.bindings.reverse(), /origin:different_offers/);
reject((g) => (g.choice.legal = "changed"), /origin:different_choice/);
reject((g) => g.executed.index++, /origin:displaced/);
function windowAtChoice(g: Played) {
  return g.audit.windows.find((w) => w.index === g.choice.index)!;
}
reject((g) => (windowAtChoice(g).executed.action = "changed"), /origin:window/);
function changeCandidate(window: Played["executed"]) {
  assert.equal(window.resolution.kind, "plan");
  window.resolution.candidateId = "changed";
}
reject((g) => changeCandidate(g.executed), /origin:window/);
reject((g) => {
  changeCandidate(windowAtChoice(g));
  changeCandidate(g.executed);
}, /origin:candidate/);
reject((g) => (g.audit.steps[g.choice.index] = "changed"), /origin:command/);
reject((g) => (g.result.final = "changed"), /origin:final_hash/);
reject((g) => (g.last.stateHashAfter = "changed"), /origin:last_command/);
console.log("verified", id, a.choice.index, "and 11 negative controls");
