import { expect, it } from "vitest";
import { departure } from "./departure-fixture";
import { sellCards } from "./loan-fixture";
import {
  apply,
  applyChoice,
  putCorpRootInRemote,
  scoreCorpAgendaForTest,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  hashState,
  replayEvents,
  validateGameState,
} from "../../packages/engine/src/index";

it.each([0, 1])(
  "holds proceeds across Pharmacy and tax with %i credit",
  (pool) => {
    const { s, ids, event } = departure(2, 3);
    Object.assign(s.cardInstances[putCorpRootInRemote(s, 525)]!, {
      faceup: true,
      rezzed: true,
    });
    s.runner.credits = pool;
    const open = apply(
      s,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    );
    expect(open.pendingChoice?.selectionOrdering).toBe("ordered");
    for (const order of [ids, ids.slice().reverse()]) {
      const pause = sellCards(open, order);
      const offer = pause.eventLog.at(-1)!.publicPayload.chronicleParts?.find(
        part => part.receipt.kind === "completionDraw" &&
          part.receipt.profile === "damage" && part.receipt.phase === "opened",
      );
      expect(offer).toMatchObject({
        originStateVersion: pause.stateVersion, step: 0, status: "open",
      });
      expect(pause.runner.credits).toBe(pool);
      expect(pause.pendingRunnerSale).toEqual({
        sourceCardId: event,
        trashedCardIds: order,
      });
      const lethal = applyChoice(pause, "runner", "decline");
      expect(lethal.winner).toBe("corp");
      expect(lethal.runner.credits).toBe(pool);
      expect(lethal.pendingRunnerSale).toBeUndefined();
      const tax = applyChoice(pause, "runner", "draw");
      expect(tax.eventLog.at(-1)!.publicPayload.chronicleParts).toContainEqual(
        expect.objectContaining({
          originStateVersion: pause.stateVersion, startId: offer!.startId, step: 1,
          receipt: { kind: "completionDraw", profile: "damage", phase: "result" },
        }),
      );
      expect(tax.runner.credits).toBe(pool);
      expect(tax.pendingChoice?.options.map((o) => o.id).sort()).toEqual(
        pool ? ["pay_credit", "take_tag"] : ["take_tag"],
      );
      const end = applyChoice(tax, "runner", pool ? "pay_credit" : "take_tag");
      expect(end.runner.credits).toBe(6);
      expect(end.runner.tags).toBe(1 - pool);
      expect(end.winner).toBeNull();
      expect(end.pendingRunnerSale).toBeUndefined();
      expect(end.runner.grip).toHaveLength(0);
      expect(end.runner.coreDamage).toBe(2);
      expect(validateGameState(end).errors).toEqual([]);
      const p = end.eventLog.at(-1)!.publicPayload;
      expect(p).toMatchObject({
        damageAmount: 3,
        cardsTrashed: 3,
      });
      expect(p.resolvedEffects?.at(-1)).toMatchObject({
        sourceDefinitionId: 312,
        reason: "runner_installation_sale",
        kind: "gain_credits",
        amount: 6,
      });
      expect(p.damageType).toBeUndefined();
      expect(
        replayEvents(s, end.eventLog.slice(s.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(end));
    }
  },
);

it("separates the last packet replacement gain from sale proceeds", () => {
  const { s, event, ids } = departure(1, 2);
  for (const id of s.runner.grip)
    if (id !== event) s.cardInstances[id]!.definitionId = 290;
  s.cardInstances[s.corp.hq[0]!]!.definitionId = 402;
  scoreCorpAgendaForTest(s, 402);
  const open = apply(
    s,
    "runner",
    (a) => a.type === "play_event" && a.source === event,
  );
  const pause = sellCards(open, ids);
  const replacement = applyChoice(pause, "runner", "decline");
  expect(replacement.pendingRunnerOwnDepartureDamage).toBeUndefined();
  expect(replacement.pendingRunnerSale?.sourceCardId).toBe(event);
  expect(replacement.runner.credits).toBe(s.runner.credits);
  const option = replacement.pendingChoice!.options.find(
    (o) => o.id !== "pass",
  )!;
  const end = applyChoice(replacement, "runner", option.id);
  expect(end.runner.credits).toBe(s.runner.credits + 13);
  expect(end.pendingRunnerSale).toBeUndefined();
  const p = end.eventLog.at(-1)!.publicPayload;
  expect(p.gainedCredits).toBe(10);
  expect(p.resolvedEffects?.at(-1)).toMatchObject({
    reason: "runner_installation_sale",
    sourceDefinitionId: 312,
    amount: 3,
  });
  expect(
    replayEvents(s, end.eventLog.slice(s.eventLog.length)).actualFinalStateHash,
  ).toBe(hashState(end));
});

it("rejects a foreign or truncated sale before the pharmacy draw", () => {
  const { s, event, ids } = departure(2, 3);
  const open = apply(
    s,
    "runner",
    (a) => a.type === "play_event" && a.source === event,
  );
  for (const mode of ["source", "targets"]) {
    const held = sellCards(open, ids);
    if (mode === "source") held.pendingRunnerSale!.sourceCardId = ids[1]!;
    else held.pendingRunnerSale!.trashedCardIds.pop();
    const before = structuredClone(held);
    expect(validateGameState(held).errors).toContain(
      mode === "source"
        ? "runner_sale_binding_invalid"
        : "runner_departure_progress_invalid",
    );
    expect(() => applyChoice(held, "runner", "draw")).toThrow(
      mode === "source"
        ? "runner_sale_binding_invalid"
        : "runner_departure_progress_invalid",
    );
    expect(held).toEqual(before);
  }
});

it.each([1, 2])("LION-25 binds the complete packet cursor for D%i", (n) => {
  const { s, event, ids } = departure(n, n * 2 - 1);
  const pause = sellCards(
    apply(s, "runner", (a) => a.type === "play_event" && a.source === event),
    ids,
  );
  const runnerDraw = (state: typeof s) => applyChoice(state, "runner", "draw");
  const intact = runnerDraw(pause);
  expect(intact.winner).toBeNull();
  const resumed = replayEvents(pause, intact.eventLog.slice(-1));
  expect(resumed.ok).toBe(true);
  expect(resumed.actualFinalStateHash).toBe(hashState(intact));
  expect(hashState(intact)).toBe(
    hashState(runnerDraw(JSON.parse(JSON.stringify(pause)))),
  );
  expect(
    replayEvents(s, intact.eventLog.slice(s.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(intact));
  const edits: Array<(x: typeof s) => void> = [
    (x) => {
      x.pendingRunnerOwnDepartureDamage![0]!.nextPacket = 0;
    },
    (x) => delete x.pendingRunnerOwnDepartureDamage,
    (x) => delete x.pendingRunnerSale,
    (x) => {
      delete x.pendingRunnerSale;
      delete x.pendingRunnerOwnDepartureDamage;
    },
    (x) =>
      x.pendingRunnerOwnDepartureDamage!.push({
        ...x.pendingRunnerOwnDepartureDamage![0]!,
      }),
    (x) => {
      x.pendingRunnerOwnDepartureDamage![0]!.sourceCardId = event;
    },
  ];
  if (n === 2)
    edits.push(
      (x) => x.pendingRunnerOwnDepartureDamage!.reverse(),
      (x) => x.pendingRunnerOwnDepartureDamage!.pop(),
      (x) => {
        x.pendingRunnerOwnDepartureDamage![1] = {
          ...x.pendingRunnerOwnDepartureDamage![0]!,
        };
      },
    );
  for (const edit of edits) {
    const copy = structuredClone(pause);
    edit(copy);
    const before = structuredClone(copy);
    expect(validateGameState(copy).errors).toContain(
      "runner_departure_progress_invalid",
    );
    expect(() => runnerDraw(copy)).toThrow("runner_departure_progress_invalid");
    expect(copy).toEqual(before);
  }
});
