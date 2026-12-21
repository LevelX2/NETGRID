import { expect, it } from "vitest";
import { getPlayerView } from "../../../packages/engine/src/index";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { corpDiscard } from "../dumpster-cam/fixture";
import {
  apply,
  assertReplay,
  corpFromRunner,
  makeServiceRun,
  offer,
  RD_TRASH,
  servicePosition,
} from "./fixture";

it("keeps an exposed HQ discard separate from actually trashed cards and the archive payout", () => {
  const f = servicePosition(false, "cam-archive-pair");
  const marked = makeServiceRun(f.state, f.source);
  expect(marked.archiveService?.markers).toBe(1);
  const ready = corpFromRunner(marked);
  ready.purgeableRunnerVirusCounters = { corp: { cam: 3 } };
  ready.corp.credits = 12;
  const op = addCorpCardToHqForTest(ready, RD_TRASH, "cam-archive-trash");
  while (ready.corp.hq.length > 7) {
    const id = ready.corp.hq.find((id) => id !== op)!;
    ready.corp.hq = ready.corp.hq.filter((x) => x !== id);
    ready.corp.rd.push(id);
    ready.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  while (ready.corp.hq.length < 7) {
    const id = ready.corp.rd.shift()!;
    ready.corp.hq.push(id);
    ready.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  const trashed = ready.corp.rd[0]!;
  const discarded = ready.corp.hq.find((id) => id !== op)!;
  const credits = ready.runner.credits;
  const didTrash = apply(
    ready,
    offer(
      ready,
      "corp",
      (a) =>
        a.type === "play_operation" &&
        a.source === op &&
        a.payload?.operationRdTrashAmount === 1,
    ),
  );
  expect(didTrash.cardInstances[trashed]?.faceup).toBe(true);
  expect(didTrash.runner.credits).toBe(credits + 1);
  expect(didTrash.eventLog.at(-1)?.publicPayload).toMatchObject({
    archiveServiceTrashCount: 1,
    archiveServiceRunnerCredits: 1,
  });
  expect(
    didTrash.eventLog.at(-1)?.publicPayload.faceupCorpHqDiscards,
  ).toBeUndefined();
  const late = apply(
    didTrash,
    offer(didTrash, "corp", (a) => a.type === "end_turn"),
  );
  const after = corpDiscard(late, discarded);
  expect(after.corp.archives).toEqual(
    expect.arrayContaining([trashed, discarded]),
  );
  expect(after.runner.credits).toBe(credits + 1);
  expect(
    after.eventLog.at(-1)?.publicPayload.archiveServiceRunnerCredits,
  ).toBeUndefined();
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(after, side).publicEvents;
    expect(events.at(-1)?.publicPayload.faceupCorpHqDiscards).toEqual([
      expect.objectContaining({
        sourceDefinitionId: 1048,
        discardedDefinitionId: after.cardInstances[discarded]!.definitionId,
      }),
    ]);
  }
  assertReplay(ready, after);
});
