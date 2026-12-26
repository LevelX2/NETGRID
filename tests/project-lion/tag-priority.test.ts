import { expect, it, vi } from "vitest";
import type { GameState } from "../../packages/shared/src/index";
import {
  hashState,
  replayEvents,
  validateGameState,
} from "../../packages/engine/src/index";
import { apply } from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import * as reactions from "../../packages/engine/src/game/damage/tag-damage-reactions";
import { openFirstDamageReward } from "../../packages/engine/src/game/damage/first-damage-rewards";
import { answer, markerFixture } from "./marker-fixture";

type ProbeState = GameState & {
  experiment?: Required<
    Pick<
      GameState,
      | "runnerDrawSequence"
      | "pendingAddTagContinuation"
      | "pendingTagDamageReactions"
    >
  >;
};

// Counterfactual B-08 only. Split the real queue after its first result.
// The probe changes scheduling, never cards, choices, damage, tags or credits.
// It is deliberately limited to one tax source and one reward. It does not
// implement a production return protocol or certify public event accounting.
function interleave() {
  const resolve = reactions.resolveTagDamageReactions;
  return vi
    .spyOn(reactions, "resolveTagDamageReactions")
    .mockImplementation((state: ProbeState, action, open) => {
      if (state.experiment && !state.pendingFirstDamageRewards) {
        if (
          state.pendingChoice ||
          state.runnerDrawSequence ||
          state.pendingAddTagContinuation ||
          state.pendingTagDamageReactions
        )
          throw Error("experiment_child_still_active");
        Object.assign(state, state.experiment);
        delete state.experiment;
      }
      const queue = state.pendingTagDamageReactions;
      if (
        !queue ||
        queue.remaining.length + Number(!!queue.resolving) !== 2 ||
        state.pendingChoice ||
        state.imminentEvent
      )
        return resolve(state, action, open);
      const rest = queue.remaining.splice(queue.resolving ? 0 : 1);
      const waiting = resolve(state, action, open);
      if (waiting) {
        queue.remaining.push(...rest);
        return true;
      }
      const { runnerDrawSequence, pendingAddTagContinuation } = state;
      if (
        !runnerDrawSequence ||
        pendingAddTagContinuation?.kind !== "runner_draw_tax" ||
        !state.pendingFirstDamageRewards ||
        state.experiment
      )
        throw Error("experiment_requires_first_hit_from_tax");
      state.experiment = {
        runnerDrawSequence,
        pendingAddTagContinuation,
        pendingTagDamageReactions: { remaining: rest },
      };
      delete state.runnerDrawSequence;
      delete state.pendingAddTagContinuation;
      openFirstDamageReward(state);
      return true;
    });
}

it.each([false, true])(
  "B-08 scheduling experiment, 340 = %s",
  (protectedHit) => {
    const hardware = protectedHit ? 340 : undefined;
    const initial = markerFixture({
      hand: 2,
      count: 0,
      ice: false,
      tax: true,
      agendas: [724, 724],
      ...(hardware ? { hardware } : {}),
    });
    const probe = interleave();
    try {
      const tax = apply(initial, "runner", (a) => a.type === "draw_card");
      const step = (s: GameState, option: string): ProbeState => {
        const next = answer(JSON.parse(JSON.stringify(s)), option);
        expect(validateGameState(next).errors).toEqual([]);
        return next;
      };
      const receipt = step(tax, "take_tag");
      const first = hardware ? step(receipt, "pass") : receipt;
      expect(first.pendingChoice?.source).toBe("damage.first_suffered_draw");
      expect(first.runner.grip).toHaveLength(1);
      const parent = tax.runnerDrawSequence!;
      expect(first.experiment?.runnerDrawSequence).toEqual({
        ...parent,
        currentDrawTaxSourceIndex: 1,
      });
      expect(first.experiment?.pendingAddTagContinuation).toMatchObject({
        kind: "runner_draw_tax",
        sequenceId: parent.sequenceId,
        sourceCardId: parent.currentDrawTaxSourceIds[0],
        sourceIndex: 0,
        runnerTagsBefore: 0,
      });
      expect(
        first.experiment?.pendingTagDamageReactions.remaining.map(
          (r) => r.sourceCardId,
        ),
      ).toEqual(initial.corp.scoreArea.slice(1));
      for (const decision of ["pay_credit", "take_tag", "decline"]) {
        const accept = decision !== "decline";
        const reply = step(first, accept ? "draw" : "decline");
        if (accept) {
          expect(reply.runnerDrawSequence!.sequenceId).not.toBe(
            tax.runnerDrawSequence!.sequenceId,
          );
          expect(reply.experiment).toEqual(first.experiment);
        }
        const resumed = accept ? step(reply, decision) : reply;
        if (hardware)
          expect(
            resumed.pendingTagDamageReactions?.resolving?.sourceCardId,
          ).toBe(initial.corp.scoreArea[1]);
        const end = hardware ? step(resumed, "pass") : resumed;
        expect(end.pendingTagDamageReactions).toBeUndefined();
        expect(end.pendingFirstDamageRewards).toBeUndefined();
        expect(end.executionStack).toBeUndefined();
        expect(end.experiment).toBeUndefined();
        expect(end.pendingChoice).toBeUndefined();
        expect(end.pendingAddTagContinuation).toBeUndefined();
        expect(end.runnerDrawSequence).toBeUndefined();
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
        // Inspect the experimental return with --silent=false. The shared tax
        // payload can be overwritten when both sequences finish together.
        console.info(
          "B-08 probe",
          protectedHit,
          decision,
          JSON.stringify(
            events.map(({ publicPayload: p }) => [
              p.drawTaxDecision,
              p.drawTaxCreditsPaid,
              p.drawTaxTagsAdded,
              p.tagsAdded,
            ]),
          ),
        );
        const replay = replayEvents(initial, events);
        expect(replay.ok).toBe(true);
        expect(replay.actualFinalStateHash).toBe(hashState(end));
      }
    } finally {
      probe.mockRestore();
    }
  },
);
