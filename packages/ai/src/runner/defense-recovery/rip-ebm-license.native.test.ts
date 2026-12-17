import { applyAction, getLegalActions } from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  apply,
  applyChoice,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  corpTrashEbm,
  ebm,
  ebmCorpTurn,
  prepareEbm,
} from "../../../../../tests/cards/negotiated-exchange/ebm-license-fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

function take(state: GameState, key: string) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    profileId: `ebm-${key}`,
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: `ebm-${key}`,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: ebm, quantity: 1 },
      ].map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const result = chooseAiAction(input);
  const action = getLegalActions(state, "runner").find(
    (offer) => offer.actionId === result.actionId,
  );
  expect(action).toBeDefined();
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const executed = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action!.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(result.selectedChoices
      ? { selectedChoices: result.selectedChoices }
      : {}),
  });
  if (!executed.ok) throw Error(executed.error.message);
  return { action: action!, after: executed.state, result };
}

it("invests in the actual EBM install before the rig is exposed to Corp trash", () => {
  const f = prepareEbm(false);
  const chosen = take(f.runner, "license");
  expect(chosen.action).toMatchObject({
    type: "install_card",
    source: f.source,
  });
  expect(chosen.after.runner.rig.resources).toContain(f.source);
  expect(chosen.after.runner.credits).toBe(f.runner.runner.credits - 4);
  const other = apply(
    f.runner,
    "runner",
    (a) => a.type === "remove_tag" && a.source === "basic_action",
  );
  expect(other.runner.tags).toBe(0);
  expect(other.runner.rig.resources).not.toContain(f.source);
});

it("uses the bound private hardware choice at zero credits instead of declining", () => {
  const f = prepareEbm();
  const corp = ebmCorpTurn(f.runner, [f.oldDeck, f.chip]);
  corp.runner.credits = 0;
  const offered = corpTrashEbm(corp, f.source);
  const chosen = take(offered, "react");
  expect(chosen.result.selectedChoices?.selectedOptionIds).toEqual([
    `install:${f.oldDeck}`,
  ]);
  expect(chosen.after.runner.rig.hardware).toContain(f.oldDeck);
  expect(chosen.after.runner.credits).toBe(0);
  const other = applyChoice(offered, "runner", `install:${f.chip}`);
  expect(other.runner.credits).toBe(1);
  expect(other.runner.rig.hardware).toContain(f.chip);
  expect(other.runner.rig.hardware).not.toContain(f.oldDeck);
});
