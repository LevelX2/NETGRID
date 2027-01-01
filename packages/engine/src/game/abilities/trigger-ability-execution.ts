import { passRestrictedInstallPaidWindow } from "../../mechanics/restricted-install-paid-window";
import { bankResourceSacrificeRemoteRun } from "../run/resource-sacrifice-remote-run";
import { activateRunnerDistinctFortProgramme,forfeitRunnerDistinctFortProgramme } from "../run/runner-distinct-fort-programme";
import { FORFEIT_DISTINCT_FORT_PROGRAMME,RUNNER_DISTINCT_FORT_PROGRAMME } from "../turn/runner-connection-programme";
import { availableRunnerRunStartCredits,runDurationPaymentHost } from "../run/run-duration-payment";
import { payForRdMaintenanceSearch } from "../corp/scored-agenda/paid-rd-maintenance-search";
import { resolveRunnerCyberPsychosisRemoval } from "../turn/runner-cyber-psychosis";
import { resolveMurphyCounterRemoval } from "../../mechanics/murphy-program-markers";
import { quoteCorpProgramInstallMarkerTrash } from "../install/corp-program-install-marker";
import { runnerCorpTrashProhibition } from "../install/runner-corp-trash-prohibition";
import { executeVisibleRezzedIceKeywordChoice } from "../run/visible-rezzed-ice-keyword-choice";
import { executePassedIceSubtypeConversion } from "../run/passed-ice-subtype-conversion";
import { resolveLicenseEncounterBreak } from "../run/runner-license-encounter-break";
import {
  canTrashRdThroughLicense,
  resolveLicensedRdTrash,
} from "../install/runner-rd-trash-license";
import {
  agendaSubtypeLicenseChoice,
  runnerAgendaSubtypeLicense,
} from "../install/runner-agenda-subtype-license";
import { resolveRunnerRunQuotaRemoval } from "../turn/runner-run-quota";
import { resolveHardwareSalvage } from "../turn/runner-discard-hardware-salvage";
import { resolveRunnerCoreDamageRepair } from "../turn/runner-core-damage-repair";
import { openDiscardPriceHqInspection } from "../turn/runner-discard-price-hq-inspection";
import { resolveRunnerDiscardForRootTrash } from "../turn/runner-discard-for-root-trash";
import { returnRunnerInstalledCardToGrip } from "../damage/damage-runtime-context";
import { isConcealedRunnerResource } from "../view/card-view";
import { resolveRipCounterRemoval } from "../../mechanics/encounter-icebreaker-counter";
import { resolveRequiredInstallRunUnavailable } from "../run/required-install-run";
import { executeCorpIceReservePreparation } from "../install/corp-ice-reserve";
import { isInstalledRunnerCard } from "../../mechanics/maintenance-state";
import {
  canUseRunnerStrengthBoost,
  strengthBoostTargetSurvivesCost,
  eligibleStrengthBoostTarget,
  completeRunnerStrengthBoost,
  runnerStrengthBoostForSource,
} from "../run/runner-strength-boost";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import {
  closeRunnerCostPenaltySupportWindowForPayment,
  openRunnerCostPenaltySupportWindow,
} from "../payment/runner-payment-support";
import type { RunFortTriggerExecutionResult } from "./run-fort-trigger-execution";
import { recordFortSequenceResult } from "../run/fort-sequence-result";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import type { RunnerSpecialTriggerExecutionResult } from "./runner-special-trigger-execution";
import type { CounterUtilityTriggerExecutionResult } from "./counter-utility-trigger-execution";
import type { HiddenZoneTriggerExecutionResult } from "./hidden-zone-trigger-execution";
import {
  RESTRICTED_ACTION_GRANT_KEYS,
  currentRestrictedActionGrant,
  restrictedInstallMatches,
  relinquishRestrictedActionGrant,
} from "../state/restricted-action-grants";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { obligationDebtTerms } from "../../mechanics/obligation-debt";

