import { finishTurn } from "../../../../tests/cards/employee-owned-franchise/fixture";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { apply, applyChoices } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  station,
  stationInstalled,
  stationRunnerAccess,
} from "../../../../tests/cards/remote-development-station/fixture";

it.each([
  [2, true, 6],
  [2, false, 0],
  [0, true, 0],
] as const)(
  "snapshots %i old markers; rezzed %s draws %i on overwrite",
  (markers, rez, amount) => {
    const f = stationInstalled({ markers, rez, trim: true });
    const overwrite = getLegalActions(f.state, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.source === f.replacementId &&
        a.payload?.replacedRootCardId === f.id,
    )!;
    expect(overwrite.payload?.rootDepartureDrawCount ?? 0).toBe(amount);
    const next = apply(
      f.state,
      "corp",
      (a) => a.actionId === overwrite.actionId,
    );
    expect(next.corp.hq).toEqual(f.state.corp.rd.slice(0, amount));
    expect(next.corp.rd).toEqual(f.state.corp.rd.slice(amount));
    for (const id of next.corp.hq)
      expect(next.cardInstances[id]!.zone).toEqual({ side: "corp", zone: "hq" });
    expect(next.corp.archives).toContain(f.id);
    expect(next.cardInstances[f.id]!.zone).toEqual({ side: "corp", zone: "archives" });
    expect(next.cardInstances[f.id]?.advancementCounters).toBe(0);
    expect(next.cardInstances[f.id]?.faceup).toBe(rez);
    expect(next.corp.servers.find((s) => s.id === f.server)?.root).toContain(
      f.replacementId,
    );
    expect(
      replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  },
);

it("binds exactly the old markers to a private HQ discard upon Runner trash", () => {
  const f = stationRunnerAccess();
  const trashed = apply(
    f.access,
    "runner",
    (a) => a.type === "trash_accessed_card",
  );
  expect(trashed.corp.archives).toContain(f.id);
  expect(trashed.cardInstances[f.id]?.advancementCounters).toBe(0);
  const corp = getPlayerView(trashed, "corp").pendingChoice!;
  const runner = getPlayerView(trashed, "runner").pendingChoice;
  expect(corp.sourceCardDefinitionId).toBe(station);
  expect(corp.minSelections).toBe(2);
  expect(corp.maxSelections).toBe(2);
  expect(runner?.options ?? []).toEqual([]);
  const selectedIds = trashed.corp.hq.slice(0, 2);
  const choices = selectedIds.map((id) => corp.options.find((option) => option.value === id)!);
  expect(choices.every(Boolean)).toBe(true);
  const after = applyChoices(
    trashed,
    "corp",
    choices.map((o) => o.id),
  );
  expect(after.corp.hq).toEqual(trashed.corp.hq.filter((id) => !selectedIds.includes(id)));
  expect(after.corp.rd).toEqual(trashed.corp.rd);
  expect(after.activeSide).toBe("runner");
  for (const o of choices) {
    expect(after.cardInstances[String(o.value)]?.faceup).toBe(false);
    expect(after.corp.archives).toContain(o.value);
    expect(after.cardInstances[String(o.value)]!.zone).toEqual({ side: "corp", zone: "archives" });
  }
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const a = getLegalActions(trashed, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  expect(
    applyAction(after, {
      matchId: after.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: trashed.stateVersion,
      idempotencyKey: "station-stale",
      selectedChoices: {
        choiceId: corp.choiceId,
        selectedOptionIds: choices.map((o) => o.id),
      },
    }).ok,
  ).toBe(false);
  expect(
    replayEvents(f.access, after.eventLog.slice(f.access.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
});

it("caps mandatory discard at available HQ and does not react when unrezzed", () => {
  const f = stationRunnerAccess(2, true, true);
  const triggered = apply(
    f.access,
    "runner",
    (a) => a.type === "trash_accessed_card",
  );
  expect(triggered.pendingChoice?.minSelections).toBe(1);
  const x = stationRunnerAccess(2, false, true);
  const quiet = apply(
    x.access,
    "runner",
    (a) => a.type === "trash_accessed_card",
  );
  expect(quiet.corp.hq).toEqual(x.access.corp.hq);
  expect(quiet.pendingChoice).toBeUndefined();
});

it("keeps advancement markers when rezzed for zero during the Runner's rez window", () => {
  const f = stationInstalled({ markers: 2, rez: false });
  let runner = finishTurn(f.state);
  runner.corp.credits = 0;
  let approach = apply(
    runner,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === f.server,
  );
  for (let window = 0; window < 5; window++) {
    if (
      getLegalActions(approach, "corp").some(
        (a) => a.type === "rez_card" && a.source === f.id,
      )
    )
      break;
    const side = approach.activeSide;
    approach = apply(
      approach,
      side,
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
  }
  const offer = getLegalActions(approach, "corp").find(
    (a) => a.type === "rez_card" && a.source === f.id,
  )!;
  expect(
    offer.costs?.reduce((total, c) => total + (c.credits ?? 0), 0) ?? 0,
  ).toBe(0);
  const rezzed = apply(approach, "corp", (a) => a.actionId === offer.actionId);
  expect(rezzed.cardInstances[f.id]).toMatchObject({
    rezzed: true,
    advancementCounters: 2,
  });
  expect(rezzed.corp.credits).toBe(0);
});
