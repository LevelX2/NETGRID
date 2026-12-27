import { expect, it } from "vitest";
import { hiddenTwin, playerOutput } from "../../../packages/engine/src/test-fixtures/hidden-information-twin";
import { getPlayerView, hashState, replayEvents } from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";
import { projectEngineEventToPublicEvent } from "../../../apps/server/src/event-projection";
import { spectatorEvent } from "../../../apps/server/src/spectator-view";
import { runWithAccess, runWithBreaker, selectRunOption, spendLimitSetup } from "../../fixtures/chronicle-run-spend-limit";
import { apply, choose, movement, offer } from "./fixture";

function check(initial: GameState, result: GameState) {
  const events = result.eventLog.slice(initial.eventLog.length);
  const replay = replayEvents(initial, events);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result));
  const observer = events.map(e => spectatorEvent(projectEngineEventToPublicEvent(e)));
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(result, side).publicEvents.slice(-events.length);
    expect(getPlayerView(replay.state, side).publicEvents.slice(-events.length)).toEqual(view);
    for (const [i, event] of events.entries()) {
      for (const key of ["runSpendLimitOffer", "runSpendLimitRequest", "runSpendLimitDeclaration",
        "runStartWindowPassed", "runSpendLimitSettlement"] as const) {
        const value = event.publicPayload[key];
        expect(view[i]!.publicPayload[key]).toEqual(value);
        expect(observer[i]!.publicPayload[key]).toEqual(value);
        if (value) expect(JSON.stringify(value)).not.toMatch(/p354_|instanceId|cardId|choiceId/iu);
      }
    }
  }
  return events.map(e => e.publicPayload);
}

const source = { sourceDefinitionId: 124, sourceRootPosition: 1 };

it.each([3, 6])("counts the pump and break once, then settles the declaration of %i", amount => {
  const { initial, opened, result } = runWithBreaker(amount);
  const location = { runId: opened.run!.runId, serverId: "r1" };
  const events = check(initial, result);
  expect(events[0]!.runSpendLimitRequest).toEqual({ ...location, ...source, kind: "automatic" });
  expect(events[1]!.runSpendLimitDeclaration).toEqual({ ...location, ...source, amount });
  expect(events.filter(e => e.runSpendLimitSettlement)).toHaveLength(1);
  expect(events.at(-1)!.runSpendLimitSettlement).toEqual({
    ...location, sourceDefinitionId: 124, announced: amount, spent: 3, shortfall: amount - 3, lostCredits: amount - 3,
  });
  expect(events.at(-1)!.sourceDefinitionId).not.toBe(124);
  expect(result.runner.credits).toBe(8 - amount);
});

it.each([0, 3])("settles %i when the source itself leaves play", amount => {
  const { initial, opened, result } = runWithAccess(amount);
  const events = check(initial, result);
  expect(events[1]!.runSpendLimitDeclaration?.amount).toBe(amount);
  expect(events.at(-1)!.cardDefinitionId).toBe(124);
  expect(events.at(-1)!.runSpendLimitSettlement).toEqual({
    serverId: "r1", runId: opened.run!.runId, sourceDefinitionId: 124, announced: amount,
    spent: 0, shortfall: amount, lostCredits: amount,
  });
  expect(result.runner.credits).toBe(8 - amount);
});

it("separates the end loss from the ICE loss, including an unaffordable shortfall", () => {
  const { initial, opened } = spendLimitSetup({ ice: 622, credits: 6 });
  const declared = choose(opened, "spend_6");
  const result = apply(declared, offer(declared, "runner", a => a.type === "continue_run"));
  const events = check(initial, result);
  const end = events.at(-1)!;
  expect(end.resolvedEffects).toContainEqual(expect.objectContaining({ sourceDefinitionId: 622, amount: 2 }));
  expect(end.sourceDefinitionId).not.toBe(124);
  expect(end.runSpendLimitSettlement).toEqual({
    serverId: "r1", runId: opened.run!.runId, sourceDefinitionId: 124,
    announced: 6, spent: 0, shortfall: 6, lostCredits: 4,
  });
  expect(result.runner.credits).toBe(0);
});

