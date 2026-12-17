import { applyAction, getLegalActions } from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  hollowVictory,
  hostileTakeover,
  prepareHiddenScore,
  prepareCorpScore,
  projectBabylon,
  scoreWithHidden,
} from "../../../../../tests/cards/negotiated-exchange/score-interrupt-fixture";
import {
  apply,
  applyChoice,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

function take(state: GameState, branch: string) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    profileId: `hollow-${branch}`,
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: `hollow-${branch}`,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: hollowVictory, quantity: 1 },
      ].map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const result = chooseAiAction(input);
  const action = getLegalActions(state, "runner").find(
    (a) => a.actionId === result.actionId,
  );
  expect(action).toBeDefined();
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.defense_and_recovery",
  );
  const actual = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action!.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(result.selectedChoices
      ? { selectedChoices: result.selectedChoices }
      : {}),
  });
  if (!actual.ok) throw Error(actual.error.message);
  return { action: action!, after: actual.state, result };
}

it("installs when the Corp is close and pays against a verified Babylon bonus instead of allowing an immediate loss", () => {
  const f = prepareHiddenScore(hollowVictory, projectBabylon);
  f.runnerStart.corpBonusAgendaPoints = f.runnerStart.agendaPointsToWin - 3;
  const install = take(f.runnerStart, "install");
  expect(install.action).toMatchObject({
    type: "install_card",
    source: f.source,
  });
  expect(install.after.runner.rig.resources).toContain(f.source);
  expect(
    apply(f.runnerStart, "runner", (a) => a.type === "gain_credit").runner.rig
      .resources,
  ).not.toContain(f.source);

  const scoring = prepareCorpScore(install.after, projectBabylon);
  const offer = scoreWithHidden(scoring.state, scoring.agenda);
  const chosen = take(offer, "need");
  expect(chosen.result.selectedChoices?.selectedOptionIds).toEqual([
    `interrupt:${f.source}`,
  ]);
  expect(chosen.after.winner ?? null).toBeNull();
  expect(applyChoice(offer, "runner", "pass").winner).toBe("corp");
});

it("passes on a normal economy bonus when the reaction would empty the Runner's pool", () => {
  const f = prepareHiddenScore(hollowVictory, hostileTakeover);
  const offer = scoreWithHidden(f.state, f.agenda);
  const chosen = take(offer, "keep-credit");
  expect(chosen.result.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
  expect(chosen.after.runner.credits).toBe(6);
  expect(
    applyChoice(offer, "runner", `interrupt:${f.source}`).runner.credits,
  ).toBe(0);
});