export type TriggerAbilityExecutionHost = {
  state: GameState;
  actions: {
    spendClick: (state: GameState, side: Side) => void;
  };
  cards: {
    definitionFor: (state: GameState, cardId: CardInstanceId) => CardDefinition;
    remainingReplacementLongtailKindForCard: (
      state: GameState,
      cardId: CardInstanceId,
    ) => string | undefined;
    cardImplementationForDefinitionId?: (definitionId: number) => any;
  };
  credits: {
    spend: (state: GameState, side: Side, amount: number) => void;
  };
  runner: {
    openInstalledTrashPreventionWindow: (
      state: GameState,
      legalAction: LegalAction,
      targetCardIds: CardInstanceId[],
      source: string,
    ) => boolean;
    trashInstalledCardToHeap: (
      state: GameState,
      cardId: CardInstanceId,
      legalAction?: LegalAction,
    ) => void;
    ensureTurnFlags: (
      state: GameState,
    ) => NonNullable<GameState["runnerTurnFlags"]>;
  };
  corp: {
    trashInstalledCorpCard?: (
      state: GameState,
      id: CardInstanceId,
      action: LegalAction,
    ) => void;
    activeObligationCount: (state: GameState) => number;
    removeActiveObligation: (state: GameState) => void;
  };
  actionEconomy?: {
    acceptExtraActionOffer: (
      state: GameState,
      legalAction: LegalAction,
    ) => void;
    declineExtraActionOffer: (
      state: GameState,
      legalAction: LegalAction,
    ) => void;
    resolvePdcaCounterAction: (
      state: GameState,
      legalAction: LegalAction,
    ) => void;
    resolveForcedActionNotPossible: (
      state: GameState,
      legalAction: LegalAction,
    ) => void;
  };
  runnerSpecial: {
    handleRunnerSpecialTriggerExecution: (
      legalAction: LegalAction,
    ) => RunnerSpecialTriggerExecutionResult;
  };
  resolveRootSupportAction?: (action: LegalAction) => void;
  runFort: {
    handleRunFortTriggerExecution: (
      legalAction: LegalAction,
    ) => RunFortTriggerExecutionResult;
  };
  counterUtility: {
    handleCounterUtilityTriggerExecution: (
      legalAction: LegalAction,
    ) => CounterUtilityTriggerExecutionResult;
  };
  hiddenZone: {
    handleHiddenZoneTriggerExecution: (
      legalAction: LegalAction,
    ) => HiddenZoneTriggerExecutionResult;
  };
};

export type TriggerAbilityExecutionResult = {
  handled: boolean;
  actionType?: LegalAction["type"];
};

