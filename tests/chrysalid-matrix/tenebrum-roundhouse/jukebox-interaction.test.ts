import { expect, it } from "vitest";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { getPlayerView } from "../../../packages/engine/src/index";
import { moveRunnerCardCopyToGrip } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { pile } from "../tenebrum-jukebox/fixture";
import {
  assertReplay,
  choose,
  install,
  installHost,
  roundhouseStart,
  switchDeck,
} from "./fixture";

it("keeps the active Jukebox program and its MU unchanged while replacing the active Roundhouse deck", () => {
  const f = roundhouseStart({ jukebox: true });
  f.state.runner.clicks = 10;
  f.state.runner.credits = 40;
  const jukebox = moveRunnerCardCopyToGrip(f.state, 1052);
  const shield = moveRunnerCardCopyToGrip(f.state, 273);
  const filter = moveRunnerCardCopyToGrip(f.state, 257);
  let state = installHost(f);
  state = install(state, f.first, f.source);
  state = install(state, jukebox);
  state = pile(state, jukebox, shield, filter);
  expect(state.cardInstances[jukebox]?.orderedHostedProgramIds).toEqual([
    filter,
    shield,
  ]);
  expect(state.runner.memoryUsed).toBe(2);
  const switching = switchDeck(state, f.source);
  expect(switching.runner.memoryUsed).toBe(2);
  expect(switching.runner.rig.hardware).not.toContain(f.first);
  expect(switching.runner.rig.programs).toContain(filter);
  expect(switching.runner.rig.programs).not.toContain(shield);
  const after = choose(switching, `install:${f.second}`);
  expect(after.runner.rig.hardware).toContain(f.second);
  expect(after.runner.memoryUsed).toBe(2);
  expect(after.cardInstances[jukebox]?.orderedHostedProgramIds).toEqual([
    filter,
    shield,
  ]);
  const opponent = getPlayerView(after, "corp");
  const parkedDeckIndex = after.specialZones!.setAside.indexOf(f.first);
  const parkedProgramIndex = after.specialZones!.setAside.indexOf(shield);
  expect(parkedDeckIndex).toBeGreaterThanOrEqual(0);
  expect(parkedProgramIndex).toBeGreaterThanOrEqual(0);
  const parkedDeck = opponent.specialZones?.setAside.find((c) => c.instanceId === `hs${parkedDeckIndex.toString(36)}`);
  expect(parkedDeck?.known).toBe(false);
  expect(parkedDeck?.definitionId).toBeUndefined();
  const host = opponent.opponent.rig?.find((c) => c.instanceId === publicInstallationOf(after, jukebox));
  expect(host?.definitionId).toBe(1052);
  expect(host?.orderedHostedPrograms?.map((p) => [p.instanceId, p.definitionId, p.inPlay])).toEqual([
    [publicInstallationOf(after, filter), 257, true],
    [`hs${parkedProgramIndex.toString(36)}`, 273, false],
  ]);
  for (const id of [f.first, jukebox, filter, shield])
    expect(JSON.stringify({ rig: opponent.opponent.rig, setAside: opponent.specialZones?.setAside })).not.toContain(JSON.stringify(id));
  assertReplay(f.state, after);
});
