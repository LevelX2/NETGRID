import {
  assertRunStartEligible,
  evaluateRunStartEligibility,
} from "../run/run-start-eligibility";
import type { CardInstanceId, ServerId } from "@netgrid/shared";
import type { CardEffectMakeRunOptions } from "../../ability-engine/effect-execution-types";
import type {
  GameCardImplementationRuntimeDepsHost,
  RuntimeLegalAction,
  RuntimePublicPayload,
  RuntimeState,
} from "./card-implementation-runtime-deps-types";
import { scoredRunStartTagTollTotal } from "../run/scored-run-start-tag-toll";
import {
  creditGainPublicPayload,
  prepareRunnerRunTemporaryCreditGain,
} from "../economy/credit-gain";
import {
  availableRunnerRunStartCredits,
  payRunnerRunStartCreditAmount,
  runnerPoolCreditsAfterRunStartCost,
  runDurationPaymentHost,
} from "../run/run-duration-payment";
import {
  applyRunStartCreditLoss,
  runStartTaxForCorpRootAssets,
  runStartCreditLossForServer,
} from "../run/run-start-cost-facts";

/** The run start is paid first, so the pool must still cover the ability. */
export function signedActivatedRunRoutes(
  state: RuntimeState,
  activationCredits: number,
) {
  const tax = runStartTaxForCorpRootAssets(state);
  const payment = runDurationPaymentHost(state);
  if (
    tax.amount > availableRunnerRunStartCredits(payment) ||
    (activationCredits > 0 &&
      runnerPoolCreditsAfterRunStartCost(payment, tax.amount) <
        activationCredits)
  )
    return [];
  return state.corp.servers.flatMap((server) =>
    evaluateRunStartEligibility(state, server.id).allowed
      ? [
          {
            serverId: server.id,
            serverLabel: server.label,
            serverKind: server.kind,
            taxCredits: tax.amount,
            lossCredits: runStartCreditLossForServer(state, server.id).amount,
          },
        ]
      : [],
  );
}

