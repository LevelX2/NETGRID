import { derezInstalledCorpIce } from "../../mechanics/corp-ice-derez";
import { expect, it } from "vitest";
import { getPlayerView } from "../../index";
import { assertCorpDiscardReplay } from "../../test-fixtures/corp-draw-discard-fixture";
import {
  apply,
  applyChoice,
  applyChoices,
  encounterIce,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { scrapEaterFixture } from "../../test-fixtures/mw-scrap-eater-fixture";
import { moveCorpCardToArchivesFaceup } from "../state/zone-mutation";

it("hosts Archives ICE visibly before the encounter, spends one to trash, and returns all survivors faceup", () => {
  const f = scrapEaterFixture();
  const start = f.state;
  let state = encounterIce(start, "rd", 1319);
  expect(state.pendingChoice?.source).toBe(
    "corp.archives_ice_host_rez:approach",
  );
  const runnerWaiting = getPlayerView(state, "runner");
  expect(runnerWaiting.pendingChoice?.options ?? []).toHaveLength(0);
  state = applyChoices(
    state,
    "corp",
    f.iceIds.slice(0, 2).map((id) => `card_${id}`),
  );
  expect(state.run?.encounteredIceId).toBe(f.hostId);
  expect(getPlayerView(state, "runner").run?.encounteredIce?.strength).toBe(5);
  const hostRef = state.cardInstances[f.hostId]!.publicInstallation;
  expect(hostRef).toBeDefined();
  expect(hostRef).not.toBe(f.hostId);
  expect(getPlayerView(state, "runner").run?.encounteredIce?.instanceId).toBe(hostRef);
  expect(
    getPlayerView(state, "runner").specialZones?.setAside.map(
      (c) => c.hostedOn,
    ),
  ).toEqual([hostRef, hostRef]);
  state = apply(state, "runner", (a) => a.type === "continue_run");
  expect(state.pendingChoice?.source).toMatch(
    /^subroutine\.corp_burn_hosted_ice:/,
  );
  expect(state.run?.attackedServerId).toBe("rd");
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(f.hostId);
  expect(state.pendingChoice?.options.map(({ id }) => id)).toEqual(
    expect.arrayContaining(f.iceIds.slice(0, 2).map((id) => `burn_${id}_${f.programId}`)),
  );
  expect(state.pendingChoice?.options.map(({ id }) => id)).not.toContain(
    `burn_${f.iceIds[2]}_${f.programId}`,
  );
  state = applyChoice(state, "corp", `burn_${f.iceIds[0]}_${f.programId}`);
  expect(state.runner.heap).toContain(f.programId);
  expect(state.specialZones?.removedFromGame).toContain(f.iceIds[0]);
  expect(state.specialZones?.setAside).toEqual([f.iceIds[1]]);
  expect(state.corp.archives).toContain(f.iceIds[2]);
  expect(getPlayerView(state, "runner").run?.encounteredIce?.strength).toBe(4);
  state = apply(state, "runner", (a) => a.type === "continue_run");
  expect(state.run).toBeUndefined();
  assertCorpDiscardReplay(start, state);
  moveCorpCardToArchivesFaceup(state, f.hostId);
  expect(state.corp.archives).toContain(f.iceIds[1]);
  expect(state.cardInstances[f.iceIds[1]!]?.faceup).toBe(true);
  expect(state.cardInstances[f.iceIds[1]!]?.hostedOn).toBeUndefined();
});

it("allows electing no Archives ICE and offers no sacrifice without a hosted card", () => {
  const f = scrapEaterFixture();
  let state = encounterIce(f.state, "rd", 1319);
  state = applyChoices(state, "corp", []);
  expect(state.run?.encounteredIceId).toBe(f.hostId);
  expect(getPlayerView(state, "runner").run?.encounteredIce?.strength).toBe(3);
  state = apply(state, "runner", (a) => a.type === "continue_run");
  expect(state.pendingChoice).toBeUndefined();
  expect(state.run).toBeUndefined();
});

it("retains hosted ICE through derez and can load a new batch on the next actual rez", () => {
  const f = scrapEaterFixture();
  let state = encounterIce(f.state, "rd", 1319);
  state = applyChoices(state, "corp", f.iceIds.slice(0, 2).map((id) => `card_${id}`));
  state = apply(state, "runner", (a) => a.type === "continue_run");
  state = applyChoice(state, "corp", "decline");
  state = apply(state, "runner", (a) => a.type === "continue_run");
  const source = state.cardInstances[f.hostId]!;
  // Derez is a state change, not departure from the installed zone.
  derezInstalledCorpIce(state, source.instanceId);
  expect(state.specialZones?.setAside).toEqual(f.iceIds.slice(0, 2));
  const runnerView = getPlayerView(state, "runner");
  const displayedSource = runnerView.servers.find(({ id }) => id === "rd")!.ice[0]!;
  expect(runnerView.specialZones?.setAside.map((c) => c.hostedOn)).toEqual([
    displayedSource.instanceId, displayedSource.instanceId,
  ]);

  state = encounterIce(state, "rd", 1319);
  expect(state.pendingChoice?.maxSelections).toBe(1);
  state = applyChoices(state, "corp", [`card_${f.iceIds[2]}`]);
  expect(state.specialZones?.setAside).toEqual(f.iceIds);
  expect(getPlayerView(state, "runner").run?.encounteredIce?.strength).toBe(6);
});
