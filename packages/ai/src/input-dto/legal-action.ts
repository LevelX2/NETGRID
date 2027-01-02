import { validateRunnerLicenseEncounterBreakQuote } from "../actions/runner-license-encounter-break-facts";
import { validateRunnerLicenseRdDeckPressureQuote } from "../actions/runner-license-rd-deck-pressure-facts";
import { validateRunnerAgendaSubtypePreparationQuote } from "../actions/runner-agenda-subtype-preparation-facts";
import { validateRunnerTagClearInstallationQuote } from "../actions/runner-tag-clear-installation-facts";
import { validateRunnerSparePartMemoryQuote } from "../actions/runner-spare-part-memory-facts";
import { validateRunnerStrengthBoostQuote } from "../actions/runner-strength-boost-quote";
import { validateRunnerInstallationRewardQuote } from "../actions/runner-installation-reward-facts";
import { sanitizeCorpScoreDevelopmentQuote } from "../corp/score/score-development-quote";
import { currentSelfDamageEconomyQuote } from "../actions/runner-self-damage-economy-quote";
import { currentProgramPreservationQuote } from "../actions/runner-program-preservation-quote";
import { validateRunnerProgramSearchPreparationQuote } from "../actions/runner-program-search-preparation-facts";
import { currentActionExecutionParameters } from "../actions/action-execution-parameters";
import { currentTagCreditExchangeQuote } from "../actions/runner-tag-credit-exchange-quote";
import { readIceSaleQuote } from "../actions/corp-ice-sale-quote";
import { sanitizeCorpRezStateCostQuote } from "../actions/corp-rez-state-cost-facts";
import { validateRunnerInstalledCardCostQuote } from "../actions/runner-installed-card-cost-quote";
import { validateRunnerDrawTaxQuote } from "../actions/runner-draw-tax-quote";
import { validatePostPassDerezQuote } from "../actions/post-pass-derez-quote";
import { validatePreEncounterInstallQuote } from "../actions/pre-encounter-install-quote";
import { validateInitialPoolInstallQuote } from "../actions/initial-pool-install-quote";
import { validatePrivateRdOrderQuote } from "../actions/private-rd-order-quote";
import { validateRunnerRunActionQuote } from "../actions/runner-run-action-quote";
import { sanitizeRunnerTagActionQuote } from "../actions/runner-tag-receipt-quote";
import {
  validateProtectedRunInstallationQuote,
  validateRunEncounterProjectionQuote,
} from "../actions/run-encounter-projection-facts";
import { validateRunnerActivatedDrawQuote } from "../actions/runner-activated-draw-facts";
import { validateCorpActivatedDrawQuote } from "../actions/corp-activated-draw-facts";
import { validateRunnerNormalMaintenancePreparationQuote } from "../actions/runner-normal-maintenance-preparation-facts";
import { validateCorpHandPreparationQuote } from "../actions/corp-hand-preparation-quote";
import { validateRunnerInstallDiscountQuote } from "../actions/runner-install-discount-facts";
import {
  corpInstalledCardCostQuote,
  corpAdvancementSacrificeQuote,
  type ChoiceRequirement,
  type Cost,
  type EncounterActionTargets,
  type LegalAction,
  type CorpAgendaInstallRiskProjection,
  type TargetRequirement,
} from "@netgrid/shared";
import { validateRunnerMaintenanceHandRepairQuote } from "../actions/runner-maintenance-hand-repair-facts";
import { validateRunnerEncounterIceStrengthQuote } from "../actions/runner-encounter-ice-strength-facts";
import { currentCorpDrawHorizonQuote } from "../actions/corp-draw-horizon-facts";
import { validateCorpScoreDrawQuote } from "../actions/corp-score-draw-quote";
import { sanitizeCorpArchivesRootInstallQuote } from "../runtime/corp-archives-root-input";
import { assertAbilityRefIdentity } from "@netgrid/cards/planning";
import { sanitizeCorpScoreRecoveryQuote } from "../runtime/corp-score-recovery-quote-input";
import { validateCorpRootToHqQuote } from "../actions/corp-root-to-hq-facts";
import { validateCorpAccessRecoveryQuote } from "../actions/corp-access-recovery-facts";
import { validateMaintenanceAccessQuote } from "../actions/maintenance-access-facts";
import { validateCorpAccessDamagePaymentQuote } from "../actions/corp-access-damage-payment-facts";
import { validateMaintenancePreparationQuote } from "../actions/maintenance-preparation-facts";
import { validateRunnerProgramSwapQuote } from "../actions/runner-program-swap-facts";
import { validateRunnerPrepaidRunQuote } from "../actions/runner-prepaid-run-facts";
import { incomeRunPreparation } from "../actions/income-run-preparation";
import { validateIncomeRepairQuote } from "../actions/maintenance-income-repair-facts";
import { validateIceMaintenanceRepairQuote } from "../actions/ice-maintenance-repair-facts";
import { validateCorpIceRezPaymentQuote } from "../actions/corp-ice-rez-payment-facts";
import { validateCorpIceRezReservePreparation } from "../actions/corp-ice-rez-reserve-preparation-facts";
import {
  sanitizeVisibleCard,
  sanitizeVisibleCardWithOptions,
} from "./visible-card";
import {
  sanitizeRunnerRunContinuationBoard,
  sanitizeCorpTurnCompletionQuote,
} from "./continuation-board";
import { sanitizeResolvedGameEffect } from "./resolved-effect";
import {
  type ProjectedViewSanitizer,
  sanitizeLegalActionPayload,
} from "./legal-action-payload";
import { sanitizeCorpRootInstallOptionQuotes } from "./install-quotes";

