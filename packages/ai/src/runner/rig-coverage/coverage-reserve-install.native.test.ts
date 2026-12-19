import { printedInstall } from "../../test-fixtures/printed-card.test-support";
import { createGameAfterSetup } from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildRunnerEconomyPosture } from "../../runner-economy-posture";
import { buildRunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { discoverRunnerCoverageForFrame } from "../../runtime/plan-first/runner-domain";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import {
  applyNativeAuditAction,
  auditMaterialization,
  runnerAuditContext,
} from "../../test-fixtures/runner-plan-audit.test-support";
import { createRunnerCoverageModule } from "./coverage-plan-module";

const crowbar = 710;
const dummyPlug = 1220;
const runnerDeck = {
  ...ORIGINALSET_DEFAULT_DECKS.runner,
  cards: [
    { id: crowbar, quantity: 1 },
    { id: dummyPlug, quantity: 1 },
    { id: 595, quantity: 12 },
  ],
};

it.each([5, 7])(
  "binds the wall answer and its cost to a reserve-safe install at %i credits",
  (credits) => {
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "wall-coverage-reserve",
        runnerDeck,
        corpDeck: ORIGINALSET_DEFAULT_DECKS.corp,
      }),
    );
    RealEngineFixtureBuilder.forState(state)
      .withRunnerCredits(credits)
      .withRunnerGripSize(0)
      .withRunnerCardInGrip(crowbar)
      .withRunnerCardInGrip(dummyPlug);
    const input = buildAiDecisionInput(state, "runner", {
      ownDeckSnapshot: {
        side: "runner",
        deckSnapshotId: "wall-coverage-reserve",
        cards: runnerDeck.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
      },
    });
    const actionCandidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: state.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const deckCapabilities = input.ownDeckCapabilities!;
    const strategicIntent = buildRunnerStrategicIntentProfile({
      deckCapabilities,
    });
    const economy = buildRunnerEconomyPosture({
      input,
      deckCapabilities,
      strategicIntent,
    });
    const gaps = discoverRunnerCoverageForFrame(
      {
        input,
        actionCandidates,
        deckCapabilities,
        strategicIntent: {
          ...strategicIntent,
          executionStyle: "runner.setup_first",
        },
        previous: undefined,
        assessProgramInstallTarget: () => {
          throw Error("No replacement required with free memory");
        },
      },
      { runTargets: [], economy: { ...economy, minimumCreditFloor: 3 } },
    );
    const wall = gaps.find((g) => g.requiredRole === "breaker_wall")!;
    const directInstall = (id: number) =>
      actionCandidates.find(
        (c) => c.actionType === "install_card" && c.sourceDefinitionId === id,
      )!;
    const expensive = directInstall(crowbar),
      cheap = directInstall(dummyPlug);
    expect(expensive).toBeDefined();
    expect(cheap).toBeDefined();
    expect(wall).toMatchObject({
      handAnswerDefinitionId: dummyPlug,
      answerInstallCost: printedInstall(dummyPlug),
      fundingGap: 0,
    });
    expect(wall.installActionIds?.includes(expensive.actionId)).toBe(
      credits >= 6,
    );
    const { instance, materialized } = auditMaterialization(
      createRunnerCoverageModule(rolesForDeckDoctrineCard),
      runnerAuditContext(
        { state, input, actionCandidates },
        { coverageGaps: [wall] },
      ),
    );
    expect(instance.phase).toBe("install_answer");
    expect(materialized.candidates.map((c) => c.candidate.actionId)).toContain(
      cheap.actionId,
    );
    expect(
      materialized.candidates.some(
        (c) => c.candidate.actionId === expensive.actionId,
      ),
    ).toBe(credits >= 6);
    const result = applyNativeAuditAction(
      state,
      input.legalActions.find((a) => a.actionId === cheap.actionId)!,
    );
    expect(result.runner.credits).toBe(credits - printedInstall(dummyPlug));
    expect(result.runner.rig.programs).toContain(cheap.sourceCardInstanceId);
  },
);
