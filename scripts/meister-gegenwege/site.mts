import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import type { LegalAction } from "../../packages/shared/src/index";
import { getLegalActions, replayEvents } from "../../packages/engine/src/index";
import type { CorpStrategyBatch } from "../../packages/ai/src/simulation";
import { hash } from "../corp-paired-decks.mts";
import { read, save } from "../meister-c3/development.mts";
import { design, root } from "./pilot.mts";
import {
  original,
  recordWorld,
  restore,
  validateWorld,
  type Lock,
  type Run,
} from "./worlds.mts";
import { verifyPair, type Selection } from "./paired.mts";
type Tie = Extract<Selection, { kind: "tie" }>;
type Window = CorpStrategyBatch["windows"][number];
type Decision = NonNullable<
  NonNullable<Window["domain"]>["search"]["strategicChoice"]
>;
const [mode, tag] = process.argv.slice(2);
assert(mode === "control" || mode === "switch" || mode === "check");
assert(tag && /^ort-3-138-[a-z0-9-]+$/.test(tag));
const at = 138,
  instance = "c311",
  start = design().planned[2]!;
const base = root + "vorprobe-2/" + start.id + "/";
const previous = read(base + "H.json");
assert.deepEqual(previous.start, start);
assert(
  previous.result.replay &&
    previous.result.kind === "game_result" &&
    previous.choice === null,
);
const tape: { index: number; kind: string; choice: Decision }[] = read(
  base + "offers.json",
);
const matches = tape.filter((w) => w.index === at);
assert(matches.length === 1 && matches[0]!.kind === "plan");
const old = matches[0]!.choice;
const { reference, bindings, options } = old;
assert(
  !old.block &&
    old.selected === reference &&
    old.version === at &&
    old.competition?.reason === "tie",
);
assert.deepEqual(old.competition.leaders, [0, 1, 2]);
assert.deepEqual(
  old.competition.rows?.map((r) => r.total),
  [-3, -3, -3],
);
assert.deepEqual(
  bindings.map((b) => b.site),
  [null, "new_remote", "r1"],
);
assert.deepEqual(
  options.map((o) => o.immediate.credits),
  [0, 0, 1],
);
assert.deepEqual(
  options.map((o) => o.installation?.rez),
  [undefined, 13, 13],
);
assert(reference === 2 && options[0]!.forecast.steps[0]!.use === "gain_credit");
const alternative = 1;
const out = root + tag + "/",
  order = original(start);
