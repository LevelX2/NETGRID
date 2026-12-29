import { resolveDepartureOrder } from "../install/runner-departure-order";
import { finishRunStart, resolveMarkerOrder } from "../run/run-start-damage";
import { damageExecutionBindingError } from "../damage/damage-execution-binding";
import { resolveMaintenancePairStrainRepair } from "../play/corp-maintenance-pair-strain-repair";
import { resolveCorpStartOverloadAdvance } from "../turn/corp-start-overload-advance";
import { resolveRunnerStartGripOverload } from "../install/runner-start-grip-install";
import { resolveFortTrashDamageChoice } from "../run/fort-trash-damage";
import { resolveRunnerSelectedTrashChoice } from "../run/runner-selected-trash-subroutine";
import { resolveTrashedProgramReserveChoice } from "../install/trashed-program-reserve";
import { resolveCorpStartSubtypeStrainRepair } from "../turn/corp-start-subtype-strain-repair";
import { resolveSelectiveVirusRemoval } from "../play/corp-selective-virus-removal";
import { completePaidRdMaintenanceSearch } from "../corp/scored-agenda/paid-rd-maintenance-search";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { resolveCorpProgramInstallMarker } from "../install/corp-program-install-marker";
import { resolveBadPublicityTrade } from "./bad-publicity-trade";
import { resolveRunnerHardwareReserveRoll } from "../turn/runner-hardware-reserve-roll";
import { resolveLicenseArchivesShuffle } from "../install/runner-rd-trash-license";
import { resolveRunnerLicenseTrashChoice } from "../install/runner-license-trash";
import { resolveTerritoryUpkeep } from "../turn/runner-territory";
import { resolveDiscardPriceHqInspection } from "../turn/runner-discard-price-hq-inspection";
import { resolveAdvancementRunCredits } from "./advancement-run-credits";
import { resolveMatchedHandDiscard } from "./matched-hand-discard";
import { resolveEncounterStrengthCopy } from "../run/encounter-strength-copy";
import { resolveRunnerStartInspection } from "../turn/runner-start-private-inspection";
import { resolveHackCounterDecayChoice } from "../run/hack-counter-run-end";
import { resolveCorpMaintenanceReward } from "../turn/corp-maintenance-rewards";
import { resolveCardEffectDiscard } from "./card-effect-discard";
import { resolveCorpRootDepartureDiscard } from "../install/corp-root-departure";
import { resolvePrintedDrawChoice } from "../run/printed-die-reward";
import { resolveInstalledBreakerCounterChoice } from "../run/installed-breaker-strength-counters";
import { resolveOnPlayTagChoice } from "./on-play-tag-removal";
import { resolveGripHardwareReveal } from "./on-play-hardware-reveal";
import { resolveFreeMaintenanceChoice } from "./on-play-free-maintenance";
import { resolveNormalAdvanceReward } from "../turn/normal-advance-rewards";
import { resolveEncounterAugmentation } from "../run/encounter-augmentation";
import { resolveRunnerRunStartExposureChoice } from "../run/run-start-exposure";
import { resolveUniqueCheckpoint } from "../checkpoints/unique-checkpoint";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";
import { resumeCorpArchivesRootRezAfterUnique } from "../install/corp-archives-root-install";
import type { LegalAction, PlayerAction } from "@netgrid/shared";
import { resolveInvestmentFirmCreditGainChoice } from "../economy/credit-gain";
import { resolveOrderedProgramUpkeep } from "../turn/runner-ordered-program-host";
import type { PendingChoiceResolutionHost } from "./pending-choice-resolution-host";
import { MissingChoiceResolverError } from "./choice-validation";
import {
  resolveReplacementChoiceAndResume,
  resumeDamageExecution,
} from "./pending-choice-damage";
import { resumeTagAvoidanceDraws } from "../damage/prevention-window";
import { resolveRunTagReceiptRemoval } from "../damage/run-tag-receipt-removal";
import { resolveMaintenanceWearChoice } from "../turn/normal-maintenance-followup";
import { resumeTagDamageReactions } from "../damage/damage-core";
import {
  choiceSourceKind,
  type ChoiceRequest,
  type ChoiceSourceKind,
  type GameState,
} from "@netgrid/shared";
import { choiceEntriesOf } from "./choice-resolver-table";
import { HIDDEN_ZONE_ARRANGE_CHOICES } from "../hidden-zone/arrange-choice-handlers";
import { HIDDEN_ZONE_NON_SEARCH_CHOICES } from "../hidden-zone/nonsearch-choice-handlers";
import { HIDDEN_ZONE_SEARCH_CHOICES } from "../hidden-zone/search-choice-handlers";
import { CORP_ZONE_CHOICES } from "../hidden-zone/corp-zone-choice-handlers";
import { SCORED_AGENDA_SEQUENCE_CHOICES } from "../corp/scored-agenda/scored-agenda-sequence-registry";
import { SCORED_AGENDA_FLOW_CHOICES } from "../corp/scored-agenda/scored-agenda-flow-choice-registry";
import {
  parseRunnerProgramInstallMemoryContinuation,
  type RunnerProgramInstallMemoryContinuationKind,
} from "../install/runner-program-install-memory";
import { resolveCorpHostedIceTrashSubroutine } from "../run/corp-hosted-ice-trash-subroutine";
import { resolveCorpStartIceConvoy } from "../play/corp-start-ice-convoy";
import { resolveCorpLocalInstallAdvance } from "../install/corp-local-install-die";
import { resolveCorpHqInstallSequence } from "../install/corp-hq-install-sequence";
import { resolveDamageControlReaction } from "../corp/damage-control-reactions";
import { resolveDamageControlVirusChoice } from "../corp/damage-control-virus-choice";
import { resolveRunnerStackRecall } from "../play/corp-operation-stack-recall";
import { resolveNegotiatedExchange } from "./negotiated-exchange";
import {
  resolveDamageReplacementAndResume,
  resolveEventModificationAndResume,
} from "./pending-choice-damage";
export type { PendingChoiceResolutionHost } from "./pending-choice-resolution-host";

