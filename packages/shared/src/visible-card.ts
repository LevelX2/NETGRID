import type {
  CanonicalCapabilityId,
  CardInstanceId,
  CardDefinitionId,
} from "./identifiers";
import type { Cost } from "./action-payload";
import type { ServerId } from "./server-ids";
import type { VisibleEffectiveIceRunQuote } from "./ice-quotes";
import type { CorpStartIncomeQuote } from "./corp-start-income-quote";
import type { Side, CardType, CounterType } from "./game-types";
import type { PlayCostDefinition } from "./card-definitions";
import type { CardInstance } from "./card-zones";
import type { CounterDisplay } from "./counter-display";
import type {
  VisibleCorpIcePostRezRunQuote,
  VisibleCorpIceRezResourceExchangeQuote,
  VisibleCorpEncounterDefenseQuote,
  VisibleCorpIceRezActionResourceExchangeQuote,
  VisibleCorpPassTaxRezQuote,
  VisibleCorpTraceIceRezQuote,
} from "./encounter-quotes";
import type { VisibleCorpRezCostQuote } from "./rez-quotes";
import type {
  VisibleCorpScoreContinuationQuote,
  VisibleCorpCounterBankPreparationQuote,
} from "./corp-score-projections";
import type { CorpRestrictedCreditBankQuote } from "./corp-restricted-credit-route";

export type VisibleCardLifecycleMarker = {
  kind: "temporary_return_to_grip" | "scheduled_trash_at_runner_turn_end";
  label: string;
  detail: string;
};

export type VisibleRunStartRandomStrengthState =
  | { status: "unresolved" }
  | {
      status: "resolved";
      actualStrength: number;
      /** Visible strength changes applied after the random run-start base. */
      currentStrengthAdjustment: number;
    };

export type VisibleRunnerPaymentSupportAbility = {
  sourceAbilityId: CanonicalCapabilityId;
  capabilityKey: string;
  timing: "runner_cost_penalty_support";
  label: string;
  creditCost: number;
  gainCredits: number;
  trashesSource: boolean;
};

/** Display-only entry; current LegalActions are the sole activation authority. */
export type VisibleCorpArchivesRootInstallAbility = {
  sourceAbilityId: CanonicalCapabilityId;
  costs: Cost[];
};

export type VisibleAgendaStealCostQuote = {
  stateVersion: number;
  serverId: Exclude<ServerId, "new_remote">;
  agendaInstanceId: CardInstanceId;
  creditCost: number;
  complete: true;
};

