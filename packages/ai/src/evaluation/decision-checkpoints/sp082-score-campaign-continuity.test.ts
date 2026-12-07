import { planInstanceIdForProposal } from "../../plans/plan-instance";
import type { AiDecision, AiDecisionInput } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import fundingCaptureJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-sp082-03-game36-cross-turn-score-funding.json";
import closedGapCaptureJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-sp082-04-game36-funding-gap-closed.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { sp082KnownProtectionFundingCompanion } from "./sp082-score-campaign.test-support";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

type ReconstructedDecisionCapture = {
  schemaVersion: "netgrid-ai-decision-checkpoint-replay-v1";
  provenance: "reconstructed_from_persisted_decision_sources";
  actor: "corp";
  stateVersion: number;
  stateHash: string;
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
  validation: {
    snapshotHashMatches: true;
    sideSafeInput: true;
    inputMatchesActor: true;
    inputMatchesStateVersion: true;
    legalActionSetMatchesHistoricalAudit: true;
    actorStateMatchesHistoricalSnapshot: true;
    publicEventPrefixComplete: true;
    deckConsumersMatchPersistedProjection: true;
    humanPrivateHandExcluded: true;
  };
};

const SCORE_ROOT =
  "p4uxobi3f0rweudonfbsy9zy2w";
const SCORE_SUPPORT =
  "p8ci6n59cij4fnaci7g51s9kjt";
const SCORE_NEED =
  "score-support:agenda:ce5:r1";

function decide(
  source: unknown,
  knownProtectionCompanion = false,
): { capture: ReconstructedDecisionCapture; input: AiDecisionInputWithDeckCapabilities; decision: AiDecision } {
  const capture = structuredClone(source) as ReconstructedDecisionCapture;
  const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
  expect(deckSnapshotId).toBeDefined();
  expect(capture.validation).toMatchObject({
    snapshotHashMatches: true,
    sideSafeInput: true,
    humanPrivateHandExcluded: true,
  });
  let input = capture.input;
  if (knownProtectionCompanion) {
    // Current Engine control; keep the historical capture and validation
    // facts untouched. Only a genuinely protected fort owns the four-credit floor.
    const fixture = sp082KnownProtectionFundingCompanion();
    const state = fixture.engine.testOnlyGameState;
    expect(input.matchId).toBeDefined();
    state.matchId = input.matchId!;
    state.stateVersion = input.playerView.stateVersion;
    state.turnSerial = input.playerView.turnSerial!;
    state.corp.credits = input.playerView.own.credits;
    state.corp.clicks = input.playerView.own.clicks;
    beginCorpDevelopmentTurn(state);
    input = buildAiDecisionInput(state, "corp", {
      difficulty: input.difficulty,
      profileId: input.profileId,
      ownDeckSnapshot: input.ownDeckSnapshot!,
      decisionId: input.decisionId,
    });
  }
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(input, deckSnapshotId!, capture.runtime);
  return {
    capture,
    input,
    decision: chooseAiAction(input as AiDecisionInput),
  };
}

describe("SP-082 score campaign continuity checkpoints", () => {
  it("keeps an exactly quoted current funding head bound across the opponent turn", () => {
    const first = decide(fundingCaptureJson, true);
    const second = decide(fundingCaptureJson, true);
    const agendaId = first.input.playerView.own.gripOrHq.find(
      (card) => card.definitionId === 63,
    )?.instanceId;
    if (!agendaId) throw new Error("The native companion requires its exact score agenda.");
    const target = `agenda:${agendaId}:r1`;
    const scoreRoot = planInstanceIdForProposal({ moduleId: "corp.score_agenda", dedupeKey: target });
    const scoreSupport = planInstanceIdForProposal({ moduleId: "corp.economy", dedupeKey: `score-support:${target}` });
    const scoreNeed = `score-support:${target}`;

    expect(first.capture.stateVersion).toBe(117);
    expect(first.decision).toMatchObject({
      actionId: "cb",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(first.decision.decisionDebug).toMatchObject({
      planKind: "corp.economy",
      planFirstDecision: {
        selectedPlan: {
          moduleId: "corp.economy",
          instanceId: scoreSupport,
        },
      },
    });
    expect(first.decision.evidence).toEqual(
      expect.arrayContaining([
        `plan_first_root:${scoreRoot}`,
        `plan_first_executor:${scoreSupport}`,
        `plan_priority_delegated_from:${scoreRoot}`,
        `plan_priority_need:${scoreNeed}`,
        `plan_step_id:${scoreSupport}:fund`,
      ]),
    );
    expect(
      first.decision.decisionDebug?.planFirstDecision?.turnPlanning
        ?.selectedLine,
    ).toMatchObject({
      phases: [
        {
          rootPlanInstanceId: scoreRoot,
          nodes: [
            {
              semanticActionType: "economy.gain_credit",
            },
          ],
        },
      ],
    });
    expect(second.decision).toEqual(first.decision);
  });

  it("does not publish a score funding need for the native unprotectable fort", () => {
    const { decision } = decide(fundingCaptureJson);
    expect(decision.fallbackUsed).toBe(false);
    expect(
      decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
    ).not.toBe(SCORE_SUPPORT);
    expect(decision.evidence).not.toContain(`plan_priority_need:${SCORE_NEED}`);
  });

  it("ends the score-labelled funding need as soon as the exact gap is closed", () => {
    const { capture, decision } = decide(closedGapCaptureJson);

    expect(capture.stateVersion).toBe(118);
    // Once the exact score funding need is closed, a separately bound
    // recycling installation may use the remaining click. Do not require
    // residual credit taking in a state with this now-supported preparation.
    expect(decision).toMatchObject({
      actionId:
        "cc.cp2.new_remote.cp2",
      reasonCode: "plan_first.corp.ambush_and_bluff",
      fallbackUsed: false,
    });
    expect(decision.decisionDebug).toMatchObject({
      planKind: "corp.ambush_and_bluff",
      planFirstDecision: {
        selectedPlan: {
          moduleId: "corp.ambush_and_bluff",
          instanceId:
            "pdza7ai38ytop6b24qe67fwf2",
        },
      },
    });
    expect(decision.evidence).not.toEqual(
      expect.arrayContaining([
        `plan_first_executor:${SCORE_SUPPORT}`,
        `plan_priority_delegated_from:${SCORE_ROOT}`,
      ]),
    );
  });
});
