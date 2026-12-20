import { expect, it } from "vitest";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";
import { buildRunnerEconomyPosture } from "../../runner-economy-posture";
import {
  aiInput,
  legalAction,
  visibleCard,
} from "../../semantic-ai-runtime-cutover.test-support";
import { buildRunnerCardDevelopmentSignals } from "./development-discovery";

it("keeps a direct install in Development when Coverage only binds a different install of the same program", () => {
  const direct = legalAction("fork-direct", "runner", "install_card", "Install", {
    clicks: 1, credits: 3,
  }, { source: "fork", payload: { cardId: "fork" } });
  const alternate = legalAction("fork-alternate", "runner", "install_card", "Install with replacement", {
    clicks: 1, credits: 3,
  }, { source: "fork", payload: { cardId: "fork", runnerProgramTrashBeforeInstall: true } });
  const input = aiInput("runner", [direct, alternate]);
  input.playerView.own.gripOrHq = [
    visibleCard("fork", "runner", "program", {
      definitionId: 711, memoryCost: 1, installCost: 3,
    }),
  ];
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: { fork: 711 },
  });
  const coverageGap: RunnerCoverageGapSignal = {
    gapId: "coverage:code-gate:rd",
    requiredRole: "breaker_code_gate",
    targetServerId: "rd",
    priorityClass: "P4",
    evidenceCode: "bound_test_install",
    deckHasAnswer: true,
    answerInHand: true,
    handAnswerDefinitionId: 711,
    fundingActionIds: [],
    directSearchActionIds: [],
    searchEngineSetupActionIds: [],
    drawForAnswerActionIds: [],
  };
  const discover = (coverageActionId: string) =>
    buildRunnerCardDevelopmentSignals({
      handDevelopment: [{
        schemaVersion: "runner-hand-development-evaluation-v4",
        cardInstanceId: "fork",
        definitionId: 711,
        availability: "legal_now",
        developmentRole: "breaker_or_rig_piece",
        strategicFit: "strong",
        currentNeed: "useful_now",
        priority: 80,
        activationPrerequisites: [],
        deferReason: "none",
        legalActionId: direct.actionId,
        evidence: ["source:own_runner_hand"],
      }],
      input,
      candidates,
      coverageGaps: [{ ...coverageGap, installActionIds: [coverageActionId] }],
      coverageOwnedActionIds: new Set([coverageActionId]),
      effectiveAccessPayoffCampaignSignals: [],
      recurringEconomy: [],
      confirmedDamageTaxedDrawActionIdSet: new Set(),
      centralPressure: [],
      runTargets: [],
      creditBanks: [],
      resourceLifecycle: [],
      installedAgendaScores: [],
      immediateAgendaPointTerminalWins: [],
      immediateAgendaPointDevelopments: [],
      shellTradersPipelines: [],
      defenseSupportAllInstallActionIds: [],
      exposeInformation: [],
      delegatedFundingActionIds: new Set(),
      fundingNeeds: [],
      economy: buildRunnerEconomyPosture({ input }),
      minimumHandBuffer: 0,
      assessProgramInstallTarget: () => { throw Error("No replacement decision"); },
      discardKeepScore: undefined,
      remainingClicks: 3,
      rejectedCreditBankActionIds: new Set(),
      coverageSearchActionIds: new Set([coverageActionId]),
    }).cardDevelopments.find((plan) => plan.actionIds.includes(direct.actionId));
  expect(discover(alternate.actionId)).toMatchObject({
    phase: "execute",
    assignedDomainPlanIds: [],
    affordableOrSupportable: true,
  });
  expect(discover(direct.actionId)).toBeUndefined();
});
