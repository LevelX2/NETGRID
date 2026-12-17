import { addInstalledRunnerProgramForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { markusFixture } from "../markus-sysop/fixture";
import type { GameState } from "../../../packages/shared/src/index";
import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  fixture as fistPosition,
  finishRun as finishFistRun,
  start as startFistRun,
} from "../a-fist-in-the-jar/fixture";
import {
  access,
  apply,
  assertReplay,
  bank,
  freeTrash,
  offer,
  position,
  resource,
  spend,
  BANK,
  REDRAW,
  RUSTY,
  SPEND,
} from "./fixture";

it("banks a permanent −2 for only one HQ/R&D start and applies a single zero-cost stored trash", () => {
  const f = position();
  const ordinary = access(
    apply(
      f.state,
      offer(
        f.state,
        "runner",
        (a) =>
          a.type === "start_run" &&
          a.source === "basic_action" &&
          a.payload?.serverId === "rd",
      ),
    ),
    f.first,
  );
  expect(
    getLegalActions(ordinary, "runner").some(
      (a) => a.type === "trash_accessed_card",
    ),
  ).toBe(false);
  const initial = f.state.runner.clicks;
  const ordinal = f.state.runnerTurnFlags?.runnerActionOrdinal ?? 0;
  const before = getPlayerView(f.state, "runner").own.maxHandSize;
  let s = bank(f.state);
  expect(s.runnerTurnFlags?.runnerActionOrdinal ?? 0).toBe(ordinal);
  expect(s.runner.permanentHandSizeLoss).toBe(2);
  expect(getPlayerView(s, "runner").own.maxHandSize).toBe(before - 2);
  expect(
    getLegalActions(s, "runner").some((a) => a.payload?.runnerAbility === BANK),
  ).toBe(false);
  expect(
    getLegalActions(s, "runner")
      .filter((a) => a.payload?.runnerAbility === SPEND)
      .map((a) => a.payload?.serverId)
      .sort(),
  ).toEqual(["hq", "rd"]);
  const started = spend(s);
  expect(started.runner.clicks).toBe(initial);
  expect(started.runnerTurnFlags?.runnerActionOrdinal).toBe(ordinal + 1);
  s = access(started, f.first);
  expect(s.run?.successful).toBe(true);
  expect(s.runner.clicks).toBe(initial);
  expect(s.runnerTurnFlags?.restrictedRunGrants).toBeUndefined();
  const trash = freeTrash(s);
  expect(trash).toMatchObject({ source: f.first, costs: [] });
  const spent = apply(s, trash!);
  expect(spent.corp.archives).toContain(f.first);
  expect(spent.runner.credits).toBe(s.runner.credits);
  expect(spent.run?.storedAccessTrashRunGrant?.used).toBe(true);
  expect(spent.eventLog.at(-1)?.publicPayload).toMatchObject({
    storedAccessTrashStage: "trashed",
    storedAccessTrashTargetDefinitionId: 514,
  });
  const next = access(spent, f.second);
  expect(freeTrash(next)).toBeUndefined();
  expect(next.corp.rd).toContain(f.second);
  assertReplay(f.state, next);
});

it("does not offer free trash of an installed upgrade in the very same central breach", () => {
  const f = position({ root: true });
  const s = access(spend(bank(f.state)), f.root!);
  expect(s.run?.successful).toBe(true);
  expect(s.cardInstances[f.root!]?.zone.zone).toBe("serverRoot");
  expect(freeTrash(s)).toBeUndefined();
  expect(s.run?.storedAccessTrashRunGrant?.used).toBeUndefined();
  assertReplay(f.state, s);
});

it("Infinity Jest's absolute prohibition overrides the normally-untrashable exception", () => {
  const f = position({ infinityJest: true });
  const s = access(spend(bank(f.state)), f.first);
  expect(s.run?.successful).toBe(true);
  expect(s.run?.storedAccessTrashRunGrant?.used).toBeUndefined();
  expect(
    getLegalActions(s, "runner").some((a) => a.type === "trash_accessed_card"),
  ).toBe(false);
  expect(s.corp.rd).toContain(f.first);
  assertReplay(f.state, s);
});