export function handleTriggerAbilityExecution(
  host: TriggerAbilityExecutionHost,
  legalAction: LegalAction,
): TriggerAbilityExecutionResult {
  if (legalAction.type !== "trigger_ability") return { handled: false };

  const { state } = host;
  if (bankResourceSacrificeRemoteRun(state, legalAction)) return handled(legalAction);
  if (legalAction.payload?.runnerAbility === RUNNER_DISTINCT_FORT_PROGRAMME) {
    activateRunnerDistinctFortProgramme(state,legalAction,()=>host.actions.spendClick(state,"runner"),
      amount=>host.credits.spend(state,"runner",amount));
    return handled(legalAction);
  }
  if (legalAction.payload?.runnerAbility === FORFEIT_DISTINCT_FORT_PROGRAMME) {
    forfeitRunnerDistinctFortProgramme(state,legalAction,
      availableRunnerRunStartCredits(runDurationPaymentHost(state)));
    return handled(legalAction);
  }
  if (payForRdMaintenanceSearch(state, legalAction)) return handled(legalAction);
  if (legalAction.payload?.corpRootSupportMode !== undefined) {
    if (!host.resolveRootSupportAction) throw Error("corp_root_support_owner_missing");
    host.resolveRootSupportAction(legalAction);
    return handled(legalAction);
  }
  if (legalAction.payload?.corpAbility === "trash_software_marked_program") {
    const source = legalAction.source;
    const target = legalAction.payload.targetCardId;
    if (legalAction.side !== "corp" || !source || typeof target !== "string")
      throw Error("corp_software_marker_trash_unbound");
    const quote = quoteCorpProgramInstallMarkerTrash(state, source, target);
    if (!quote || runnerCorpTrashProhibition(state, target, "corp") ||
        legalAction.abilityRef?.sourceCardInstanceId !== source ||
        legalAction.abilityRef.sourceAbilityId !== quote.sourceAbilityId ||
        legalAction.payload.targetCardDefinitionId !== quote.targetDefinitionId)
      throw Error("corp_software_marker_trash_target_changed");
    for (let n = 0; n < quote.cost.clicks; n++)
      host.actions.spendClick(state, "corp");
    host.credits.spend(state, "corp", quote.cost.credits);
    const opened = host.runner.openInstalledTrashPreventionWindow(
      state, legalAction, [target], `corp_trash_software_marked_program:${quote.sourceDefinitionId}`,
    );
    if (!opened) host.runner.trashInstalledCardToHeap(state, target, legalAction);
    const trashed = !opened && state.runner.heap.includes(target);
    legalAction.resolvedEffects = [
      ...(legalAction.resolvedEffects ?? []),
      {
        effectId: `corp_software_marker_trash:${target}`,
        kind: "trash_card",
        reason: opened ? "corp_software_marker_trash_offered" : "corp_software_marker_trash_resolved",
        side: "corp",
        visibility: "public",
        sourceDefinitionId: quote.sourceDefinitionId,
        sourceTitle: host.cards.definitionFor(state, source).title,
        targetCardDefinitionId: quote.targetDefinitionId,
        cardDefinitionId: quote.targetDefinitionId,
        cardTitle: host.cards.definitionFor(state, target).title,
        paidCredits: quote.cost.credits,
        amount: quote.cost.clicks,
        cardsTrashed: trashed ? 1 : 0,
      },
    ];
    return handled(legalAction);
  }
  if (
    legalAction.payload?.runnerUtilityAbility ===
    "convert_just_passed_ice_subtype"
  ) {
    executePassedIceSubtypeConversion(
      state,
      legalAction,
      host.runner.trashInstalledCardToHeap,
    );
    return handled(legalAction);
  }
  if (legalAction.payload?.runnerDiscardHardwareSalvage === true) {
    resolveHardwareSalvage(state, legalAction, host.actions.spendClick);
    return handled(legalAction);
  }
  if (legalAction.payload?.runnerDiscardPriceInspection === true) {
    openDiscardPriceHqInspection(state, legalAction, host.actions.spendClick);
    return handled(legalAction);
  }
  if (
    legalAction.payload?.runnerDiscardForRootTrash === true ||
    legalAction.payload?.runnerDiscardForBlackIce === true
  ) {
    if (!host.corp.trashInstalledCorpCard)
      throw Error("runner_root_trash_owner_missing");
    resolveRunnerDiscardForRootTrash(
      state,
      legalAction,
      host.actions.spendClick,
      host.corp.trashInstalledCorpCard,
    );
    return handled(legalAction);
  }
  if (legalAction.payload?.requiredInstallRun === "unavailable") {
    resolveRequiredInstallRunUnavailable(state, legalAction);
    return handled(legalAction);
  }
  if (legalAction.payload?.corpIceReserveAction === "prepare") {
    executeCorpIceReservePreparation(
      state,
      legalAction,
      host.actions.spendClick,
    );
    return handled(legalAction);
  }
  const runnerCreditCost = legalAction.costs[0]?.credits ?? 0;
  if (legalAction.side === "runner" && runnerCreditCost > 0) {
    if (
      openRunnerCostPenaltySupportWindow(state, legalAction, {
        amount: runnerCreditCost,
        availableWithoutSupport: state.runner.credits,
        context: "runner_pool",
      })
    )
      return handled(legalAction);
    closeRunnerCostPenaltySupportWindowForPayment(
      state,
      legalAction,
      runnerCreditCost,
    );
  }
  if (legalAction.payload?.runnerAbility === "remove_runner_cyber_psychosis") {
    resolveRunnerCyberPsychosisRemoval(state, legalAction, () => host.actions.spendClick(state, "runner"),
      (target) => host.runner.trashInstalledCardToHeap(state, target, legalAction));
    return handled(legalAction);
  }
  if (legalAction.payload?.runnerAbility === "remove_runner_run_quota") {
    resolveRunnerRunQuotaRemoval(
      state,
      legalAction,
      () => host.actions.spendClick(state, "runner"),
      (target) =>
        host.runner.trashInstalledCardToHeap(state, target, legalAction),
    );
    return handled(legalAction);
  }
  if (legalAction.payload?.runnerCoreDamageRepair === true) {
    resolveRunnerCoreDamageRepair(
      state,
      legalAction,
      host.actions.spendClick,
      host.credits.spend,
    );
    return handled(legalAction);
  }
  if (legalAction.payload?.runnerAbility === "remove_program_murphy_counter") {
    resolveMurphyCounterRemoval(
      state, legalAction,
      () => host.actions.spendClick(state, "runner"),
      (amount) => host.credits.spend(state, "runner", amount),
    );
    return handled(legalAction);
  }
  if (legalAction.payload?.runnerAbility === "remove_icebreaker_rip_counter") {
    resolveRipCounterRemoval(
      state,
      legalAction,
      () => host.actions.spendClick(state, "runner"),
      (amount) => host.credits.spend(state, "runner", amount),
    );
    return handled(legalAction);
  }
  if (passRestrictedInstallPaidWindow(state,legalAction)) return handled(legalAction);
  if (
    legalAction.payload?.actionEconomyAbility === "accept_extra_action_offer"
  ) {
    if (!host.actionEconomy) throw new Error("Action-Economy-Host fehlt.");
    host.actionEconomy.acceptExtraActionOffer(state, legalAction);
    return handled(legalAction);
  }
  if (
    legalAction.payload?.actionEconomyAbility === "decline_extra_action_offer"
  ) {
    if (!host.actionEconomy) throw new Error("Action-Economy-Host fehlt.");
    host.actionEconomy.declineExtraActionOffer(state, legalAction);
    return handled(legalAction);
  }
  if (
    legalAction.payload?.actionEconomyAbility ===
    "decline_edgerunner_temps_install_actions"
  ) {
    if (legalAction.side !== "corp")
      throw new Error(
        "Nur die Korp darf Edgerunner-Installationsaktionen überspringen.",
      );
    if (state.phase !== "corp_action_phase" || state.activeSide !== "corp")
      throw new Error(
        "Edgerunner-Installationsaktionen können nur im Corp-Aktionsfenster übersprungen werden.",
      );
    const key = RESTRICTED_ACTION_GRANT_KEYS.edgerunnerTempsInstall;
    const grant = currentRestrictedActionGrant(state, "corp", key);
    if (!grant || !restrictedInstallMatches(grant, legalAction.payload))
      throw Error("restricted_action_grant_stop_offer_changed");
    const remaining = relinquishRestrictedActionGrant(
      state,
      "corp",
      key,
    ).remainingActions;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      edgerunnerTempsInstallActionsSkipped: remaining,
      edgerunnerTempsInstallActionsRemaining: 0,
      corpClicksAfter: state.corp.clicks,
    };
    return handled(legalAction);
  }
  if (
    legalAction.payload?.actionEconomyAbility === "pdca_counter_gain_action"
  ) {
    if (!host.actionEconomy) throw new Error("Action-Economy-Host fehlt.");
    host.actionEconomy.resolvePdcaCounterAction(state, legalAction);
    return handled(legalAction);
  }
  if (
    legalAction.payload?.actionEconomyAbility === "forced_action_not_possible"
  ) {
    if (!host.actionEconomy) throw new Error("Action-Economy-Host fehlt.");
    host.actionEconomy.resolveForcedActionNotPossible(state, legalAction);
    return handled(legalAction);
  }
  if (
    host.runnerSpecial.handleRunnerSpecialTriggerExecution(legalAction).handled
  )
    return handled(legalAction);
  if (
    legalAction.payload?.corpAbility ===
    "trash_installed_runner_resource_source"
  ) {
    if (legalAction.side !== "corp")
      throw new Error("Nur die Korp darf diese Runner-Resource trashen.");
    const sourceCardId = String(
      legalAction.payload?.cardId ?? "",
    ) as CardInstanceId;
    if (
      !state.runner.rig.resources.includes(sourceCardId) ||
      state.cardInstances[sourceCardId]?.controller !== "runner" ||
      isConcealedRunnerResource(state, sourceCardId)
    )
      throw new Error("Die Runner-Resource ist nicht installiert.");
    const definition = host.cards.definitionFor(state, sourceCardId);
    if (definition.type !== "resource")
      throw new Error("Die Corp-Trash-Ability passt nicht zu diesem Ziel.");
    const corpTrashAbility = host.cards.cardImplementationForDefinitionId?.(
      definition.id,
    )?.corpTrashInstalledRunnerSource;
    if (
      !corpTrashAbility ||
      corpTrashAbility.kind !== legalAction.payload?.abilityKind ||
      corpTrashAbility.timing !== "corp_main" ||
      corpTrashAbility.target !== "source"
    )
      throw new Error(
        "Die Runner-Resource deklariert keine Corp-Trash-Ability.",
      );
    if (typeof corpTrashAbility.trashCannotBePrevented !== "boolean")
      throw Error("corp_trash_source_prevention_contract_missing");
    if (corpGeneralCreditAvailability(state) < corpTrashAbility.cost.credits)
      throw new Error(
        "Resource-Trash benötigt ausreichend nicht zweckgebundene Credits.",
      );
    host.actions.spendClick(state, "corp");
    host.credits.spend(state, "corp", corpTrashAbility.cost.credits);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      sourceDefinitionId: definition.id,
      trashCostPaid: corpTrashAbility.cost.credits,
      trashCannotBePrevented: corpTrashAbility.trashCannotBePrevented,
      corpCreditsAfter: state.corp.credits,
    };
    if (corpTrashAbility.kind === "corp_return_installed_runner_resource") {
      returnRunnerInstalledCardToGrip(state, sourceCardId);
      legalAction.payload.corpReturnedRunnerResourceDefinitionId =
        definition.id;
      return handled(legalAction);
    }
    if (
      !corpTrashAbility.trashCannotBePrevented &&
      host.runner.openInstalledTrashPreventionWindow(
        state,
        legalAction,
        [sourceCardId],
        `corp_trash_runner_source:${definition.id}`,
      )
    )
      return handled(legalAction);
    host.runner.trashInstalledCardToHeap(state, sourceCardId, legalAction);
    legalAction.payload.trashedCardDefinitionId = definition.id;
    return handled(legalAction);
  }
  if (
    host.counterUtility.handleCounterUtilityTriggerExecution(legalAction)
      .handled
  )
    return handled(legalAction);
  if (host.runFort.handleRunFortTriggerExecution(legalAction).handled)
    return handled(legalAction);
  if (host.hiddenZone.handleHiddenZoneTriggerExecution(legalAction).handled)
    return handled(legalAction);
  if (
    legalAction.payload?.runnerAbility === "decline_successful_run_extra_run"
  ) {
    if (legalAction.side !== "runner")
      throw new Error("Nur der Runner darf den Bodyweight-Bonus-Run ablehnen.");
    if (state.phase !== "runner_action_phase" || state.activeSide !== "runner")
      throw new Error(
        "Der Bodyweight-Bonus-Run kann nur im unmittelbaren Runner-Fenster abgelehnt werden.",
      );
    const flags = host.runner.ensureTurnFlags(state);
    if (flags.successfulRunExtraRunPending !== true)
      throw new Error("Es ist kein Bodyweight-Bonus-Run offen.");
    const sourceCardId = String(
      legalAction.payload?.cardId ?? legalAction.source ?? "",
    ) as CardInstanceId;
    if (!sourceCardId || !state.runner.rig.hardware.includes(sourceCardId))
      throw new Error("Bodyweight Data Crèche ist nicht installiert.");
    const sourceDefinitionId = host.cards.definitionFor(state, sourceCardId).id;
    const implementation =
      host.cards.cardImplementationForDefinitionId?.(sourceDefinitionId);
    if (
      !implementation?.successfulRunFollowups?.some(
        (followup: { kind?: string }) =>
          followup.kind === "optional_make_run_after_successful_run",
      ) ||
      legalAction.payload?.sourceDefinitionId !== sourceDefinitionId
    )
      throw new Error("Die Quelle des Bodyweight-Fensters ist ungültig.");
    flags.successfulRunExtraRunPending = false;
    delete flags.runEndBonusRun;
    flags.bonusRunPending = false;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      successfulRunExtraRunDecision: "decline",
      successfulRunExtraRunPending: false,
      successfulRunExtraRunUsedThisTurn:
        flags.successfulRunExtraRunUsedThisTurn === true,
    };
    return handled(legalAction);
  }
  if (legalAction.payload?.runnerAbility === "decline_optional_bonus_run") {
    if (legalAction.side !== "runner")
      throw new Error("Nur der Runner darf den optionalen Bonus-Run ablehnen.");
    if (state.phase !== "runner_action_phase" || state.activeSide !== "runner")
      throw new Error(
        "Der optionale Bonus-Run kann nur im unmittelbaren Runner-Fenster abgelehnt werden.",
      );
    const flags = host.runner.ensureTurnFlags(state);
    if (
      flags.bonusRunPending !== true ||
      flags.successfulRunExtraRunPending === true ||
      flags.pendingSequences?.some(
        (sequence) =>
          sequence.kind === "multi_server_success_sequence" &&
          sequence.pendingServerIds.length > 0,
      )
    )
      throw new Error("Es ist kein optionaler Bonus-Run offen.");
    flags.bonusRunPending = false;
    delete flags.maintenanceBonusRunSource;
    delete flags.runEndBonusRun;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      optionalBonusRunDecision: "decline",
      optionalBonusRunPending: false,
    };
    return handled(legalAction);
  }
  if (
    legalAction.payload?.runnerAbility ===
    "multi_server_success_sequence_failed"
  ) {
    if (legalAction.side !== "runner")
      throw new Error(
        "Nur der Runner darf die offene Run-Sequenz abschliessen.",
      );
    if (state.phase !== "runner_action_phase" || state.activeSide !== "runner")
      throw new Error(
        "Die offene Run-Sequenz kann nur im Runner-Aktionsfenster scheitern.",
      );
    const flags = host.runner.ensureTurnFlags(state);
    const pendingSequence = flags.pendingSequences?.find(
      (sequence) =>
        sequence.kind === "multi_server_success_sequence" &&
        sequence.pendingServerIds.length > 0,
    );
    if (!pendingSequence)
      throw new Error("Es ist keine passende Run-Sequenz offen.");
    recordFortSequenceResult(state, {
      sourceDefinitionId: pendingSequence.sourceDefinitionId,
      attemptedServerId: pendingSequence.pendingServerIds[0]!,
      stage: "unavailable",
      actionDebtAdded: 1,
    });
    const remainingSequences = (flags.pendingSequences ?? []).filter(
      (sequence) => sequence !== pendingSequence,
    );
    if (remainingSequences.length > 0)
      flags.pendingSequences = remainingSequences;
    else delete flags.pendingSequences;
    flags.forgoNextActionsPending =
      Math.max(0, Math.floor(flags.forgoNextActionsPending ?? 0)) + 1;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      multiServerSuccessSequenceFailed: true,
      actionDebtAdded: 1,
      forgoNextActionsPending: flags.forgoNextActionsPending,
    };
    return handled(legalAction);
  }
  if (legalAction.payload?.runnerAbility === "license_break_encounter") {
    resolveLicenseEncounterBreak(state, legalAction);
    return handled(legalAction);
  }
  if (legalAction.payload?.runnerAbility === "license_trash_rd_top") {
    if (
      legalAction.side !== "runner" ||
      !canTrashRdThroughLicense(state, legalAction.source)
    )
      throw Error("licensed_rd_trash_action_unbound");
    host.actions.spendClick(state, "runner");
    resolveLicensedRdTrash(state, legalAction);
    return handled(legalAction);
  }
  if (legalAction.payload?.runnerAbility === "change_license_agenda_subtype") {
    const id = legalAction.source;
    const instance = state.cardInstances[id];
    const rule = instance && runnerAgendaSubtypeLicense(instance.definitionId);
    const subtype =
      instance &&
      agendaSubtypeLicenseChoice(
        instance.definitionId,
        legalAction.payload.selectedSubtype,
      );
    if (
      legalAction.side !== "runner" ||
      state.activeSide !== "runner" ||
      state.timingPoint !== "runner_action.main" ||
      !instance?.faceup ||
      instance.maintenance ||
      instance.controller !== "runner" ||
      !state.runner.rig.resources.includes(id) ||
      !rule ||
      !subtype ||
      state.runner.clicks < rule.retargetClicks ||
      state.runner.credits < rule.retargetCredits
    )
      throw Error("agenda_subtype_license_retarget_unbound");
    for (let i = 0; i < rule.retargetClicks; i++)
      host.actions.spendClick(state, "runner");
    host.credits.spend(state, "runner", rule.retargetCredits);
    instance.selectedSubtype = subtype;
    legalAction.payload = {
      ...legalAction.payload,
      licenseAgendaSubtype: subtype,
      licenseAgendaSubtypeSourceDefinitionId: instance.definitionId,
      licenseAgendaSubtypeStage: "retargeted",
    };
    return handled(legalAction);
  }
  if (legalAction.payload?.runnerAbility === "change_icebreaker_subtype") {
    if (legalAction.side !== "runner")
      throw new Error("Nur der Runner darf den Icebreaker-Typ ändern.");
    const sourceCardId = String(
      legalAction.payload?.cardId ?? "",
    ) as CardInstanceId;
    if (!state.runner.rig.programs.includes(sourceCardId))
      throw new Error("Der Icebreaker ist nicht installiert.");
    const definition = host.cards.definitionFor(state, sourceCardId);
    const change = host.cards.cardImplementationForDefinitionId?.(
      definition.id,
    )?.icebreakerSubtypeChange;
    if (change?.timing === "runner_main_or_encounter") {
      executeVisibleRezzedIceKeywordChoice(state, legalAction);
      return handled(legalAction);
    }
    const selectedSubtype = String(legalAction.payload?.selectedSubtype ?? "");
    if (!change || !change.choices.includes(selectedSubtype))
      throw new Error("Der gewählte Icebreaker-Typ ist nicht gültig.");
    if (
      change.timing === "runner_main" &&
      (state.phase !== "runner_action_phase" || state.activeSide !== "runner")
    )
      throw new Error(
        "Der Icebreaker-Typ kann nur im Runner-Zug geändert werden.",
      );
    if (
      change.timing === "during_run" &&
      (!state.run ||
        state.run.phase !== "encounter_ice" ||
        state.activeSide !== "runner")
    )
      throw new Error(
        "Der Icebreaker-Typ kann nur im Encounter geändert werden.",
      );
    if (
      change.limit === "once_until_selected" &&
      state.cardInstances[sourceCardId]?.selectedSubtype
    )
      throw new Error("Der Icebreaker-Typ wurde bereits gewählt.");
    if (change.cost.clicks > 0) host.actions.spendClick(state, "runner");
    if (change.cost.credits > 0)
      host.credits.spend(state, "runner", change.cost.credits);
    state.cardInstances[sourceCardId] = {
      ...state.cardInstances[sourceCardId]!,
      selectedSubtype,
    };
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      selectedSubtype,
      runnerCreditsAfter: state.runner.credits,
    };
    return handled(legalAction);
  }
  if (legalAction.payload?.runnerAbility === "boost_icebreaker_for_run") {
    const sourceCardId = String(legalAction.payload.cardId) as CardInstanceId;
    const targetCardId = String(
      legalAction.payload.targetCardId,
    ) as CardInstanceId;
    const boost = runnerStrengthBoostForSource(state, sourceCardId);
    const mode = legalAction.payload.strengthBoostMode;
    if (
      legalAction.side !== "runner" ||
      !boost ||
      !canUseRunnerStrengthBoost(state, sourceCardId, boost) ||
      !eligibleStrengthBoostTarget(state, targetCardId) ||
      !strengthBoostTargetSurvivesCost(
        state,
        targetCardId,
        sourceCardId,
        boost,
      ) ||
      (mode !== "safe" && mode !== "die") ||
      (mode === "die" && !boost.dieAlternative) ||
      legalAction.payload.strengthBoostDuration !== boost.duration
    )
      throw Error("runner_strength_boost_binding_invalid");
    if (boost.cost.tap) state.cardInstances[sourceCardId]!.tapped = true;
    if (boost.cost.trashSelf) {
      const sourceDefinitionId = host.cards.definitionFor(
        state,
        sourceCardId,
      ).id;
      if (
        host.runner.openInstalledTrashPreventionWindow(
          state,
          legalAction,
          [sourceCardId],
          `runner_ability_cost:${sourceDefinitionId}`,
        )
      ) {
        state.pendingPreventableTrashCostContinuation = {
          kind: "runner_run_strength_boost",
          sourceCardId,
          sourceDefinitionId,
          targetCardId,
          runId: state.run!.runId,
          amount: boost.amount,
          duration: boost.duration,
          mode,
          ...(boost.dieAlternative
            ? { dieAlternative: { ...boost.dieAlternative } }
            : {}),
        };
        legalAction.payload = {
          ...legalAction.payload,
          trashCostPreventionWindowOpened: true,
        };
        return handled(legalAction);
      }
      host.runner.trashInstalledCardToHeap(state, sourceCardId, legalAction);
    }
    completeRunnerStrengthBoost(
      state,
      legalAction,
      sourceCardId,
      targetCardId,
      boost,
      mode,
    );
    return handled(legalAction);
  }
  if (
    legalAction.payload?.v1920RunnerRunLockAbility === "pay_to_remove_run_lock"
  ) {
    if (legalAction.side !== "runner")
      throw new Error("Nur der Runner darf die Run-Sperre entfernen.");
    host.actions.spendClick(state, "runner");
    const cost = Number(legalAction.payload?.runnerRunLockCreditCost ?? 0);
    const pendingCost = Math.max(
      0,
      Math.floor(state.runnerTurnFlags?.runnerRunLockCreditCost ?? 0),
    );
    if (!Number.isInteger(cost) || cost <= 0 || cost !== pendingCost)
      throw new Error("Die Run-Sperre verlangt den aktuellen Betrag.");
    host.credits.spend(state, "runner", cost);
    host.runner.ensureTurnFlags(state).runnerRunLockCreditCost = 0;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      runnerRunLockCleared: true,
      runnerCreditsAfter: state.runner.credits,
    };
    return handled(legalAction);
  }
  if (legalAction.payload?.obligationDebtAbility === "remove_obligation") {
    if (legalAction.side !== "corp")
      throw new Error("Nur die Korp darf eine Verpflichtung ablösen.");
    const obligationsBefore = host.corp.activeObligationCount(state);
    if (obligationsBefore <= 0)
      throw new Error("Es gibt keine aktive Verpflichtung.");
    const terms = obligationDebtTerms();
    const creditCost = Number(
      legalAction.payload?.obligationDebtCreditCost ?? 0,
    );
    if (creditCost !== terms.removeDebtCost)
      throw new Error("Die Ablösekosten der Verpflichtung sind veraltet.");
    const scorePoints = Number(
      legalAction.payload?.obligationDebtScoreAgendaPoints ?? 0,
    );
    if (scorePoints !== terms.agendaPointsOnRemove)
      throw new Error("Die Agenda-Punkte der Verpflichtung sind veraltet.");
    if (corpGeneralCreditAvailability(state) < creditCost)
      throw new Error(
        `Die Verpflichtung benötigt ${creditCost} nicht zweckgebundene Credits.`,
      );
    host.actions.spendClick(state, "corp");
    host.credits.spend(state, "corp", creditCost);
    host.corp.removeActiveObligation(state);
    state.corpBonusAgendaPoints =
      Math.max(0, Math.floor(state.corpBonusAgendaPoints ?? 0)) + scorePoints;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      obligationDebtCountBefore: obligationsBefore,
      obligationDebtCountAfter: host.corp.activeObligationCount(state),
      obligationDebtActive: host.corp.activeObligationCount(state) > 0,
      obligationDebtPaymentPaid: creditCost,
      gainedAgendaPoints: scorePoints,
      corpBonusAgendaPointsAfter: state.corpBonusAgendaPoints,
      corpCreditsAfter: state.corp.credits,
    };
    return handled(legalAction);
  }
  throw new Error(
    "Generische Abilities sind vorbereitet, aber in V0.93 nicht sichtbar freigeschaltet.",
  );
}

