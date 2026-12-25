import { currentStoredAiInputs } from "../../evaluation/decision-checkpoints/stored-ai-input.test-support";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction, releaseAiMatchRuntime } from "../../index";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import {
  persistentFunctionalProfileForCard,
  signalsForCard,
} from "./runner-persistent-install-evaluation";

const matchId = "match_ecf106d324087122";
afterEach(() => releaseAiMatchRuntime(matchId));

function checkpoint(index: 118 | 119) {
  const capture = currentStoredAiInputs(
    JSON.parse(
      readFileSync(
        new URL(
          `./test-fixtures/mobile-werkstatt-d${index}.json`,
          import.meta.url,
        ),
        "utf8",
      ),
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(capture.input.matchId).toBe(matchId);
  expect(capture.validation).toMatchObject({
    snapshotHashMatches: true,
    sideSafeInput: true,
    inputMatchesActor: true,
    inputMatchesStateVersion: true,
    legalActionSetMatchesHistoricalAudit: true,
    actorStateMatchesHistoricalSnapshot: true,
    publicEventPrefixComplete: true,
    deckConsumersMatchPersistedProjection: true,
    humanPrivateHandExcluded: true,
  });
  const input = capture.input;
  const deckId = input.ownDeckSnapshot?.deckSnapshotId;
  if (!deckId) throw new Error("Missing captured own-deck binding");
  restoreAiRuntimeCheckpoint(input, deckId, capture.runtime);
  return input;
}

function handEvaluations(input: AiDecisionInputWithDeckCapabilities) {
  if (!input.ownRunnerStrategicIntent || !input.ownDeckCapabilities)
    throw new Error("Missing captured Runner consumers");
  const ownCards = [
    ...input.playerView.own.gripOrHq,
    ...(input.playerView.own.rig ?? []),
  ];
  const actionCandidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      ownCards.flatMap((card) =>
        card.definitionId === undefined
          ? []
          : [[card.instanceId, card.definitionId]],
      ),
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  return evaluateRunnerHandDevelopment({
    input,
    actionCandidates,
    strategicIntent: input.ownRunnerStrategicIntent,
    deckCapabilities: input.ownDeckCapabilities,
  });
}

describe("Mobile Werkstatt historical planning regression", () => {
  it("does not project maintenance prices and a restricted repair pool as general income", () => {
    const input = checkpoint(118);
    for (const id of [677, 715]) {
      const card = input.playerView.own.rig!.find(
        (card) => card.definitionId === id,
      )!;
      const profile = persistentFunctionalProfileForCard(
        card,
        signalsForCard(card, []).text,
      );
      expect(profile.functionalCoverage, card.title).not.toContain(
        "economy_engine",
      );
      expect(profile.functionalCoverage, card.title).not.toContain(
        "action_economy",
      );
      expect(profile.bankTool, card.title).toBe(false);
    }
  });

  it("retains distinct income and discount functions without inventing a funded discount need", () => {
    const input = checkpoint(118);
    const evaluations = handEvaluations(input);
    for (const id of [651, 717, 647]) {
      const evaluation = evaluations.find((card) => card.definitionId === id)!;
      expect(evaluation.availability).toBe("legal_now");
      expect(evaluation.deferReason, evaluation.title).not.toBe("duplicate");
      expect(
        evaluation.persistentInstallEvaluation?.duplicateRole,
        evaluation.title,
      ).toBe("none");
    }
    const discount = evaluations.find((card) => card.definitionId === 647)!;
    expect(discount.currentNeed).toBe("none");
    expect(discount.installPreparation).toBeUndefined();
    expect(discount.fundingNeed).toBeUndefined();
    expect(
      discount.persistentInstallEvaluation?.newFunctionalCoverage,
    ).toContain("install_discount:program.install_from_grip_discount");
  });

  it.each([118, 119] as const)(
    "keeps an executable economic installation admitted at D%d",
    (index) => {
      const input = checkpoint(index);
      const before = JSON.stringify(input);
      const alternatives = input.legalActions.filter(
        (action) =>
          action.type === "install_card" &&
          input.playerView.own.gripOrHq.some(
            (card) =>
              [651, 717].includes(card.definitionId!) &&
              card.instanceId === action.source,
          ),
      );
      expect(alternatives.length).toBeGreaterThan(0);
      const decision = chooseAiAction(input);
      const portfolio = residentPlanPortfolioSnapshot(input)!;
      const developments = portfolio.instances.filter(p => p.moduleId === "runner.develop_board_and_hand" &&
        p.phase === "execute" && p.viability === "ready" &&
        (p.moduleState as any).signal?.actionIds?.some((id: string) => alternatives.some(a => a.actionId === id)),
      );
      expect(developments.length).toBeGreaterThan(0);
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        selectedStep: {
          planInstanceId: expect.any(String),
          stepId: expect.any(String),
        },
        route: {
          actionId: decision.actionId,
          stateVersion: input.playerView.stateVersion,
        },
      });
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      const resumed = decision.decisionDebug?.planFirstDecision?.portfolio.find(
        (plan) => plan.dedupeKey === "card:c40q",
      );
      expect(resumed).toMatchObject({ phase: "execute", viability: "ready" });
      expect(resumed?.openNeedIds).not.toContain("development-support:c40q");
      expect(JSON.stringify(input)).toBe(before);
    },
  );
});
