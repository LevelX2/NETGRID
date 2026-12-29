import type { UniqueCleanupBinding } from "../../actions/unique-cleanup-facts";
import type { CorpPunishDrawNeed } from "../punish/punish-types";

type CorpHandPlanSignal = {
  handPlanId: string;
  parentPlanInstanceId?: string;
  parentNeedId?: string;
  sourceDefinitionIds?: number[];
  sourceInstanceId?: string;
  actionIds: string[];
  exactActionRoute?: boolean;
  agendaCount: number;
  handSize: number;
  maximumHandSize: number;
  concretePurposeCode: string;
  priorityClass?: "P2" | "P3" | "P4" | "P5" | "P6";
  routeAllowed?: boolean;
  value: number;
  evidenceCode: string;
  diagnosticEvidence?: readonly string[];
};

export type CorpHandCardChoicePhase =
  | "discard_window"
  | "draw_filter_window"
  | "hq_shuffle_window";

type CurrentHandChoice = {
  actionId: string;
  choiceId: string;
  stateVersion: number;
};

export type CorpHandCardChoiceBinding = CurrentHandChoice & {
  source: string;
  selectedOptionIds: string[];
};

export type CorpHandManagementSignal = CorpHandPlanSignal &
  (
    | {
        phase: "unique_cleanup";
        uniqueCleanupChoice: UniqueCleanupBinding;
      }
    | {
        phase: "fort_capacity_cleanup";
        fortCapacityCleanupChoice: CorpHandCardChoiceBinding;
      }
    | {
        phase: "independent_draw";
        independentDraw: {
          actionId: string;
          stateVersion: number;
          stockKnown: boolean;
          remaining: number;
          extraDiscards: number;
          remainingClicksAfter: number;
          incomeCopies?: number;
          agendaCopies?: number;
          minimumPrintedNet?: number;
          maximumPrintedCost?: number;
          requiredLiquidReserve: number;
          mixedEstimate: {
            status: "unpriced" | "conditional_estimate";
            reason: string | null;
            affordableCopies: number;
            fallbackCreditNet: number;
            twoActionCreditBaseline: number;
            expectedTwoActionNet: {
              numerator: number;
              denominator: number;
            } | null;
            hqRisk: {
              currentHqAccessCount: number | null;
              currentConditionalExposure: {
                expectedPoints: number;
                maximumPoints: number;
              } | null;
              futureAccessRequiresRequote: true;
              visibleAccess: { numerator: number; denominator: number } | null;
              maximumAfterSingleDraw: number | null;
              safeAgendaDraw: boolean;
              stock: {
                agendaDrawFrequency: { numerator: number; denominator: number };
                addedPointsIfStolenUpper: {
                  numerator: number;
                  denominator: number;
                };
                maximumAddedPoints: number;
              } | null;
              fixedCountScenario: {
                before: { numerator: number; denominator: number };
                after: { numerator: number; denominator: number };
              } | null;
            };
            revalidateAfterDraw: true;
          };
          preference: {
            kind: "strict_stock_lower_bound" | "mixed_stock_estimate";
            conditionalMinimumTwoActionNet?: number;
            conditionalExpectedTwoActionNet?: {
              numerator: number;
              denominator: number;
            };
            ordinaryTwoCreditNet: number;
            incrementalCredits: number;
            revalidateAfterDraw: true;
          } | null;
        };
      }
    | {
        phase: "search_agenda";
        searchDraw: {
          cardsDrawn: number;
          netHandDelta: number;
          netDeckConsumption: number;
          creditsGained: number;
          possibleMatchpointAfterMandatoryDraw: boolean;
        };
      }
    | {
        phase: "draw_for_plan";
        punishDrawNeed?: CorpPunishDrawNeed;
        uncertainty?: {
          kind: "draw_then_observe";
          unknownOutcome: "drawn_card_identity";
          revalidateAfterCurrentHead: true;
        };
        drawAttemptState?: {
          turnKey: string;
          remainingAttempts: 0 | 1;
        };
      }
    | {
        phase: "resolve_hq_overflow";
        overflowResolutionState: {
          turnKey: string;
          initialOverflowCount: number;
          maximumConversions: number;
          remainingConversions: number;
          selectedAtStateVersion?: number;
          expectedOverflowAfterSelectedConversion?: number;
        };
      }
    | {
        phase: CorpHandCardChoicePhase;
        cardChoiceBinding: CorpHandCardChoiceBinding;
      }
    | {
        phase: "hand_archive_window";
        handArchiveChoiceBinding: CurrentHandChoice & {
          sourceId: string;
          selectedOptionIds: string[];
        };
      }
    | {
        phase: "hq_retain_payment_window";
        hqRetainChoiceBinding: CurrentHandChoice & {
          sourceId: string;
          price: number;
          selectedOptionIds: string[];
        };
      }
    | {
        phase: "upgrade_exchange_choice";
        upgradeExchangeChoiceBinding: CurrentHandChoice & {
          sourceId: string;
          fingerprint: string;
          selectedOptionIds: string[];
        };
      }
    | {
        phase: "hq_upgrade_install";
        hqUpgradeChoiceBinding: CurrentHandChoice & {
          sourceId: string;
          fingerprint: string;
          selectedOptionIds: string[];
        };
      }
    | {
        phase: "subroutine_draw_window";
        printedDrawChoiceBinding: CurrentHandChoice & {
          sourceId: string;
          fingerprint: string;
          selectedOptionId: string;
        };
      }
    | {
        phase: "score_build_window";
        scoreBuildChoiceBinding: CurrentHandChoice & {
          sourceId: string;
          fingerprint: string;
          selectedOptionId: string;
        };
      }
    | {
        phase: "rd_reorder_window";
        rdReorderChoiceBinding: CurrentHandChoice & {
          sourceCardInstanceId: string;
          sourceDefinitionId: number;
          optionIds: string[];
          selectedOptionIds: string[];
          effectiveAccessCount: number;
        };
      }
    | {
        phase: "optional_start_draw_window";
        optionalStartDrawChoiceBinding: CurrentHandChoice & {
          selectedOptionId: "draw" | "skip";
        };
      }
    | {
        phase:
          | "public_resource_intelligence"
          | "hand_archive_preparation"
          | "hand_archive_restoration"
          | "hq_upgrade_activation"
          | "upgrade_exchange_search";
        routeValues: Readonly<Record<string, number>>;
      }
    | {
        phase: "develop_card" | "preserve_draw_horizon" | "root_departure_draw";
      }
  );