export type VisibleCard = {
  /** Runner-only effective quote if the Corp takes the public optional encounter augmentation. */
  runnerFutureEncounterAugmentation?: VisibleEffectiveIceRunQuote;
  /** Corp discard forecast only. Same installed board, optional HQ strength accepted. */
  corpDiscardHqStrength?: {
    stateVersion: number;
    serverId: "hq";
    assumption: "same_board_accept_strength";
    quote: VisibleEffectiveIceRunQuote;
  };
  corpStartIncomeQuote?: CorpStartIncomeQuote;
  /** Engine fact: this installed/scored source can participate in its controller's turn-start ordering. */
  turnStartOrderSide?: Side;
  /** Printed visibility of a known card, including own face-down Archives cards. */
  faceup?: boolean;
  instanceId: CardInstanceId;
  known: boolean;
  /** Stable owner-side shorthand for consumers that do not need controller. */
  side?: Side;
  title?: string;
  definitionId?: CardDefinitionId;
  type?: CardType;
  subtypes?: string[];
  alternateIceSubtypeActive?: boolean;
  rulesText?: string;
  cost?: number;
  playCost?: PlayCostDefinition;
  installCost?: number;
  memoryCost?: number;
  /** Public current installation role; the printed card type and owner remain unchanged. */
  installedAsRunnerProgram?: CardInstance["installedAsRunnerProgram"];
  memoryLimitBonus?: number;
  maxHandSizeBonus?: number;
  rezCost?: number;
  baseLink?: number;
  rezzed?: boolean;
  /** Public engine fact for a previously rezzed ICE bound to a temporary turn lock. */
  temporaryTurnRezLocked?: true;

  /** Unrezzed remote root visible to both players while faceup or under persistent fort exposure. */
  publiclyExposedInRoot?: true;
  advancementCounters?: number;
  /** Current effective difficulty for a known Agenda, including modifiers. */
  advancementRequirement?: number;
  /** Effective requirement minus printed requirement. Present for known remote-root agendas with a nonzero change. */
  agendaDifficultyModifier?: number;
  overadvanceThreshold?: number;
  overadvanceReward?:
    | "agenda_points"
    | "start_of_corp_turn_actions"
    | "start_of_corp_turn_credits";
  strength?: number;
  strengthModifier?: number;
  /** Effective strength against this visible encounter only. The strength field
   * remains available as the base for projections against other ICE. */
  currentBreakerEncounter?: { iceInstanceId: CardInstanceId; strength: number };
  /** Current ICE encounter modifier, already included in strength; expires at encounter end. */
  encounterStrengthModifier?: number;
  /** Engine-quoted strength after an encounter pump resets. Present only when
   * it differs from strength; absence means unchanged strength. Retains hosted,
   * counter, turn and run modifiers; known installed Runner programs only. */
  strengthAfterEncounter?: number;
  /** Positive excess wear hidden by the strength floor. Absent means zero.
   * The boundary value excludes expiring pumps and encounter modifiers. */
  strengthDebt?: number;
  strengthDebtAfterEncounter?: number;
  /** Current conditional encounter contribution, included in strength.
   * Explicit zero when the public rig contains a conditional strength source. */
  conditionalEncounterStrength?: number;
  /** Runner-only eligibility in the current rig. No future action is granted. */
  runnerEncounterStrength?: {
    condition: "unused_safe_boost_on_current_rig";
    stateVersion: number;
    runId: number | null;
    sourceId: string;
    sourceDefinitionId: number;
    targetIds: string[];
    amount: number;
  };
  /** Explicit run-scoped state for breakers with a run-start random strength. */
  randomRunStrengthState?: VisibleRunStartRandomStrengthState;
  agendaPoints?: number;
  runnerAgendaSubtypeStealBonus?: 1;
  trashCost?: number;
  counters?: Partial<Record<CounterType, number>>;
  counterDisplays?: CounterDisplay[];
  /** Active public funds payable only after success at the matching destination. */
  runnerCentralRunCreditBanks?: CardInstance["runnerCentralRunCreditBanks"];
  maintenance?: true;
  tapped?: boolean;
  concealed?: boolean;
  hiddenRunnerResource?: boolean;
  hostedOn?: CardInstanceId;
  orderedHostedPrograms?: Array<{
    instanceId: CardInstanceId;
    definitionId: CardDefinitionId;
    title: string;
    inPlay: boolean;
  }>;
  /** Active host with openly known occupied slots but no public inactive identities. */
  deckHost?: { capacity: 2; activeDeckCount: number; parkedDeckCount: number };
  hostedOnLabel?: string;
  iceReserve?: CardInstance["iceReserve"];
  programReserve?: CardInstance["programReserve"];
  selectedServerId?: Exclude<ServerId, "new_remote">;
  selectedServerLabel?: string;
  selectedSubtype?: string;
  selectedSubtypeLabel?: string;
  /** Exact target is visible only to the card's controller. */
  selectedTargetCardId?: CardInstanceId;
  selectedTargetLabel?: string;
  /** Public location context for a selected installed ICE target. */
  selectedTargetServerLabel?: string;
  selectedTargetIcePosition?: number;
  owner?: Side;
  controller?: Side;
  lifecycleMarkers?: VisibleCardLifecycleMarker[];
  runnerPaymentSupportAbilities?: VisibleRunnerPaymentSupportAbility[];
  /** Own scored Corp agenda only, including currently unavailable abilities. */
  corpArchivesRootInstallAbilities?: VisibleCorpArchivesRootInstallAbility[];
  effectiveRunQuote?: VisibleEffectiveIceRunQuote;
  /** Explicitly incomplete future encounter; contains no guessed strength or subroutines. */
  effectiveRunQuoteUnavailable?: {
    status: "unknown";
    reason:
      | "installed_card_visibility_unproven"
      | "encounter_position_or_rez_unproven";
    stateVersion: number;
    iceInstanceId: CardInstanceId;
    iceDefinitionId: CardDefinitionId;
  };
  /** Corp-private unless certified by runnerKnownIceRezQuotes or the exact
   * currently exposed approach-viewing context. */
  effectivePostRezRunQuote?: VisibleCorpIcePostRezRunQuote;
  /** Engine-certified public cost/run quotes for this known, unrezzed ICE.
   * Never authorizes Corp-private action variants or resource exchanges. */
  runnerKnownIceRezQuotes?: true;
  /** Conditional answers for a single observed ICE, never a Corp action. */
  runnerSubtypeRezQuotes?: {
    base?: VisibleCorpIcePostRezRunQuote;
    alternate?: VisibleCorpIcePostRezRunQuote;
  };
  /** Corp-only projections for exact variable-rez legal actions. */
  effectivePostRezActionRunQuotes?: (VisibleCorpIcePostRezRunQuote & {
    actionId: string;
  })[];
  effectiveRezCostQuote?: VisibleCorpRezCostQuote;
  effectiveRezResourceExchangeQuote?: VisibleCorpIceRezResourceExchangeQuote;
  currentEncounterDefenseQuotes?: VisibleCorpEncounterDefenseQuote[];
  effectiveRezActionResourceExchangeQuotes?: VisibleCorpIceRezActionResourceExchangeQuote[];
  /** Corp-only, exact legal root rez during the source fort's current run. */
  currentPassTaxRezQuote?: VisibleCorpPassTaxRezQuote;
  /** Corp-private exact current trace ICE rez options, with visible responses. */
  currentTraceIceRezQuotes?: VisibleCorpTraceIceRezQuote[];
  /** Present only for the Corp's installed agendas. */
  scoreContinuationQuote?: VisibleCorpScoreContinuationQuote;
  /** Present only in the Corp's own HQ or on an own installed root card. */
  counterBankPreparationQuote?: VisibleCorpCounterBankPreparationQuote;
  restrictedCreditBankQuote?: CorpRestrictedCreditBankQuote;
  /** Present only when the installed agenda identity is known to the Runner. */
  effectiveStealCostQuote?: VisibleAgendaStealCostQuote;
};