export function resolvePendingChoice(
  host: PendingChoiceResolutionHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  const bindingError = damageExecutionBindingError(host.state);
  if (bindingError) throw Error(bindingError);
  const hadDamageRewards = !!host.state.pendingFirstDamageRewards;
  resolvePendingChoiceDomain(host, legalAction, playerAction);
  if (hadDamageRewards) resumeDamageExecution(host, legalAction);
  while (
    !host.state.winner &&
    !host.state.pendingChoice &&
    !host.state.eventModificationWindow
  ) {
    const frame = host.state.tagAvoidanceDrawFrames?.at(-1),
      tag = host.state.pendingAddTagContinuation;
    resumeTagAvoidanceDraws(host.state, legalAction);
    if (resumeTagDamageReactions(host.state, legalAction) || host.state.winner)
      break;
    if (
      !host.state.pendingChoice &&
      !host.state.eventModificationWindow &&
      host.state.pendingAddTagContinuation
    )
      host.replacement.resumeAddTagContinuation(host.state, legalAction);
    if (
      frame === host.state.tagAvoidanceDrawFrames?.at(-1) &&
      tag === host.state.pendingAddTagContinuation
    )
      break;
  }
  if (
    host.state.run?.runStartExposure?.stage === "optional_exposure" &&
    !host.state.pendingChoice &&
    !host.state.eventModificationWindow &&
    !host.state.winner
  )
    host.run.resumeRunStart(host.state, legalAction);
  if (
    host.state.pendingCorpMulticompile &&
    !host.state.pendingChoice &&
    !host.state.eventModificationWindow &&
    !host.state.winner
  ) {
    if (!host.corp.resumeMulticompileSubtype)
      throw new MissingChoiceResolverError(
        "corp.multicompile_subtype_continuation",
      );
    host.corp.resumeMulticompileSubtype(host.state, legalAction);
  }
  if (
    host.state.pendingSwappedIceRez &&
    !host.state.pendingChoice &&
    !host.state.eventModificationWindow &&
    !host.state.winner
  )
    host.corp.resumeInstalledIceSwapRez?.(host.state, legalAction);
  if (
    host.state.deferredRunnerDamage?.endingSide &&
    !host.state.pendingChoice
  ) {
    if (!host.turn.resumeTurnEndDeferredDamage)
      throw new MissingChoiceResolverError("turn.end.deferred_runner_damage");
    host.turn.resumeTurnEndDeferredDamage(host.state, legalAction);
  }
}

type ChoiceResolution = {
  host: PendingChoiceResolutionHost;
  state: GameState;
  choice: ChoiceRequest;
  legalAction: LegalAction;
  playerAction: PlayerAction;
};
type ChoiceResolver = (resolution: ChoiceResolution) => void;
type ResolveChoice = (
  state: GameState,
  legalAction: LegalAction,
  playerAction: PlayerAction,
) => unknown;

/** The module owning the choice resolves it without host dependencies. */
function direct(resolve: ResolveChoice): ChoiceResolver {
  return ({ state, legalAction, playerAction }) => {
    resolve(state, legalAction, playerAction);
  };
}

/** The owner needs host dependencies. A missing owner fails closed. */
function hosted(
  owner: (host: PendingChoiceResolutionHost) => ResolveChoice | undefined,
): ChoiceResolver {
  return ({ host, state, choice, legalAction, playerAction }) => {
    const resolve = owner(host);
    if (!resolve) throw new MissingChoiceResolverError(choice.source);
    resolve(state, legalAction, playerAction);
  };
}

/** A domain table resolves several kinds and reports whether it owned this one. */
function domain(
  owner: (
    host: PendingChoiceResolutionHost,
  ) => (
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ) => { handled: boolean },
): ChoiceResolver {
  return ({ host, state, choice, legalAction, playerAction }) => {
    if (!owner(host)(state, legalAction, playerAction).handled)
      throw new MissingChoiceResolverError(choice.source);
  };
}

/** Continues the ordered start of turn that this choice suspended. */
function thenResumeStartOfTurn(
  side: "corp" | "runner",
  resolver: ChoiceResolver,
  when: "always" | "without_open_choice" = "always",
): ChoiceResolver {
  return (resolution) => {
    resolver(resolution);
    const { host, state, legalAction } = resolution;
    if (when === "without_open_choice" && state.pendingChoice) return;
    if (side === "corp")
      host.turn.resumeCorpStartOfTurnOrdering(state, legalAction);
    else host.turn.resumeRunnerStartOfTurnOrdering(state, legalAction);
  };
}

const TRACE_CHOICE = hosted((host) => host.trace.resolveTraceChoice);

const resolveUniqueCleanup: ChoiceResolver = ({
  host,
  state,
  legalAction,
  playerAction,
}) => {
  resolveUniqueCheckpoint(
    state,
    legalAction,
    playerAction,
    (side, id, action) => {
      if (side === "runner") trashRunnerInstalledCardToHeap(state, id, action);
      else host.lifecycle.trashCorpInstalledCardToArchives(state, id, action);
    },
    (choice, originAction, trashedIds) => {
      if (choice.source === "corp.archives_root_install_rez") {
        resumeCorpArchivesRootRezAfterUnique(
          state,
          choice,
          originAction,
          trashedIds,
        );
        return;
      }
      state.pendingChoice = {
        ...choice,
        ...(choice.continuation
          ? {
              continuation: {
                ...choice.continuation,
                createdAtStateVersion: state.stateVersion + 1,
              },
            }
          : {}),
      };
    },
  );
};

