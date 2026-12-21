import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  apply,
  assertReplay,
  install,
  offer,
  wordCorp,
  wordRunner,
} from "./fixture";

it("charges +2 only for real resource installations while tagged and permits exact payment", () => {
  const taxed = wordRunner(true, 1, 4);
  expect(install(taxed.s, taxed.resource).costs[0]?.credits).toBe(4);
  const result = apply(taxed.s, install(taxed.s, taxed.resource));
  expect(result.runner.credits).toBe(0);
  expect(result.runner.rig.resources).toContain(taxed.resource);
  const low = wordRunner(true, 1, 3);
  expect(
    getLegalActions(low.s, "runner").some(
      (a) => a.type === "install_card" && a.source === low.resource,
    ),
  ).toBe(false);
  const enough = wordRunner(true, 1, 20);
  const plain = wordRunner(true, 0, 20);
  expect(install(enough.s, enough.program).costs[0]?.credits).toBe(
    install(plain.s, plain.program).costs[0]?.credits,
  );
  expect(install(enough.s, enough.hardware).costs[0]?.credits).toBe(
    install(plain.s, plain.hardware).costs[0]?.credits,
  );
  assertReplay(taxed.s, result);
});

it("immediately drops the surcharge on removal of the final tag and refuses the stale offer", () => {
  const f = wordRunner(true, 1, 4);
  const stale = install(f.s, f.resource);
  const clean = apply(
    f.s,
    offer(
      f.s,
      "runner",
      (a) => a.type === "remove_tag" && a.source === "basic_action",
    ),
  );
  expect(clean.runner.tags).toBe(0);
  const rejected = applyAction(clean, {
    matchId: clean.matchId,
    side: "runner",
    actionId: stale.actionId,
    clientKnownStateVersion: f.s.stateVersion,
  });
  expect(rejected.ok).toBe(false);
  const current = install(clean, f.resource);
  expect(current.costs[0]?.credits).toBe(2);
  const result = apply(clean, current);
  expect(result.runner.credits).toBe(0);
  assertReplay(clean, result);
});

it("an unrezzed copy has no surcharge and does not expose its identity", () => {
  const f = wordRunner(false, 1, 2);
  expect(install(f.s, f.resource).costs[0]?.credits).toBe(2);
  const view = getPlayerView(f.s, "runner");
  expect(JSON.stringify(view)).not.toContain("Word on the Street");
});

it("uses the normal Unique checkpoint for the same Corp definition, allowing a real keep choice", () => {
  const f = wordCorp();
  const copy = f.duplicate;
  removeFromAllZones(f.s, copy);
  f.s.corp.hq.push(copy);
  f.s.cardInstances[copy]!.zone = { side: "corp", zone: "hq" };
  expect(copy).toBe(f.duplicate);
  const conflicted = apply(
    f.s,
    offer(
      f.s,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === copy &&
        a.payload?.serverId === "new_remote",
    ),
  );
  expect(conflicted.pendingChoice?.source).toBe("rules.unique_cleanup");
  const choice = conflicted.pendingChoice!;
  const selected = choice.options.find((option) => option.value === f.source)!;
  const cleaned = apply(
    conflicted,
    offer(conflicted, "corp", (a) => a.type === "resolve_choice"),
    { choiceId: choice.choiceId, selectedOptionIds: [selected.id] },
  );
  expect(cleaned.cardInstances[f.source]!.rezzed).toBe(true);
  expect(cleaned.corp.archives).toContain(copy);
  expect(cleaned.pendingChoice).toBeUndefined();
  assertReplay(conflicted, cleaned);
});
