import { applyAction, getLegalActions } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type Side } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  lylewood,
  prepareLylewood,
  selectiveRecall,
} from "../../../../../tests/cards/negotiated-exchange/stack-recall-fixture";
import {
  moveRunnerCardCopyToGrip,
  toCorpTurnFromRunnerMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

function take(state: GameState, side: Side, fixture: string) {
  const definition = side === "runner" ? lylewood : selectiveRecall;
  const demo =
    side === "runner" ? DEMO_DECKS.demo_runner_001 : DEMO_DECKS.demo_corp_001;
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    profileId: `lylewood-${fixture}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `lylewood-${fixture}`,
      cards: [...demo.cards, { id: definition, quantity: 1 }].map(
        ({ id, quantity }) => ({ cardId: id, quantity }),
      ),
    },
  });
  let result: ReturnType<typeof chooseAiAction>;
  try {
    result = chooseAiAction(input);
  } catch (error) {
    if (error instanceof Error && "context" in error) {
      throw new Error(JSON.stringify(error.context), { cause: error });
    }
    throw error;
  }
  const actions = getLegalActions(state, side);
  const action = actions.find((a) => a.actionId === result.actionId);
  expect(action).toBeDefined();
  expect(actions.some((a) => a.type === "gain_credit")).toBe(true);
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const actual = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action!.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(result.selectedChoices
      ? { selectedChoices: result.selectedChoices }
      : {}),
  });
  if (!actual.ok) throw Error(actual.error.message);
  return { action: action!, after: actual.state, result };
}

it("protects the visible invested hardware with a legal install on its first decision", () => {
  const f = prepareLylewood();
  const source = moveRunnerCardCopyToGrip(f.runner, lylewood);
  const chosen = take(f.runner, "runner", "install");
  expect(chosen.action).toMatchObject({ type: "install_card", source });
  expect(
    chosen.result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.defense_and_recovery");
  expect(chosen.after.runner.rig.resources).toContain(source);
});

it("doesn't buy removal of an identical redundant shield while another stays active", () => {
  const f = prepareLylewood(2);
  const corp = toCorpTurnFromRunnerMain(f.runner);
  corp.runner.tags = 0;
  expect(
    getLegalActions(corp, "corp").filter(
      (a) => a.payload?.abilityKind === "corp_trash_installed_runner_resource",
    ).map(a => a.source).sort(),
  ).toEqual([...f.copies].sort());
  const chosen = take(corp, "corp", "redundant");
  expect(f.copies).not.toContain(chosen.action.source);
  expect(chosen.after.runner.rig.resources).toEqual(
    expect.arrayContaining(f.copies),
  );
});

it("buys removal of the last shield when no wider punishment is already available", () => {
  const f = prepareLylewood(1);
  const corp = toCorpTurnFromRunnerMain(f.runner);
  corp.runner.tags = 0;
  const chosen = take(corp, "corp", "last-shield");
  expect(chosen.action.source).toBe(f.copies[0]);
  expect(chosen.action.payload?.abilityKind).toBe(
    "corp_trash_installed_runner_resource",
  );
  expect(chosen.after.runner.heap).toContain(f.copies[0]);
});