it.each(["rez", "pass"] as const)("keeps a concealed source private until actually rezzed (%s)", choice => {
  const { initial, opened } = spendLimitSetup({ hidden: true });
  const result = choice === "rez" ? selectRunOption(opened, "obfuscated_rez_") : choose(opened, "pass");
  const [start, answer] = check(initial, result);
  expect(JSON.stringify(start)).not.toMatch(/124|obfuscated|p354_limit/iu);
  if (choice === "pass") {
    expect(JSON.stringify(answer)).not.toMatch(/124|obfuscated|p354_limit/iu);
    expect(answer!.runStartWindowPassed).toEqual({ runId: opened.run!.runId, serverId: "r1" });
  } else {
    expect(initial.corp.credits - result.corp.credits).toBe(4);
    expect(answer!.runSpendLimitRequest).toEqual({
      ...source, runId: opened.run!.runId, serverId: "r1", kind: "rez", rezCost: 4,
    });
  }
});

it("binds two public sources by position and preserves the renewed movement offer", () => {
  const { initial, opened } = spendLimitSetup({ move: true, copies: 2 });
  const options = opened.pendingChoice!.options.filter(o => o.id.startsWith("obfuscated_"));
  const enforced = choose(opened, options[1]!.id);
  const declared = choose(enforced, "spend_2");
  const moved = choose(declared, movement(declared).id);
  const [start, request, answer, move] = check(initial, moved);
  const location = { runId: opened.run!.runId, serverId: "r1" };
  const other = { ...source, sourceRootPosition: 2 };
  expect(start!.runSpendLimitOffer).toEqual({ ...location, sources: [source, other] });
  expect(request!.runSpendLimitRequest).toEqual({ ...location, ...other, kind: "enforce" });
  expect(answer!.runSpendLimitDeclaration).toEqual({ ...location, ...other, amount: 2 });
  expect(answer!.runSpendLimitOffer).toEqual(start!.runSpendLimitOffer);
  expect(answer!.runStartIceMovement?.sources).toHaveLength(1);
  expect(move!.runStartIceMovement?.payment?.sourceDefinitionId).toBe(652);
  expect(move!.runSpendLimitRequest).toEqual({ ...location, ...source, kind: "automatic" });
});

it.each([93, 703])("keeps the announcement when the encounter with %i starts immediately", ice => {
  const { initial, opened } = spendLimitSetup({ ice });
  const result = choose(opened, "spend_1");
  const events = check(initial, result);
  expect(events[1]!.sourceDefinitionId).toBe(ice);
  expect(events[1]!.runSpendLimitDeclaration).toEqual({
    ...source, runId: opened.run!.runId, serverId: "r1", amount: 1,
  });
});

it.each(["direct", "pass", "manual"] as const)(
  "keeps the whole Runner output stable when identical copies exchange private IDs (%s)", path => {
    const { initial } = spendLimitSetup({ copies: 2, move: path !== "direct" });
    const root = (s: GameState) => s.corp.servers.find(server => server.id === "r1")!.root;
    const twin = hiddenTwin(initial, root(initial)[1]!, root(initial)[2]!);
    const run = (s: GameState) =>
      apply(s, offer(s, "runner", a => a.type === "start_run" && a.payload?.serverId === "r1"));
    const request = (s: GameState) => {
      if (path === "direct") return s;
      if (path === "pass") return choose(s, "pass");
      const second = s.pendingChoice!.options.find(o => o.value === root(s)[2])!;
      return choose(s, second.id);
    };
    expect(playerOutput(twin, "runner")).toEqual(playerOutput(initial, "runner"));
    const opened = run(initial);
    const other = run(twin);
    expect(playerOutput(other, "runner")).toEqual(playerOutput(opened, "runner"));
    const first = request(opened);
    const second = request(other);
    expect(playerOutput(second, "runner")).toEqual(playerOutput(first, "runner"));
    const declared = choose(first, "spend_3");
    const declaredTwin = choose(second, "spend_3");
    expect(playerOutput(declaredTwin, "runner")).toEqual(playerOutput(declared, "runner"));
    const position = path === "manual" ? 2 : 1;
    for (const events of [check(initial, declared), check(twin, declaredTwin)]) {
      expect(events.at(-2)!.runSpendLimitRequest?.sourceRootPosition).toBe(position);
      expect(events.at(-1)!.runSpendLimitDeclaration?.sourceRootPosition).toBe(position);
    }
  },
);
