import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import { apply, applyChoices } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  accountsReceivable,
  raldoChoiceSource,
  raldoFixture,
  raldoRequestId,
  reachRaldoOutcome,
  tychoAgenda,
} from "../../../../tests/cards/hq-operation-review/fixture";

it.each([
  { credits: 2, badPublicity: 0, paid: 2 },
  { credits: 1, badPublicity: 0, paid: 1 },
  { credits: 0, badPublicity: 1, paid: 1 },
  { credits: 0, badPublicity: 0, paid: 0 },
])("shows all HQ privately and pays exactly per eligible operation %o", (o) => {
  const f = raldoFixture({
    ...o,
    root: true,
    seed: `raldo-paid-${o.credits}-${o.badPublicity}`,
  });
  const review = reachRaldoOutcome(f);
  expect(review.run && !review.run.accessedCardId && !review.run.breach).toBe(
    true,
  );
  const r = getPlayerView(review, "runner");
  const c = getPlayerView(review, "corp");
  const choice = r.pendingChoice!;
  expect(choice.source).toBe(raldoChoiceSource);
  expect(choice.minSelections).toBe(0);
  expect(choice.maxSelections).toBe(o.paid);
  expect(c.pendingChoice).toBeUndefined();
  expect(choice.options).toHaveLength(4);
  expect(choice.options.map((x) => x.card?.definitionId)).toEqual([
    accountsReceivable,
    tychoAgenda,
    accountsReceivable,
    102,
  ]);
  const publicPreview = r.publicEvents.find(
    (e) => e.publicPayload.hqOperationReviewSource === raldoRequestId,
  )!;
  expect(publicPreview.publicPayload.hqOperationReviewCount).toBe(4);
  for (const id of f.targetIds) {
    expect(JSON.stringify(publicPreview)).not.toContain(id);
    expect(JSON.stringify(c.publicEvents.at(-1))).not.toContain(id);
  }
  expect(JSON.stringify(choice)).not.toContain("raldo-unaccessed-hq-root");
  const legal = getLegalActions(review, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  const invalid = (
    selectedOptionIds: string[],
    clientKnownStateVersion = review.stateVersion,
  ) =>
    applyAction(review, {
      matchId: review.matchId,
      side: "runner",
      actionId: legal.actionId,
      clientKnownStateVersion,
      selectedChoices: { choiceId: choice.choiceId, selectedOptionIds },
    });
  expect(invalid(["hq_review_2"]).ok).toBe(false);
  expect(invalid(["hq_review_1"], review.stateVersion - 1).ok).toBe(false);
  if (o.paid < 2)
    expect(invalid(["hq_review_1", "hq_review_3"]).ok).toBe(false);
  const selected = choice.options
    .filter((x) => x.selectable !== false)
    .slice(0, o.paid);
  const after = applyChoices(
    review,
    "runner",
    selected.map((x) => x.id),
  );
  expect(after.run).toBeUndefined();
  expect(after.pendingChoice).toBeUndefined();
  expect(after.runner.credits).toBe(o.credits - o.paid + o.badPublicity);
  expect(after.corp.hq).toEqual(review.corp.hq.filter((id) => !selected.some((option) => option.card?.instanceId === id)));
  for (const option of selected) {
    expect(after.corp.archives).toContain(option.card!.instanceId);
    expect(after.cardInstances[option.card!.instanceId]?.faceup).toBe(true);
  }
  expect(after.corp.hq).toContain(f.targetIds[1]);
  const outcome = getPlayerView(after, "runner").publicEvents.at(-1)!;
  expect(outcome.publicPayload).toMatchObject({
    hqOperationReviewSource: raldoRequestId,
    hqOperationReviewPaid: o.paid,
    hqOperationReviewTrashed: o.paid,
  });
  expect(JSON.stringify(outcome)).not.toContain(f.targetIds[1]);
  expect(
    replayEvents(f.before, after.eventLog.slice(f.before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
});

it("can choose zero while still seeing all cards and never accesses the HQ root", () => {
  const f = raldoFixture({ root: true, seed: "raldo-optional-zero" });
  const r = reachRaldoOutcome(f);
  const after = applyChoices(r, "runner", []);
  expect(after.corp.hq).toEqual(f.before.corp.hq);
  expect(after.corp.servers.find((s) => s.id === "hq")!.root).toEqual([
    "raldo-unaccessed-hq-root",
  ]);
  expect(after.runner.credits).toBe(f.before.runner.credits);
  expect(
    after.eventLog
      .slice(f.before.eventLog.length)
      .some((e) => e.type === "access_card"),
  ).toBe(false);
  expect(after.run).toBeUndefined();
});

it("ends on a real stopping ICE without showing HQ, and an empty HQ has a successful zero-card result", () => {
  const stopped = raldoFixture({ blocked: true, seed: "raldo-stopped" });
  const after = reachRaldoOutcome(stopped);
  expect(after.run).toBeUndefined();
  expect(after.pendingChoice).toBeUndefined();
  expect(
    after.eventLog
      .slice(stopped.before.eventLog.length)
      .some((e) => e.publicPayload.hqOperationReviewSource),
  ).toBe(false);
  const empty = raldoFixture({ targetCards: [], seed: "raldo-empty" });
  const none = reachRaldoOutcome(empty);
  expect(none.run).toBeUndefined();
  expect(none.pendingChoice).toBeUndefined();
  expect(none.eventLog.at(-1)?.publicPayload.hqOperationReviewCount).toBe(0);
});

it("uses ordinary HQ surprise access from the same position when the Prep is not played", () => {
  const f = raldoFixture({
    targetCards: [tychoAgenda],
    seed: "raldo-standard-hq",
  });
  let s = apply(
    f.before,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  for (let i = 0; i < 10 && !s.run?.breach; ++i)
    s = apply(s, s.activeSide, (a) => a.type === "continue_run");
  expect(s.pendingChoice).toBeUndefined();
  expect(s.run?.breach?.queue).toHaveLength(1);
  s = apply(s, "runner", (a) => a.type === "access_card");
  s = apply(s, "runner", (a) => a.type === "steal_agenda");
  expect(s.runner.scoreArea).toContain(f.targetIds[0]);
});
