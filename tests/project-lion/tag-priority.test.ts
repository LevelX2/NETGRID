import { expect, it } from "vitest";
import type { GameState } from "../../packages/shared/src/index";
import {
  hashState,
  replayEvents,
  validateGameState,
  applyAction,
  getLegalActions,
} from "../../packages/engine/src/index";
import { corpTrashesLicense, nextCorp } from "../cards/danshi-license/fixture";
import {
  apply,
  setCardCounterForTest,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { answer, markerFixture, steps } from "./marker-fixture";

function firstHit(protectedHit: boolean, copies = 1, install: number[] = []) {
  const initial = markerFixture({
    hand: 2,
    count: 0,
    ice: false,
    tax: true,
    agendas: [724, 724],
    copies,
    install,
    ...(protectedHit ? { hardware: 340 } : {}),
  });
  const tax = apply(initial, "runner", (a) => a.type === "draw_card");
  const receipt = answer(tax, "take_tag");
  const first = protectedHit ? answer(receipt, "pass") : receipt;
  expect(validateGameState(first).errors).toEqual([]);
  expect(first.pendingChoice?.source).toBe("damage.first_suffered_draw");
  expect(first.runner.grip).toHaveLength(1);
  const parent = first.pendingFirstDamageRewards!.tagReturn!;
  expect(parent.draw).toEqual({
    ...tax.runnerDrawSequence,
    currentDrawTaxSourceIndex: 1,
    drawTaxTagsAdded: 1,
  });
  expect(parent.remaining.map((r) => r.sourceCardId)).toEqual(
    initial.corp.scoreArea.slice(1),
  );
  return { initial, first, receipt };
}

for (const protect of [true, false])
  it.each(["pay_credit", "take_tag", "decline"])(
    "B-08 native tag priority, 340=" + protect + ", %s",
    (decision) => {
      const { initial, first } = firstHit(protect);
      const accept = decision !== "decline";
      const reply = answer(first, accept ? "draw" : "decline");
      if (accept) {
        expect(reply.pendingFirstDamageRewards!.tagReturn).toEqual(
          first.pendingFirstDamageRewards!.tagReturn,
        );
        expect(reply.runnerDrawSequence!.sequenceId).not.toBe(
          first.pendingFirstDamageRewards!.tagReturn!.draw!.sequenceId,
        );
      }
      const resume = accept ? answer(reply, decision) : reply;
      if (protect)
        expect(resume.pendingTagDamageReactions?.resolving?.sourceCardId).toBe(
          initial.corp.scoreArea[1],
        );
      const end = protect ? answer(resume, "pass") : resume;
      expect(validateGameState(end).errors).toEqual([]);
      expect(end.runner.grip).toHaveLength(0);
      expect(end.runner.tags).toBe(decision === "take_tag" ? 2 : 1);
      expect(end.runner.credits).toBe(
        initial.runner.credits - Number(decision === "pay_credit"),
      );
      expect(end.runner.clicks).toBe(initial.runner.clicks - 1);
      expect(end.winner).toBe(accept ? null : "corp");
      expect(end.randomCounter - initial.randomCounter).toBe(accept ? 4 : 3);
      const events = end.eventLog.slice(initial.eventLog.length);
      expect(
        events
          .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
          .filter((e) => e.kind === "damage")
          .map((e) => [e.sourceCardInstanceId, e.amount, e.cardsTrashed]),
      ).toEqual([
        ["corp-score-1", 2, 2],
        ["corp-score-2", 2, accept ? 2 : 1],
      ]);
      const receipts = events
        .map((e) => e.publicPayload)
        .filter((p) => p.drawTaxDecision)
        .map((p) => [
          p.drawTaxDecision,
          p.drawTaxCreditsPaid,
          p.drawTaxTagsAdded,
        ]);
      expect(receipts).toEqual([
        ["tag", 0, 1],
        ...(accept
          ? [decision === "take_tag" ? ["tag", 0, 1] : ["pay", 1, 0]]
          : []),
      ]);
      const replay = replayEvents(initial, events);
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(end));
    },
  );

it("tag priority waits for all pharmacies and their separate payments", () => {
  const { first } = firstHit(false, 2);
  const second = steps(first, "draw", "pay_credit");
  expect(second.pendingChoice?.source).toBe("damage.first_suffered_draw");
  expect(second.runner.grip).toHaveLength(2);
  const end = steps(second, "draw", "take_tag");
  expect(end.runner.grip).toHaveLength(1);
  expect(end.runner.tags).toBe(2);
  expect(end.pendingChoice).toBeUndefined();
});

