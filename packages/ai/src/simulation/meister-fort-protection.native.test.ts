import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";
import {
  createGameAfterSetup,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import { buildEngineDeck } from "@netgrid/decks";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import {
  diagnose,
  runner,
  standardSnapshot,
} from "./meister-money-clicks.test-support";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { installRunnerHardwareForTest } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

const deck = standardSnapshot(
  "standard_corp_trq18_a3_2",
  523,
  undefined,
  "1.0.0",
);
// Controlled TRQ 18 positions. Preserve HQ, public rig, board and spending windows.
// The deck order and grip come from the test seed.
type Position = 3 | 5 | 9 | 10 | 29 | 30 | 33 | 35;
function position(n: Position) {
  let s = createGameAfterSetup({
    matchId: "meister-fort-protection-" + n,
    seed: "meister-fort-protection",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(deck),
    runnerDeck: buildEngineDeck(runner),
  });
  releaseAiMatchRuntime(s.matchId);
  s.traceRulesProfile = "modern_open";
  s = play(s, read(s, "corp", "mandatory_draw"));
  const b = RealEngineFixtureBuilder.forState(s).withCorpHqSize(0);
  const take = (def: number, index = 0) => {
    const card = Object.values(s.cardInstances).filter(
      (c) => c.definitionId === def,
    )[index]!;
    removeFromAllZones(s, card.instanceId);
    return card;
  };
  const steal = (def: number) => {
    const c = take(def);
    s.runner.scoreArea.push(c.instanceId);
    Object.assign(c, {
      zone: { side: "runner", zone: "scoreArea" },
      faceup: true,
      rezzed: false,
    });
  };
  const [credits, clicks, turn, runnerCash] = (
    {
      3: [5, 3, 0, 5],
      5: [4, 1, 0, 5],
      9: [5, 2, 2, 1],
      10: [5, 1, 2, 1],
      29: [9, 2, 10, 2],
      30: [9, 1, 10, 2],
      33: [10, 3, 12, 5],
      35: [8, 1, 12, 5],
    } as const
  )[n];
  s.turnSerial = turn;
  s.corp.clicks = clicks;
  if (clicks < 3) s.turnActionsSpent = 3 - clicks;
  b.withCorpCredits(credits)
    .withRunnerCredits(runnerCash)
    .withCorpCardInHq(564)
    .withCorpCardInHq(73);
  if (n < 9) b.withCorpCardInHq(450);
  else {
    steal(67);
    b.withCorpIceOnServer("rd", 450).withRunnerResourceInstalled(378);
    installRunnerHardwareForTest(s, 341);
  }
  if (n < 29) {
    b.withCorpCardInHq(459);
    if (n === 3) b.withCorpCardInHq(67);
    if (n === 5) b.withCorpRemoteRoot("r1", 67, 1);
    b.withCorpCardInHq(79);
    if (n === 9) b.withCorpCardInHq(416);
    if (n === 10) b.withCorpRemoteRoot("r1", 416);
  } else {
    steal(416);
    const second = take(450, 1);
    s.corp.servers.find((x) => x.id === "rd")!.ice.push(second.instanceId);
    Object.assign(second, {
      zone: { side: "corp", zone: "serverIce", serverId: "rd" },
      faceup: false,
      rezzed: false,
    });
    b.withCorpIceOnServer("rd", 79)
      .withCorpIceOnServer("hq", 459)
      .withCorpIceOnServer("r1", 473)
      .withCorpCardInHq(74)
      .withRunnerProgramInstalled(283)
      .withRunnerProgramInstalled(252);
    s.runner.memoryUsed = 2;
    s.cardInstances[s.runner.rig.programs[0]!]!.counters = { bit: 2 };
    if (n === 29) b.withCorpCardInHq(400);
    else b.withCorpRemoteRoot("r1", 400, n === 35 ? 2 : 0);
    if (n >= 33) {
      const extra = take(473, 1);
      s.corp.hq.push(extra.instanceId);
      Object.assign(extra, {
        zone: { side: "corp", zone: "hq" },
        faceup: false,
        rezzed: false,
      });
    }
    for (const def of n >= 33 ? [326, 307, 180] : [326]) {
      const c = take(def);
      s.runner.heap.push(c.instanceId);
      Object.assign(c, {
        zone: { side: "runner", zone: "heap" },
        faceup: true,
        rezzed: false,
      });
    }
  }
  const size = n >= 33 || n < 9 ? 5 : n >= 29 ? 4 : 3;
  while (s.runner.grip.length < size) {
    const c = s.cardInstances[s.runner.stack.shift()!]!;
    s.runner.grip.push(c.instanceId);
    c.zone = { side: "runner", zone: "grip" };
  }
  b.withRunnerGripSize(size);
  beginCorpDevelopmentTurn(s);
  s.corpDevelopment!.basicAdvanceCount = n === 35 ? 2 : n === 5 ? 1 : 0;
  expect(validateGameState(s)).toMatchObject({ ok: true });
  return s;
}
function react(s: GameState) {
  const input = buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
    ownDeckSnapshot: deck,
  });
  const d = chooseAiAction(input, simulationEngineRuntimeOptions(s, "corp"));
  const a = getLegalActions(s, "corp").find((x) => x.actionId === d.actionId)!;
  expect(d.fallbackUsed).toBe(false);
  return a;
}
function insideJob(state: GameState) {
  const s = play(state, read(state, "corp", "end_turn"));
  const id = s.runner.grip.find(
    (x) => s.cardInstances[x]!.definitionId === 306,
  )!;
  return play(s, read(s, "runner", "play_event", id, "r1"));
}
function review(s: GameState, carry = false) {
  const result = diagnose(s, "Maestro", deck, true, carry);
  const d = result.summary;
  const action = d.legal.find((a) => a.id === d.choice)!;
  const c = d.probe.search!.strategicChoice!;
  function row(id: string) {
    const at = c.bindings.findIndex((b) => b.action === id);
    return c.competition!.rows!.find((q) => q.index === at)!;
  }
  return { action, row, owner: d.owner, state: result.state };
}

