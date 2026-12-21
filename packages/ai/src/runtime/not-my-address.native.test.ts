import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { canAvoidOneNextCorpTag } from "./visible-runner-tag-prevention";
import { input } from "../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import {
  fixture, hunter, apply, offer, choose, assertReplay,
} from "../../../../tests/maintenance-window/not-my-address/fixture";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";

afterEach(resetResidentPlanPortfolioMemory);

it("keeps a playable run going when the current Ripcord offer would end it", () => {
  const f = fixture();
  const state = hunter(f.state);
  const view = getPlayerView(state, "runner");
  const option = view.pendingChoice!.options.find((o) => o.metadata?.tagAvoidanceEndsRun === true)!;
  expect(option.runnerPreventionQuote).toMatchObject({
    complete: true, endsRunOnUse: true, creditCost: 0, baseDrawCount: 0,
  });
  expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
  expect(JSON.stringify(buildMatchPlayerOffer(view))).not.toContain("runnerPreventionQuote");
  const decision = chooseAiAction(input(state));
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(decision.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
  const after = apply(state, offer(state, "runner", (a) => a.actionId === decision.actionId), decision.selectedChoices);
  expect(after.runner.rig.resources).toContain(f.sources[0]);
  expect(after.runner.tags).toBe(1);
  expect(after.run).toBeDefined();
  assertReplay(state, after);

  resetResidentPlanPortfolioMemory();
  const invalid = input(state);
  const unbound = invalid.playerView.pendingChoice!.options.find((o) => o.id === option.id)!;
  if (unbound.runnerPreventionQuote?.complete) delete unbound.runnerPreventionQuote.endsRunOnUse;
  expect(() => chooseAiAction(invalid)).toThrow(/runner_prevention|window_origin_missing|Plan resolution failed/);
});

it("does not price Ripcord as protection for tags outside the run", () => {
  const f = fixture(1, true);
  const card = getPlayerView(f.state, "runner").own.rig!.find((candidate) => candidate.instanceId === f.sources[0])!;
  expect(canAvoidOneNextCorpTag(card, 20)).toBe(false);
  const drawing = apply(f.state, offer(f.state, "runner", (a) => a.type === "draw_card"));
  const after = choose(drawing, "take_tag");
  expect(after.run).toBeUndefined();
  expect(after.pendingChoice).toBeUndefined();
  expect(after.runner.tags).toBe(1);
  expect(after.runner.rig.resources).toContain(f.sources[0]);
  assertReplay(f.state, after);
});