const resolveMemoryCheckpoint: ChoiceResolver = ({
  host,
  state,
  legalAction,
  playerAction,
}) => {
  host.runner.resolveRunnerMemoryCheckpointChoice(
    state,
    legalAction,
    playerAction,
  );
  if (
    state.runnerTurnFlags?.orderedProgramStartMemoryPending &&
    state.runner.memoryUsed <= runnerMemoryLimit(state)
  ) {
    delete state.runnerTurnFlags.orderedProgramStartMemoryPending;
    host.turn.resumeRunnerStartOfTurnOrdering(state, legalAction);
  }
};

const resolveDamageReplacementWindow: ChoiceResolver = ({
  host,
  legalAction,
  playerAction,
}) => resolveReplacementChoiceAndResume(host, legalAction, playerAction);

const resolveEventModification: ChoiceResolver = ({
  host,
  legalAction,
  playerAction,
}) => resolveEventModificationAndResume(host, legalAction, playerAction);

const resolveDamageReplacement: ChoiceResolver = ({
  host,
  legalAction,
  playerAction,
}) => resolveDamageReplacementAndResume(host, legalAction, playerAction);

const resolveDamageControl: ChoiceResolver = ({
  host,
  state,
  choice,
  legalAction,
  playerAction,
}) => {
  if (
    !resolveDamageControlReaction(
      state,
      legalAction,
      playerAction,
      host.lifecycle.trashCorpInstalledCardToArchives,
      host.lifecycle.resumeDamageControlEncounter,
      host.lifecycle.resumeGoldenMasterAfterDamageControl,
    )
  )
    throw new MissingChoiceResolverError(choice.source);
};

const resolveArchivesRootRez: ChoiceResolver = ({
  host,
  state,
  choice,
  legalAction,
  playerAction,
}) => {
  if (!host.corp.resolveArchivesRootRez?.(state, legalAction, playerAction))
    throw new MissingChoiceResolverError(choice.source);
};

const resolveCreditGainReplacement: ChoiceResolver = ({
  host,
  state,
  legalAction,
  playerAction,
}) => {
  const continuation = state.pendingCorpCreditGainReplacement?.continuation;
  resolveInvestmentFirmCreditGainChoice(state, legalAction, playerAction);
  if (continuation)
    host.replacement.resumeCardCreditGainContinuation(
      state,
      legalAction,
      continuation,
    );
};

const resolveRunnerStartInspectionChoice: ChoiceResolver = ({
  host,
  state,
  legalAction,
  playerAction,
}) => {
  if (resolveRunnerStartInspection(state, legalAction, playerAction))
    host.turn.resumeRunnerStartOfTurnOrdering(state, legalAction);
};

const resolveEndProgramRoll: ChoiceResolver = ({
  host,
  state,
  choice,
  legalAction,
  playerAction,
}) => {
  host.runner.resolveRunnerEndProgramRoll(state, legalAction, playerAction);
  if (!host.turn.resumeRunnerEndTurnAfterDamage)
    throw new MissingChoiceResolverError(choice.source);
  host.turn.resumeRunnerEndTurnAfterDamage(state, legalAction);
};

const resolveRunnerRunStartOrder: ChoiceResolver = ({
  host,
  state,
  legalAction,
  playerAction,
}) => {
  if (
    host.run.resolveRunnerRunStartOrderChoice(state, legalAction, playerAction)
  )
    return;
  const damageSuspended = host.run.applyRunnerTraceCounterRunStartEffects(
    state,
    legalAction,
  );
  finishRunStart(state,damageSuspended,()=>host.run.resumeRunStart(state,legalAction));
};

const resolveTrashInstalledProgram: ChoiceResolver = ({
  host,
  state,
  legalAction,
  playerAction,
}) => {
  host.run.resolveTrashProgramChoice(state, legalAction, playerAction);
  if (
    !state.pendingChoice &&
    !state.eventModificationWindow &&
    state.pendingTraceProgramTrashContinuation
  )
    host.run.resumeTraceProgramTrashContinuation(state, legalAction);
};

const resolveGroupDraw: ChoiceResolver = ({
  host,
  state,
  legalAction,
  playerAction,
}) => {
  const transaction = state.pendingCorpDraw;
  host.hiddenZone.resolveStrategicPlanningGroupDrawChoice(
    state,
    legalAction,
    playerAction,
  );
  if (transaction?.continuation)
    host.replacement.resumeCorpDrawContinuation(
      state,
      legalAction,
      transaction.continuation,
      {
        transactionId: transaction.transactionId,
        drawnCount: transaction.drawnCardIds.length,
      },
    );
};

const HIDDEN_ZONE_ARRANGE = domain(
  (host) => host.hiddenZone.handleHiddenZoneArrangeChoice,
);
const HIDDEN_ZONE_NON_SEARCH = domain(
  (host) => host.hiddenZone.handleHiddenZoneNonSearchChoice,
);
/** Only searches leave closing their choice to the caller. */
const HIDDEN_ZONE_SEARCH: ChoiceResolver = ({
  host,
  state,
  choice,
  legalAction,
  playerAction,
}) => {
  const result = host.hiddenZone.handleHiddenZoneSearchChoice(
    state,
    legalAction,
    playerAction,
  );
  if (!result.handled) throw new MissingChoiceResolverError(choice.source);
  if (result.deletePendingChoice) delete state.pendingChoice;
};
const CORP_ZONE = domain((host) => host.hiddenZone.handleCorpZoneChoice);
const SCORED_AGENDA_SEQUENCE = domain(
  (host) => host.corp.handleCorpInstallRezSequenceChoice,
);
const SCORED_AGENDA_FLOW = domain(
  (host) => host.corp.handleScoredAgendaFlowChoice,
);

/** The interrupted installation decides which owner continues it. */
const PROGRAM_INSTALL_MEMORY_OWNERS: Record<
  RunnerProgramInstallMemoryContinuationKind,
  ChoiceResolver
> = {
  hidden_search: HIDDEN_ZONE_SEARCH,
  nonsearch: hosted(
    (host) => host.hiddenZone.resolveNonSearchProgramInstallMemoryChoice,
  ),
  access: hosted((host) => host.access.resolveAccessProgramInstallMemoryChoice),
};

