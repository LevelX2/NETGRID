import type {
  MultiServerSuccessSequenceState,
  RunnerDelayedEffectInstance,
} from "@netgrid/shared";
import type { CardEffectFamilyInput } from "./family-runtime";

export function executeRunSequenceEffect(
  input: CardEffectFamilyInput,
): boolean {
  const { state, context, effect, publicPayload, runtime } = input;
  const {
    assertPositiveIntegerAmount,
    assertPublicVisibility,
    mergePublicPayload,
    dataFortServerIds,
  } = runtime;

  switch (effect.kind) {
    case "install_corp_root_from_faceup_archives": {
      if (
        effect.installPayment !== "normal" ||
        effect.optionalRez !== "normal" ||
        effect.allowedTypes.join(",") !== "asset,upgrade" ||
        effect.visibility !== "private_to_side" ||
        !context.installCorpRootFromFaceupArchives
      )
        throw new Error(
          "ARCHIVES_INSTALL_EFFECT: Der normale Installationsvertrag fehlt.",
        );
      const result = context.installCorpRootFromFaceupArchives();
      mergePublicPayload(publicPayload, result.publicPayload);
      return true;
    }
    case "start_runner_hardware_install_bundle": {
      assertPublicVisibility(effect.kind, effect.visibility);
      if (!context.startRunnerHardwareInstallBundle)
        throw Error("RUNNER_HARDWARE_INSTALL_BUNDLE_CONTEXT_MISSING");
      context.startRunnerHardwareInstallBundle(
        effect.limit,
        effect.singleInstallDiscount,
      );
      return true;
    }
    case "start_runner_program_install_action_bundle": {
      assertPublicVisibility(
        "start_runner_program_install_action_bundle",
        effect.visibility,
      );
      if (
        !(
          (effect.actionCount === 5 && effect.temporaryCredit === 1) ||
          (effect.actionCount === 3 && effect.temporaryCredit === 0)
        ) ||
        effect.allowedActionKind !== "install_program" ||
        effect.mayStopEarly !== true
      )
        throw new Error(
          "start_runner_program_install_action_bundle requires a valid consecutive program-install profile.",
        );
      if (!context.startRunnerProgramInstallActionBundle)
        throw new Error(
          "start_runner_program_install_action_bundle requires a restricted-action context.",
        );
      const result = context.startRunnerProgramInstallActionBundle(
        effect.actionCount,
        effect.temporaryCredit,
      );
      mergePublicPayload(publicPayload, result.publicPayload);
      return true;
    }
    case "make_run": {
      assertPublicVisibility("make_run", effect.visibility);
      if (!context.startRun)
        throw new Error(
          "make_run effect requires a startRun execution context.",
        );
      const serverId =
        effect.target.kind === "central_server"
          ? effect.target.server
          : context.chosenRunServerId?.();
      if (!serverId)
        throw new Error("make_run effect requires a chosen run server.");
      if (
        effect.target.kind === "chosen_server" &&
        effect.target.remoteOnly &&
        !state.corp.servers.some(
          (s) => s.id === serverId && s.kind === "remote",
        )
      )
        throw Error("make_run_remote_target_required");
      if (
        "allowedServers" in effect.target &&
        effect.target.allowedServers &&
        !effect.target.allowedServers.some((id) => id === serverId)
      )
        throw new Error("make_run target is outside its allowed servers.");
      if (
        effect.encounterIceStrengthDelta !== undefined &&
        (!Number.isSafeInteger(effect.encounterIceStrengthDelta) ||
          effect.encounterIceStrengthDelta === 0)
      )
        throw new Error(
          "make_run encounter strength delta must be a nonzero safe integer.",
        );
      if (
        effect.successfulRunRdTopReorderCount !== undefined &&
        (!Number.isSafeInteger(effect.successfulRunRdTopReorderCount) ||
          effect.successfulRunRdTopReorderCount < 1)
      )
        throw new Error("RUN_RD_REORDER_COUNT_INVALID");
      if (
        effect.successfulRunBeforeAccessCreditGain !== undefined &&
        (!Number.isSafeInteger(effect.successfulRunBeforeAccessCreditGain) ||
          effect.successfulRunBeforeAccessCreditGain < 0)
      )
        throw Error("RUN_BEFORE_ACCESS_CREDIT_AMOUNT_INVALID");
      if (
        effect.cyberpunkBreach &&
        (effect.target.kind !== "central_server" ||
          (serverId !== "hq" && serverId !== "rd") ||
          effect.accessServerOverride !== undefined ||
          effect.freeTrashAccessZones !== undefined ||
          effect.cyberpunkBreach.accessSubtype !==
            (serverId === "hq" ? "cop" : "tech"))
      )
        throw Error("cyberpunk_breach_contract_invalid");
      const chosenBaseStrengthSubtype =
        effect.setEncounterIceBaseStrengthToZeroForChosenSubtype
          ? context.chosenRunIceStrengthSubtype?.()
          : undefined;
      if (
        effect.setEncounterIceBaseStrengthToZeroForChosenSubtype &&
        (effect.encounterIceStrengthDelta !== undefined ||
          (chosenBaseStrengthSubtype !== "code_gate" &&
            chosenBaseStrengthSubtype !== "wall"))
      )
        throw Error("run_ice_base_strength_subtype_unbound");
      const repayment = effect.runnerCreditRepaymentAtRunEnd;
      if (
        repayment &&
        (!Number.isSafeInteger(repayment.credits) ||
          repayment.credits <= 0 ||
          !Number.isSafeInteger(repayment.unpreventableMeatDamage) ||
          repayment.unpreventableMeatDamage < 0)
      )
        throw Error("run_credit_repayment_contract_invalid");
      const runResult = context.startRun(serverId, {
        ...(repayment ? { runnerCreditRepaymentAtRunEnd: repayment } : {}),
        ...(effect.ignoreApSubroutinesAndNetCoreDamage
          ? { ignoreApSubroutinesAndNetCoreDamage: true as const }
          : {}),
        ...(effect.cyberpunkBreach
          ? { cyberpunkBreach: effect.cyberpunkBreach }
          : {}),
        ...(effect.successfulRunBeforeAccessCreditGain !== undefined
          ? {
              successfulRunBeforeAccessCreditGain:
                effect.successfulRunBeforeAccessCreditGain,
            }
          : {}),
        ...(effect.successfulRunHardwareInstallMaxCost !== undefined
          ? {
              successfulRunHardwareInstallMaxCost:
                effect.successfulRunHardwareInstallMaxCost,
            }
          : {}),
        ...(effect.lockSparePartOnRun
          ? { lockSparePartOnRun: true as const }
          : {}),
        ...(effect.successfulRunReturnSparePart !== undefined
          ? {
              successfulRunReturnSparePart: effect.successfulRunReturnSparePart,
            }
          : {}),

        ...(effect.successfulRunRdTopReorderCount !== undefined
          ? {
              successfulRunRdTopReorderCount:
                effect.successfulRunRdTopReorderCount,
            }
          : {}),
        ...(effect.successfulRunAllowedServers
          ? { successfulRunAllowedServers: effect.successfulRunAllowedServers }
          : {}),
        ...(chosenBaseStrengthSubtype
          ? { encounterIceBaseStrengthZeroSubtype: chosenBaseStrengthSubtype }
          : {}),
        ...(effect.encounterIceStrengthDelta !== undefined
          ? { encounterIceStrengthDelta: effect.encounterIceStrengthDelta }
          : {}),
        ...(effect.target.kind === "central_server" ||
        effect.successfulRunMustMatchChosenTarget
          ? { successfulRunEffectTargetServerId: serverId }
          : {}),
        ...(effect.accessCount !== undefined
          ? { accessCount: effect.accessCount }
          : {}),
        ...(effect.freeTrashAccessZones
          ? { freeTrashAccessZones: effect.freeTrashAccessZones }
          : {}),
        ...(effect.accessServerOverride
          ? { accessServerOverride: effect.accessServerOverride }
          : {}),
        ...(effect.successfulRunServerOverride
          ? {
              successfulRunServerOverride: effect.successfulRunServerOverride,
            }
          : {}),
        ...(effect.successfulRunFortIceStrengthReduction
          ? {
              successfulRunFortIceStrengthReduction:
                effect.successfulRunFortIceStrengthReduction,
            }
          : {}),
        ...(effect.successfulRunAccessReplacement
          ? {
              successfulRunAccessReplacement:
                effect.successfulRunAccessReplacement,
            }
          : {}),
        ...(effect.conditionalAccessBonus !== undefined
          ? { conditionalAccessBonus: effect.conditionalAccessBonus }
          : {}),
        ...(effect.crewOccurrencePayout
          ? { crewOccurrencePayout: effect.crewOccurrencePayout }
          : {}),
        ...(effect.corpRezCostSurcharge !== undefined
          ? { corpRezCostSurcharge: effect.corpRezCostSurcharge }
          : {}),
        ...(effect.successfulRunCreditLoss !== undefined
          ? { successfulRunCreditLoss: effect.successfulRunCreditLoss }
          : {}),
        ...(effect.successfulRunRunnerTagGain !== undefined
          ? { successfulRunRunnerTagGain: effect.successfulRunRunnerTagGain }
          : {}),
        ...(effect.successfulRunRunnerCreditGain !== undefined
          ? {
              successfulRunRunnerCreditGain:
                effect.successfulRunRunnerCreditGain,
            }
          : {}),
        ...(effect.successfulRunRequiresCorpCredits !== undefined
          ? {
              successfulRunRequiresCorpCredits:
                effect.successfulRunRequiresCorpCredits,
            }
          : {}),
        ...(effect.successfulRunPrivateLookCount !== undefined
          ? {
              successfulRunPrivateLookCount:
                effect.successfulRunPrivateLookCount,
            }
          : {}),
        ...(effect.successfulRunArchivesMoveCount !== undefined
          ? {
              successfulRunArchivesMoveCount:
                effect.successfulRunArchivesMoveCount,
            }
          : {}),
        ...(effect.followupRunOnEnd
          ? { followupRunOnEnd: effect.followupRunOnEnd }
          : {}),
        ...(effect.lockChosenIceRezForRun
          ? { lockChosenIceRezForRun: true as const }
          : {}),
        ...(effect.bypassFirstIce !== undefined
          ? { bypassFirstIce: effect.bypassFirstIce }
          : {}),
        ...(effect.runTraceLinkBonus !== undefined
          ? { runTraceLinkBonus: effect.runTraceLinkBonus }
          : {}),
        ...(effect.runTemporaryCredits !== undefined
          ? { runTemporaryCredits: effect.runTemporaryCredits }
          : {}),
        ...(effect.afterRunCompletedUnpreventableCoreDamage !== undefined
          ? {
              afterRunCompletedUnpreventableCoreDamage:
                effect.afterRunCompletedUnpreventableCoreDamage,
            }
          : {}),
        ...(effect.prohibitNoisyIcebreakers !== undefined
          ? { prohibitNoisyIcebreakers: effect.prohibitNoisyIcebreakers }
          : {}),
        ...(effect.eventApproachIceExposeBeforeRez !== undefined
          ? {
              eventApproachIceExposeBeforeRez:
                effect.eventApproachIceExposeBeforeRez,
            }
          : {}),
        ...(effect.runnerCreditGainOnCorpRez !== undefined
          ? { runnerCreditGainOnCorpRez: effect.runnerCreditGainOnCorpRez }
          : {}),
        ...(effect.damagePreventionPool !== undefined
          ? { damagePreventionPool: effect.damagePreventionPool }
          : {}),
        ...(effect.badPublicityRunAftermath !== undefined
          ? { badPublicityRunAftermath: effect.badPublicityRunAftermath }
          : {}),
      });
      mergePublicPayload(publicPayload, runResult.publicPayload);
      return true;
    }
    case "end_run": {
      assertPublicVisibility("end_run", effect.visibility);
      if (!context.endRun)
        throw new Error("end_run effect requires an endRun execution context.");
      const result = context.endRun(effect.successful);
      mergePublicPayload(publicPayload, result.publicPayload);
      return true;
    }
    case "mark_next_agenda_access_credit_gain": {
      assertPublicVisibility(
        "mark_next_agenda_access_credit_gain",
        effect.visibility,
      );
      assertPositiveIntegerAmount(
        "mark_next_agenda_access_credit_gain",
        effect.amount,
      );
      const instance = addRunnerDelayedEffectInstance(
        state,
        context,
        "next_agenda_access_credit_gain",
        effect.amount,
      );
      mergePublicPayload(publicPayload, {
        delayedEffectInstanceId: instance.effectInstanceId,
        nextAgendaAccessCreditGainAmount: effect.amount,
      });
      return true;
    }
    case "mark_next_agenda_access_agenda_point": {
      assertPublicVisibility(
        "mark_next_agenda_access_agenda_point",
        effect.visibility,
      );
      assertPositiveIntegerAmount(
        "mark_next_agenda_access_agenda_point",
        effect.amount,
      );
      const instance = addRunnerDelayedEffectInstance(
        state,
        context,
        "next_agenda_access_agenda_point",
        effect.amount,
      );
      mergePublicPayload(publicPayload, {
        delayedEffectInstanceId: instance.effectInstanceId,
        agendaPointBonus: effect.amount,
      });
      return true;
    }
    case "make_run_each_data_fort_sequence": {
      assertPublicVisibility(
        "make_run_each_data_fort_sequence",
        effect.visibility,
      );
      if (!context.startRun)
        throw new Error(
          "make_run_each_data_fort_sequence requires a startRun context.",
        );
      const serverIds = dataFortServerIds(state);
      if (serverIds.length === 0) {
        mergePublicPayload(publicPayload, {
          multiServerSuccessSequenceNoDataForts: true,
        });
        return true;
      }
      const [firstServerId, ...pendingServerIds] = serverIds;
      const flags = (state.runnerTurnFlags ??= {
        stoleAgendaThisTurn: false,
        stoleAgendaLastTurn: false,
      });
      if (!context.sourceDefinitionId || !context.sourceTitle)
        throw new Error(
          "Die Run-Sequenz benötigt eine gebundene Kartenquelle.",
        );
      const sequence: MultiServerSuccessSequenceState = {
        kind: "multi_server_success_sequence",
        sequence: "run_each_data_fort",
        sourceCardId: context.sourceCardId,
        sourceDefinitionId: context.sourceDefinitionId,
        sourceTitle: context.sourceTitle,
        pendingServerIds,
        successfulServerIds: [],
        anyUnsuccessful: false,
        onAllSuccessful: effect.onAllSuccessful,
        onAnyUnsuccessful: effect.onAnyUnsuccessful,
        advanceAfterEachRun: true,
        resolveAfterAllRuns: true,
      };
      flags.pendingSequences = [
        ...(flags.pendingSequences ?? []).filter(
          (pending) => pending.kind !== sequence.kind,
        ),
        sequence,
      ];
      const runResult = context.startRun(firstServerId!, {
        activeSequence: sequence,
      });
      mergePublicPayload(publicPayload, runResult.publicPayload);
      mergePublicPayload(publicPayload, {
        multiServerSuccessSequenceStarted: true,
        multiServerSuccessSequenceServerCount: serverIds.length,
      });
      return true;
    }
    case "trash_rezzed_ice_on_last_successful_run_fort_and_add_tags": {
      assertPublicVisibility(
        "trash_rezzed_ice_on_last_successful_run_fort_and_add_tags",
        effect.visibility,
      );
      mergePublicPayload(publicPayload, {
        remoteServerTrashTagSequenceRequested: true,
        tagsAdded: effect.tagAmount,
      });
      return true;
    }
    case "pay_rez_cost_to_trash_rezzed_ice": {
      assertPublicVisibility(
        "pay_rez_cost_to_trash_rezzed_ice",
        effect.visibility,
      );
      if (effect.target !== "chosen_rezzed_ice")
        throw new Error("pay_rez_cost_to_trash_rezzed_ice target is invalid.");
      if (!context.startPayRezCostToTrashRezzedIceChoice)
        throw new Error(
          "pay_rez_cost_to_trash_rezzed_ice requires a choice context.",
        );
      const result = context.startPayRezCostToTrashRezzedIceChoice();
      mergePublicPayload(publicPayload, result.publicPayload);
      return true;
    }
    case "trash_unrezzed_ice": {
      assertPublicVisibility("trash_unrezzed_ice", effect.visibility);
      if (effect.target !== "chosen_unrezzed_ice")
        throw new Error("trash_unrezzed_ice target is invalid.");
      if (!context.startTrashUnrezzedIceChoice)
        throw new Error("trash_unrezzed_ice requires a choice context.");
      const result = context.startTrashUnrezzedIceChoice();
      mergePublicPayload(publicPayload, result.publicPayload);
      return true;
    }
    case "corp_choice_rez_or_trash_ice": {
      assertPublicVisibility("corp_choice_rez_or_trash_ice", effect.visibility);
      if (effect.target !== "chosen_installed_ice")
        throw new Error("corp_choice_rez_or_trash_ice target is invalid.");
      if (!context.startCorpChoiceRezOrTrashIceChoice)
        throw new Error(
          "corp_choice_rez_or_trash_ice requires a choice context.",
        );
      const result = context.startCorpChoiceRezOrTrashIceChoice();
      mergePublicPayload(publicPayload, result.publicPayload);
      return true;
    }
    default:
      return false;
  }
}

