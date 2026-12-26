import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { applyChoice } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  brainDeath,
  lingeringAccess,
} from "../../../../tests/cards/lingering-brain-death/fixture";

it.each([0, 3, 4, 7, 8, 12])(
  "offers precisely all affordable packets at %i credits",
  (credits) => {
    const f = lingeringAccess({ credits, hand: 3 });
    const cp = getPlayerView(f.access, "corp");
    const rp = getPlayerView(f.access, "runner");
    const n = Math.floor(credits / 4);
    expect(cp.publicEvents.at(-1)?.publicPayload.publicRevealDefinitionId).toBe(
      brainDeath,
    );
    if (!n) {
      expect(cp.pendingChoice).toBeUndefined();
      expect(f.access.runner.coreDamage).toBe(0);
      expect(f.access.corp.credits).toBe(credits);
      return;
    }
    expect(cp.pendingChoice?.options.map((o) => o.id)).toEqual([
      ...Array.from({ length: n }, (_, i) => `pay_${i + 1}`),
      "decline",
    ]);
    expect(rp.pendingChoice?.options ?? []).toEqual([]);
    const action = getLegalActions(f.access, "corp").find(
      (a) => a.type === "resolve_choice",
    )!;
    expect(
      action.corpAccessDamagePaymentOptionQuotes?.map((q) => [
        q.paymentOptionId,
        q.paidCredits,
      ]),
    ).toEqual(
      Array.from({ length: n }, (_, i) => [`pay_${i + 1}`, (i + 1) * 4]),
    );
    const paid = applyChoice(f.access, "corp", `pay_${n}`);
    const decline = applyChoice(f.access, "corp", "decline");
    expect(paid.corp.credits).toBe(credits - n * 4);
    expect(paid.runner.coreDamage).toBe(n);
    expect(decline.corp.credits).toBe(credits);
    expect(decline.runner.coreDamage).toBe(0);
    expect(
      replayEvents(f.before, paid.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(paid));
    const stale = applyAction(paid, {
      matchId: paid.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: f.access.stateVersion,
      idempotencyKey: "paid-stale",
      selectedChoices: {
        choiceId: cp.pendingChoice!.choiceId,
        selectedOptionIds: [`pay_${n}`],
      },
    });
    expect(stale.ok).toBe(false);
  },
);

it("does not trigger from Archives and remains active before rez when installed", () => {
  const archiveFixture = lingeringAccess({ credits: 12, zone: "archives" });
  const archives = archiveFixture.access;
  expect(archives.corp.archives).toContain(archiveFixture.id);
  expect(archives.pendingChoice).toBeUndefined();
  expect(
    archives.eventLog.at(-1)?.publicPayload.archivesAutoAccessedCount,
  ).toBe(archives.corp.archives.length);
  expect(archives.runner.coreDamage).toBe(0);
  const installed = lingeringAccess({ credits: 8, zone: "installed" });
  expect(installed.access.cardInstances[installed.id]?.rezzed).toBe(false);
  expect(installed.access.pendingChoice?.options.map((o) => o.id)).toEqual([
    "pay_1",
    "pay_2",
    "decline",
  ]);
});

it("applies the chosen total as a preventable single packet", () => {
  const f = lingeringAccess({ credits: 12, shield: true });
  const paid = applyChoice(f.access, "corp", "pay_3");
  expect(paid.corp.credits).toBe(0);
  const option = paid.pendingChoice?.options.find(
    (o) =>
      o.metadata?.optionKind === "prevent_damage" && o.metadata?.amount === 2,
  );
  expect(option).toBeDefined();
  const after = applyChoice(paid, "runner", option!.id);
  expect(after.runner.coreDamage).toBe(1);
});

it("rejects another affordable whole price for the suspended damage packet", () => {
  const f = lingeringAccess({ credits: 12, shield: true });
  const paid = applyChoice(f.access, "corp", "pay_2");
  const frame = paid.executionStack?.[0];
  if (frame?.kind !== "access_damage") throw Error("missing_damage_packet");
  expect(frame.paidCredits).toBe(8);
  const action = getLegalActions(paid, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  expect(paid.imminentEvent?.payload.ambushPaidDamage).toBe(2);
  expect(validateGameState(paid).errors).toEqual([]);
  const passed = applyChoice(paid, "runner", "pass");
  expect(passed.runner.coreDamage).toBe(2);
  expect(passed.corp.credits).toBe(4);
  frame.paidCredits = 4;
  expect(validateGameState(paid).errors).toContain(
    "access_damage_package_mismatch",
  );
  const before = structuredClone(paid);
  const result = applyAction(paid, {
    matchId: paid.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: paid.stateVersion,
    selectedChoices: {
      choiceId: paid.pendingChoice!.choiceId,
      selectedOptionIds: ["pass"],
    },
  });
  expect(result.ok).toBe(false);
  expect(paid).toEqual(before);
});