export function sanitizeAction(
  action: LegalAction,
  sanitizeProjectedView: ProjectedViewSanitizer,
  nativeInstall?: CorpAgendaInstallRiskProjection,
): LegalAction {
  const scoreDevelopment = sanitizeCorpScoreDevelopmentQuote(action);
  const drawHorizon = currentCorpDrawHorizonQuote(action);
  const sale = readIceSaleQuote(action, (c) =>
    sanitizeVisibleCardWithOptions(c, { allowEncounteredIceRunQuote: true }),
  );
  const rezStateCost = sanitizeCorpRezStateCostQuote(action, (c) =>
    sanitizeVisibleCardWithOptions(c, { allowEncounteredIceRunQuote: true }),
  );
  const installedCardCost = validateRunnerInstalledCardCostQuote(action);
  const drawTax = validateRunnerDrawTaxQuote(action);
  const postPassDerez = validatePostPassDerezQuote(action);
  const preEncounterInstall = validatePreEncounterInstallQuote(action);
  const initialPoolInstall = validateInitialPoolInstallQuote(action);
  const privateRdOrder = validatePrivateRdOrderQuote(action);
  const runActionQuote = validateRunnerRunActionQuote(action);
  const strengthBoostQuote = validateRunnerStrengthBoostQuote(action);
  const encounterStrength = validateRunnerEncounterIceStrengthQuote(action);
  const reservePreparation = validateCorpIceRezReservePreparation(action);
  const iceRezPayment = validateCorpIceRezPaymentQuote(action);
  const handRepairQuote = validateRunnerMaintenanceHandRepairQuote(action);
  const activatedDraw = validateRunnerActivatedDrawQuote(action);
  const corpActivatedDraw = validateCorpActivatedDrawQuote(action);
  const installationReward = validateRunnerInstallationRewardQuote(action);
  const maintenanceDraw =
    validateRunnerNormalMaintenancePreparationQuote(action);
  const handPreparation = validateCorpHandPreparationQuote(action);
  const scoreDraw = validateCorpScoreDrawQuote(action);
  const installDiscount = validateRunnerInstallDiscountQuote(action);
  const programSearchPreparation =
    validateRunnerProgramSearchPreparationQuote(action);
  const runEncounter = validateRunEncounterProjectionQuote(action);
  const protectedRunInstall = validateProtectedRunInstallationQuote(action);
  const tagClearInstall = validateRunnerTagClearInstallationQuote(action);
  const agendaSubtypePrep = validateRunnerAgendaSubtypePreparationQuote(action);
  const licenseRdPressure = validateRunnerLicenseRdDeckPressureQuote(action);
  const licenseEncounterVictory =
    validateRunnerLicenseEncounterBreakQuote(action);
  const programSwapQuote = validateRunnerProgramSwapQuote(action);
  const sparePartMemory = validateRunnerSparePartMemoryQuote(action);
  const rootRescueQuote = validateCorpRootToHqQuote(action);
  const accessRecoveryQuote = validateCorpAccessRecoveryQuote(action);
  const maintenanceAccessQuote = validateMaintenanceAccessQuote(action);
  const accessDamagePaymentQuote = validateCorpAccessDamagePaymentQuote(action);
  const accessDamagePaymentOptionQuotes =
    action.corpAccessDamagePaymentOptionQuotes?.map((quote) => {
      const verified = validateCorpAccessDamagePaymentQuote(action, quote);
      if (!verified?.paymentOptionId)
        throw Error("corp_access_damage_package_quote_invalid");
      return verified;
    });
  const prepaidRunQuote = validateRunnerPrepaidRunQuote(action);
  const incomeRun = incomeRunPreparation(action);
  const incomeRepairQuote = validateIncomeRepairQuote(action);
  const iceMaintenanceRepair = validateIceMaintenanceRepairQuote(action);
  const maintenancePreparationQuote =
    validateMaintenancePreparationQuote(action);
  if (action.abilityRef) assertAbilityRefIdentity(action.abilityRef);
  const scoreRecoveryQuote = sanitizeCorpScoreRecoveryQuote(action);
  const archivesInstallQuote = sanitizeCorpArchivesRootInstallQuote(action);
  const payload =
    action.payload || action.abilityRef
      ? sanitizeLegalActionPayload(action, sanitizeProjectedView, nativeInstall)
      : undefined;
  const executionParameters = currentActionExecutionParameters({
    ...action,
    payload: payload ?? {},
  });
  return {
    actionId: action.actionId,
    ...(scoreDevelopment
      ? { corpScoreDevelopmentQuote: scoreDevelopment }
      : {}),
    ...(action.corpTurnCompletionQuote
      ? { corpTurnCompletionQuote: sanitizeCorpTurnCompletionQuote(action) }
      : {}),
    ...(drawHorizon ? { corpDrawHorizonQuote: { ...drawHorizon } } : {}),
    ...(action.corpRootInstallOptionQuotes
      ? {
          corpRootInstallOptionQuotes:
            sanitizeCorpRootInstallOptionQuotes(action),
        }
      : {}),
    ...(strengthBoostQuote
      ? {
          runnerStrengthBoostQuote: strengthBoostQuote.complete
            ? {
                ...strengthBoostQuote,
                outcomes: strengthBoostQuote.outcomes.map((o) => ({
                  ...o,
                  after: sanitizeRunnerRunContinuationBoard(
                    o.after,
                    strengthBoostQuote.stateVersion,
                  ),
                })),
              }
            : strengthBoostQuote,
        }
      : {}),
    ...(runActionQuote
      ? {
          runnerRunActionQuote: runActionQuote.complete
            ? {
                ...runActionQuote,
                after: sanitizeRunnerRunContinuationBoard(
                  runActionQuote.after,
                  runActionQuote.stateVersion,
                ),
              }
            : runActionQuote,
        }
      : {}),
    ...(() => {
      const q = sanitizeRunnerTagActionQuote(action);
      return q ? { runnerTagActionQuote: q } : {};
    })(),
    ...(() => {
      const q = currentSelfDamageEconomyQuote(action);
      return q
        ? {
            runnerSelfDamageEconomyQuote: q.complete
              ? {
                  ...q,
                  outcomes: q.outcomes.map((o) => ({
                    ...o,
                    responses: o.responses.map((r) => ({ ...r })),
                    after: sanitizeRunnerRunContinuationBoard(
                      o.after,
                      action.expiresAtStateVersion,
                    ),
                  })),
                }
              : q,
          }
        : {};
    })(),
    ...(() => {
      const q = currentProgramPreservationQuote(undefined, action);
      return q
        ? {
            runnerProgramPreservationQuote: q.complete
              ? {
                  ...q,
                  outcomes: q.outcomes.map((o) => ({
                    lostProgramInstanceIds: o.lostProgramInstanceIds.slice(),
                    runAfter: {
                      runId: o.runAfter.runId,
                      attackedServerId: o.runAfter.attackedServerId,
                      phase: o.runAfter.phase,
                      timingPoint: o.runAfter.timingPoint,
                      position: { ...o.runAfter.position },
                      badPublicityCredits: o.runAfter.badPublicityCredits,
                      ...(o.runAfter.runnerRunTemporaryCredits
                        ? {
                            runnerRunTemporaryCredits: {
                              ...o.runAfter.runnerRunTemporaryCredits,
                            },
                          }
                        : {}),
                    },
                    after: sanitizeRunnerRunContinuationBoard(
                      o.after,
                      action.expiresAtStateVersion,
                    ),
                  })),
                }
              : q,
          }
        : {};
    })(),
    ...(() => {
      const q = currentTagCreditExchangeQuote(action);
      return q
        ? {
            runnerTagCreditExchangeQuote: q.complete
              ? {
                  ...q,
                  after: sanitizeRunnerRunContinuationBoard(
                    q.after,
                    q.stateVersion,
                  ),
                }
              : q,
          }
        : {};
    })(),
    ...(action.runnerTagCreditExchangeRunQuotes
      ? {
          runnerTagCreditExchangeRunQuotes:
            action.runnerTagCreditExchangeRunQuotes.map((raw) => {
              const q = currentTagCreditExchangeQuote(action, raw)!;
              return q.complete
                ? {
                    ...q,
                    after: sanitizeRunnerRunContinuationBoard(
                      q.after,
                      q.stateVersion,
                    ),
                  }
                : q;
            }),
        }
      : {}),
    ...(privateRdOrder ? { runnerPrivateRdOrderQuote: privateRdOrder } : {}),
    ...(initialPoolInstall
      ? {
          runnerInitialPoolInstallQuote: initialPoolInstall.complete
            ? {
                ...initialPoolInstall,
                options: payload,
                after: sanitizeRunnerRunContinuationBoard(
                  initialPoolInstall.after,
                  initialPoolInstall.stateVersion,
                ),
              }
            : { ...initialPoolInstall, options: payload },
        }
      : {}),
    ...(preEncounterInstall
      ? {
          runnerPreEncounterInstallQuote: preEncounterInstall.complete
            ? {
                ...preEncounterInstall,
                after: sanitizeRunnerRunContinuationBoard(
                  preEncounterInstall.after,
                  preEncounterInstall.stateVersion,
                ),
              }
            : preEncounterInstall,
        }
      : {}),
    ...(postPassDerez
      ? {
          runnerPostPassDerezQuote: postPassDerez.complete
            ? {
                ...postPassDerez,
                prepared: sanitizeRunnerRunContinuationBoard(
                  postPassDerez.prepared,
                  postPassDerez.stateVersion,
                ),
                outcomes: postPassDerez.outcomes.map((o) =>
                  o.complete
                    ? {
                        ...o,
                        after: sanitizeRunnerRunContinuationBoard(
                          o.after,
                          postPassDerez.stateVersion,
                        ),
                      }
                    : o,
                ),
              }
            : postPassDerez,
        }
      : {}),
    ...(encounterStrength
      ? {
          runnerEncounterIceStrengthQuote: {
            ...encounterStrength,
            projectedIce: sanitizeVisibleCardWithOptions(
              encounterStrength.projectedIce,
              { allowEncounteredIceRunQuote: true },
            ),
            projectedRig:
              encounterStrength.projectedRig.map(sanitizeVisibleCard),
          },
        }
      : {}),
    ...(reservePreparation
      ? { corpIceRezReservePreparationQuote: reservePreparation }
      : {}),
    ...(iceRezPayment ? { corpIceRezPaymentQuote: iceRezPayment } : {}),
    ...(sale ? { corpIceSaleQuote: sale } : {}),
    ...(rezStateCost ? { corpRezStateCostQuote: rezStateCost } : {}),
    ...(runEncounter
      ? {
          runEncounterProjectionQuote: {
            ...runEncounter,
            ice: runEncounter.ice.map((c) =>
              sanitizeVisibleCardWithOptions(c, {
                allowEncounteredIceRunQuote: true,
              }),
            ),
          },
        }
      : {}),
    ...(tagClearInstall
      ? { runnerTagClearInstallationQuote: tagClearInstall }
      : {}),
    ...(licenseEncounterVictory
      ? { runnerLicenseEncounterBreakQuote: licenseEncounterVictory }
      : {}),
    ...(licenseRdPressure
      ? { runnerLicenseRdDeckPressureQuote: licenseRdPressure }
      : {}),
    ...(agendaSubtypePrep
      ? { runnerAgendaSubtypePreparationQuote: agendaSubtypePrep }
      : {}),
    ...(protectedRunInstall
      ? { runnerProtectedRunInstallationQuote: protectedRunInstall }
      : {}),
    ...(activatedDraw ? { runnerActivatedDrawQuote: activatedDraw } : {}),
    ...(corpActivatedDraw ? { corpActivatedDrawQuote: corpActivatedDraw } : {}),
    ...(installationReward
      ? { runnerInstallationRewardQuote: installationReward }
      : {}),
    ...(maintenanceDraw
      ? {
          runnerNormalMaintenancePreparationQuote: maintenanceDraw.complete
            ? {
                ...maintenanceDraw,
                fundingOptions: maintenanceDraw.fundingOptions.map((f) => ({
                  ...f,
                  prepared: sanitizeRunnerRunContinuationBoard(
                    f.prepared,
                    f.boardStateVersion,
                  ),
                  ...(f.derez?.complete
                    ? {
                        derez: {
                          complete: true as const,
                          facts: {
                            ...f.derez.facts,
                            outcomes: f.derez.facts.outcomes.map((o) =>
                              o.complete
                                ? {
                                    ...o,
                                    after: sanitizeRunnerRunContinuationBoard(
                                      o.after,
                                      f.boardStateVersion,
                                    ),
                                  }
                                : o,
                            ),
                          },
                        },
                      }
                    : {}),
                })),
              }
            : maintenanceDraw,
        }
      : {}),
    ...(handPreparation ? { corpHandPreparationQuote: handPreparation } : {}),
    ...(scoreDraw ? { corpScoreDrawQuote: scoreDraw } : {}),
    ...(installDiscount ? { runnerInstallDiscountQuote: installDiscount } : {}),
    ...(programSearchPreparation
      ? { runnerProgramSearchPreparationQuote: programSearchPreparation }
      : {}),
    ...(installedCardCost
      ? {
          runnerInstalledCardCostQuote: installedCardCost.complete
            ? {
                ...installedCardCost,
                before: sanitizeRunnerRunContinuationBoard(
                  installedCardCost.before,
                  installedCardCost.stateVersion,
                ),
                after: sanitizeRunnerRunContinuationBoard(
                  installedCardCost.after,
                  installedCardCost.stateVersion,
                ),
              }
            : installedCardCost,
        }
      : {}),
    ...(drawTax ? { runnerDrawTaxQuote: drawTax } : {}),
    ...(handRepairQuote
      ? { runnerMaintenanceHandRepairQuote: handRepairQuote }
      : {}),
    ...(programSwapQuote ? { runnerProgramSwapQuote: programSwapQuote } : {}),
    ...(sparePartMemory ? { runnerSparePartMemoryQuote: sparePartMemory } : {}),
    ...(corpAdvancementSacrificeQuote(action)
      ? {
          corpAdvancementSacrificeQuote: structuredClone(
            corpAdvancementSacrificeQuote(action)!,
          ),
        }
      : {}),
    ...(corpInstalledCardCostQuote(action)
      ? {
          corpInstalledCardCostQuote: {
            schemaVersion: action.corpInstalledCardCostQuote!.schemaVersion,
            actionId: action.actionId,
            stateVersion: action.expiresAtStateVersion,
            sourceCardId: action.corpInstalledCardCostQuote!.sourceCardId,
            sacrificedCardId:
              action.corpInstalledCardCostQuote!.sacrificedCardId,
            sourceServerId: action.corpInstalledCardCostQuote!.sourceServerId,
            assumption: action.corpInstalledCardCostQuote!.assumption,
            targets: action.corpInstalledCardCostQuote!.targets.map((t) => ({
              cardId: t.cardId,
              ...(t.advancementRequirement !== undefined
                ? { advancementRequirement: t.advancementRequirement }
                : {}),
            })),
            removedInstalledCardIds: [
              ...action.corpInstalledCardCostQuote!.removedInstalledCardIds,
            ],
            handLimitBefore: action.corpInstalledCardCostQuote!.handLimitBefore,
            handLimitAfter: action.corpInstalledCardCostQuote!.handLimitAfter,
            ...(action.corpInstalledCardCostQuote!.cleanupOptionIds
              ? {
                  cleanupOptionIds: [
                    ...action.corpInstalledCardCostQuote!.cleanupOptionIds!,
                  ],
                }
              : {}),
          },
        }
      : {}),
    ...(prepaidRunQuote ? { runnerPrepaidRunQuote: prepaidRunQuote } : {}),
    ...(incomeRun ? { runnerIncomeRunPreparation: incomeRun } : {}),
    ...(incomeRepairQuote
      ? { maintenanceIncomeRepairQuote: incomeRepairQuote }
      : {}),
    ...(iceMaintenanceRepair
      ? { corpIceMaintenanceRepairQuote: iceMaintenanceRepair }
      : {}),
    ...(rootRescueQuote ? { corpRootToHqQuote: rootRescueQuote } : {}),
    ...(accessRecoveryQuote
      ? { corpAccessRecoveryQuote: accessRecoveryQuote }
      : {}),
    ...(accessDamagePaymentQuote
      ? { corpAccessDamagePaymentQuote: accessDamagePaymentQuote }
      : {}),
    ...(accessDamagePaymentOptionQuotes
      ? { corpAccessDamagePaymentOptionQuotes: accessDamagePaymentOptionQuotes }
      : {}),
    ...(maintenanceAccessQuote
      ? { corpMaintenanceAccessQuote: maintenanceAccessQuote }
      : {}),
    ...(maintenancePreparationQuote
      ? { corpMaintenancePreparationQuote: maintenancePreparationQuote }
      : {}),
    ...(archivesInstallQuote
      ? { corpArchivesRootInstallQuote: archivesInstallQuote }
      : {}),
    ...sanitizeSubroutineTargets(action),
    ...(scoreRecoveryQuote
      ? { corpScoreRecoveryQuote: scoreRecoveryQuote }
      : {}),
    side: action.side,
    type: action.type,
    label: action.label,
    source: action.source,
    timingPoint: action.timingPoint,
    costs: action.costs.map(sanitizeCost),
    targetRequirements: action.targetRequirements.map(
      sanitizeTargetRequirement,
    ),
    ...(action.choiceRequirements
      ? {
          choiceRequirements: action.choiceRequirements.map(
            sanitizeChoiceRequirement,
          ),
        }
      : {}),
    ...(action.abilityRef
      ? {
          abilityRef: {
            sourceCardInstanceId: action.abilityRef.sourceCardInstanceId,
            sourceAbilityId: action.abilityRef.sourceAbilityId,
          },
        }
      : {}),
    ...(action.effectRef ? { effectRef: action.effectRef } : {}),
    ...(action.resolvedEffects
      ? {
          resolvedEffects: action.resolvedEffects.map(
            sanitizeResolvedGameEffect,
          ),
        }
      : {}),
    visibility: action.visibility,
    expiresAtStateVersion: action.expiresAtStateVersion,
    ...(payload ? { payload } : {}),
    ...(executionParameters ? { executionParameters } : {}),
  };
}