const resolveProgramInstallMemory: ChoiceResolver = (resolution) => {
  const { source } = resolution.choice;
  const continuation = parseRunnerProgramInstallMemoryContinuation(source);
  if (!continuation) throw new MissingChoiceResolverError(source);
  PROGRAM_INSTALL_MEMORY_OWNERS[continuation.kind](resolution);
};

/**
 * @authority The only routing from a pending choice to its owner. The record is
 * complete by type: a new `ChoiceSourceKind` without an owner does not compile.
 * Owners still validate their own bindings, side and StateVersion.
 */
const CHOICE_RESOLVERS: Record<ChoiceSourceKind, ChoiceResolver> = {
  // Domain tables
  ...choiceEntriesOf(HIDDEN_ZONE_ARRANGE_CHOICES, HIDDEN_ZONE_ARRANGE),
  ...choiceEntriesOf(HIDDEN_ZONE_NON_SEARCH_CHOICES, HIDDEN_ZONE_NON_SEARCH),
  ...choiceEntriesOf(HIDDEN_ZONE_SEARCH_CHOICES, HIDDEN_ZONE_SEARCH),
  ...choiceEntriesOf(CORP_ZONE_CHOICES, CORP_ZONE),
  ...choiceEntriesOf(SCORED_AGENDA_SEQUENCE_CHOICES, SCORED_AGENDA_SEQUENCE),
  ...choiceEntriesOf(SCORED_AGENDA_FLOW_CHOICES, SCORED_AGENDA_FLOW),
  "scored_agenda.runner_bonus_response": SCORED_AGENDA_FLOW,

  // Domain choices that suspend an ordered start of turn
  "runner.installed_resource_trash_for_credits": thenResumeStartOfTurn(
    "runner",
    HIDDEN_ZONE_NON_SEARCH,
    "without_open_choice",
  ),
  "p3_36.show_hq_agendas_for_credits": thenResumeStartOfTurn(
    "corp",
    CORP_ZONE,
    "without_open_choice",
  ),
  "scored_agenda.start_draw_choice": thenResumeStartOfTurn(
    "corp",
    SCORED_AGENDA_FLOW,
    "without_open_choice",
  ),

  // Rules windows
  "setup.mulligan": hosted((host) => host.setup.resolveSetupMulliganChoice),
  discard_phase: hosted((host) => host.setup.resolveDiscardChoice),
  "rules.unique_cleanup": resolveUniqueCleanup,
  "card_implementation.fort_capacity_cleanup": hosted(
    (host) => host.lifecycle.resolveFortCapacityCleanupChoice,
  ),
  "runner.checkpoint_memory_cleanup": resolveMemoryCheckpoint,
  "card_effect.discard_from_grip": direct(resolveCardEffectDiscard),
  "card_effect.matched_runner_hand_discard": direct(resolveMatchedHandDiscard),
  "card_effect.matched_corp_hand_discard": direct(resolveMatchedHandDiscard),
  "card_effect.advancement_run_credits": direct(resolveAdvancementRunCredits),
  "card_effect.bad_publicity_trade": direct(resolveBadPublicityTrade),
  "card_effect.negotiated_exchange.amount": direct(resolveNegotiatedExchange),
  "card_effect.negotiated_exchange.targets": direct(resolveNegotiatedExchange),
  "card_effect.negotiated_exchange.response": direct(resolveNegotiatedExchange),

  // Damage, prevention and replacement
  "v121.replacement.damage": resolveDamageReplacementWindow,
  "v120.event_modification.prevent": resolveEventModification,
  "v120.event_modification.avoid": resolveEventModification,
  "v120.event_modification.interrupt": resolveEventModification,
  "v120.event_modification.increase": resolveEventModification,
  "v120.event_modification.trash_targets": resolveEventModification,
  "v120.event_modification.automatic_tag_avoidance": resolveEventModification,
  damage_replacement: resolveDamageReplacement,
  "damage.first_suffered_draw": hosted(
    (host) => host.hiddenZone.resolveFirstDamageDrawChoice,
  ),
  "hidden_resource.post_meat_damage": hosted(
    (host) => host.run.resolvePostMeatDamageHiddenResourceChoice,
  ),
  "corp.damage_control.prevent_ice_trash": resolveDamageControl,
  "corp.damage_control.remove_publicity": resolveDamageControl,
  "corp.damage_control.choose_virus": direct(resolveDamageControlVirusChoice),
  "corp.runner_bad_publicity_prevention": hosted(
    (host) => host.corp.resolveRunnerBadPublicityResponse,
  ),
  "corp.installed_ice_trash_protection": hosted(
    (host) => host.lifecycle.resolveInstalledIceTrashAttempt,
  ),
  "card_implementation.counter_prevention_replacement": hosted(
    (host) => host.hiddenZone.resolveVirusCounterPreventionChoice,
  ),
  runner_virus_counter_purge_replacement: hosted(
    (host) => host.hiddenZone.resolveVirusCounterPurgePreserveChoice,
  ),
  "investment_firm.credit_gain": resolveCreditGainReplacement,

  // Trace
  trace: TRACE_CHOICE,
  trace_start_boost: TRACE_CHOICE,
  trace_start_reaction: TRACE_CHOICE,
  trace_base_link: TRACE_CHOICE,
  trace_runner_bid_payment: TRACE_CHOICE,
  trace_post_bid_link: TRACE_CHOICE,
  trace_success_cancel: TRACE_CHOICE,
  "card_effect.optional_trace": TRACE_CHOICE,
  "trace_success.hardware_wrecker": hosted(
    (host) => host.run.resolveTraceHardwareWreckerTargetChoice,
  ),
  "encounter.paid_break_countertrace": hosted(
    (host) => host.run.resolvePaidBreakerCountertraceChoice,
  ),

  // Corp start of turn
  "corp_start.order": hosted(
    (host) => host.turn.resolveCorpStartOfTurnOrderChoice,
  ),
  "corp_start.rez": hosted((host) => host.turn.resolveCorpStartOfTurnRezChoice),
  "corp_start.overload_advance": thenResumeStartOfTurn(
    "corp",
    direct(resolveCorpStartOverloadAdvance),
  ),
  "corp_start.subtype_strain_repair": thenResumeStartOfTurn(
    "corp",
    direct(resolveCorpStartSubtypeStrainRepair),
  ),
  "corp.start_ice_convoy": thenResumeStartOfTurn(
    "corp",
    direct(resolveCorpStartIceConvoy),
  ),
  "corp_start.hosted_credit_withdrawal": thenResumeStartOfTurn(
    "corp",
    hosted((host) => host.cardImplementation.resolveHostedCreditWithdrawal),
    "without_open_choice",
  ),
  "corp_start.ice_reserve": thenResumeStartOfTurn(
    "corp",
    hosted((host) => host.hiddenZone.resolveIceReserveLifecycle),
    "without_open_choice",
  ),
  "corp.start_turn_tag_roll": hosted(
    (host) => host.turn.resolveSatelliteMonitorsStartChoice,
  ),

  // Runner start and end of turn
  "runner_start.order": hosted(
    (host) => host.turn.resolveRunnerStartOfTurnOrderChoice,
  ),
  "runner_start.ordered_program_upkeep": thenResumeStartOfTurn(
    "runner",
    direct(resolveOrderedProgramUpkeep),
  ),
  "runner_start.hardware_reserve_roll": thenResumeStartOfTurn(
    "runner",
    direct(resolveRunnerHardwareReserveRoll),
  ),
  "runner_start.territory_upkeep": thenResumeStartOfTurn(
    "runner",
    ({ state, legalAction, playerAction }) =>
      resolveTerritoryUpkeep(
        state,
        legalAction,
        playerAction,
        trashRunnerInstalledCardToHeap,
      ),
  ),
  "runner_start.connection_upkeep": thenResumeStartOfTurn(
    "runner",
    hosted((host) => host.turn.resolveRunnerConnectionUpkeep),
    "without_open_choice",
  ),
  "runner_start.private_inspection_hq_select":
    resolveRunnerStartInspectionChoice,
  "runner_start.private_inspection_view": resolveRunnerStartInspectionChoice,
  "runner_start.private_inspection_stack_view":
    resolveRunnerStartInspectionChoice,
  "runner_start.private_inspection_rd_view": resolveRunnerStartInspectionChoice,
  "runner_start.private_inspection_rd_shuffle":
    resolveRunnerStartInspectionChoice,
  "runner_start.delayed_install": hosted(
    (host) => host.runner.resolveDelayedInstallStartTurnChoice,
  ),
  "runner_start.reserve_trade": hosted(
    (host) => host.hiddenZone.resolveReserveTrade,
  ),
  "runner_start.install_overload": direct(resolveRunnerStartGripOverload),
  "v191.incubator_transform": hosted(
    (host) => host.hiddenZone.resolveIncubatorTransformChoice,
  ),
  "runner_end.rez_temporarily_derezzed_ice": hosted(
    (host) => host.turn.resolveTemporaryNamedIceRez,
  ),
  "runner_end.program_return_roll": resolveEndProgramRoll,

  // Run start
  "corp.start_of_run_redirect": hosted(
    (host) => host.run.resolveStartOfRunFortUtilityChoice,
  ),
  "corp.start_of_run_redirect.herman_reorder": hosted(
    (host) => host.run.resolveStartOfRunFortUtilityChoice,
  ),
  "corp.start_of_run_redirect.runner_spend_cap": hosted(
    (host) => host.run.resolveStartOfRunFortUtilityChoice,
  ),
  "corp.start_of_run_self_ice_move": hosted(
    (host) => host.run.resolveStartOfRunFortUtilityChoice,
  ),
  "corp.run_start_counter_rez": hosted(
    (host) => host.run.resolveCorpRunStartCounterRez,
  ),
  "corp_run_start.marker_order": ({ host, state, legalAction, playerAction }) => {
    const suspended = resolveMarkerOrder(state, legalAction, playerAction);
    finishRunStart(state, suspended, () => host.run.resumeRunStart(state, legalAction));
  },
  "runner.departure_order": ({ state, playerAction }) => resolveDepartureOrder(state, playerAction),
  "runner_run_start.order": resolveRunnerRunStartOrder,
  "runner_run_start.expose_ice": direct(resolveRunnerRunStartExposureChoice),
  "runner_run_start.scored_tag_toll": hosted(
    (host) => host.run.resolveScoredRunStartTagToll,
  ),
  "runner_run.counter_bypass_allocate": hosted(
    (host) => host.run.resolveRunnerRunCounterBypassChoice,
  ),
  "runner_run.counter_bypass_approach": hosted(
    (host) => host.run.resolveRunnerRunCounterBypassChoice,
  ),
  "corp.root_support_install": hosted(
    (host) => host.run.resolveCorpRootSupportChoice,
  ),
  "corp.root_support_rez": hosted(
    (host) => host.run.resolveCorpRootSupportChoice,
  ),

  // Encounter and subroutines
  "ice_encounter.copy_rezzed_strength": direct(resolveEncounterStrengthCopy),
  "ice_encounter.optional_counter_subroutine": direct(
    resolveEncounterAugmentation,
  ),
  "ice_encounter.optional_strength_counter": direct(
    resolveEncounterAugmentation,
  ),
  "printed_subroutine.mode": hosted(
    (host) => host.run.resolvePrintedSubroutineChoice,
  ),
  "printed_subroutine.payment": hosted(
    (host) => host.run.resolvePrintedSubroutineChoice,
  ),
  "printed_subroutine.optional_draw": direct(resolvePrintedDrawChoice),
  "printed_subroutine.same_fort_advance": hosted(
    (host) => host.run.resolvePrintedFortAdvanceChoice,
  ),
  "printed_subroutine.corp_paid_run": hosted(
    (host) => host.run.resolveCorpPaidRunSubroutineChoice,
  ),
  "printed_subroutine.random_fort_or_jack_out": hosted(
    (host) => host.run.resolveCorpPaidRunSubroutineChoice,
  ),
  "subroutine.installed_breaker_strength_counter": direct(
    resolveInstalledBreakerCounterChoice,
  ),
  "subroutine.runner_selected_trash": direct(resolveRunnerSelectedTrashChoice),
  "subroutine.corp_burn_hosted_ice": direct(
    resolveCorpHostedIceTrashSubroutine,
  ),
  "subroutine.first_outermost_rewind": hosted(
    (host) => host.run.resolveSecretSpendCompareChoiceInRunModule,
  ),
  "card_implementation.vacuum_link_rewind": hosted(
    (host) => host.run.resolveSecretSpendCompareChoiceInRunModule,
  ),
  "card_implementation.secret_spend_compare": hosted(
    (host) => host.run.resolveSecretSpendCompareChoiceInRunModule,
  ),
  "card_implementation.classic_deflector": hosted(
    (host) => host.run.resolveClassicDeflectorChoice,
  ),
  "card_implementation.trash_installed_program": resolveTrashInstalledProgram,
  "card_implementation.active_ice_program_trash": hosted(
    (host) => host.run.resolveActiveIceProgramTrashChoiceInRunModule,
  ),
  "p3_56.pass_ice_program_trash": hosted(
    (host) => host.run.resolvePassRezzedIceProgramTrashChoiceInRunModule,
  ),
  "card_implementation.hq_ice_swap": hosted(
    (host) => host.run.resolveHqIceSwapChoice,
  ),
  "rez_interrupt.jack_out": hosted(
    (host) => host.run.resolveRezInterruptJackOutChoice,
  ),
  "v1922.post_break_stealth_loss": hosted(
    (host) => host.run.resolveHammerStealthLossChoice,
  ),
  "broken_ice.virus_counter": hosted(
    (host) => host.run.resolveBrokenIceVirusCounterChoice,
  ),
  "v199.aardvark": hosted((host) => host.run.resolveAardvarkInterceptionChoice),
  "corp.fort_trash_damage": direct(resolveFortTrashDamageChoice),

  // Successful run and access
  "successful_run.hq_operation_review": hosted(
    (host) => host.access.resolveSuccessfulRunHqOperationReview,
  ),
  "successful_run.counter_sabotage_source": hosted(
    (host) => host.access.resolveSuccessfulRunCounterSabotage,
  ),
  "successful_run.counter_sabotage_ice": hosted(
    (host) => host.access.resolveSuccessfulRunCounterSabotage,
  ),
  "successful_run.counter_sabotage_destination": hosted(
    (host) => host.access.resolveSuccessfulRunCounterSabotage,
  ),
  "successful_run.counter_sabotage_fallback": hosted(
    (host) => host.access.resolveSuccessfulRunCounterSabotage,
  ),
  "successful_run.tag_toll": hosted(
    (host) => host.run.resolveSuccessfulRunTagToll,
  ),
  "successful_run.search_stack_hardware": hosted(
    (host) => host.access.resolveRunHardwareSearch,
  ),
  "successful_run.install_stack_hardware": hosted(
    (host) => host.access.resolveRunHardwareSearch,
  ),
  "successful_run.return_spare_part": hosted(
    (host) => host.access.resolveSuccessfulRunSparePart,
  ),
  "successful_run.program_reserve": hosted(
    (host) => host.access.resolveProgramReserve,
  ),
  "successful_run.tags_for_credits": hosted(
    (host) => host.access.resolveSuccessfulRunTagCredits,
  ),
  "successful_run.corp_ice_strain": hosted(
    (host) => host.hiddenZone.resolveCorpSuccessfulRunIceStrain,
  ),
  "successful_run.corp_root_to_hq": hosted(
    (host) => host.hiddenZone.resolveCorpRootToHq,
  ),
  "successful_run.credit_loss_spend": hosted(
    (host) => host.access.resolveSuccessfulRunCreditReplacementChoice,
  ),
  "successful_run.credit_gain_replacement": hosted(
    (host) => host.access.resolveSuccessfulRunCreditReplacementChoice,
  ),
  "successful_run.gypsy_rd_reveal": hosted(
    (host) => host.access.resolveRevealRdUntilAgendaStoreInHqChoice,
  ),
  "p3_54.delayed_success": hosted(
    (host) => host.run.resolveSuccessfulRunInterventionChoiceInRunModule,
  ),
  "classic.indiscriminate_response_team": hosted(
    (host) => host.run.resolveSuccessfulRunInterventionChoiceInRunModule,
  ),
  "pre_access.top_rd_reorder": hosted(
    (host) => host.access.resolvePreAccessTopRdReorderChoice,
  ),
  "pre_access.top_rd_reorder_prefix": hosted(
    (host) => host.access.resolvePreAccessTopRdReorderChoice,
  ),
  "runner.accessed_ice_installation": hosted(
    (host) => host.run.resolveAccessedIceInstallation,
  ),
  "card_implementation.current_access_free_trash": hosted(
    (host) => host.access.resolveMercenaryCurrentAccessTrashChoice,
  ),
  "p3_35.access_payment": hosted(
    (host) =>
      host.cardImplementation.resolveCardImplementationAccessPaymentChoice,
  ),
  "p3_35.access_activation": hosted(
    (host) =>
      host.cardImplementation.resolveCardImplementationAccessPaymentChoice,
  ),
  "rip.access_mark": hosted(
    (host) => host.hiddenZone.resolveRunnerProgramReturnChoice,
  ),
  "murphy.access_mark": hosted(
    (host) => host.hiddenZone.resolveRunnerProgramReturnChoice,
  ),
  "proteus.return_runner_programs": hosted(
    (host) => host.hiddenZone.resolveRunnerProgramReturnChoice,
  ),
  "classic.shock_treatment_programs": hosted(
    (host) => host.hiddenZone.resolveRunnerProgramReturnChoice,
  ),
  "run_end.hack_counter_decay": direct(resolveHackCounterDecayChoice),
  "runner.post_tag_receipt_remove_one": direct(resolveRunTagReceiptRemoval),

  // Expose and private looks
  "scoped_exposure.choose_ice_fort": hosted(
    (host) => host.hiddenZone.resolveExposeInstalledCorpCardsChoice,
  ),
  "scoped_exposure.choose_one_per_fort": hosted(
    (host) => host.hiddenZone.resolveExposeInstalledCorpCardsChoice,
  ),
  "p3_36.expose_installed_card": hosted(
    (host) => host.hiddenZone.resolveExposeInstalledCorpCardsChoice,
  ),
  "p3_36.expose_installed_card_review": hosted(
    (host) => host.hiddenZone.resolveExposeInstalledCorpCardsChoice,
  ),
  "p3_36.expose_installed_cards": hosted(
    (host) => host.hiddenZone.resolveExposeInstalledCorpCardsChoice,
  ),
  "p3_36.expose_installed_cards_fort_select": hosted(
    (host) => host.hiddenZone.resolveExposeInstalledCorpCardsChoice,
  ),
  "p3_36.expose_installed_cards_review": hosted(
    (host) => host.hiddenZone.resolveExposeInstalledCorpCardsChoice,
  ),
  "card_implementation.multi_expose_installed_corp_cards": hosted(
    (host) => host.hiddenZone.resolveMultiExposeInstalledCorpCardsChoice,
  ),
  "corp.expose_prevention": hosted(
    (host) => host.hiddenZone.resolveExposePreventionChoice,
  ),
  "p3_33.private_look": hosted(
    (host) => host.hiddenZone.resolveRunnerPrivateLookChoice,
  ),
  "runner.discard_price_hq_select": direct(resolveDiscardPriceHqInspection),
  "runner.discard_price_hq_view": direct(resolveDiscardPriceHqInspection),

  // Corp cards
  "corp.archives_root_install_rez": resolveArchivesRootRez,
  "corp_hand_archive.access_recovery": hosted(
    (host) => host.hiddenZone.resolveCorpHandArchiveChoice,
  ),
  "corp_hand_archive.rd_reorder_draw": hosted(
    (host) => host.hiddenZone.resolveCorpHandArchiveChoice,
  ),
  "corp_hand_archive.draw_bottom": hosted(
    (host) => host.hiddenZone.resolveCorpHandArchiveChoice,
  ),
  "corp_hand_archive.discard_gain_draw": hosted(
    (host) => host.hiddenZone.resolveCorpHandArchiveChoice,
  ),
  "corp_hand_archive.draw_discard": hosted(
    (host) => host.hiddenZone.resolveCorpHandArchiveChoice,
  ),
  "corp_hand_archive.archives_bottom": hosted(
    (host) => host.hiddenZone.resolveCorpHandArchiveChoice,
  ),
  "corp_hand_archive.hq_before_access": hosted(
    (host) => host.hiddenZone.resolveCorpHandArchiveChoice,
  ),
  "corp.ice_reserve_score": hosted(
    (host) => host.hiddenZone.resolveIceReserveLifecycle,
  ),
  "corp.ice_rez_payment": hosted(
    (host) => host.corp.resolveIceRezPaymentChoice,
  ),
  "corp.rez_ice_subtype": hosted((host) => host.corp.resolveRezSubtypeChoice),
  "corp.archives_ice_host_rez": hosted(
    (host) => host.corp.resolveCorpArchivesIceHostRez,
  ),
  "corp.ice_redistribution": hosted(
    (host) => host.corp.resolveCorpIceRedistribution,
  ),
  "corp.operation_choose_installed_ice_swap_pair": hosted(
    (host) => host.corp.resolveInstalledIceSwapChoice,
  ),
  "corp.operation_optional_swapped_ice_rez": hosted(
    (host) => host.corp.resolveInstalledIceSwapChoice,
  ),
  "corp.paid_same_title_multicompile": hosted(
    (host) => host.corp.resolveMulticompile,
  ),
  "corp.exchange_rezzed_upgrade_from_rd": hosted(
    (host) => host.hiddenZone.resolveUpgradeExchange,
  ),
  "corp.install_hq_upgrades_same_fort": hosted(
    (host) => host.hiddenZone.resolveHqUpgradeInstall,
  ),
  "corp.install_hq_in_sequence": direct(resolveCorpHqInstallSequence),
  "corp.local_install_die_advance": direct(resolveCorpLocalInstallAdvance),
  "corp.program_install_software_marker": direct(
    resolveCorpProgramInstallMarker,
  ),
  "corp.root_departure_discard": direct(resolveCorpRootDepartureDiscard),
  "corp.normal_root_advance_reward": direct(resolveNormalAdvanceReward),
  "corp.maintenance_pair_strain_repair": direct(
    resolveMaintenancePairStrainRepair,
  ),
  "corp.paid_rd_maintenance_search": direct(completePaidRdMaintenanceSearch),
  "corp.selective_virus_counter_removal": direct(resolveSelectiveVirusRemoval),
  "maintenance.corp_completion": direct(resolveCorpMaintenanceReward),
  "corp_installed_economy.credit_choice": hosted(
    (host) => host.hiddenZone.resolveCorpInstalledEconomyCreditChoice,
  ),
  "card_implementation.advancement_placement": hosted(
    (host) => host.hiddenZone.resolveAdvancementPlacementChoice,
  ),
  "p3_34.distribute_advancement": hosted(
    (host) =>
      host.cardImplementation
        .resolveCardImplementationAdvancementDistributionChoice,
  ),
  "p3_34.move_advancement": hosted(
    (host) =>
      host.cardImplementation.resolveCardImplementationMoveAdvancementChoice,
  ),
  "card_implementation.strategic_planning_group_draw": resolveGroupDraw,
  "card_implementation.fort_hq_replacement": hosted(
    (host) => host.hiddenZone.resolveFortHqReplacementChoice,
  ),
  "proteus.pavit_bharat_replacement": hosted(
    (host) => host.hiddenZone.resolveFortHqReplacementChoice,
  ),
  "card_implementation.derez_last_rezzed_black_ice_or_bad_publicity": hosted(
    (host) => host.hiddenZone.resolveSenatorialFieldTripChoice,
  ),
  "card_implementation.derez_rezzed_black_ice": hosted(
    (host) => host.hiddenZone.resolveDerezRezzedBlackIceChoice,
  ),
  "card_implementation.runner_installed_multi_trash": hosted(
    (host) => host.hiddenZone.resolveRunnerInstalledMultiTrashChoice,
  ),
  "operation.runner_stack_recall": direct(resolveRunnerStackRecall),

  // Runner cards
  "runner.deck_host_switch": hosted(
    (host) => host.runner.resolveRunnerDeckHostSwitch,
  ),
  "runner_effect.stack_temporary_connection": hosted(
    (host) => host.runner.resolveRunnerTemporaryConnectionChoice,
  ),
  "runner_effect.uninstall_two_programs_for_stack_install": hosted(
    (host) => host.runner.resolveRunnerUninstallForStackInstall,
  ),
  runner_program_trash_before_install: hosted(
    (host) => host.runner.resolveRunnerProgramTrashBeforeInstallChoice,
  ),
  "runner.program_install_memory": resolveProgramInstallMemory,
  "v1912.delayed_install_memory": hosted(
    (host) => host.runner.resolveDelayedInstallPlacementChoice,
  ),
  "runner.delayed_install_destination": hosted(
    (host) => host.runner.resolveDelayedInstallPlacementChoice,
  ),
  "runner.trashed_program_reserve": direct(resolveTrashedProgramReserveChoice),
  "runner.install_then_central_run": hosted(
    (host) => host.hiddenZone.resolveInstallThenCentralRun,
  ),
  "runner.draw_then_optional_grip_install": hosted(
    (host) => host.hiddenZone.resolveRunnerDrawInstall,
  ),
  "runner.on_play_hardware_reveal": direct(resolveGripHardwareReveal),
  "runner.on_play_free_maintenance": direct(resolveFreeMaintenanceChoice),
  "runner.on_play_remove_tags": direct(resolveOnPlayTagChoice),
  "maintenance.normal_completion_draw": hosted(
    (host) => host.hiddenZone.resolveNormalMaintenanceDrawChoice,
  ),
  "installation.first_reinstallation_draw": hosted(
    (host) => host.hiddenZone.resolveNormalMaintenanceDrawChoice,
  ),
  "maintenance.normal_completion_optional_ice_wear": direct(
    resolveMaintenanceWearChoice,
  ),
  "runner_draw.resource_control_discard": hosted(
    (host) => host.hiddenZone.resolveRunnerDrawSequenceChoice,
  ),
  "runner_draw.draw_tax": hosted(
    (host) => host.hiddenZone.resolveRunnerDrawSequenceChoice,
  ),
  "runner_draw.draw_tax_rez": hosted(
    (host) => host.hiddenZone.resolveRunnerDrawSequenceChoice,
  ),
  "p3_61.crash_draw": hosted(
    (host) => host.hiddenZone.resolveCrashEverettDrawChoice,
  ),
  "runner_license.archives_shuffle": direct(resolveLicenseArchivesShuffle),
  "runner_license.free_hardware": hosted(
    (host) => host.runner.resolveRunnerLicenseHardwareInstallChoice,
  ),
  "runner_license.corp_trash_breakers": direct(resolveRunnerLicenseTrashChoice),
  "card_implementation.pay_rez_cost_trash_rezzed_ice": hosted(
    (host) => host.hiddenZone.resolvePayRezCostToTrashRezzedIceChoice,
  ),
  "card_implementation.corp_choice_rez_or_trash_ice_target": hosted(
    (host) => host.hiddenZone.resolveCorpChoiceRezOrTrashIceTargetChoice,
  ),
  "card_implementation.corp_choice_rez_or_trash_ice_decision": hosted(
    (host) => host.hiddenZone.resolveCorpChoiceRezOrTrashIceDecisionChoice,
  ),
  "card_implementation.trash_unrezzed_ice": hosted(
    (host) => host.hiddenZone.resolveTrashUnrezzedIceChoice,
  ),
  "card_implementation.random_dice_split": hosted(
    (host) => host.hiddenZone.resolveRandomDiceSplitChoice,
  ),
  "card_implementation.runner_installed_connection_trash_bad_publicity": hosted(
    (host) =>
      host.hiddenZone.resolveRunnerInstalledConnectionTrashBadPublicityChoice,
  ),
  "card_implementation.pro018_grip_install_temporary_credits": hosted(
    (host) => host.hiddenZone.resolveGripInstallTemporaryCreditChoice,
  ),
  "card_implementation.pro018_stack_install_run_cleanup": hosted(
    (host) => host.hiddenZone.resolveStackInstallRunCleanupChoice,
  ),
  "card_implementation.paid_source_return_to_grip": hosted(
    (host) => host.hiddenZone.resolvePaidSourceReturnToGripChoice,
  ),
};

function resolvePendingChoiceDomain(
  host: PendingChoiceResolutionHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  const state = host.state;
  const choice = state.pendingChoice;
  if (
    !choice ||
    choice.choiceId !== String(legalAction.payload?.choiceId ?? "")
  )
    throw new Error("Diese Choice ist nicht offen.");
  const kind = choiceSourceKind(choice.source);
  if (!kind) throw new MissingChoiceResolverError(choice.source);
  CHOICE_RESOLVERS[kind]({ host, state, choice, legalAction, playerAction });
}