export function fundSignedActivatedRun(
  state: RuntimeState,
  action: RuntimeLegalAction,
): "paid" | "waiting" {
  const target = state.corp.servers.find(
    (server) => server.id === action.payload?.serverId,
  );
  if (!target) throw Error("activated_signed_run_target_unbound");
  assertRunStartEligible(state, target.id);
  const tax = runStartTaxForCorpRootAssets(state).amount;
  if (action.payload?.runStartTaxCredits !== tax)
    throw Error("activated_signed_run_start_cost_unbound");
  if (tax === 0) return "paid";
  // Give the ordinary payment window its exact original offer; the hardware
  // stays installed and the click is still unpaid until it can be resumed.
  const payment = payRunnerRunStartCreditAmount(
    runDurationPaymentHost(state),
    tax,
    action,
  );
  if (payment.handled && payment.paid === false) return "waiting";
  if (!payment.handled || !payment.paid)
    throw Error("activated_signed_run_start_tax_failed");
  action.payload = { ...action.payload, runStartTaxPaid: tax };
  return "paid";
}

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
  const signedActivation =
    legalAction.type === "activated_card_ability" &&
    (options.encounterIceStrengthDelta !== undefined ||
      options.encounterIceBaseStrengthZeroSubtype !== undefined);
  const signedRunStartLoss = signedActivation
    ? runStartCreditLossForServer(state, serverId)
    : undefined;
  if (signedActivation) {
    const tax = runStartTaxForCorpRootAssets(state).amount;
    if (
      tax !== legalAction.payload?.runStartTaxCredits ||
      (tax > 0 && legalAction.payload?.runStartTaxPaid !== tax) ||
      signedRunStartLoss?.amount !== legalAction.payload?.runStartLossCredits
    )
      throw Error("activated_signed_run_start_cost_unbound");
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
    (options.encounterIceStrengthDelta !== undefined ||
      options.encounterIceBaseStrengthZeroSubtype !== undefined ||
      options.ignoreApSubroutinesAndNetCoreDamage) &&
    (!sourceCardId ||
      !sourceDefinitionId ||
      legalAction.source !== sourceCardId ||
      legalAction.payload?.cardId !== sourceCardId ||
      legalAction.abilityRef?.sourceCardInstanceId !== sourceCardId ||
      state.cardInstances[sourceCardId]?.owner !== "runner" ||
      state.cardInstances[sourceCardId]?.controller !== "runner")
  )
    throw Error("RUN_ENCOUNTER_STRENGTH_SOURCE_UNBOUND");
  if (
    options.runnerCreditRepaymentAtRunEnd &&
    (!sourceCardId ||
      legalAction.abilityRef?.sourceCardInstanceId !== sourceCardId ||
      state.cardInstances[sourceCardId]?.owner !== "runner")
  )
    throw Error("run_credit_repayment_source_unbound");
  let rezLockedIceId: CardInstanceId | undefined;
  if (options.lockChosenIceRezForRun) {
    const p = legalAction.payload;
    const index = p?.targetIceIndex;
    if (
      legalAction.type !== "play_event" ||
      legalAction.side !== "runner" ||
      !sourceCardId ||
      legalAction.abilityRef?.sourceCardInstanceId !== sourceCardId ||
      p?.cardId !== sourceCardId ||
      p?.serverId !== serverId ||
      typeof index !== "number" ||
      !Number.isSafeInteger(index) ||
      index < 0 ||
      p.runRezLockTargetPosition !== index + 1
    )
      throw Error("run_rez_lock_target_unbound");
    rezLockedIceId = state.corp.servers.find((server) => server.id === serverId)
      ?.ice[index];
    const ice = rezLockedIceId && state.cardInstances[rezLockedIceId];
    if (
      !ice ||
      ice.zone.side !== "corp" ||
      ice.zone.zone !== "serverIce" ||
      ice.zone.serverId !== serverId ||
      ice.controller !== "corp"
    )
      throw Error("run_rez_lock_target_not_installed");
  }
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
  const payScoredToll = scoredRunStartTagTollTotal(state) > 0;
  // Bind the public causes before reactions can change the fort. A bank
  // window returns above, before the loss is applied.
  const startLoss = prepaid
    ? {
        amount: prepaid.runStartCreditLoss,
        sourceDefinitionIds: prepaid.runStartLossSourceDefinitionIds,
      }
    : signedRunStartLoss;
  if (startLoss?.amount)
    legalAction.payload = {
      ...legalAction.payload,
      runStartLossSourceDefinitionIds: startLoss.sourceDefinitionIds.join(","),
    };
  if (startLoss && payScoredToll)
    applyRunStartCreditLoss(state, legalAction, serverId, startLoss.amount);
  host.run.startRun(
    state,
    serverId,
    forwardedOptions.accessCount ?? 1,
    {
      ...(options.successfulRunArchiveService
        ? { successfulRunArchiveService:options.successfulRunArchiveService }
        : {}),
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
      ...(options.ignoreApSubroutinesAndNetCoreDamage
        ? { ignoreApSubroutinesAndNetCoreDamage: true as const }
        : {}),
      ...(options.encounterIceBaseStrengthZeroSubtype
        ? {
            encounterIceBaseStrengthZeroSubtype:
              options.encounterIceBaseStrengthZeroSubtype,
          }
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
      ...(options.cyberpunkBreach && (serverId === "hq" || serverId === "rd")
        ? {
            cyberpunkBreach: {
              ...options.cyberpunkBreach,
              serverId,
              sourceDefinitionId: requireSourceDefinitionId(),
            },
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
      ...(options.runnerCreditRepaymentAtRunEnd
        ? {
            runnerCreditRepaymentsAtRunEnd: [
              {
                ...options.runnerCreditRepaymentAtRunEnd,
                sourceCardInstanceId: sourceCardId!,
                sourceDefinitionId: requireSourceDefinitionId(),
              },
            ],
          }
        : {}),
      ...(options.successfulRunFortIceStrengthReduction
        ? {
            successfulRunFortIceStrengthReduction: {
              ...options.successfulRunFortIceStrengthReduction,
            },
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
      ...(options.crewOccurrencePayout
        ? {
            crewOccurrencePayout: {
              sourceDefinitionId: requireSourceDefinitionId(),
              creditsPerResource:
                options.crewOccurrencePayout.creditsPerResource,
              eligibleResourceSubtypes:
                options.crewOccurrencePayout.eligibleResourceSubtypes.slice(),
              gainCount: 0,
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
      ...(rezLockedIceId ? { rezLockedIceId } : {}),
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
  if (rezLockedIceId) {
    const icePosition = legalAction.payload?.runRezLockTargetPosition;
    if (typeof icePosition !== "number")
      throw Error("run_rez_lock_public_position_missing");
    (legalAction.resolvedEffects ??= []).push({
      effectId: `run_rez_lock:${state.stateVersion + 1}:${icePosition}`,
      kind: "runner_run_ice_rez_lock",
      visibility: "public",
      side: "runner",
      sourceDefinitionId: requireSourceDefinitionId(),
      serverId,
      serverLabel:
        state.corp.servers.find((server) => server.id === serverId)?.label ??
        serverId,
      icePosition,
      paidCredits: legalAction.costs[0]?.credits ?? 0,
    });
  }
  if (startLoss && !payScoredToll)
    applyRunStartCreditLoss(state, legalAction, serverId, startLoss.amount);
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...(signedActivation &&
    sourceCardId &&
    host.cards.definitionFor(state, sourceCardId).subtypes.includes("license")
      ? {
          licenseRunSourceDefinitionId: requireSourceDefinitionId(),
          ...(options.encounterIceBaseStrengthZeroSubtype
            ? {
                licenseRunIceBaseStrengthZeroSubtype:
                  options.encounterIceBaseStrengthZeroSubtype,
              }
            : {}),
          ...(options.encounterIceStrengthDelta !== undefined
            ? { licenseRunIceStrengthDelta: options.encounterIceStrengthDelta }
            : {}),
        }
      : {}),
    ...(options.ignoreApSubroutinesAndNetCoreDamage
      ? {
          protectedRunSourceDefinitionId: requireSourceDefinitionId(),
          protectedRunEncounterStrengthIncrease:
            options.encounterIceStrengthDelta,
        }
      : {}),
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
