import { clytonFixture } from "../../../../tests/cards/clyton/fixture";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import {
  apply,
  applyChoices,
  toCorpTurnFromRunnerMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  dataMasons,
  nonPayingOperation,
  poppyFixture,
  poppyId,
  reachCurrentHqAccess,
  redHerrings,
} from "../../../../tests/cards/poppy/fixture";
import { expect, it } from "vitest";

it.each([dataMasons, redHerrings])(
  "pays for the actual free trash, but not for merely accessing or declining (%i)",
  (card) => {
    const f = poppyFixture({ card, copies: 2 });
    const run = apply(
      f.state,
      "runner",
      (a) => a.type === "play_event" && a.source === f.source,
    );
    const reached = reachCurrentHqAccess(run);
    expect(reached.runner.credits).toBe(0);
    const decline = apply(reached, "runner", (a) => a.type === "decline_trash");
    expect(decline.corp.hq).toContain(f.targetId);
    expect(decline.runner.credits).toBe(0);
    const free = getLegalActions(reached, "runner").find(
      (a) =>
        a.type === "trash_accessed_card" &&
        typeof a.payload?.cyberpunkBreachTrashSource === "number",
    )!;
    expect(free.costs).toEqual([]);
    expect(free.payload).toMatchObject({ runnerTrashRewardOfferCredits: 4 });
    const trashed = apply(
      reached,
      "runner",
      (a) => a.actionId === free.actionId,
    );
    expect(trashed.corp.archives).toContain(f.targetId);
    expect(trashed.runner.credits).toBe(4);
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(trashed, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        runnerTrashRewardCreditsGained: 4,
        runnerTrashRewardTrashCount: 1,
        runnerTrashRewardTriggerCount: 2,
        runnerTrashRewardSourceDefinitionIds: String(poppyId),
        runnerTrashRewardCreditsAfter: 4,
      });
      expect(
        getPlayerView(decline, side).publicEvents.at(-1)?.publicPayload
          .runnerTrashRewardCreditsGained,
      ).toBeUndefined();
    }
    for (const after of [trashed, decline])
      expect(
        replayEvents(f.state, after.eventLog.slice(f.state.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(after));
  },
);

it.each([0, 1])(
  "does not fund the paid Trash with a later reward (%i current credits)",
  (credits) => {
    const f = poppyFixture({ solos: 0, credits });
    const access = reachCurrentHqAccess(
      apply(
        f.state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    const offers = getLegalActions(access, "runner").filter(
      (a) => a.type === "trash_accessed_card",
    );
    expect(offers).toHaveLength(credits);
    if (credits) {
      expect(offers[0]!.costs).toEqual([{ credits: 1 }]);
      const after = apply(
        access,
        "runner",
        (a) => a.actionId === offers[0]!.actionId,
      );
      expect(after.runner.credits).toBe(2);
      expect(after.corp.archives).toContain(f.targetId);
    }
  },
);

it("ignores a real free operation trash and a Corp-paid trash of its own opponent resource", () => {
  const f = poppyFixture({
    card: nonPayingOperation,
    seed: "poppy-other-category",
  });
  const reached = reachCurrentHqAccess(
    apply(
      f.state,
      "runner",
      (a) => a.type === "play_event" && a.source === f.source,
    ),
  );
  const other = apply(
    reached,
    "runner",
    (a) => a.type === "trash_accessed_card",
  );
  expect(other.corp.archives).toContain(f.targetId);
  expect(other.runner.credits).toBe(0);
  other.runner.maxHandSize = 20;
  const corp = toCorpTurnFromRunnerMain(other);
  corp.corp.credits = 1;
  const removed = apply(
    corp,
    "corp",
    (a) =>
      a.source === f.ids[0] &&
      a.payload?.abilityKind === "corp_trash_installed_runner_resource",
  );
  expect(removed.runner.heap).toContain(f.ids[0]);
  expect(removed.corp.credits).toBe(0);
  expect(removed.corp.clicks).toBe(corp.corp.clicks - 1);
  expect(removed.runner.credits).toBe(0);
});

it("keeps Poppy when Time to Collect prevents the Corp trash without awarding any payout", () => {
  const f = poppyFixture({ seed: "poppy-prevented-removal" });
  const protection = "poppy-time-to-collect";
  addRunnerHandCard(f.state, protection, 211);
  f.state.runner.credits = 2;
  let s = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === protection,
  );
  s.runner.maxHandSize = 20;
  const corp = toCorpTurnFromRunnerMain(s);
  corp.corp.credits = 1;
  const source = f.ids[0]!;
  const pending = apply(
    corp,
    "corp",
    (a) =>
      a.source === source &&
      a.payload?.abilityKind === "corp_trash_installed_runner_resource",
  );
  expect(pending.pendingChoice?.side).toBe("runner");
  expect(pending.runner.rig.resources).toContain(source);
  const prevent = pending.eventModificationWindow?.candidates.find((x) =>
    x.preventedTrashTargetIds?.includes(source),
  );
  expect(prevent).toBeDefined();
  let stopped = applyChoices(pending, "runner", [prevent!.candidateId]);
  if (stopped.pendingChoice?.side === "runner")
    stopped = applyChoices(stopped, "runner", [source]);
  expect(stopped.runner.rig.resources).toContain(source);
  expect(stopped.runner.heap).toContain(protection);
  expect(stopped.corp.credits).toBe(0);
  expect(stopped.runner.credits).toBe(corp.runner.credits);
  expect(
    replayEvents(corp, stopped.eventLog.slice(corp.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(stopped));
});

it("also pays on Clyton's actual out-of-run trash, not a failed comparison", () => {
  const f = clytonFixture({ activeDebit: true });
  const poppy = "poppy-with-clyton";
  addRunnerHandCard(f.state, poppy, poppyId);
  f.state.runner.credits = 1;
  f.state.runner.clicks = 3;
  const ready = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === poppy,
  );
  const good = apply(
    ready,
    "runner",
    (a) =>
      a.source === f.source &&
      a.payload?.targetCardId === f.debit &&
      a.payload?.runnerRootTrashDiscardId === f.cheap,
  );
  expect(good.corp.archives).toContain(f.debit);
  expect(good.runner.credits).toBe(2);
  const failed = apply(
    ready,
    "runner",
    (a) =>
      a.source === f.source &&
      a.payload?.targetCardId === f.upgrade &&
      a.payload?.runnerRootTrashDiscardId === f.cheap,
  );
  expect(failed.corp.archives).not.toContain(f.upgrade);
  expect(failed.runner.credits).toBe(0);
  for (const after of [good, failed])
    expect(
      replayEvents(ready, after.eventLog.slice(ready.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(after));
});