function sanitizeSubroutineTargets(
  action: LegalAction,
): EncounterActionTargets {
  const targets: EncounterActionTargets = {};
  for (const key of [
    "encounterSubroutineIds",
    "encounterRemainingSubroutineIds",
  ] as const) {
    const ids = action[key];
    if (ids === undefined) continue;
    if (
      !Array.isArray(ids) ||
      [...ids].some((id) => typeof id !== "string" || id.length === 0)
    )
      throw new Error("Invalid Engine encounter subroutine references.");
    targets[key] = ids.slice();
  }
  for (const key of [
    "subroutineIndexes",
    "payOrEndRunSubroutineIndexes",
    "payOrTrashProgramSubroutineIndexes",
  ] as const) {
    const indexes = action[key];
    if (indexes === undefined) continue;
    if (
      !Array.isArray(indexes) ||
      [...indexes].some((index) => !Number.isSafeInteger(index) || index < 0)
    )
      throw new Error("Invalid Engine subroutine indexes.");
    targets[key] = indexes.slice();
  }
  return targets;
}

function sanitizeCost(cost: Cost): Cost {
  if (
    cost.trashInstalledCardId !== undefined &&
    (typeof cost.trashInstalledCardId !== "string" ||
      !cost.trashInstalledCardId.length)
  )
    throw Error("invalid_installed_card_sacrifice_cost");
  if (
    cost.derezCardId !== undefined &&
    (typeof cost.derezCardId !== "string" || !cost.derezCardId.length)
  )
    throw Error("invalid_derez_cost_source");
  if (
    cost.returnProgramToGripCardId !== undefined &&
    (typeof cost.returnProgramToGripCardId !== "string" ||
      !cost.returnProgramToGripCardId.length)
  )
    throw Error("invalid_program_return_cost_source");
  if (
    cost.maintenanceSourceCardId !== undefined &&
    (typeof cost.maintenanceSourceCardId !== "string" ||
      !cost.maintenanceSourceCardId.length)
  )
    throw Error("invalid_maintenance_cost_source");
  return {
    ...(cost.trashInstalledCardId
      ? { trashInstalledCardId: cost.trashInstalledCardId }
      : {}),
    ...(cost.derezCardId !== undefined
      ? { derezCardId: cost.derezCardId }
      : {}),
    ...(cost.maintenanceSourceCardId !== undefined
      ? { maintenanceSourceCardId: cost.maintenanceSourceCardId }
      : {}),
    ...(cost.returnProgramToGripCardId !== undefined
      ? { returnProgramToGripCardId: cost.returnProgramToGripCardId }
      : {}),
    ...(cost.clicks !== undefined ? { clicks: cost.clicks } : {}),
    ...(cost.credits !== undefined ? { credits: cost.credits } : {}),
  };
}

function sanitizeTargetRequirement(
  requirement: TargetRequirement,
): TargetRequirement {
  return {
    id: requirement.id,
    kind: requirement.kind,
    ...(requirement.zoneScope
      ? { zoneScope: requirement.zoneScope.slice() }
      : {}),
    ...(requirement.side ? { side: requirement.side } : {}),
    ...(requirement.visibility ? { visibility: requirement.visibility } : {}),
    ...(requirement.allowedServers
      ? { allowedServers: requirement.allowedServers.slice() }
      : {}),
    ...(requirement.sourceIceRef
      ? { sourceIceRef: requirement.sourceIceRef }
      : {}),
    ...(requirement.targetCardRef
      ? { targetCardRef: requirement.targetCardRef }
      : {}),
    ...(requirement.allowedSides
      ? { allowedSides: requirement.allowedSides.slice() }
      : {}),
  };
}

function sanitizeChoiceRequirement(
  requirement: ChoiceRequirement,
): ChoiceRequirement {
  return {
    choiceId: requirement.choiceId,
    minSelections: requirement.minSelections,
    maxSelections: requirement.maxSelections,
    optionIds: requirement.optionIds.slice(),
  };
}