function addRunnerDelayedEffectInstance(
  state: CardEffectFamilyInput["state"],
  context: CardEffectFamilyInput["context"],
  kind: RunnerDelayedEffectInstance["kind"],
  amount: number,
): RunnerDelayedEffectInstance {
  if (
    !context.sourceDefinitionId ||
    !context.sourceTitle ||
    !context.sourceCapabilityKey
  )
    throw new Error("runner_delayed_effect_source_binding_missing");
  const existing = state.runnerDelayedEffectInstances ?? [];
  const sourceOrdinal =
    existing.filter(
      (candidate) =>
        candidate.sourceCardInstanceId === context.sourceCardId &&
        candidate.sourceCapabilityKey === context.sourceCapabilityKey,
    ).length + 1;
  const instance: RunnerDelayedEffectInstance = {
    effectInstanceId: `runner_delayed.${state.turnSerial ?? 0}.${context.sourceCardId}.${context.sourceCapabilityKey}.${sourceOrdinal}`,
    kind,
    sourceCardInstanceId: context.sourceCardId,
    sourceDefinitionId: context.sourceDefinitionId,
    sourceTitle: context.sourceTitle,
    sourceCapabilityKey: context.sourceCapabilityKey,
    amount,
    trigger: "next_agenda_access",
    expires: "runner_turn_end",
    createdAtTurnSerial: state.turnSerial ?? 0,
    consumed: false,
  };
  state.runnerDelayedEffectInstances = [...existing, instance];
  return instance;
}