it.each([3, 9] as const)(
  "keeps the exposed agenda in HQ through the full turn at %i",
  (n) => {
    const start = position(n);
    const agenda = start.corp.hq.find(
      (id) => start.cardInstances[id]!.definitionId === (n === 3 ? 67 : 416),
    )!;
    let s = start;
    for (let i = 0; i < start.corp.clicks; i++) {
      const open = read(s, "corp", "install_card", agenda, "new_remote");
      const d = review(s, i > 0);
      expect(d.row(open.actionId).schedule?.cover?.kind).toBe("open");
      expect(d.row(open.actionId).components.potential).toBeLessThanOrEqual(0);
      expect(d.state.corp.hq).toContain(agenda);
      s = d.state;
    }
    expect(s.corp.clicks).toBe(0);
    if (n === 3)
      expect(s.corp.servers.find((x) => x.id === "rd")!.ice).toHaveLength(1);
    else expect(s.corp.credits).toBe(7);
    verifyReplay(start, s);
  },
  15000,
);

it("keeps the last affordable central stop at 5 and offers a contingent remote stop at 10", () => {
  const f = review(position(5));
  expect(f.action).toMatchObject({ definition: 450, target: "rd" });
  const late = review(position(10));
  expect(late.owner).toBe("corp.defend_servers");
  expect(late.action).toMatchObject({ definition: 79, target: "r1" });
  expect(late.row(late.action.id).schedule).toMatchObject({
    access: 1,
    kind: "none",
    cover: { kind: "alternative" },
  });
  const window = play(late.state, read(late.state, "corp", "end_turn"));
  const run = play(window, read(window, "runner", "start_run", undefined, "r1"));
  const decision = react(run);
  expect(decision.type).toBe("rez_ice");
  const rez = play(run, decision);
  expect(rez.corp.credits).toBe(0);
  const stopped = play(rez, read(rez, "runner", "continue_run"));
  expect(stopped.run).toBeUndefined();
  verifyReplay(late.state, stopped);
}, 15000);

it("can still install behind an affordable defense at 29 and reinforces the already occupied fort at 30", () => {
  const s = position(29);
  const first = review(s);
  const second = review(first.state, true);
  const fort = second.state.corp.servers.find((x) => x.id === "r1")!;
  expect(fort.ice).toHaveLength(2);
  expect(
    fort.root.map((id) => second.state.cardInstances[id]!.definitionId),
  ).toEqual([400]);
  verifyReplay(s, second.state);
  const later = review(position(30));
  expect(later.action).toMatchObject({ target: "r1", mode: "ice" });
}, 15000);

it("keeps the scoring date when spending the spare click at 33", () => {
  const start = position(33);
  let s = start;
  for (let i = 0; i < 3; i++) s = review(s, i > 0).state;
  const fort = s.corp.servers.find((x) => x.id === "r1")!;
  expect(fort.ice).toHaveLength(2);
  expect(s.cardInstances[fort.root[0]!]!.advancementCounters).toBe(2);
  expect(s.corp.credits).toBe(7);
  verifyReplay(start, s);
}, 15000);

