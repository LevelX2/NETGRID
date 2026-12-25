import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { applyAction, getLegalActions } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type Side } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  detectiveAgency,
  nash,
  prepareNash,
} from "../../../../../tests/cards/negotiated-exchange/installed-resource-shield-fixture";
import {
  apply,
  moveRunnerCardCopyToGrip,
  removeEverywhere,
  toCorpTurnFromRunnerMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { corpResourceTrashTargetSlots } from "./resource-trash-choice";

afterEach(resetResidentPlanPortfolioMemory);

function inputFor(state: GameState, side: Side, fixture: string) {
  const definition = side === "runner" ? nash : detectiveAgency;
  const demo =
    side === "runner" ? DEMO_DECKS.demo_runner_001 : DEMO_DECKS.demo_corp_001;
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    profileId: `nash-${fixture}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `nash-${fixture}`,
      cards: [
        ...demo.cards.filter(({ id }) => id !== definition),
        { id: definition, quantity: side === "corp" ? 1 : 2 },
      ].map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
}

function take(state: GameState, side: Side, fixture: string) {
  const input = inputFor(state, side, fixture);
  const result = chooseAiAction(input);
  const action = getLegalActions(state, side).find(
    (offer) => offer.actionId === result.actionId,
  );
  expect(action).toBeDefined();
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const executed = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action!.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(result.selectedChoices
      ? { selectedChoices: result.selectedChoices }
      : {}),
  });
  if (!executed.ok) throw Error(executed.error.message);
  return { action: action!, after: executed.state, result };
}

it("installs Nash from the first decision to shield visible other resources", () => {
  const f = prepareNash();
  const id = moveRunnerCardCopyToGrip(f.runner, nash);
  expect(
    getLegalActions(f.runner, "runner").some((a) => a.type === "gain_credit"),
  ).toBe(true);
  const decision = take(f.runner, "runner", "protect");
  expect(decision.action).toMatchObject({ type: "install_card", source: id });
  expect(
    decision.result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.defense_and_recovery");
  expect(decision.after.runner.rig.resources).toContain(id);
  const clearsTag = apply(
    f.runner,
    "runner",
    (a) => a.type === "remove_tag" && a.source === "basic_action",
  );
  expect(clearsTag.runner.tags).toBe(0);
  expect(clearsTag.runner.rig.resources).not.toContain(id);
});

it("uses the current Corp operation and binds both legal Nash copies, never the protected hidden slot", () => {
  const f = prepareNash(2);
  const corp = toCorpTurnFromRunnerMain(f.runner);
  corp.corp.credits = 5;
  for (const id of corp.corp.hq.slice().filter((id) => id !== f.agency)) {
    removeEverywhere(corp, id);
    corp.corp.rd.push(id);
    corp.cardInstances[id] = {
      ...corp.cardInstances[id]!,
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "rd" },
    };
  }
  const input = inputFor(corp, "corp", "batch");
  expect(input.legalActions.some((a) => a.type === "gain_credit")).toBe(true);
  expect(
    corpResourceTrashTargetSlots(input, { min: 0, max: 2 })?.sort(),
  ).toEqual(f.copies.map(id => publicInstallationOf(corp, id)).sort());
  const opened = take(corp, "corp", "batch");
  expect(opened.action).toMatchObject({
    type: "play_operation",
    source: f.agency,
  });
  const result = take(opened.after, "corp", "batch");
  expect(result.result.selectedChoices?.selectedOptionIds).toHaveLength(2);
  expect(result.after.runner.heap).toEqual(expect.arrayContaining(f.copies));
  expect(result.after.runner.rig.resources).toEqual(
    expect.arrayContaining([f.visible, f.hidden, f.returned]),
  );
  expect(result.after.cardInstances[f.hidden]?.faceup).toBe(false);
  const draws = apply(corp, "corp", (a) => a.type === "draw_card");
  expect(draws.corp.hq).toHaveLength(corp.corp.hq.length + 1);
  expect(draws.runner.rig.resources).toEqual(expect.arrayContaining(f.copies));
});