const plan = {
  start,
  at,
  instance,
  reference,
  alternative,
  expectedHash: previous.result.final,
  originalOffer: hash(old),
  limit: 600,
};
const inspect: Tie["inspect"] = (
  [{ input }, entries, facts, held, , , gates],
  result,
) => {
  assert(
    !gates.central && !gates.transfer && input.playerView.own.clicks === 1,
  );
  assert.equal(held, reference);
  assert.equal(hash(result.receipt), hash(old.competition), "site:prices");
  assert.equal(
    hash(("options" in result && result.options) || facts.alternatives),
    hash(options),
    "site:options",
  );
  assert.equal(entries.length, bindings.length);
  for (const [i, e] of entries.entries()) {
    assert.partialDeepStrictEqual(
      bindings[i],
      JSON.parse(JSON.stringify(e.binding)),
    );
    const offered = input.legalActions.filter(
      (a) => a.actionId === e.binding.action,
    );
    assert.equal(offered.length, 1);
    const command = offered[0]!;
    if (i === 0) assert.equal(command.type, "gain_credit");
    else {
      assert(command.type === "install_card" && command.source === instance);
      assert.equal(command.payload?.serverId, bindings[i]!.site);
    }
  }
  return alternative;
};
// Follow the physical card, not its title. Reconstruct costs and run
// windows from the applied commands after the split, not from forecasts.
function follow(r: Run) {
  const first = r.initial.eventLog.length + at;
  let state = replayEvents(r.initial, r.events.slice(0, first));
  assert(state.ok);
  const commands: string[] = [],
    trace: object[] = [];
  for (const [j, event] of r.events.slice(first).entries()) {
    const n = at + j,
      before = state.state;
    state = replayEvents(before, [event]);
    assert(state.ok && state.actualFinalStateHash === event.stateHashAfter);
    const after = state.state;
    const p = event.publicPayload;
    const side = p.actor;
    assert(side === "corp" || side === "runner");
    const q = event.privatePayload?.[side]?.legalAction as LegalAction;
    assert(q?.expiresAtStateVersion === before.stateVersion && q.side === side);
    commands.push(q.actionId);
    const wall = after.cardInstances[instance]!;
    const position = wall.zone;
    const approached = before.run?.approachedIceId;
    const concerned =
      before.run?.encounteredIceId === instance || approached === instance;
    const starts = !before.run && after.run;
    const ends = before.run && !after.run;
    const watch =
      concerned ||
      q.type === "start_run" ||
      q.type === "rez_ice" ||
      q.source === instance ||
      starts ||
      ends ||
      (q.type === "install_card" && side === "corp") ||
      n === 147 ||
      [
        "access_card",
        "score_agenda",
        "steal_agenda",
        "trash_accessed_card",
      ].includes(event.type);
    if (watch) {
      const quote =
        approached && side === "corp"
          ? getLegalActions(before, "corp")
              .filter((a) => a.type === "rez_ice" && a.source === approached)
              .map((a) => a.costs)
          : undefined;
      const run = before.run ?? after.run;
      trace.push({
        n,
        type: event.type,
        source: q.source,
        site: p.serverId,
        title: p.title,
        corp: [before.corp.credits, after.corp.credits],
        runner: [before.runner.credits, after.runner.credits],
        journal: q.costs,
        approached,
        quote,
        run: run && [
          run.attackedServerId,
          starts
            ? "start"
            : ends
              ? before.run?.successful
                ? "success"
                : "ended"
              : "during",
        ],
        wall:
          position.zone === "serverIce"
            ? [position.serverId, wall.rezzed]
            : position.zone,
        score: p.totalAgendaPoints,
        threshold: p.scoreCreditSwingThreshold,
        damage: p.damageAmount,
        damageType: p.damageType,
        onScoreLoss: p.onScoreLostAllCredits,
        onScoreGain: p.onScoreGainCredits,
      });
    }
    if (n === at) {
      assert.deepEqual(q.costs, r.game.executed.executed.cost.journal.entries);
      // The public event can omit a free placement. The applied private
      // command binds the payment and the projected site even then.
      assert(position.zone === "serverIce" && q.source === instance);
      assert.equal(
        q.payload?.postInstallRezQuoteProjectedServerId,
        position.serverId,
      );
      assert.equal(q.payload?.postInstallRezQuoteFinalCredits, 13);
      assert.equal(
        r.game.executed.executed.cost.journal.credits,
        before.corp.credits - after.corp.credits,
      );
    }
    if (
      wall.rezzed !== before.cardInstances[instance]!.rezzed ||
      wall.zone.zone !== "serverIce"
    )
      trace.push({ n, transition: wall.zone, rezzed: wall.rezzed });
  }
  assert.equal(state.actualFinalStateHash, r.game.result.final);
  return { commands, trace };
}
function confirm(r: Run, control: boolean, lock: Lock) {
  const { game, initial, events } = r;
  assert.equal(hash(game.choice), hash(lock.choice));
  assert.equal(hash(game.comparison.options), hash(options));
  assert.equal(hash(game.comparison.bindings), hash(bindings));
  assert.equal(hash(game.choice.receipt), hash(old.competition));
  assert.equal(game.choice.tiedAlternative, alternative);
  assert.equal(game.choice.reference, reference);
  assert.equal(game.choice.selected, reference);
  assert.equal(
    game.executed.executed.action,
    bindings[control ? reference : alternative]!.action,
  );
  if (control) {
    for (const key of ["winner", "kind", "actions", "points", "final"] as const)
      assert.deepEqual(
        game.result[key],
        previous.result[key],
        "site:baseline_" + key,
      );
  }
  const i = initial.eventLog.length + at;
  const before = replayEvents(initial, events.slice(0, i));
  assert(before.ok && before.state.cardInstances[instance]!.zone.zone === "hq");
  const copies = before.state.corp.hq.filter(
    (id) =>
      before.state.cardInstances[id]!.definitionId ===
      before.state.cardInstances[instance]!.definitionId,
  );
  assert.deepEqual(copies.sort(), ["c311", "c312"]);
  const after = replayEvents(before.state, [events[i]!]);
  assert(after.ok);
  const card = after.state.cardInstances[instance]!;
  assert(card.zone.zone === "serverIce" && !card.rezzed);
  const site = card.zone.serverId;
  assert(
    control
      ? site === "r1"
      : !before.state.corp.servers.some((s) => s.id === site),
  );
  assert.equal(
    before.state.corp.credits - after.state.corp.credits,
    control ? 1 : 0,
  );
  console.log(
    control ? "native" : "site intervention",
    game.result,
    site,
    card.definitionId,
  );
}
if (mode === "control") {
  mkdirSync(out);
  save(out + "plan.json", {
    plan,
    revision: execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
    }).trim(),
  });
  const run = recordWorld(start, order, {
    kind: "tie",
    mode: "control",
    at,
    inspect,
    lock(choice) {
      save(out + "origin.json", { start, choice });
    },
  });
  const lock: Lock = read(out + "origin.json");
  restore(lock, order, run);
  confirm(run, true, lock);
  save(out + "control.json", run);
} else {
  assert.deepEqual(read(out + "plan.json").plan, plan);
  const lock: Lock = read(out + "origin.json"),
    a: Run = read(out + "control.json");
  assert.deepEqual(lock.start, start);
  restore(lock, order, a);
  confirm(a, true, lock);
  if (mode === "switch")
    assert(!existsSync(out + "switch.json"), "site:pair_already_played");
  const b: Run =
    mode === "switch"
      ? recordWorld(start, order, {
          kind: "tie",
          mode: "switch",
          at,
          expected: lock.choice,
          inspect,
        })
      : read(out + "switch.json");
  assert.deepEqual(validateWorld(lock, order, a, a, b), { corp: 0, runner: 0 });
  confirm(b, false, lock);
  if (mode === "switch") save(out + "switch.json", b);
  else {
    // A forged target slot cannot turn the tied basic action into the
    // recorded alternative. Change both labels to exercise the action binding.
    const mislabeled = { ...a.game.choice, tiedAlternative: 0 };
    assert.throws(
      () =>
        verifyPair(
          { ...a.game, choice: mislabeled },
          { ...b.game, choice: mislabeled },
        ),
      /origin:candidate/,
    );
    const resident = follow(a),
      fresh = follow(b);
    const next = resident.commands.findIndex(
      (c, j) => j > 0 && fresh.commands[j] !== c,
    );
    assert(next > 0);
    console.log(
      JSON.stringify({
        firstFreeDifference: at + next,
        r1: resident.trace,
        newFort: fresh.trace,
      }),
    );
  }
}