it("tag priority rejects corrupted returns before taking a choice", () => {
  const { first } = firstHit(true);
  type Rewards = NonNullable<GameState["pendingFirstDamageRewards"]>;
  const changes: Array<(r: Rewards) => void> = [
    (r) => {
      delete r.tagReturn;
    },
    (r) => {
      r.tagReturn!.remaining = [];
    },
    (r) => {
      r.tagReturn!.remaining[0]!.amount++;
    },
    (r) => {
      r.tagReturn!.draw!.sequenceId++;
    },
    (r) => {
      r.tagReturn!.draw!.currentDrawTaxSourceIndex--;
    },
    (r) => {
      delete r.tagReturn!.continuation;
    },
    (r) => {
      delete r.tagReturn!.continuation;
      delete r.tagReturn!.draw;
    },
    (r) => {
      r.tagReturn!.draw!.remainingDrawCount++;
    },
    (r) => {
      const ids = r.tagReturn!.draw!.currentDrawTaxSourceIds;
      ids.push(ids[0]!);
    },
    (r) => {
      r.tagReturn!.draw!.drawnCardIds.pop();
    },
  ];
  for (const mutate of changes) {
    const s = structuredClone(first);
    mutate(s.pendingFirstDamageRewards!);
    expect(validateGameState(s).ok).toBe(false);
    const before = hashState(s);
    const result = applyAction(s, {
      matchId: s.matchId,
      side: "runner",
      clientKnownStateVersion: s.stateVersion,
      actionId: getLegalActions(first, "runner").find(
        (a) => a.type === "resolve_choice",
      )!.actionId,
      selectedChoices: {
        choiceId: first.pendingChoice!.choiceId,
        selectedOptionIds: ["draw"],
      },
    });
    expect(result.ok).toBe(false);
    expect(hashState(s)).toBe(before);
  }
});
it("tag priority binds the open 340 damage and its paid parent on both passes", () => {
  const { first, receipt } = firstHit(true);
  for (const window of [receipt, steps(first, "draw", "take_tag")]) {
    for (const field of ["damage", "receipt", "amount", "type", "queue", "random", "source", "reaction"]) {
      const s = structuredClone(window);
      if (field === "damage")
        s.pendingTagDamageReactions!.resolving!.damageId += ".wrong";
      else if (field === "amount") s.imminentEvent!.payload.amount = 90;
      else if (field === "type") s.imminentEvent!.payload.damageType = "core";
      else if (field === "queue") delete s.pendingTagDamageReactions;
      else if (field === "random") s.imminentEvent!.payload.randomSource = ["c", 439];
      else if (field === "source") s.imminentEvent!.source.definitionId = 439;
      else if (field === "reaction") s.pendingTagDamageReactions!.resolving!.amount = 1;
      else {
        const tax = s.pendingAddTagContinuation!;
        if (tax.kind !== "runner_draw_tax") throw Error("tax missing");
        delete tax.receiptPublished;
      }
      expect(validateGameState(s).ok).toBe(false);
      expect(
        applyAction(s, {
          matchId: s.matchId,
          side: "runner",
          clientKnownStateVersion: s.stateVersion,
          actionId: getLegalActions(window, "runner").find(
            (a) => a.type === "resolve_choice",
          )!.actionId,
          selectedChoices: {
            choiceId: window.pendingChoice!.choiceId,
            selectedOptionIds: ["pass"],
          },
        }).ok,
      ).toBe(false);
    }
  }
});
it("binds the remaining tag damage after 340 before the Corp uses PDCA", () => {
  const initial = markerFixture({
    hand: 2, count: 0, ice: false, tax: true, hardware: 340, agendas: [64, 724],
  });
  const tax = apply(initial, "runner", a => a.type === "draw_card");
  const residual = steps(tax, "take_tag", "use");
  const agenda = initial.corp.scoreArea[0]!;
  expect(residual.imminentEvent!.payload.amount).toBe(1);
  expect(residual.pendingChoice!.side).toBe("corp");
  expect(validateGameState(residual).errors).toEqual([]);
  const bad = structuredClone(residual);
  bad.imminentEvent!.payload.amount = 2;
  expect(validateGameState(bad).ok).toBe(false);
  expect(() => answer(bad, `replace_${agenda}_1`)).toThrow();
  const end = answer(JSON.parse(JSON.stringify(residual)), `replace_${agenda}_1`);
  expect(end.runner.grip).toEqual(tax.runner.grip);
  expect(end.cardInstances[agenda]!.counters?.pdca).toBe(1);
  expect(end.pendingTagDamageReactions).toBeUndefined();
  expect(end.pendingChoice).toBeUndefined();
  expect(validateGameState(end).errors).toEqual([]);
  expect(replayEvents(initial, end.eventLog.slice(initial.eventLog.length)).actualFinalStateHash)
    .toBe(hashState(end));
});

