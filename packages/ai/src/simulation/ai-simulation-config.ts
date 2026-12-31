import type { DeckSnapshot } from "@netgrid/decks";
import type {
  RulesFormatId,
  AiDecisionInput,
  AiDecision,
  AiDifficulty,
  DeckDefinition,
  DeckPublicMetadata,
  GameState,
  Side,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import type { AiDecisionRuntimeOptions } from "../runtime/choose-ai-action";
import type { SimulationControllerMode } from "./simulation-types";
import type { CorpPositionBatch } from "./corp-position-recorder";

export type AiSimulationDecisionCheckpointCapture = {
  seed: string;
  actionIndex: number;
  side: Side;
  state: GameState;
  input: AiDecisionInput;
  deckSnapshot: AiDeckStrategyDeckSnapshot;
};

type RandomizedDecision = Exclude<AiDecision, { selectionKind?: "direct" }>;

/** Privileged local evidence only. Never attached to actor inputs or summaries. */
export type AiSimulationAppliedActionCapture = {
  seed: string;
  actionIndex: number;
  side: Side;
  stateBefore: GameState;
  stateAfter: GameState;
  input: AiDecisionInput;
  decision: AiDecision;
  legalAction: LegalAction;
  application:
    | { kind: "direct"; command: PlayerAction }
    | {
        kind: RandomizedDecision["selectionKind"];
        command: RandomizedDecision["engineCommand"] & {
          idempotencyKey: string;
        };
        receipt: unknown;
      };
};

export type AiSimulationConfig = {
  /** Private wall time after building the input, including previews and plan
   * selection. Never attached to an action, strategy, summary or replay. */
  diagnosticDecisionTime?: (index: number, side: Side, ms: number) => void;
  /** Default: deterministic 1% sample. Use always for explicit replay evidence. */
  replayPolicy?: "sample" | "always";
  /** Private post-HQ decision trial, scoped to this match. */
  corpScoreTrial?: import("./corp-score-continuation").CorpScoreTrial;
  /** Private local sink. Never copied into the public simulation summary. */
  deckPerformance?: false | ((game: import("../deck-performance").PerformanceGame) => void);
  /** Opt-in Corp trial with a shared defense budget for the next Runner turn. */
  corpDefenseTrial?: import("../plans/corp-defense-turn-evaluation").CorpDefenseTrial;
  /** Opt-in, full first Corp turn, confirmed after simulation. */
  corpTurnTrial?: import("../plans/corp-turn-evaluation").CorpTurnTrial;
  /** Compare plan purposes at every free Corp main window, or at one bound index. */
  corpStrategyExperiment?: import("../plans/corp-strategy-choice").CorpStrategyExperiment;
  /** One controlled Corp comparison. Sequence may revalidate the next click. */
  corpProjectTrial?: {
    actionIndex: number;
    mode: import("../plans/corp-project-comparison").CorpProjectMode;
  };
  /** Private ICE allocation or competition between free portfolio offers. */
  corpOrderTrial?:
    | { actionIndex: number; mode: "reference" | "deadline" }
    | { actionIndex?: number; mode: "ice_destination" }
    | {
        actionIndex?: number;
        mode: "plan_competition";
        /** Simulator only. pre_stage_2 uses the earlier H choice, reference
         * uses today's H. Both keep the ordinary search and current owners. */
        searchMethod?: import("../plans/corp-strategy-choice").CorpSearchMethod;
        /** Fraction of ordinary development at stake for certain fort access. */
        developmentDiscount?: number;
        /** Compare an offered installation with retaining that agenda. */
        hqHold?: true;
        /** Include otherwise deferred last-click score offers in this comparison. */
        contestedInstall?: true;
        /** Compare funded protection of two materially threatened centrals. */
        centralDefense?: true;
        /** Include an affordable, independently scheduled early remote. */
        earlyFort?: true;
        /** Price own funding clicks and the visible attack after saving. */
        scoreHorizon?: true;
        /** C3 only. Keep the prior income plan across a shared planned draw. */
        plannedHqDraw?: true;
        /** D1a only. Try the score owner's additional offer before the last click. */
        earlierAgenda?: true;
      };
  /** Reviewed hypotheses for the private offer observation only. */
  corpStrategyAdvice?: import("./corp-offer-deck").CorpReviewedDeckAdvice;
  /** Private detail for the ordinary planner or a full-match plan competition. */
  corpDecisionDetails?: true;
  /** Private opt-in study. Includes preparation and the confirmed agenda batch. */
  corpStrategyCapture?: (
    batch: import("./corp-strategy-recorder").CorpStrategyBatch,
  ) => void;
  /** Private study only. Prepared before setup, delivered once after simulation. */
  corpDeckPreparationCapture?: (record: {
    matchId: string;
    finalStateHash: string;
    preparation: import("./corp-deck-preparation").CorpDeckPreparation;
  }) => void;
  /** Private local research only. Once per checked run, never in the simulation summary. */
  corpPositionCapture?: (batch: CorpPositionBatch) => void;
  /** Local Corp study, including the actual planner pass and Engine confirmations. */
  corpStudyCapture?: (
    batch: import("./corp-agenda-recorder").CorpStudyBatch,
  ) => void;
  /** Match setting, independent of any deck preference. */
  rulesFormatId?: RulesFormatId;
  /** Complete private sources for curated simulation runs. */
  deckSnapshots?: Partial<Record<Side, DeckSnapshot>>;
  seed?: string;
  /** Independent replay ID. Seed-bearing labels denote the default match. */
  matchId?: string;
  maxActions?: number;
  agendaPointsToWin?: number;
  runnerDifficulty?: AiDifficulty;
  corpDifficulty?: AiDifficulty;
  runnerProfileId?: string;
  corpProfileId?: string;
  runnerDeckId?: "demo_runner_001" | "demo_runner_004" | "demo_runner_008";
  corpDeckId?: "demo_corp_001" | "demo_corp_004" | "demo_corp_008";
  runnerDeck?: DeckDefinition;
  corpDeck?: DeckDefinition;
  runnerDeckMetadata?: DeckPublicMetadata;
  corpDeckMetadata?: DeckPublicMetadata;
  runnerControllerMode?: SimulationControllerMode;
  corpControllerMode?: SimulationControllerMode;
  simulationRngSeed?: string;
  includeActionAlternativesForFindings?: boolean;
  maxAlternativesPerFinding?: number;
  aiDecisionRuntimeOptions?: AiDecisionRuntimeOptions;
  opportunitySnapshotRequests?: Array<{
    seed: string;
    actionIndices: number[];
  }>;
  /**
   * Test- und Diagnosehaken zum Einfrieren des exakten Zustands unmittelbar
   * vor einer Selfplay-Entscheidung. Die übergebenen Werte sind defensive
   * Kopien und fließen nie in das redigierte Simulationsergebnis ein.
   */
  testOnlyDecisionCheckpointCapture?: {
    capture: (snapshot: AiSimulationDecisionCheckpointCapture) => void;
  } & (
    | { actionIndices: number[] }
    | {
        /** Filter on scalars before cloning the private state, input and deck. */
        select: (window: {
          actionIndex: number;
          stateVersion: number;
          choiceSource: string | undefined;
        }) => boolean;
        /** Include the rejected decision once, even outside the selected window. */
        captureOnFailure?: true;
      }
  );
  /**
   * Optional local post-apply evidence sink. Receives defensive copies after a
   * successful Engine action; throwing aborts capture visibly. Does not alter
   * the chooser, actor inputs, public events, or redacted simulation summary.
   */
  diagnosticAppliedActionCapture?: (
    snapshot: AiSimulationAppliedActionCapture,
  ) => void;
};
