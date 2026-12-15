import type { CardInstanceId, ServerId } from "@netgrid/shared";
import type { CardEffectMakeRunOptions } from "../../ability-engine/effect-execution-types";
import type {
  GameCardImplementationRuntimeDepsHost,
  RuntimeLegalAction,
  RuntimePublicPayload,
  RuntimeState,
} from "./card-implementation-runtime-deps-types";
import {
  creditGainPublicPayload,
  prepareRunnerRunTemporaryCreditGain,
} from "../economy/credit-gain";
import {
  payRunnerRunStartCreditAmount,
  runDurationPaymentHost,
} from "../run/run-duration-payment";
import {
  applyRunStartCreditLoss,
  runStartTaxForCorpRootAssets,
} from "../run/run-start-cost-facts";

export function startRunForCardImplementation(
  host: GameCardImplementationRuntimeDepsHost,
  state: RuntimeState,
  legalAction: RuntimeLegalAction,
  serverId: Exclude<ServerId, "new_remote">,
  options: CardEffectMakeRunOptions,
): { publicPayload: RuntimePublicPayload } {
  const prepaid = legalAction.runnerPrepaidRunQuote;
  if (prepaid) {
    if (
      prepaid.stateVersion !== state.stateVersion ||
      prepaid.targetServerId !== serverId ||
      prepaid.runStartCreditCost !== runStartTaxForCorpRootAssets(state).amount
    )
      throw Error("prepaid_run_payment_binding_invalid");
    const payment = payRunnerRunStartCreditAmount(
      runDurationPaymentHost(state),
      prepaid.runStartCreditCost,
      legalAction,
    );
    if (payment.handled && payment.paid === false) {
      if (
        prepaid.stage !== "activation" ||
        !state.runnerCostPenaltySupportWindow
      )
        throw Error("prepaid_run_payment_continuation_invalid");
      state.runnerCostPenaltySupportWindow.prepaidRunContinuation = {
        sourceCardInstanceId: prepaid.sourceCardInstanceId,
        sourceDefinitionId: prepaid.sourceDefinitionId,
        sourceAbilityId: prepaid.sourceAbilityId,
        targetServerId: serverId,
        paidActivationStateVersion: state.stateVersion,
      };
      return { publicPayload: legalAction.payload ?? {} };
    }
    legalAction.payload = {
      ...legalAction.payload,
      runStartTaxPaid: prepaid.runStartCreditCost,
    };
  }
  const sourceCardId =
    typeof legalAction.source === "string" &&
    state.cardInstances[legalAction.source]
      ? legalAction.source
      : typeof legalAction.payload?.cardId === "string" &&
          state.cardInstances[legalAction.payload.cardId]
        ? legalAction.payload.cardId
        : undefined;
  const sourceDefinitionId = sourceCardId
    ? host.cards.definitionFor(state, sourceCardId).id
    : undefined;
  const requireSourceDefinitionId = () => {
    if (!sourceDefinitionId)
      throw new Error("Der Karteneffekt benötigt eine gebundene Run-Quelle.");
    return sourceDefinitionId;
  };
  if (
    options.encounterIceStrengthDelta !== undefined &&
    (!sourceCardId ||
      !sourceDefinitionId ||
      legalAction.source !== sourceCardId ||
      legalAction.payload?.cardId !== sourceCardId ||
      legalAction.abilityRef?.sourceCardInstanceId !== sourceCardId ||
      state.cardInstances[sourceCardId]?.owner !== "runner" ||
      state.cardInstances[sourceCardId]?.controller !== "runner")
  )
    throw Error("RUN_ENCOUNTER_STRENGTH_SOURCE_UNBOUND");
  const ordinarySuccessBonusCredits =
    options.successfulRunAccessReplacement === undefined
      ? options.successfulRunRunnerCreditGain
      : undefined;
  const forwardedOptions =
    ordinarySuccessBonusCredits === undefined
      ? options
      : omitOrdinarySuccessBonus(options);
  const temporaryCreditGain = options.runTemporaryCredits
    ? (() => {
        if (!sourceCardId || !sourceDefinitionId)
          throw new Error("Temporäre Run-Credits benötigen ihre Kartenquelle.");
        return prepareRunnerRunTemporaryCreditGain(state, {
          side: "runner",
          baseAmount: options.runTemporaryCredits.amount,
          source: {
            kind: "card_effect",
            sourceCardId,
            sourceDefinitionId,
            gainOrdinal: 1,
            reason: "make_run_temporary_credits",
          },
          destination: {
            kind: "runner_run_temporary",
            sourceDefinitionId,
            returnUnusedAtRunEnd:
              options.runTemporaryCredits.returnUnusedAtRunEnd,
          },
        });
      })()
    : undefined;
  host.run.startRun(
    state,
    serverId,
    forwardedOptions.accessCount ?? 1,
    {
      ...(options.successfulRunBeforeAccessCreditGain !== undefined
        ? {
            successfulRunBeforeAccessCreditGain:
              options.successfulRunBeforeAccessCreditGain,
          }
        : {}),
      ...(options.successfulRunHardwareInstallMaxCost !== undefined
        ? {
            successfulRunHardwareInstallMaxCost:
              options.successfulRunHardwareInstallMaxCost,
          }
        : {}),
      ...(options.lockSparePartOnRun
        ? { lockSparePartOnRun: true as const }
        : {}),
      ...(options.successfulRunReturnSparePart !== undefined
        ? { successfulRunReturnSparePart: options.successfulRunReturnSparePart }
        : {}),
      ...(options.successfulRunAllowedServers
        ? { successfulRunAllowedServers: options.successfulRunAllowedServers }
        : {}),
      ...(options.encounterIceStrengthDelta !== undefined
        ? { encounterIceStrengthDelta: options.encounterIceStrengthDelta }
        : {}),
      ...(options.successfulRunEffectTargetServerId
        ? {
            successfulRunEffectTargetServerId:
              options.successfulRunEffectTargetServerId,
          }
        : {}),
      ...(forwardedOptions.freeTrashAccessZones
        ? {
            freeTrashAccessZones: forwardedOptions.freeTrashAccessZones.slice(),
          }
        : {}),
      ...(options.accessServerOverride
        ? { accessServerOverride: options.accessServerOverride }
        : {}),
      ...(options.successfulRunServerOverride
        ? {
            successfulRunServerOverride: options.successfulRunServerOverride,
          }
        : {}),
      ...(options.successfulRunAccessReplacement
        ? {
            successfulRunAccessReplacement:
              options.successfulRunAccessReplacement,
          }
        : {}),
      ...(options.conditionalAccessBonus !== undefined
        ? {
            conditionalAccessBonus: {
              ...options.conditionalAccessBonus,
              sourceDefinitionId: requireSourceDefinitionId(),
            },
          }
        : {}),
      ...(options.corpRezCostSurcharge !== undefined
        ? {
            corpRezCostSurcharge: {
              ...options.corpRezCostSurcharge,
              sourceDefinitionId: requireSourceDefinitionId(),
            },
          }
        : {}),
      ...(options.successfulRunCreditLoss !== undefined
        ? { successfulRunCreditLoss: options.successfulRunCreditLoss }
        : {}),
      ...(options.successfulRunRunnerTagGain !== undefined
        ? { successfulRunRunnerTagGain: options.successfulRunRunnerTagGain }
        : {}),
      ...(forwardedOptions.successfulRunRunnerCreditGain !== undefined
        ? {
            successfulRunRunnerCreditGain:
              forwardedOptions.successfulRunRunnerCreditGain,
          }
        : {}),
      ...(options.successfulRunRequiresCorpCredits !== undefined
        ? {
            successfulRunRequiresCorpCredits:
              options.successfulRunRequiresCorpCredits,
          }
        : {}),
      ...(options.successfulRunPrivateLookCount !== undefined
        ? {
            successfulRunPrivateLookCount:
              options.successfulRunPrivateLookCount,
          }
        : {}),
      ...(options.successfulRunRdTopReorderCount !== undefined
        ? {
            successfulRunRdTopReorderCount:
              options.successfulRunRdTopReorderCount,
          }
        : {}),
      ...(options.successfulRunArchivesMoveCount !== undefined
        ? {
            successfulRunArchivesMoveCount:
              options.successfulRunArchivesMoveCount,
          }
        : {}),
      ...(options.followupRunOnEnd === "optional"
        ? { grantBonusRunOnFinish: true }
        : {}),
      ...(options.bypassFirstIce ? { bypassFirstIceRemaining: true } : {}),
      ...(options.runTraceLinkBonus !== undefined
        ? { runTraceLinkBonus: options.runTraceLinkBonus }
        : {}),
      ...(options.afterRunCompletedUnpreventableCoreDamage !== undefined
        ? {
            unpreventableCoreDamageAtRunEnd: {
              sourceDefinitionId: requireSourceDefinitionId(),
              amount: options.afterRunCompletedUnpreventableCoreDamage,
            },
          }
        : {}),
      ...(options.prohibitNoisyIcebreakers
        ? { prohibitNoisyIcebreakers: true }
        : {}),
      ...(options.eventApproachIceExposeBeforeRez
        ? { eventApproachIceExposeBeforeRez: true }
        : {}),
      ...(options.runnerCreditGainOnCorpRez !== undefined
        ? { runnerCreditGainOnCorpRez: options.runnerCreditGainOnCorpRez }
        : {}),
      ...(options.damagePreventionPool !== undefined
        ? {
            damagePreventionPool: {
              sourceDefinitionId: requireSourceDefinitionId(),
              remaining: options.damagePreventionPool,
            },
          }
        : {}),
      ...(options.badPublicityRunAftermath !== undefined
        ? {
            badPublicityRunAftermath: {
              ...options.badPublicityRunAftermath,
              sourceCardId:
                sourceCardId ?? ("card_implementation" as CardInstanceId),
              sourceDefinitionId: requireSourceDefinitionId(),
              sourceTitle:
                sourceCardId && sourceDefinitionId
                  ? host.cards.definitionFor(state, sourceCardId).title
                  : "Card Implementation",
            },
          }
        : {}),
      ...(options.activeSequence
        ? { activeSequence: options.activeSequence }
        : {}),
      ...(options.runTraceLinkBonus !== undefined && sourceDefinitionId
        ? {
            runTraceLinkBonusSourceDefinitionId: sourceDefinitionId,
          }
        : {}),
      ...(temporaryCreditGain && sourceDefinitionId
        ? {
            runnerRunTemporaryCredits: {
              sourceDefinitionId,
              remaining: temporaryCreditGain.creditedAmount,
              returnUnusedAtRunEnd: true,
            },
          }
        : {}),
      ...(sourceCardId && sourceDefinitionId
        ? {
            successfulRunSourceCardId: sourceCardId,
            successfulRunSourceDefinitionId: sourceDefinitionId,
            successfulRunSourceTitle: host.cards.definitionFor(
              state,
              sourceCardId,
            ).title,
          }
        : {}),
    },
    ordinarySuccessBonusCredits,
    legalAction,
  );
  if (prepaid)
    applyRunStartCreditLoss(
      state,
      legalAction,
      serverId,
      prepaid.runStartCreditLoss,
    );
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...(options.followupRunOnEnd === "optional"
      ? { bonusRunOnFinish: true }
      : {}),
    ...(options.bypassFirstIce ? { bypassFirstIce: true } : {}),
    ...(options.runTraceLinkBonus !== undefined
      ? {
          runTraceLinkBonus: options.runTraceLinkBonus,
          ...(typeof legalAction.source === "string" &&
          sourceCardId &&
          sourceDefinitionId
            ? {
                runTraceLinkBonusSourceDefinitionId: sourceDefinitionId,
              }
            : {}),
        }
      : {}),
    ...(options.corpRezCostSurcharge !== undefined
      ? {
          corpRezCostSurchargeKind: options.corpRezCostSurcharge.kind,
          ...(options.corpRezCostSurcharge.kind === "fixed"
            ? {
                corpRezCostSurchargeAmount: options.corpRezCostSurcharge.amount,
              }
            : {}),
          ...(options.corpRezCostSurcharge.kind ===
          "per_other_fort_with_rezzed_ice"
            ? {
                corpRezCostSurchargeAmountPerFort:
                  options.corpRezCostSurcharge.amountPerFort,
              }
            : {}),
          ...(sourceDefinitionId
            ? { corpRezCostSurchargeSourceDefinitionId: sourceDefinitionId }
            : {}),
        }
      : {}),
    ...(options.runTemporaryCredits !== undefined
      ? {
          v1922RunnerEventAbility: "run_temporary_credits",
          temporaryRunCredits: temporaryCreditGain?.creditedAmount ?? 0,
          temporaryRunCreditsRemaining:
            state.run?.runnerRunTemporaryCredits?.remaining ?? 0,
          ...(temporaryCreditGain
            ? creditGainPublicPayload(temporaryCreditGain)
            : {}),
        }
      : {}),
    ...(options.afterRunCompletedUnpreventableCoreDamage !== undefined
      ? {
          afterRunUnpreventableCoreDamage:
            options.afterRunCompletedUnpreventableCoreDamage,
        }
      : {}),
    ...(options.prohibitNoisyIcebreakers
      ? { prohibitNoisyIcebreakers: true }
      : {}),
    ...(options.eventApproachIceExposeBeforeRez
      ? { eventApproachIceExposeBeforeRez: true }
      : {}),
    ...(options.runnerCreditGainOnCorpRez !== undefined
      ? { runnerCreditGainOnCorpRez: options.runnerCreditGainOnCorpRez }
      : {}),
    ...(options.damagePreventionPool !== undefined
      ? { damagePreventionPool: options.damagePreventionPool }
      : {}),
    ...(options.activeSequence
      ? {
          multiServerSuccessSequenceActive: true,
          multiServerSuccessSequencePendingServerCount:
            options.activeSequence.pendingServerIds.length,
        }
      : {}),
  };
  return { publicPayload: legalAction.payload ?? {} };
}

function omitOrdinarySuccessBonus(
  options: CardEffectMakeRunOptions,
): CardEffectMakeRunOptions {
  const {
    successfulRunRunnerCreditGain: _ordinarySuccessBonus,
    ...forwardedOptions
  } = options;
  void _ordinarySuccessBonus;
  return forwardedOptions;
}