it("tag priority accounts for the Data Raven and pharmacy tags separately", () => {
  const s = markerFixture({
    hand: 4,
    count: 0,
    ice: false,
    tax: true,
    agendas: [724],
  });
  setCardCounterForTest(s, s.runner.identity, "trace_tag_counter", 1);
  const c = toCorpTurnFromRunnerMain(s);
  const reward = toRunnerTurnFromCorpMain(c);
  expect(reward.pendingChoice?.source).toBe("damage.first_suffered_draw");
  const end = steps(reward, "draw", "take_tag");
  expect(end.runner.tags).toBe(2);
  expect(
    end.eventLog
      .at(-1)!
      .publicPayload.resolvedEffects?.filter((e) => e.kind === "add_tags"),
  ).toMatchObject([{ sourceDefinitionId: 448, amount: 1 }]);
  expect(end.eventLog.at(-1)!.publicPayload.drawTaxTagsAdded).toBe(1);
  expect(validateGameState(end).errors).toEqual([]);
  expect(
    replayEvents(c, end.eventLog.slice(c.eventLog.length)).actualFinalStateHash,
  ).toBe(hashState(end));
});
it("tag priority keeps the Danshi draw active through pharmacy tax", () => {
  const s = markerFixture({
    hand: 4,
    count: 0,
    ice: false,
    tax: true,
    agendas: [724],
    install: [1282],
  });
  s.runner.tags = 2;
  const c = nextCorp(s);
  const id = c.runner.rig.resources.find(
    (id) => c.cardInstances[id]!.definitionId === 1282,
  )!;
  const opening = corpTrashesLicense(c, id);
  const reward = answer(opening, "take_tag");
  expect(reward.pendingRunnerLicenseCorpTrash?.[0]?.drawnCount).toBe(1);
  const resumed = steps(reward, "draw", "pay_credit");
  expect(resumed.pendingRunnerLicenseCorpTrash?.[0]?.drawnCount).toBe(2);
  const end = answer(resumed, "pay_credit");
  expect(end.eventLog.at(-1)!.publicPayload).toMatchObject({
    licenseRunnerDrawStage: "drawn",
    licenseRunnerDrawnCount: 2,
  });
  expect(end.pendingRunnerLicenseCorpTrash).toBeUndefined();
  expect(end.runner.credits).toBe(c.runner.credits - 2);
  expect(end.activeSide).toBe("corp");
  expect(
    replayEvents(c, end.eventLog.slice(c.eventLog.length)).actualFinalStateHash,
  ).toBe(hashState(end));
});

it("LION-26 rejects a foreign turn boundary on either pharmacy before drawing", () => {
  for (const copies of [1, 2]) {
    const { first } = firstHit(false, copies);
    expect(first.stateVersion).toBe(copies === 1 ? 6 : 7);
    const held = copies === 1 ? first : steps(first, "draw", "pay_credit");
    for (const turn of ["runner_start", "runner_end"] as const) {
      const bad = structuredClone(held);
      bad.pendingFirstDamageRewards!.resumeTurn = turn;
      const before = structuredClone(bad);
      expect(validateGameState(bad).errors).toContain(
        "tag_damage_turn_return_invalid",
      );
      expect(() => answer(bad, "draw")).toThrow(
        "tag_damage_turn_return_invalid",
      );
      expect(bad).toEqual(before);
    }
    const end = steps(held, "draw", "pay_credit");
    expect(end.phase).toBe("runner_action_phase");
    expect(end.turnSerial).toBe(first.turnSerial);
    expect(end.activeSide).toBe("runner");
  }
});
