// Join the pre-registered 9.2 origin to the earlier offer experiment.
// Reuse the native replay and binding checks. No new observations or games.
import assert from "node:assert/strict";
import { maestroPlanCompetition } from "../../packages/ai/src/runtime/maestro";
import { hash } from "../corp-paired-decks.mts";
import { read } from "../meister-c3/development.mts";
import {
  countWorld,
  validateWorld,
  type Lock,
  type Run,
} from "../meister-gegenwege/worlds.mts";
import { folder, load, type run } from "./source.mts";

type Data = ReturnType<typeof run>;
const { data: base, digest } = load("38");
const extension = read(folder + "/early-2-38.json");
const trial: Data = extension.trial;
assert.equal(extension.base, digest);
assert.equal(hash(trial), extension.digest);
assert.deepEqual(trial.competition, {
  ...maestroPlanCompetition,
  earlierAgenda: true,
});
assert(base.maestro && trial.maestro && trial.replay && trial.id === base.id);
assert.equal(base.config, trial.config);
assert.deepEqual(trial.audit, base.audit);
assert.equal(trial.final, base.final);

const dir = folder + "/../Gegenwege/";
const lock: Lock = read(dir + "anker-2/meister-c3-v1-038-before.json");
const { choice } = lock;
assert.equal(choice.index, 121);
const at = (d: Data, index: number) =>
  d.windows.find((w) => w.index === index)!;
const prior = at(base, 120),
  earlier = at(trial, 120),
  current = at(base, 121);
assert.deepEqual(at(trial, 121), current);
const agenda = choice.bindings[choice.reference]!.action;
const extra = earlier.decision!.options.filter(
  (o) => o.binding.action === agenda,
);
assert.equal(extra.length, 1);
assert(!prior.decision!.options.some((o) => o.binding.action === agenda));
assert(!extra[0]!.selected && extra[0]!.value !== null);
assert.equal(prior.execution.action, earlier.execution.action);
assert.equal(current.version, choice.version);
assert.equal(lock.start.id, "meister-c3-v1-038");
const decision = current.decision!;
const { scope, execution, ...receipt } = decision.competition!;
assert.deepEqual(receipt, choice.receipt);
const bindings = decision.options.map(
  ({ binding: { priority, fromFront, ...b } }) => b,
);
assert.deepEqual(bindings, choice.bindings);
assert.equal(
  current.execution.action,
  choice.bindings[choice.selected]!.action,
);
assert.notEqual(
  extra[0]!.binding.candidate,
  bindings[choice.reference]!.candidate,
);
console.log("38/120", agenda, extra[0]!.value, prior.execution.action);
console.log(
  "38/121",
  decision.options.map((o) => [o.binding.action, o.value, o.selected]),
);

const seen = new Set<string>();
let origin: Run | undefined;
for (let n = 0; n < 3; n++) {
  const path = dir + "lagen-38/" + n;
  const h: Run = read(path + "-H.json"),
    other: Run = read(path + "-retained.json");
  if (n === 0) {
    origin = h;
    assert.deepEqual(h.game.audit, base.audit);
    assert.equal(h.game.result.final, base.final);
  }
  assert(origin);
  const changes = validateWorld(
    lock,
    read(path + "-order.json"),
    origin,
    h,
    other,
  );
  assert.equal(changes.corp, 0);
  assert.equal(changes.runner > 0, n > 0);
  assert(countWorld(seen, h));
  assert.equal(
    h.game.executed.executed.input,
    origin.game.executed.executed.input,
  );
  console.log(
    n,
    [h, other].map(({ game }) => {
      const next = game.audit.windows.find((w) => w.index === 122)!.executed;
      assert.equal(hash(next), game.audit.steps[122]);
      return [
        game.executed.executed.action,
        next.action,
        game.result.winner,
        game.result.points,
      ];
    }),
  );
}