export function resumePreventableTrashCostContinuation(
  state: GameState,
  legalAction: LegalAction,
): void {
  const continuation = state.pendingPreventableTrashCostContinuation;
  if (!continuation) return;
  delete state.pendingPreventableTrashCostContinuation;
  if (isInstalledRunnerCard(state, continuation.sourceCardId)) {
    legalAction.payload = {
      ...legalAction.payload,
      trashCostPrevented: true,
      effectResolved: false,
    };
    return;
  }
  if (
    !state.run ||
    state.run.runId !== continuation.runId ||
    state.run.phase !== "encounter_ice" ||
    !eligibleStrengthBoostTarget(state, continuation.targetCardId)
  )
    throw Error("runner_strength_boost_continuation_target_invalid");
  const rule = cardImplementationForDefinitionId(
    continuation.sourceDefinitionId,
  )?.runnerRunStrengthBoost;
  if (
    !rule ||
    rule.cost.trashSelf !== true ||
    rule.amount !== continuation.amount ||
    rule.duration !== continuation.duration ||
    JSON.stringify(rule.dieAlternative) !==
      JSON.stringify(continuation.dieAlternative)
  )
    throw Error("runner_strength_boost_continuation_rule_changed");
  completeRunnerStrengthBoost(
    state,
    legalAction,
    continuation.sourceCardId,
    continuation.targetCardId,
    rule,
    continuation.mode,
  );
  legalAction.payload = {
    ...legalAction.payload,
    trashCostPaid: true,
    effectResolved: true,
  };
}

function handled(legalAction: LegalAction): TriggerAbilityExecutionResult {
  return { handled: true, actionType: legalAction.type };
}
