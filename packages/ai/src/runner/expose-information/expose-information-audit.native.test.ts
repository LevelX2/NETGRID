import { afterEach, expect, it } from "vitest";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { printedPlay } from "../../test-fixtures/printed-card.test-support";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  nativeRunnerAuditState,
  nativeRunnerAuditInput,
  applyNativeAuditAction,
} from "../../test-fixtures/runner-plan-audit.test-support";
afterEach(resetResidentPlanPortfolioMemory);
function fixture() {
  const state = nativeRunnerAuditState();
  const ice = [
    ...new Set(
      Object.values(state.cardInstances)
        .filter(
          (c) =>
            c.owner === "corp" &&
            planningCardByDefinitionId(c.definitionId)?.cardType === "ice",
        )
        .map((c) => c.definitionId),
    ),
  ];
  const agenda = Object.values(state.cardInstances).find(
    (c) =>
      c.owner === "corp" &&
      planningCardByDefinitionId(c.definitionId)?.cardType === "agenda",
  )!.definitionId;
  expect(ice.length).toBeGreaterThanOrEqual(3);
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(169)
    .withCorpIceOnServer("r1", ice[0]!)
    .withCorpIceOnServer("r1", ice[1]!)
    .withCorpRemoteRoot("r1", agenda, 0)
    .withCorpIceOnServer("r2", ice[2]!);
  return state;
}
function decide(state: ReturnType<typeof fixture>) {
  const input = nativeRunnerAuditInput(state);
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const root = decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId;
  expect(root).toBeTruthy();
  return { action, root, decision };
}

it("pays for Special Report once and exposes exactly the three cards in the chosen fort under one plan", () => {
  const start = fixture();
  const play = decide(start);
  expect(play.action.type).toBe("play_event");
  expect(start.cardInstances[play.action.source]!.definitionId).toBe(169);
  expect(
    play.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.expose_information");
  const paid = applyNativeAuditAction(
    start,
    play.action,
    play.decision.selectedChoices,
  );
  expect(paid.runner.clicks).toBe(start.runner.clicks - 1);
  expect(paid.runner.credits).toBe(start.runner.credits - printedPlay(169));
  expect(paid.pendingChoice?.source).toContain(
    "expose_installed_cards_fort_select",
  );
  const fort = decide(paid);
  expect(fort.root).toBe(play.root);
  expect(fort.decision.selectedChoices?.selectedOptionIds).toEqual([
    paid.pendingChoice!.options.find((option) => option.value === "r1")!.id,
  ]);
  const chosen = applyNativeAuditAction(
    paid,
    fort.action,
    fort.decision.selectedChoices,
  );
  expect(chosen.pendingChoice?.kind).toBe("select_cards");
  const cards = decide(chosen);
  expect(cards.root).toBe(play.root);
  const offered = chosen.pendingChoice!.options.map((option) => option.id);
  expect(offered).toHaveLength(3);
  const selected = cards.decision.selectedChoices?.selectedOptionIds;
  expect(Array.isArray(selected) ? [...selected].sort() : selected).toEqual(
    offered.sort(),
  );
  const done = applyNativeAuditAction(
    chosen,
    cards.action,
    cards.decision.selectedChoices,
  );
  expect(done.pendingChoice).toBeUndefined();
  expect(done.runner.credits).toBe(paid.runner.credits);
  expect(done.runner.clicks).toBe(paid.runner.clicks);
  const servers = getPlayerView(done, "runner").servers;
  const remote = servers.find((s) => s.id === "r1")!;
  expect([...remote.ice, ...remote.root].map((c) => c.known)).toEqual([
    true,
    true,
    true,
  ]);
  expect(servers.find((s) => s.id === "r2")!.ice[0]!.known).toBe(false);
});

it("rejects a native Special Report continuation without its originating plan", () => {
  const start = fixture();
  const play = getLegalActions(start, "runner").find(
    (a) =>
      a.type === "play_event" &&
      start.cardInstances[a.source]?.definitionId === 169,
  )!;
  const paid = applyNativeAuditAction(start, play);
  expect(() => chooseAiAction(nativeRunnerAuditInput(paid))).toThrow(
    /window_origin_missing/,
  );
});
