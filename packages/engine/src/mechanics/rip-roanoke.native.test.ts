import { expect, it } from "vitest";
import { applyAction, getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../index";
import { RandomPurposeCode, type GameState } from "@netgrid/shared";
import { findRoanokeRoll, roanoke, roanokeFixture, selectRoanokeInstall, startRoanoke } from "../../../../tests/cards/roanoke/fixture";
import { addCorpCardToHqForTest } from "../test-fixtures/index-test-helpers";
import { rollDeterministicDie } from "../game/state/draw-random";
import { apply, applyChoice, keepOnlyCorpHqCards } from "../test-fixtures/mechanic-smoke-fixtures";
import { projectLegalActionTransitionForQuote } from "../game/action-quote-projection";
const dice = (s: GameState) => s.eventLog.flatMap((e) => e.publicPayload.resolvedEffects ?? []).filter((e) => e.reason === "local_install_then_die_roll");
const replay = (initial: GameState, end: GameState) => {
  expect(validateGameState(end).ok).toBe(true);
  expect(replayEvents(initial, end.eventLog.slice(initial.eventLog.length)).actualFinalStateHash).toBe(hashState(end));
};

it("only installs in subsidiary roots, pays the install-time rez and trashes the previous region", () => {
  const f = roanokeFixture(1, false);
  const previous = f.state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
  f.state.corp.credits = 0;
  expect(getLegalActions(f.state, "corp").some((a) => a.type === "install_card" && a.source === f.source && a.payload?.serverId === "new_remote")).toBe(false);
  expect(getLegalActions(f.state, "corp").some((a) => a.type === "install_card" && a.source === f.source && a.payload?.serverId === "r1")).toBe(true);
  f.state.corp.credits = 2;
  const targets = getLegalActions(f.state, "corp").filter((a) => a.type === "install_card" && a.source === f.source);
  expect(targets.map((a) => a.payload?.serverId)).toContain("r1");
  expect(targets.map((a) => a.payload?.serverId)).not.toContain("hq");
  expect(targets.map((a) => a.payload?.serverId)).not.toContain("rd");
  expect(targets.map((a) => a.payload?.serverId)).not.toContain("archives");
  // Use a new subsidiary without Long Island's rez discount so the printed credit is paid.
  const newer = apply(f.state, "corp", (a) => a.type === "install_card" && a.source === f.source && a.payload?.serverId === "new_remote");
  expect(newer.corp.credits).toBe(1);
  expect(newer.corp.clicks).toBe(f.state.corp.clicks - 1);
  expect(newer.cardInstances[f.source]!.rezzed).toBe(true);
  const same = apply(f.state, "corp", (a) => a.type === "install_card" && a.source === f.source && a.payload?.serverId === "r1");
  expect(same.corp.archives).toContain(previous);
  expect(same.cardInstances[f.source]!.rezzed).toBe(true);
  replay(f.state, same);
});

it.each([1, 2])("on %i offers one optional marker on the newly installed card only", (roll) => {
  const f = findRoanokeRoll([roll]);
  const opened = startRoanoke(f);
  expect(opened.corp.credits).toBe(f.state.corp.credits - 1);
  expect(opened.corp.clicks).toBe(f.state.corp.clicks - 1);
  expect(opened.pendingChoice!.options.every((o) => o.metadata?.targetServerId === "r1")).toBe(true);
  expect(getPlayerView(opened, "runner").pendingChoice?.options ?? []).toHaveLength(0);
  const installed = selectRoanokeInstall(f, opened, "agenda");
  expect(installed.corp.clicks).toBe(opened.corp.clicks);
  expect(installed.corp.credits).toBe(opened.corp.credits);
  expect(dice(installed).map((e) => e.dieRoll)).toEqual([roll]);
  expect(installed.cardInstances[f.agenda]!.advancementCounters).toBe(0);
  expect(getPlayerView(installed, "runner").pendingChoice?.options ?? []).toHaveLength(0);
  const advanced = applyChoice(installed, "corp", "advance");
  const passed = applyChoice(installed, "corp", "decline");
  expect(advanced.cardInstances[f.agenda]!.advancementCounters).toBe(1);
  expect(passed.cardInstances[f.agenda]!.advancementCounters).toBe(0);
  expect(advanced.pendingChoice).toBeUndefined();
  expect(advanced.randomDrawRecords.at(-1)?.purpose).toEqual([RandomPurposeCode.LocalInstallDie, f.source, f.agenda, installed.stateVersion]);
  const seen = JSON.stringify(getPlayerView(advanced, "runner").publicEvents);
  expect(seen).not.toContain(f.agenda);
  replay(f.state, advanced);
  replay(f.state, passed);
});

it("pays the actual ICE placement cost, does not advance it, and trashes only the region on 6", () => {
  const f = findRoanokeRoll([6], "ice");
  const opened = startRoanoke(f);
  const selected = opened.pendingChoice!.options.find((o) => o.value === f.ice && o.metadata?.creditCost === 1);
  expect(selected).toBeDefined();
  const installed = applyChoice(opened, "corp", selected!.id);
  expect(installed.corp.credits).toBe(opened.corp.credits - 1);
  expect(installed.corp.clicks).toBe(opened.corp.clicks);
  expect(installed.corp.archives).toContain(f.source);
  expect(installed.corp.archives).not.toContain(f.existingIce);
  expect(installed.corp.servers.find((s) => s.id === "r1")!.ice).toContain(f.ice);
  expect(dice(installed)[0]?.randomEffectOutcome).toBe("source_trashed");
  expect(installed.pendingChoice).toBeUndefined();
  replay(f.state, installed);
});

it.each([1, 3])("has no advancement offer on an ineligible target with roll %i, and cannot pre-roll a quote", (roll) => {
  const f = findRoanokeRoll([roll], "ice");
  const opened = startRoanoke(f);
  const option = opened.pendingChoice!.options.find((o) => o.value === f.ice)!;
  const resolution = getLegalActions(opened, "corp").find((a) => a.type === "resolve_choice")!;
  const selectedChoices = { choiceId: opened.pendingChoice!.choiceId, selectedOptionIds: [option.id] };
  const stale = applyAction(opened, {
    matchId: opened.matchId, side: "corp", actionId: resolution.actionId, clientKnownStateVersion: opened.stateVersion - 1, selectedChoices,
  });
  expect(stale.ok).toBe(false);
  const quoted = projectLegalActionTransitionForQuote(opened, resolution, selectedChoices);
  expect(quoted.state.randomCounter).toBe(opened.randomCounter);
  const installed = selectRoanokeInstall(f, opened, "ice");
  expect(installed.pendingChoice).toBeUndefined();
  expect(dice(installed)[0]?.randomEffectOutcome).toBe("none");
  expect(installed.cardInstances[f.source]!.rezzed).toBe(true);
  replay(f.state, installed);
});


it("quotes the remaining install bill and never trashes the replacement region on a 6", () => {
  for (let seed = 0; seed < 80; seed++) {
    const f = roanokeFixture(seed);
    const replacement = addCorpCardToHqForTest(f.state, roanoke, "roanoke-replacing-region");
    const planned = rollDeterministicDie(structuredClone(f.state),
      [RandomPurposeCode.LocalInstallDie, f.source, replacement, f.state.stateVersion + 2]);
    if (planned !== 6) continue;
    keepOnlyCorpHqCards(f.state, [replacement]);
    f.state.corp.credits = 1;
    expect(getLegalActions(f.state, "corp").some((a) => a.type === "activated_card_ability" && a.source === f.source)).toBe(false);
    f.state.corp.credits = 2;
    const opened = startRoanoke(f);
    expect(opened.pendingChoice!.options).toHaveLength(1);
    expect(opened.pendingChoice!.options[0]!.metadata?.creditCost).toBe(1);
    const after = applyChoice(opened, "corp", opened.pendingChoice!.options[0]!.id);
    expect(after.corp.credits).toBe(0);
    expect(after.corp.archives.filter((id) => id === f.source)).toHaveLength(1);
    expect(after.cardInstances[replacement]!.rezzed).toBe(true);
    expect(after.corp.archives).not.toContain(replacement);
    expect(dice(after)[0]?.randomEffectOutcome).toBe("source_already_left");
    replay(f.state, after);
    return;
  }
  throw Error("No replacement fixture found for a roll of six");
});
