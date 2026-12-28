import type { AiDecisionInput } from "@netgrid/shared";
import type { DeckCapabilityProfile } from "../deck-capabilities";
import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import type { AiDeckStrategyProfile } from "../deck-doctrine-strategy";
import type { DeckDoctrineV2Diagnostic } from "../deck-doctrine-diagnostic";
import type { CorpStrategicIntentProfile } from "../corp-strategic-intent";
import type { RunnerStrategicIntentProfile } from "../runner-strategic-intent";
import type { StrategicIntentState } from "../strategic-intent-state";
import type {
  PlanningRulesContext,
  PlanningStateIdentity,
  ObservedTurnPlanAction,
} from "../plans/turn-planning-contracts";
import type { RemoteDoctrineProfile } from "../remote-doctrine-profile";

export type AiDecisionInputWithDeckCapabilities = AiDecisionInput & {
  /**
   * Productive inputs built by buildAiDecisionInput always carry both
   * planning contracts. They remain optional on the extended compatibility
   * type until all isolated test/input builders have migrated; the Turn
   * Planner boundary must require them fail-closed.
   */
  planningRulesContext?: PlanningRulesContext;
  /** Server scheduling capability, not a future LegalAction or guarantee.
   * Paid Runner-main opportunities are considered after accepted Runner actions. */
  corpLateCampaignWindowAvailable?: true;
  planningStateIdentity?: PlanningStateIdentity;
  observedTurnPlanAction?: ObservedTurnPlanAction;
  observedRandomizedRunnerRunStart?: ObservedTurnPlanAction;
  ownDeckSnapshot?: AiDeckStrategyDeckSnapshot;
  ownDeckCapabilities?: DeckCapabilityProfile;
  ownDeckStrategyProfile?: AiDeckStrategyProfile;
  // Report-only diagnostic: keep it available for audits and debug reports, but
  // productive runtime consumers must use ownDeckStrategyProfile/StrategicIntentState.
  ownDeckDoctrineV2Diagnostic?: DeckDoctrineV2Diagnostic;
  ownStrategicIntentState?: StrategicIntentState;
  ownCorpStrategicIntent?: CorpStrategicIntentProfile;
  ownRemoteDoctrineProfile?: RemoteDoctrineProfile;
  ownRunnerStrategicIntent?: RunnerStrategicIntentProfile;
};
