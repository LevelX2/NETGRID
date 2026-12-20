import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../packages/engine/src/index";
import type { AiSimulationAppliedActionCapture as Capture } from "../../packages/ai/src/simulation/ai-simulation-config";
import {
  assertAiInputIsSideSafe,
  type CorpDecisionExplanation,
} from "../../packages/ai/src/simulation";

// Local post-game evidence only. Keep full states inside the verifier. Return
// counts and hashes, never any newly drawn identity or future action.
export function reviewHand(
  initial: Capture["stateBefore"],
  d: Capture,
  w: CorpDecisionExplanation,
) {
  const { stateBefore: state, input } = d;
  const view = input.playerView;
  const before = hashState(state);
  assert(
    d.actionIndex === w.index &&
      d.side === "corp" &&
      input.side === "corp" &&
      input.actionNumber === w.index &&
      assertAiInputIsSideSafe(input) &&
      view.timingPoint === "corp_action.main" &&
      view.stateVersion === w.version &&
      state.stateVersion === w.version &&
      d.legalAction.actionId === w.execution.action &&
      hashState(d.stateAfter) === w.execution.hash &&
      state.matchId === initial.matchId,
    "corp_hand:window_binding",
  );
  const actual = getPlayerView(state, "corp").own;
  const cards = view.own.gripOrHq;
  assert(isDeepStrictEqual(actual.gripOrHq, cards), "corp_hand:inventory");
  assert.equal(actual.maxHandSize, view.own.maxHandSize, "corp_hand:limit");
  const legal = getLegalActions(state, "corp");
  const ids = legal.map((a) => a.actionId);
  assert.equal(new Set(ids).size, ids.length, "corp_hand:duplicate");
  assert(
    isDeepStrictEqual(
      ids,
      input.legalActions.map((a) => a.actionId),
    ),
    "corp_hand:input_actions",
  );
  assert(
    isDeepStrictEqual(
      ids,
      w.observation.legal.map((a) => a.action),
    ),
    "corp_hand:observed_actions",
  );
  const own = new Set(cards.map((c) => c.instanceId));
  const size = cards.length,
    limit = actual.maxHandSize;
  const hand = w.observation.hand;
  assert(
    hand &&
      hand.version === w.version &&
      hand.size === size &&
      hand.limit === limit &&
      hand.releases === hand.projections.filter((p) => p.delta < 0).length,
    "corp_hand:missing_or_stale_inventory",
  );
  const projections = new Map<string, number>();
  for (const p of hand.projections) {
    assert(
      !projections.has(p.action) &&
        Number.isSafeInteger(p.delta) &&
        own.has(p.source) &&
        legal.some((a) => a.actionId === p.action && a.source === p.source),
      "corp_hand:projection_binding",
    );
    projections.set(p.action, p.delta);
  }
  const rows = legal
    .filter(
      (a) =>
        own.has(a.source) ||
        a.type === "draw_card" ||
        a.type === "end_turn" ||
        a.type === "gain_credit",
    )
    .map((a) => {
      const action = a.actionId;
      const source = cards.find((c) => c.instanceId === a.source);
      assert(!source || source.known, "corp_hand:unknown_source");
      const heads = w.candidates.filter((c) => c.action === action);
      const base = {
        action,
        source: source?.instanceId ?? null,
        projectedDelta: projections.get(action) ?? null,
        actual: w.execution.action === action,
        excluded:
          w.observation.admission?.excluded.filter(
            (x) => x.actionId === action,
          ) ?? [],
        heads: heads.map((h) => ({ module: h.executor, result: h.outcome })),
        options:
          w.decision?.options
            .filter((o) => o.binding.action === action)
            .map((o) => o.index) ?? [],
      };
      if (a.targetRequirements.length || a.choiceRequirements?.length)
        return { ...base, stop: "selection_required" as const, effect: null };
      const branch = applyAction(state, {
        matchId: state.matchId,
        clientKnownStateVersion: state.stateVersion,
        actionId: action,
        side: "corp",
        idempotencyKey: "ai-sim-" + d.actionIndex,
      });
      if (!branch.ok) throw Error("corp_hand:unconfirmed_action:" + action);
      const replay = replayEvents(initial, branch.state.eventLog);
      assert(
        replay.ok && replay.actualFinalStateHash === branch.stateHash,
        "corp_hand:replay",
      );
      if (base.actual && d.application.kind === "direct")
        assert.equal(branch.stateHash, w.execution.hash, "corp_hand:chosen");
      const after = getPlayerView(branch.state, "corp");
      const next = after.own.gripOrHq;
      return {
        ...base,
        stop: "one_action" as const,
        effect: {
          delta: next.length - size,
          added: next.filter((c) => !own.has(c.instanceId)).length,
          sourceLeft: source
            ? !next.some((c) => c.instanceId === source.instanceId)
            : null,
          overflow: Math.max(0, next.length - after.own.maxHandSize),
          credits: after.own.credits - view.own.credits,
          timing: after.timingPoint,
          hash: branch.stateHash,
        },
      };
    });
  assert.equal(hashState(state), before, "corp_hand:state_changed");
  return {
    index: w.index,
    version: w.version,
    before,
    size,
    limit,
    releases: hand.releases,
    rows,
  };
}
export type HandReview = ReturnType<typeof reviewHand>;
