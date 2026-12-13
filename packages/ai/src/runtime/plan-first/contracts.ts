import type { BuildActionSemanticCandidatesParams } from "../../action-semantic-candidate";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type {
  AiDecisionInput,
  LegalAction,
  AiDecision,
  VisibleCard,
} from "@netgrid/shared";
import type { DeckCapabilityProfile } from "../../deck-capabilities";
import type { RunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import type {
  prepareRunnerHandCards,
  RunnerHandDevelopmentEvaluation,
} from "../../runner/hand-development/hand-development-evaluation";
import type { RunnerRigDemandProjection } from "../../runner/rig-demand/runner-rig-demand-projection";
import type {
  RunnerEconomyPosture,
  PreparedRunnerRunTargets,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import type { DiscardKeepScorer } from "../discard-choice-selection";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { SemanticRuntimeExclusion } from "../semantic-runtime-types";
import type { RunnerProgramInstallTrashAssessment } from "../runner-program-install-trash-policy";

export type PlanFirstLiveDependencies = {
  buildActionSemanticCandidates: (
    input: BuildActionSemanticCandidatesParams,
  ) => ActionSemanticCandidate[];
  deckCapabilitiesForInput: (input: AiDecisionInput) => DeckCapabilityProfile;
  runnerStrategicIntentForInput: (
    input: AiDecisionInput,
    deckCapabilities: DeckCapabilityProfile,
  ) => RunnerStrategicIntentProfile;
  evaluateRunnerHandDevelopment: (
    input: Parameters<typeof prepareRunnerHandCards>[0] & {
      input: AiDecisionInput;
      strategicIntent: RunnerStrategicIntentProfile;
      deckCapabilities: DeckCapabilityProfile;
      actionCandidates: readonly ActionSemanticCandidate[];
      rigDemandProjection?: RunnerRigDemandProjection;
    },
    handCards: ReturnType<typeof prepareRunnerHandCards>,
  ) => RunnerHandDevelopmentEvaluation[];
  buildRunnerEconomyPosture: (input: {
    input: AiDecisionInput;
    strategicIntent: RunnerStrategicIntentProfile;
    deckCapabilities: DeckCapabilityProfile;
    handDevelopmentEvaluations?: readonly RunnerHandDevelopmentEvaluation[];
  }) => RunnerEconomyPosture;
  evaluateRunnerRunTargets: (
    input: {
      input: AiDecisionInput;
      strategicIntent: RunnerStrategicIntentProfile;
      deckCapabilities: DeckCapabilityProfile;
      actionCandidates: readonly ActionSemanticCandidate[];
      handDevelopmentEvaluations?: readonly RunnerHandDevelopmentEvaluation[];
    },
    prepared: PreparedRunnerRunTargets,
  ) => RunnerRunTargetEvaluation[];
  discardKeepScore?: DiscardKeepScorer;
  selectedChoicesForDecision: (
    input: AiDecisionInput,
    action: LegalAction,
    currentPortfolio?: ResidentPlanPortfolio,
  ) => AiDecision["selectedChoices"] | undefined;
  runnerEncounterActionExclusion: (
    input: AiDecisionInput,
    action: AiDecisionInput["legalActions"][number],
    requiredHandFloor?: number,
  ) => SemanticRuntimeExclusion | undefined;
  runnerProgramInstallTrashAssessmentForAction: (
    input: AiDecisionInput,
    action: LegalAction,
  ) => RunnerProgramInstallTrashAssessment | undefined;
  runnerProgramInstallTrashAssessmentForCard: (
    input: AiDecisionInput,
    card: VisibleCard,
  ) => RunnerProgramInstallTrashAssessment;
};
