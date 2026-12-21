import { expect, it } from "vitest";
import { applyAction, getPlayerView } from "../../../packages/engine/src/index";
import { assertReplay, choose, gargoyle, moved, moves, offer } from "./fixture";
it("moves for one credit to the attacked fort outside the rezzed Wall and reveals without rezzing", () => {
  const f = moved();
  expect(moves(f.started).map((o) => o.metadata?.targetServerId)).toEqual([
    "rd",
  ]);
  expect(
    getPlayerView(f.started, "runner").pendingChoice?.options ?? [],
  ).toHaveLength(0);
  expect(
    getPlayerView(f.started, "runner").servers.find((s) => s.id === "hq")
      ?.ice[0]?.known,
  ).toBe(false);
  expect(f.after.corp.credits).toBe(f.started.corp.credits - 1);
  expect(f.after.corp.servers.find((s) => s.id === "rd")?.ice).toEqual([
    f.wall,
    f.source,
  ]);
  expect(f.after.run?.approachedIceId).toBe(f.source);
  expect(f.after.cardInstances[f.source]?.rezzed).toBe(false);
  expect(f.after.cardInstances[f.source]?.faceup).toBe(false);
  expect(
    getPlayerView(f.after, "runner")
      .servers.find((s) => s.id === "rd")
      ?.ice.at(-1),
  ).toMatchObject({ known: true, definitionId: 1028, rezzed: false });
  expect(moves(f.after)).toHaveLength(0);
  assertReplay(f.s, f.after);
});

it("can move to a different fort without redirecting the run, or decline without payment or revelation", () => {
  const f = gargoyle({ attacked: "hq" });
  const moved = choose(f.started, moves(f.started)[0]!.id);
  expect(moved.run?.attackedServerId).toBe("hq");
  expect(moved.corp.servers.find((s) => s.id === "hq")?.ice).toEqual([]);
  const pass = choose(f.started, "pass");
  expect(pass.corp.credits).toBe(f.started.corp.credits);
  expect(
    pass.cardInstances[f.source]?.publiclyKnownInstallation,
  ).toBeUndefined();
  assertReplay(f.s, moved);
  assertReplay(f.s, pass);
});

it("rejects late or stale sources of Wall, not merely an unrezzed Wall or no credits", () => {
  for (const f of [gargoyle({ wallRezzed: false }), gargoyle({ credits: 0 })])
    expect(moves(f.started)).toHaveLength(0);
  const f = gargoyle();
  const stale = structuredClone(f.started);
  stale.cardInstances[f.wall]!.rezzed = false;
  const action = offer(stale, "corp", (a) => a.type === "resolve_choice");
  const bad = applyAction(stale, {
    matchId: stale.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: stale.stateVersion,
    selectedChoices: {
      choiceId: stale.pendingChoice!.choiceId,
      selectedOptionIds: [moves(f.started)[0]!.id],
    },
  });
  expect(bad.ok).toBe(false);
  expect(stale.corp.credits).toBe(f.started.corp.credits);
  const active = gargoyle({ sourceRezzed: true });
  const after = choose(active.started, moves(active.started)[0]!.id);
  expect(after.cardInstances[active.source]?.rezzed).toBe(true);
  expect(moves(after)).toHaveLength(0);
  assertReplay(active.s, after);
});
