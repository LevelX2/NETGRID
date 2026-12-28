import { getLegalActions } from "@netgrid/engine";
import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { corpServerProtectionClaims } from "../defense/corp-server-protection-reserve";
import {
  applyScoreCheckpointDecision,
  expectScoreCheckpointReplay,
  scoreCheckpoint,
  scoreCheckpointDecision,
} from "./score-checkpoint.native.test-support";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  { credits: 2, first: "gain_credit", owner: "corp.defend_servers", leaf: "corp.economy" },
  { credits: 3, first: "advance_card", owner: "corp.score_agenda", leaf: "corp.score_agenda" },
])("chooses $first with $credits credits against a three-credit HQ threat", ({
  credits, first, owner, leaf,
}) => {
  const { state, input } = scoreCheckpoint("cp-meta-473-g13-d531", {
    modify(board) {
      board.corp.credits = credits;
    },
  });
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  expect(input.playerView.own.clicks).toBe(3);
  const hq = input.playerView.servers.find((s) => s.id === "hq")!;
  const fireWall = hq.ice.find((ice) => ice.definitionId === 457)!;
  expect(fireWall.effectiveRezCostQuote).toMatchObject({
    complete: true, finalCredits: 3,
  });
  const claim = corpServerProtectionClaims(input).claims.find((c) => c.serverId === "hq");
  expect(claim).toMatchObject({ terminal: true, credits: 3, iceIds: [fireWall.instanceId] });
  expect(claim?.effect).toBeUndefined();

  const funding = input.legalActions.find((a) => a.type === "gain_credit");
  const progress = input.legalActions.find((action) =>
    action.type === "advance_card" && input.playerView.servers.some((server) =>
      server.root.some((card) => card.instanceId === action.source && card.type === "agenda")));
  expect(funding).toBeDefined();
  expect(progress).toBeDefined();
  const { decision, action, root, executor, plan } = scoreCheckpointDecision(input);
  expect(action.actionId).toBe(first === "gain_credit" ? funding!.actionId : progress!.actionId);
  expect(root.moduleId).toBe(owner);
  expect(executor.moduleId).toBe(leaf);
  expect(plan.selectedStep?.stepId).toBeDefined();
  expect(plan.route?.stepId).toBe(plan.selectedStep?.stepId);

  const after = applyScoreCheckpointDecision(state, decision);
  if (first === "gain_credit") {
    expect(executor.parentInstanceId).toBe(root.instanceId);
    expect(plan.selectedStep?.needId).toBe(`terminal-central-rez-reserve:hq:${fireWall.instanceId}`);
    expect(after.corp.credits).toBe(3);
  } else {
    expect(executor.instanceId).toBe(root.instanceId);
    expect(after.corp.credits).toBe(2);
    expect(after.corp.clicks).toBe(2);
    expect(getLegalActions(after, "corp").some((a) => a.type === "gain_credit")).toBe(true);
  }
  expectScoreCheckpointReplay(state, after);
});
