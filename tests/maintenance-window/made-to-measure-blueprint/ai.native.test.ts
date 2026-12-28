import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { selectedCorpScoreBuildChoice } from "../../../packages/ai/src/corp/hand-management/score-draw-or-install";
import { hashState, replayEvents } from "../../../packages/engine/src/index";
import { fixture, nativeInput, apply } from "./fixture";
afterEach(resetResidentPlanPortfolioMemory);

it.each(["draw", "root", "ice"] as const)(
  "executes a native %s decision bound to the Hand plan",
  (mode) => {
    const f = fixture(mode === "draw" ? [] : mode === "root" ? [671] : [589]);
    if (mode !== "draw") {
      const removed = f.before.corp.rd.splice(1);
      f.before.corp.archives.push(...removed);
      for (const id of removed)
        f.before.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      // Score again from the exact modified initial state for replay.
      const input = nativeInput(f.before, "corp");
      f.state = apply(
        f.before,
        input.legalActions.find((a) => a.type === "score_agenda")!,
      );
    }
    const input = nativeInput(f.state, "corp"),
      before = hashState(f.state);
    const decision = chooseAiAction(input);
    const debug = decision.decisionDebug!.planFirstDecision!;
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    expect(debug.selectedPlan?.moduleId).toBe(
      "corp.hand_and_agenda_management",
    );
    expect(debug.selectedStep?.planInstanceId).toBe(
      debug.selectedPlan?.instanceId,
    );
    expect(debug.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: debug.selectedPlan!.instanceId,
      stepId: debug.selectedStep!.stepId,
    });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    const ids = decision.selectedChoices!.selectedOptionIds as string[];
    expect(ids).toHaveLength(1);
    expect(ids[0] === "draw").toBe(mode === "draw");
    const after = apply(f.state, action, decision.selectedChoices);
    expect(hashState(f.state)).toBe(before);
    expect(after.pendingChoice).toBeUndefined();
    expect(after.winner).toBeNull();
    if (mode === "draw")
      expect([...after.corp.hq].sort()).toEqual(
        [...f.state.corp.hq, ...f.state.corp.rd.slice(0, 2)].sort(),
      );
    else
      expect(after.cardInstances[f.cards[0]!]!.zone.zone).toBe(
        mode === "ice" ? "serverIce" : "serverRoot",
      );
    const replay = replayEvents(
      f.before,
      after.eventLog.slice(f.before.eventLog.length),
    );
    if (!replay.ok) throw Error(JSON.stringify(replay.errors));
    expect(hashState(replay.state)).toBe(hashState(after));

    const portfolio = structuredClone(residentPlanPortfolioSnapshot(input)!);
    delete portfolio.executorInstanceId;
    expect(() =>
      selectedCorpScoreBuildChoice(input, action, portfolio),
    ).toThrow();
    const validPortfolio = residentPlanPortfolioSnapshot(input)!;
    input.playerView.pendingChoice!.options[0]!.metadata!.amount = 99;
    expect(() =>
      selectedCorpScoreBuildChoice(input, action, validPortfolio),
    ).toThrow();
  },
);