it("at 35 buys a second encounter, pays for both against a bypass and finishes after the Runner passes", () => {
  const start = position(35);
  RealEngineFixtureBuilder.forState(start)
    .withRunnerGripSize(4)
    .withRunnerCardInGrip(306);
  const d = review(start);
  const gain = read(start, "corp", "gain_credit");
  expect(d.owner).toBe("corp.defend_servers");
  expect(d.action).toMatchObject({ mode: "ice", target: "r1" });
  const second = read(start, "corp", "install_card", start.corp.hq[3], "r1");
  expect(d.row(second.actionId).schedule).toMatchObject({
    kind: "next",
    cover: { kind: "backup", local: 4, joint: 6, distinctFamilies: false },
  });
  expect(d.row(second.actionId).total).toBeGreaterThan(
    d.row(gain.actionId).total,
  );
  let s = insideJob(d.state);
  const fort = s.corp.servers.find((x) => x.id === "r1")!;
  for (const id of [...fort.ice].reverse()) {
    const a = react(s);
    expect(a).toMatchObject({ type: "rez_ice", source: id });
    s = play(s, a);
    expect(s.run?.bypassFirstIceRemaining).toBeFalsy();
    s = play(s, read(s, "runner", "continue_run"));
  }
  expect(s.run).toBeUndefined();
  expect(s.corp.credits).toBeGreaterThanOrEqual(3);
  s = play(s, read(s, "runner", "end_turn"));
  s = play(s, read(s, "corp", "mandatory_draw"));
  for (let i = 0; i < 4; i++)
    s = diagnose(s, "Maestro", deck, true, i > 0).state;
  expect(s.corp.scoreArea).toContain(fort.root[0]);
  verifyReplay(start, s);
}, 15000);

it("does not claim a stop with the lone bypassed ICE at 37", () => {
  const state = position(35);
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(4)
    .withRunnerCardInGrip(306);
  const after = play(state, read(state, "corp", "gain_credit"));
  const s = insideJob(after);
  expect(react(s).type).toBe("decline_rez");
  const paid = play(s, read(s, "corp", "rez_ice"));
  const through = play(paid, read(paid, "runner", "continue_run"));
  expect(
    getLegalActions(through, "runner").some((a) => a.type === "access_card"),
  ).toBe(true);
  verifyReplay(s, through);
});

it.each(["breaker", "short", "poor"] as const)(
  "does not prefer a second gate with %s",
  (mode) => {
    const s = position(35);
    if (mode === "breaker") {
      RealEngineFixtureBuilder.forState(s).withRunnerProgramInstalled(226);
      s.runner.memoryUsed++;
    } else s.corp.credits = mode === "short" ? 6 : 3;
    const second = read(s, "corp", "install_card", s.corp.hq[3], "r1");
    expect(play(s, second).corp.credits).toBe(s.corp.credits - 1);
    const d = review(s);
    expect(d.action.type).toBe("gain_credit");
    expect(d.row(second.actionId).total).toBeLessThan(d.row(d.action.id).total);
    if (mode === "breaker")
      expect(d.row(second.actionId).schedule?.access).toBe(1);
  },
);

it("distinguishes an independent wall from another gate and rechecks the visible breaker", () => {
  const mixed = (withWorm: boolean) => {
    const s = position(35);
    const b = RealEngineFixtureBuilder.forState(s)
      .withCorpCredits(12)
      .withCorpCardInHq(450);
    if (withWorm) {
      b.withRunnerProgramInstalled(141);
      s.runner.memoryUsed++;
    }
    const wall = read(
      s,
      "corp",
      "install_card",
      s.corp.hq.find((id) => s.cardInstances[id]!.definitionId === 450)!,
      "r1",
    );
    const gate = read(
      s,
      "corp",
      "install_card",
      s.corp.hq.find((id) => s.cardInstances[id]!.definitionId === 473)!,
      "r1",
    );
    const d = review(s);
    return {
      wall: d.row(wall.actionId),
      gate: d.row(gate.actionId),
      action: d.action,
    };
  };
  const unbroken = mixed(false);
  expect(unbroken.wall.schedule?.cover).toMatchObject({
    kind: "backup",
    distinctFamilies: true,
  });
  expect(unbroken.wall.total).toBeGreaterThan(unbroken.gate.total);
  expect(unbroken.action).toMatchObject({ target: "r1", definition: 450 });
  const worm = mixed(true);
  expect(worm.wall.schedule?.cover).toMatchObject({
    kind: "backup",
    distinctFamilies: false,
  });
  expect(worm.wall.total).toBeLessThanOrEqual(worm.gate.total);
}, 15000);
