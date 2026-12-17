import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
  addInstalledRunnerProgramForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  archiveAbility,
  assertReplay,
  choose,
  corpFromRunner,
  makeServiceRun,
  offer,
  RD_TRASH,
  removeOffer,
  servicePosition,
} from "./fixture";

it("requires a real successful card-run and an empty Archives pile; tags once and stores a persistent public marker", () => {
  const f = servicePosition();
  const start = f.state;
  const tags = start.runner.tags;
  const marked = makeServiceRun(start, f.source);
  expect(marked.archiveService?.markers).toBe(1);
  expect(marked.runner.tags).toBe(tags + 1);
  for (const side of ["runner", "corp"] as const)
    expect(getPlayerView(marked, side).archiveServiceMarkers).toBe(1);
  expect(
    marked.eventLog.some(
      (e) => e.publicPayload.archiveServiceStage === "placed",
    ),
  ).toBe(true);
  assertReplay(start, marked);

  const other = servicePosition(true);
  const nonEmpty = makeServiceRun(other.state, other.source);
  expect(nonEmpty.archiveService).toBeUndefined();
  expect(nonEmpty.runner.tags).toBe(other.state.runner.tags);
  expect(
    nonEmpty.eventLog.some(
      (e) => e.publicPayload.archiveServiceStage === "not_empty",
    ),
  ).toBe(true);
  assertReplay(other.state, nonEmpty);

  const ordinary = apply(
    start,
    offer(
      start,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    ),
  );
  expect(ordinary.archiveService).toBeUndefined();
});

it("persists when Corp truly trashes the resource; awards per marker per paid R&D trash, not for playing an Operation", () => {
  const f = servicePosition(false, "trash");
  let s = makeServiceRun(f.state, f.source);
  s = makeServiceRun(s, f.source);
  expect(s.archiveService?.markers).toBe(2);
  s = corpFromRunner(s);
  s.corp.credits = 12;
  const operation = addCorpCardToHqForTest(
    s,
    RD_TRASH,
    "archives_trash_income",
  );
  const ready = structuredClone(s);
  const runnerCredits = s.runner.credits;
  s = apply(
    s,
    offer(
      s,
      "corp",
      (a) => a.type === "trash_resource" && a.payload?.cardId === f.source,
    ),
  );
  expect(s.runner.heap).toContain(f.source);
  expect(s.runner.credits).toBe(runnerCredits + 2);
  expect(s.archiveService?.markers).toBe(2);
  const targets = s.corp.rd.slice(0, 2);
  s = apply(
    s,
    offer(
      s,
      "corp",
      (a) =>
        a.type === "play_operation" &&
        a.source === operation &&
        a.payload?.operationRdTrashAmount === 2,
    ),
  );
  expect(s.corp.archives).toEqual(
    expect.arrayContaining([...targets, operation]),
  );
  for (const id of targets) expect(s.cardInstances[id]!.faceup).toBe(true);
  expect(s.runner.credits).toBe(runnerCredits + 6);
  expect(s.eventLog.at(-1)?.publicPayload).toMatchObject({
    archiveServiceTrashCount: 2,
    archiveServiceRunnerCredits: 4,
    archiveServiceTrashedDefinitionIds: targets
      .map((id) => s.cardInstances[id]!.definitionId)
      .join(","),
  });
  assertReplay(ready, s);
});

it("pays the exact Corp removal price and leaves ordinary HQ discards face-down without Runner payout", () => {
  const f = servicePosition(false, "discard");
  let s = corpFromRunner(makeServiceRun(f.state, f.source));
  s.corp.clicks = 3;
  s.corp.credits = 1;
  expect(removeOffer(s)?.costs).toEqual([{ clicks: 1, credits: 1 }]);
  const noFunds = structuredClone(s);
  noFunds.corp.credits = 0;
  expect(removeOffer(noFunds)).toBeUndefined();
  const before = s.runner.credits;
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "end_turn"),
  );
  const discard = s.pendingChoice!;
  expect(discard.source).toBe("discard_phase");
  const selected = discard.options.slice(0, discard.minSelections);
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: discard.choiceId,
      selectedOptionIds: selected.map((o) => o.id),
    },
  );
  expect(s.archiveService?.markers).toBe(1);
  expect(s.runner.credits).toBe(before);
  for (const { value } of selected)
    expect(s.cardInstances[String(value)]!.faceup).toBe(false);

  const ready = corpFromRunner(s);
  ready.corp.credits = 1;
  ready.corp.clicks = 3;
  const after = apply(ready, removeOffer(ready)!);
  expect(after.archiveService).toBeUndefined();
  expect(after.corp.credits).toBe(0);
  expect(after.corp.clicks).toBe(2);
  expect(after.eventLog.at(-1)?.publicPayload.archiveServiceStage).toBe(
    "removed",
  );
  assertReplay(ready, after);
});

it("makes an unrezzed Corp overwrite public and pays once, but not the replacement installation", () => {
  const f = servicePosition(false, "overwrite");
  const ready = corpFromRunner(makeServiceRun(f.state, f.source));
  const old = addRezzedCorpRootForTest(ready, 1008, "r1", "old_hidden_node");
  ready.cardInstances[old]!.faceup = false;
  ready.cardInstances[old]!.rezzed = false;
  const replacement = addCorpCardToHqForTest(ready, 1004, "new_hidden_node");
  const before = ready.runner.credits;
  const moved = apply(
    ready,
    offer(
      ready,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === replacement &&
        a.payload?.serverId === "r1",
    ),
  );
  expect(moved.corp.archives).toContain(old);
  expect(moved.cardInstances[old]!.faceup).toBe(true);
  expect(moved.cardInstances[replacement]!.faceup).toBe(false);
  expect(moved.runner.credits).toBe(before + 1);
  expect(moved.eventLog.at(-1)?.publicPayload).toMatchObject({
    archiveServiceTrashedDefinitionIds: "1008",
    archiveServiceRunnerCredits: 1,
  });
  const runner = getPlayerView(moved, "runner");
  expect(JSON.stringify(runner.publicEvents.at(-1))).not.toContain(replacement);
  assertReplay(ready, moved);
});

it("keeps the Service counter when ordinary tag prevention avoids the Corp's tag and resumes access once", () => {
  const f = servicePosition(false, "prevent");
  const jacket = addInstalledRunnerProgramForTest(
    f.state,
    373,
    "prevent_service_tag",
  );
  f.state.runner.rig.programs = f.state.runner.rig.programs.filter(
    (id) => id !== jacket,
  );
  f.state.runner.rig.resources.push(jacket);
  f.state.runner.credits = 12;
  const offered = apply(f.state, archiveAbility(f.state, f.source));
  expect(offered.archiveService?.markers).toBe(1);
  expect(offered.pendingAddTagContinuation?.kind).toBe(
    "successful_run_archive_service",
  );
  const option = offered.pendingChoice!.options.find(
    (o) => o.metadata?.optionKind === "prevent_tag",
  )!;
  const after = choose(offered, option.id);
  expect(after.archiveService?.markers).toBe(1);
  expect(after.runner.tags).toBe(f.state.runner.tags);
  expect(after.pendingAddTagContinuation).toBeUndefined();
  expect(
    after.eventLog.filter(
      (e) => e.publicPayload.archiveServiceStage === "placed",
    ),
  ).toHaveLength(1);
  assertReplay(f.state, after);
});