it("paying A,[2] shuffles even the old Stack, draws two and exposes neither order nor Grip contents", () => {
  const f = position({ seed: "redraw" });
  const original = [...f.state.runner.grip, ...f.state.runner.stack].sort();
  const randoms = f.state.randomCounter;
  const redraw = offer(
    f.state,
    "runner",
    (a) => a.payload?.runnerAbility === REDRAW,
  );
  expect(redraw.costs).toEqual([{ clicks: 1, credits: 2 }]);
  const s = apply(f.state, redraw);
  expect(s.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(s.runner.credits).toBe(f.state.runner.credits - 2);
  expect(s.runner.grip).toHaveLength(2);
  expect([...s.runner.grip, ...s.runner.stack].sort()).toEqual(original);
  expect(s.randomCounter).toBeGreaterThan(randoms);
  expect(s.runner.permanentHandSizeLoss).toBeUndefined();
  const event = s.eventLog.at(-1)!;
  expect(event.publicPayload).toMatchObject({
    storedAccessTrashStage: "redraw",
    storedAccessTrashShuffled: f.state.runner.grip.length,
    storedAccessTrashDrawRequested: 2,
    storedAccessTrashDrawnNow: 2,
  });
  expect(getPlayerView(s, "corp").opponent.handCount).toBe(2);
  for (const id of original)
    expect(JSON.stringify(event.publicPayload)).not.toContain(id);
  expect(apply(f.state, redraw).runner.stack).toEqual(s.runner.stack);
  assertReplay(f.state, s);
});

it("a real Jar lock on a subsidiary fort never turns the bank into an open action", () => {
  const f = fistPosition();
  resource(f.state, RUSTY, "against_jar");
  let s = bank(f.state);
  s = finishFistRun(startFistRun(s), undefined);
  expect(s.runnerRunDestinationLock?.serverId).toBe("r1");
  const actions = getLegalActions(s, "runner");
  expect(actions.every((a) => a.payload?.runnerAbility !== SPEND)).toBe(true);
  expect(s.runnerTurnFlags?.restrictedRunGrants).toHaveLength(1);
  expect(s.runner.permanentHandSizeLoss).toBe(2);
  assertReplay(f.state, s);
});

it("can spend the reserved action on HQ, and the next turn may pay another exact −2 but not below zero", () => {
  const f = position({ seed: "hq-repeat" });
  for (const id of [...f.state.corp.hq]) {
    f.state.corp.rd.push(id);
    f.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  f.state.corp.hq = [f.first];
  f.state.corp.rd = f.state.corp.rd.filter((id) => id !== f.first);
  f.state.cardInstances[f.first]!.zone = { side: "corp", zone: "hq" };
  const accessed = access(spend(bank(f.state), "hq"), f.first);
  const finished = apply(accessed, freeTrash(accessed)!);
  expect(finished.corp.archives).toContain(f.first);
  expect(getPlayerView(finished, "runner").own.maxHandSize).toBe(3);
  expect(
    finished.eventLog.at(-1)?.publicPayload.storedAccessTrashServerId,
  ).toBe("hq");
  let next = nextRunnerTurn(finished);
  expect(next.runner.permanentHandSizeLoss).toBe(2);
  next = bank(next);
  expect(getPlayerView(next, "runner").own.maxHandSize).toBe(1);
  expect(
    getLegalActions(next, "runner").some((act) => act.type === "end_turn"),
  ).toBe(false);
  next = nextRunnerTurn(finishFistRun(spend(next, "hq")));
  expect(getPlayerView(next, "runner").own.maxHandSize).toBe(1);
  expect(
    getLegalActions(next, "runner").some(
      (a) => a.payload?.runnerAbility === BANK,
    ),
  ).toBe(false);
  assertReplay(f.state, next);
});

function nextRunnerTurn(state: GameState) {
  const discard = (s: GameState) => {
    const c = s.pendingChoice;
    if (c?.source !== "discard_phase") return s;
    return apply(
      s,
      offer(s, c.side, (a) => a.type === "resolve_choice"),
      {
        choiceId: c.choiceId,
        selectedOptionIds: c.options.slice(0, c.minSelections).map((o) => o.id),
      },
    );
  };
  let s = discard(
    apply(
      state,
      offer(state, "runner", (a) => a.type === "end_turn"),
    ),
  );
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  return discard(
    apply(
      s,
      offer(s, "corp", (a) => a.type === "end_turn"),
    ),
  );
}

it("spends Hardwired's mandatory action separately and still respects its access-only trash prohibition", () => {
  const f = position({ seed: "hardwired" });
  const hardware = addInstalledRunnerProgramForTest(f.state, 1050, "hardwired");
  f.state.runner.rig.programs = f.state.runner.rig.programs.filter(
    (id) => id !== hardware,
  );
  f.state.runner.rig.hardware.push(hardware);
  const mandatory = offer(
    f.state,
    "runner",
    (a) =>
      a.type === "start_run" &&
      a.payload?.mandatoryRunOnlyAction === true &&
      a.payload.serverId === "archives",
  );
  const normal = finishFistRun(apply(f.state, mandatory));
  const s = access(spend(bank(normal)), f.first);
  expect(s.run?.successful).toBe(true);
  expect(s.run?.storedAccessTrashRunGrant?.used).toBeUndefined();
  expect(
    getLegalActions(s, "runner").some((a) => a.type === "trash_accessed_card"),
  ).toBe(false);
  expect(s.corp.rd).toContain(f.first);
  assertReplay(f.state, s);
});

it("spends only Rusty's ledger when Markus has also banked a separate action", () => {
  const f = markusFixture({ agenda: true });
  resource(f.state, RUSTY, "banked_with_markus");
  const marks = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.payload?.runnerAbility === "bank_strength_marker_central_run",
    ),
  );
  const both = bank(marks);
  expect(
    both.runnerTurnFlags?.restrictedRunGrants?.map((g) => g.effect.kind),
  ).toEqual(["accessed_ice_installation", "one_free_stored_access_trash"]);
  const s = spend(both);
  expect(s.run?.accessedIceInstallation).toBeUndefined();
  expect(s.run?.storedAccessTrashRunGrant?.sourceDefinitionId).toBe(RUSTY);
  expect(
    s.runnerTurnFlags?.restrictedRunGrants?.map((g) => g.effect.kind),
  ).toEqual(["accessed_ice_installation"]);
  assertReplay(f.state, s);
});
