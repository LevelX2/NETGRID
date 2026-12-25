import { expect, it } from "vitest";
import {
  getLegalActions,
  hashGameState,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import {
  createMechanicFixtureGameAfterSetup,
  scoreCorpAgendaForTest,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  nativeInput,
  offered,
  apply,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { chooseAiAction, releaseAiMatchRuntime } from "../../index";
import {
  native577Step,
  replay577,
} from "../../test-fixtures/meta-577.native.test-support";

function position(tags: number) {
  const state0 = createMechanicFixtureGameAfterSetup({
    seed: "tag-roll-" + tags,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        { id: 551, quantity: 2 },
        { id: 512, quantity: 1 },
        { id: 432, quantity: 3 },
        { id: 412, quantity: 2 },
        { id: 493, quantity: 37 },
      ],
    },
  });
  const state = apply(
    state0,
    offered(state0, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(4)
    .withRunnerTags(tags)
    .withCorpHqSize(0)
    .withCorpCredits(39)
    .withCorpRemoteRoot("r1", 551, 0, { faceup: true, rezzed: true })
    .withCorpCardInHq(512);
  const copy = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === 551,
  )!;
  state.corp.rd = state.corp.rd.filter((id) => id !== copy);
  state.corp.hq.push(copy);
  state.cardInstances[copy]!.zone = { side: "corp", zone: "hq" };
  beginCorpDevelopmentTurn(state);
  expect(validateGameState(state).ok).toBe(true);
  return state;
}

it.each([5, 6])(
  "values a live conditional hit at %i tags before replacing the source or gaining credits",
  (tags) => {
    const state = position(tags),
      before = hashGameState(state);
    const action = getLegalActions(state, "corp").find(
      (a) => a.payload?.randomTagThresholdDamage === true,
    )!;
    expect(
      getLegalActions(state, "corp").some(
        (a) => a.payload?.replacedRootCardId === action.source,
      ),
    ).toBe(true);
    const input = nativeInput(state, "corp");
    const decision = chooseAiAction(input);
    releaseAiMatchRuntime(state.matchId);
    expect(hashGameState(state)).toBe(before);
    expect(decision.actionId).toBe(action.actionId);
    for (const list of [input.legalActions, input.playerView.legalActions]) {
      const data = list.find((a) => a.actionId === action.actionId)!.payload!;
      expect(data).toMatchObject({
        randomTagThresholdDamage: true,
        tagDamageHitFaces: tags,
        tagDamageDieFaces: 6,
        potentialDamageAmount: 10,
        damageRecipient: "runner",
        gainCreditsAmount: 0,
      });
      expect(data.damageAmount).toBeUndefined();
      expect(data.v1921DieRoll).toBeUndefined();
    }
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.punish_campaign");
    expect(plan.turnPlanning?.selectedLine.stopReason).toBe(
      "observation_boundary",
    );
    expect(plan.route?.stepId).toBe(plan.selectedStep?.stepId);
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.leafExecutorInstanceId,
    });
    expect(
      plan.turnPlanning?.heads
        .filter((h) => h.selectedInLine)
        .map((h) => h.actionId),
    ).toEqual([action.actionId]);
    const after = native577Step(state, action);
    expect(after.corp.credits).toBe(39);
    expect(after.corp.clicks).toBe(state.corp.clicks - 1);
    expect(after.randomCounter).toBeGreaterThan(state.randomCounter);
    if (tags === 6) expect(after.winner).toBe("corp");
    replay577(state, after);
  },
);

it("does not roll without a possible hit", () => {
  const state = position(0),
    input = nativeInput(state, "corp");
  const decision = chooseAiAction(input);
  releaseAiMatchRuntime(state.matchId);
  const action = getLegalActions(state, "corp").find(
    (a) => a.payload?.randomTagThresholdDamage === true,
  )!;
  expect(action).toBeDefined();
  expect(decision.actionId).not.toBe(action.actionId);
});

it("keeps a certain score victory ahead of a possible hit", () => {
  const state = position(5);
  scoreCorpAgendaForTest(state, 412);
  scoreCorpAgendaForTest(state, 412);
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot("r2", 432, 4);
  beginCorpDevelopmentTurn(state);
  expect(validateGameState(state).ok).toBe(true);
  const decision = chooseAiAction(nativeInput(state, "corp"));
  releaseAiMatchRuntime(state.matchId);
  const score = offered(state, "corp", (a) => a.type === "score_agenda");
  expect(decision.actionId).toBe(score.actionId);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.score_agenda");
  const after = native577Step(state, score);
  expect(after.winner).toBe("corp");
  expect(after.randomCounter).toBe(state.randomCounter);
  replay577(state, after);
});
