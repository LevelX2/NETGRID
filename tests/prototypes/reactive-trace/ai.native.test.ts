import "./adapter";
import { afterEach, expect, it } from "vitest";
import { chooseRunnerAction } from "../../../packages/ai/src/index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { getLegalActions } from "../../../packages/engine/src/index";
import { AI_HINTS_BY_CARD } from "../../../packages/ai/src/ai-hints";
import { apply, replayMatches } from "./fixture";
import { input, nativeBoundTrace } from "./ai-fixture";
afterEach(resetResidentPlanPortfolioMemory);
it.each([false, true])(
  "keeps the real Run owner and makes a bounded current reaction (automatic success=%s)",
  (crash) => {
    const { f, origin, current, state: opened } = nativeBoundTrace(crash);
    let state = opened;
    const q = current.playerView.trace!.startFailureQuote!;
    expect(AI_HINTS_BY_CARD.get(644)?.functionSignals).toContain(
      "defense.trace_defense",
    );
    expect(q.automaticSuccess).toBe(crash);
    expect(q.successExposure).toEqual({ kind: "tags", amount: crash ? 2 : 1 });
    const d = chooseRunnerAction(current),
      offer = getLegalActions(state, "runner").find(
        (a) => a.actionId === d.actionId,
      )!;
    const p = residentPlanPortfolioSnapshot(current)!;
    expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
    expect(p.rootForegroundInstanceId).toBe(origin.rootForegroundInstanceId);
    expect(p.executorInstanceId).toBe(origin.executorInstanceId);
    expect(
      p.instances.find((x) => x.instanceId === p.executorInstanceId)?.moduleId,
    ).toBe("runner.contest_remote");
    expect(offer.actionId).toBe(q.actionId);
    expect(d.selectedChoices?.selectedOptionIds).toEqual([
      crash ? q.options[0]!.optionId : "pass",
    ]);
    state = apply(state, offer, d.selectedChoices);
    expect(state.runner.heap.includes(f.transmitter)).toBe(crash);
    expect(state.runner.tags).toBe(0);
    expect(state.trace?.status).toBe(crash ? undefined : "corp_bid");
    if (crash) {
      const next = input(state),
        follow = chooseRunnerAction(next),
        nextOffer = getLegalActions(state, "runner").find(
          (a) => a.actionId === follow.actionId,
        )!;
      expect(follow.fallbackUsed || follow.timeoutUsed).toBe(false);
      expect(
        residentPlanPortfolioSnapshot(next)!.rootForegroundInstanceId,
      ).toBe(origin.rootForegroundInstanceId);
      state = apply(state, nextOffer, follow.selectedChoices);
    }
    replayMatches(f.initial, state);
  },
);
