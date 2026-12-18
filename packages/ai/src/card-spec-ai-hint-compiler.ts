import {
  type listPlanningCardsWithFacts,
  assertStrengthCounterTransferRule,
} from "@netgrid/cards/planning";
import type { AiCardHint, AiRuntimeValueHints } from "./ai-hint-contracts";
import {
  derivedMechanicalPlanRoles,
  deriveClosedMechanicalHintOverlay,
} from "./hint-compiler/mechanical-overlay";
import {
  closedPlanningValues,
  valueHintKey,
  strategySupportRole,
  appendUniqueObjects,
  appendUniqueStrings,
  closedPlanningValue,
} from "./hint-compiler/values";
import {
  KNOWN_HINT_LINE_SUPPORT,
  KNOWN_HINT_STRATEGIC_EXCHANGE_KINDS,
  KNOWN_HINT_REMOTE_ROLE_KINDS,
} from "./hint-ontology";
import {
  deriveMechanicalValueHints,
  deriveBreakerProfile,
} from "./hint-compiler/breakers";
import {
  derivedStrategyEvidence,
  derivedCardStrategyEvidence,
} from "./hint-compiler/strategy";
import {
  deriveCapabilityStrategySupportPairs,
  deriveActionCapabilitySemantics,
  deriveActionPlanOwnerBindings,
} from "./hint-compiler/capabilities";
import { deriveTargetProfiles } from "./hint-compiler/targets";
import { deriveGenericTypedHintOverlay } from "./hint-compiler/overlay";
import { deriveActionCapacityProfiles } from "./card-spec-ai-action-capacity";
import { deriveHintEffects } from "./hint-compiler/effects";
import {
  derivedFunctionSignals,
  derivedTacticSignals,
} from "./hint-compiler/signals";
import {
  deriveActionTacticSignals,
  deriveConditions,
} from "./hint-compiler/conditions";
import { deriveCostProfile } from "./hint-compiler/costs";
import { deriveRiskTags } from "./hint-compiler/risk";
import { corpFunctions } from "./hint-compiler/corp-functions";
import { deriveRoles } from "./hint-compiler/roles";
import { deriveAiSupportEvidence } from "./hint-compiler/support";
import { deriveRequiredMechanics } from "./hint-compiler/mechanics";

export {
  CARD_SPEC_AI_HINT_COMPILER_VERSION,
  type AiCardHint,
  type AiRuntimeValueHintKey,
  type AiRuntimeValueHints,
} from "./ai-hint-contracts";

const CARD_SPEC_HINT_ENGINE_FIELDS = new Set([
  "schemaVersion",
  "characteristics",
  "corpRootRezCreditOutcome",
  "abilities",
  "accessEffects",
  "accessHooks",
  "agendaAccessReplacement",
  "advanceable",
  "rezRestriction",
  "runnerStartAdvancementDebit",
  "runnerCentralRunCreditBanks",
  "runnerStartBoardIncome",
  "runnerStartPrivateInspection",
  "runnerConnectionRunProgramme",
  "runnerDiscardPriceRootTrash",
  "runnerHardwareCollateralOnTrash",
  "runnerLicenseCorpTrash",
  "runnerAgendaSubtypeLicense",
  "runnerAgendaScoreLicense",
  "runnerScoreBonusInterrupt",
  "runnerInstalledCorpTrashProhibition",
  "runnerHardwareTrashReplacement",
  "runnerProgramRipCounterSink",
  "runnerPlayTopOfHeap",
  "corpFortLastIceLoop",
  "corpEncounterRdExchange",
  "corpEncounterProfileCopy",
  "corpFortTrashProtection",
  "runnerCentralPileShunt",
  "corpRunnerDrawDie",
  "corpDamageControl",
  "runnerRdTopTrashAfterSuccess",
  "runnerLicenseEncounterBreak",
  "runnerRunCreditAdvance",
  "runnerAgendaStealOptional",
  "runnerTerritory",
  "runnerDiscardHardwareSalvage",
  "runnerCorpTrashReward",
  "runnerCoreDamageRepair",
  "runnerDiscardPriceInspection",
  "runnerCorpOperationSurcharge",
  "corpProgramInstallMarker",
  "corpTrashInstalledRunnerSource",
  "corpUtility",
  "corpBadPublicityDefense",
  "runnerDamageDeferral",
  "damagePreventionSources",
  "flatlineReplacementSources",
  "fortCapacityModifiers",
  "fortRunWindows",
  "hardwareDeck",
  "hiddenReplacementLongtail",
  "orderedRunnerProgramHost",
  "hostedProgramCapacity",
  "hostedProgramModifiers",
  "iceEncounter",
  // Conditional post-pass income is not guaranteed funding.
  "multiSubtypeIcePass",
  "corpArchivesIceHost",
  "corpStartIceConvoy",
  "encounterCompletionIceCounters",
  "icebreakerAbilities",
  "icebreakerCreditSourceRestriction",
  "icebreakerEncounterStrengthBonus",
  "icebreakerSubtypeChange",
  "installCapabilities",
  "installAdditionalCosts",
  "installTargetBinding",
  "rezTargetBinding",
  "leavePlayCleanup",
  "lifecycle",
  "maintenance",
  // Conditional automatic income is not guaranteed score/start-turn liquidity.
  "maintenanceEntryCreditReward",
  // Conditional optional draw is not an unconditional hand-growth action.
  "normalMaintenanceReward",
  "runnerInstallationReward",
  "firstDamageReward",
  // Conditional paid placement is quoted only in its actual basic-Advance window.
  "corpMaintenance",
  "normalAdvanceReward",
  "creditLossRecovery",
  "modifiers",
  "printedSubroutines",
  "relativeIce",
  "regionBaseline",
  "remainingReplacementLongtail",
  "restrictedHostedCreditSource",
  "runnerCounterEffects",
  "runnerEventLongtail",
  "runnerEventTargetedEffect",
  "corpIceReserve",
  "runnerProgramReserve",
  "runnerSparePartMemory",
  "runnerReserveTrade",
  "runnerProgramSwap",
  "runnerDeckHost",
  "runEncounterInterventions",
  "runnerRunStrengthBoost",
  "runnerRunCounterBypass",
  "runnerUtilityLongtail",
  "scoredAgenda",
  // Scoring timing is certified by current Engine offers and score quotes.
  "scoreRestriction",
  "selfRezAdditionalCosts",
  "selfRezCostModifiers",
  "selfRezWindows",
  "selfStealCosts",
  "successfulRunFollowups",
  "tagPreventionSources",
  "automaticTagAvoidance",
  "trashPreventionSources",
  "unique",
  "uniqueDirectLongtail",
  "variableRez",
  "virusCounter",
]);

export function deriveCardSpecAiHint(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): AiCardHint {
  for (const field of Object.keys(entry.planning.engine))
    if (!CARD_SPEC_HINT_ENGINE_FIELDS.has(field))
      throw new Error(`card_spec_hint_unsupported_family: ${field}`);
  const annotations = entry.planning.planningAnnotations?.card ?? [];
  const planRoles = [
    ...new Set([
      ...annotations.flatMap((annotation) =>
        annotation.kind === "plan_role" ? [annotation.role] : [],
      ),
      ...derivedMechanicalPlanRoles(entry),
    ]),
  ];
  const strategicRole = annotations.flatMap((annotation) =>
    annotation.kind === "strategic_role" ? [annotation.role] : [],
  );
  const strategyAnchors = annotations.flatMap((annotation) =>
    annotation.kind === "strategy_anchor" ? [annotation.strategyKey] : [],
  );
  const lineSupport = closedPlanningValues(
    annotations.flatMap((annotation) =>
      annotation.kind === "line_support" ? [annotation.lineKey] : [],
    ),
    KNOWN_HINT_LINE_SUPPORT,
    "line_support",
  );
  const strategicExchangeKinds = closedPlanningValues(
    annotations.flatMap((annotation) =>
      annotation.kind === "strategic_exchange" ? [annotation.exchange] : [],
    ),
    KNOWN_HINT_STRATEGIC_EXCHANGE_KINDS,
    "strategic_exchange",
  );
  const remoteRoleAnnotation = annotations.find(
    (annotation) => annotation.kind === "remote_role",
  );
  const valueHints: AiRuntimeValueHints = {};
  for (const annotation of annotations)
    if (annotation.kind === "value_interpretation")
      valueHints[valueHintKey(annotation.axis)] =
        annotation.rating === "low"
          ? 1
          : annotation.rating === "medium"
            ? 2
            : annotation.rating === "high"
              ? 3
              : annotation.rating === "very_high"
                ? 4
                : 5;
  Object.assign(valueHints, deriveMechanicalValueHints(entry.planning.engine));
  const strategySupportPairs = annotations
    .filter((annotation) => annotation.kind === "strategy_support")
    .map((annotation) => {
      const role = strategySupportRole(annotation.role);
      return {
        strategyId: annotation.strategyKey,
        role,
        roleDetail: annotation.roleDetail,
        evidence:
          annotation.evidenceProfile === undefined
            ? derivedStrategyEvidence(
                entry.planning.engine,
                annotation.strategyKey,
              )
            : derivedCardStrategyEvidence(
                entry.planning.engine,
                annotation.strategyKey,
                role,
                annotation.roleDetail,
                annotation.evidenceProfile,
              ),
        confidence: annotation.confidence,
        ...(annotation.rationale === undefined
          ? {}
          : { rationale: annotation.rationale }),
      };
    });
  const capabilityStrategySupportPairs = (
    entry.planning.planningAnnotations?.capabilities ?? []
  ).flatMap((capability) =>
    deriveCapabilityStrategySupportPairs(entry, capability.capabilityKey),
  );
  const actionCapabilitySemantics = deriveActionCapabilitySemantics(entry);
  const actionPlanOwnerBindings = deriveActionPlanOwnerBindings(entry);
  const targetProfiles = deriveTargetProfiles(entry);
  const genericTypedHint = deriveGenericTypedHintOverlay(entry);
  const breakerProfile = deriveBreakerProfile(entry.planning.engine);
  const actionCapacityProfiles = deriveActionCapacityProfiles(entry);
  const closedMechanicalHint = deriveClosedMechanicalHintOverlay(entry);
  const effects = appendUniqueObjects(
    appendUniqueObjects(deriveHintEffects(entry), closedMechanicalHint.effects),
    genericTypedHint.effects,
  );
  const functionSignals = appendUniqueStrings(
    appendUniqueStrings(
      derivedFunctionSignals(entry),
      closedMechanicalHint.functionSignals,
    ),
    appendUniqueStrings(
      genericTypedHint.functionSignals,
      corpFunctions(entry, actionCapacityProfiles),
    ),
  );
  const tacticSignals = appendUniqueStrings(
    derivedTacticSignals(entry),
    closedMechanicalHint.tacticSignals,
  );
  const actionTacticSignals = deriveActionTacticSignals(entry, effects);
  const conditions = appendUniqueObjects(
    appendUniqueObjects(
      deriveConditions(entry),
      closedMechanicalHint.conditions,
    ),
    genericTypedHint.conditions,
  );
  const costProfile = deriveCostProfile(annotations, entry);
  const riskTags = deriveRiskTags(annotations, entry);
  const roles = appendUniqueStrings(
    deriveRoles(entry),
    closedMechanicalHint.roles,
  );
  const evidence = deriveAiSupportEvidence(entry);
  const transfers = (entry.planning.engine.fortRunWindows ?? []).filter(
    (w) => w.kind === "transfer_strength_counter_after_pass",
  );
  if (transfers.length > 1)
    throw Error("strength_counter_transfer_hint_ambiguous");
  const transfer = transfers[0];
  if (transfer) assertStrengthCounterTransferRule(transfer);
  const iceReserve = entry.planning.engine.corpIceReserve;
  const reserve = entry.planning.engine.runnerProgramReserve;
  const sparePartMemory = entry.planning.engine.runnerSparePartMemory;
  const reserveTrade = entry.planning.engine.runnerReserveTrade;
  const optionalDraws = (
    entry.planning.engine.printedSubroutines ?? []
  ).flatMap((routine, index) =>
    routine.kind === "corp_optional_draw"
      ? [{ subroutineId: index.toString(36), amount: routine.amount }]
      : [],
  );
  const dieRewards = (entry.planning.engine.printedSubroutines ?? []).flatMap(
    (routine, index) =>
      routine.kind === "roll_die_credit_or_optional_draw"
        ? [
            {
              subroutineId: index.toString(36),
              creditOnResults: [...routine.creditOnResults],
              creditAmount: routine.creditAmount,
              drawAmount: routine.drawAmount,
            },
          ]
        : [],
  );
  const hint = {
    ...(reserveTrade
      ? {
          reserveTrade: {
            capabilityKey: reserveTrade.capabilityKey,
            target: [...reserveTrade.target],
            actions: reserveTrade.actions,
            saleCredits: reserveTrade.saleCredits,
            fromZone: reserveTrade.fromZone,
            ...(reserveTrade.trashGripSubtype === undefined
              ? {}
              : { trashGripSubtype: reserveTrade.trashGripSubtype }),
            decline: reserveTrade.decline,
            installDiscount: reserveTrade.installDiscount,
          },
        }
      : {}),
    ...(sparePartMemory
      ? {
          sparePartMemory: {
            capabilityKey: sparePartMemory.capabilityKey,
            target: sparePartMemory.target,
            actions: sparePartMemory.actions,
            memoryBonus: sparePartMemory.memoryBonus,
          },
        }
      : {}),
    ...(iceReserve
      ? {
          iceReserve: {
            capabilityKey: iceReserve.capabilityKey,
            installDiscount: iceReserve.installDiscount,
            prepareActions: iceReserve.prepareActions,
            capacity: iceReserve.capacity,
            availability: iceReserve.availability,
            preparation: iceReserve.preparation,
            installWindow: iceReserve.installWindow,
          },
        }
      : {}),
    ...(dieRewards.length ? { printedDieRewards: dieRewards } : {}),
    ...(optionalDraws.length ? { printedOptionalDraws: optionalDraws } : {}),
    ...(reserve
      ? {
          programReserve: {
            capabilityKey: reserve.capabilityKey,
            server: reserve.server,
            installDiscount: reserve.installDiscount,
            installActions: reserve.installActions,
            wait: reserve.wait,
          },
        }
      : {}),
    ...(transfer
      ? {
          strengthCounterTransfer: {
            capabilityKey: transfer.capabilityKey,
            counterType: transfer.counterType,
            removeAmount: transfer.removeAmount,
            transferAmount: transfer.transferAmount,
            amountPerCounter: transfer.counterEffect.amountPerCounter,
            alternativeCredits: transfer.alternatives.credits,
            forgoNextAction: transfer.alternatives.forgoNextAction,
            onEmpty: transfer.onEmpty,
          },
        }
      : {}),
    cardId: entry.facts.id,
    side: entry.facts.side,
    cardType: entry.facts.type,
    aiSupportStatus: evidence.status,
    roles,
    planRoles,
    valueHints,
    ...(strategicRole.length === 0 ? {} : { strategicRole }),
    ...(strategyAnchors.length === 0 ? {} : { strategyAnchors }),
    ...(lineSupport.length === 0 ? {} : { lineSupport }),
    ...(strategicExchangeKinds.length === 0 ? {} : { strategicExchangeKinds }),
    ...(strategySupportPairs.length === 0 ? {} : { strategySupportPairs }),
    ...(capabilityStrategySupportPairs.length > 0
      ? { actionStrategySupportPairs: capabilityStrategySupportPairs }
      : strategySupportPairs.length > 0 &&
          !annotations.some(
            (annotation) =>
              annotation.kind === "strategy_support" &&
              annotation.evidenceProfile !== undefined,
          ) &&
          entry.planning.engine.abilities?.some(
            (ability) => ability.kind === "on_play",
          ) === true
        ? { actionStrategySupportPairs: strategySupportPairs }
        : {}),
    ...(actionPlanOwnerBindings.length === 0
      ? {}
      : { actionPlanOwnerBindings }),
    ...(actionCapabilitySemantics.length === 0
      ? {}
      : { actionCapabilitySemantics }),
    ...(targetProfiles.length === 0 &&
    genericTypedHint.targetProfiles.length === 0
      ? {}
      : {
          targetProfiles: appendUniqueObjects(
            targetProfiles,
            genericTypedHint.targetProfiles,
          ),
        }),
    ...(breakerProfile === undefined ? {} : { breakerProfile }),
    ...(actionCapacityProfiles.length === 0 ? {} : { actionCapacityProfiles }),
    ...(effects.length === 0 ? {} : { effects }),
    ...(functionSignals.length === 0 ? {} : { functionSignals }),
    ...(tacticSignals.length === 0 ? {} : { tacticSignals }),
    ...(actionTacticSignals.length === 0 ? {} : { actionTacticSignals }),
    ...(conditions.length === 0 ? {} : { conditions }),
    ...(costProfile === undefined ? {} : { costProfile }),
    ...(riskTags.length === 0 ? {} : { riskTags }),
    quality: evidence.quality,
    scenarioRefs: evidence.scenarioRefs,
    ...(remoteRoleAnnotation?.kind === "remote_role"
      ? {
          remoteRole: {
            kind: closedPlanningValue(
              remoteRoleAnnotation.role,
              KNOWN_HINT_REMOTE_ROLE_KINDS,
              "remote_role",
            ),
            threatLevel: remoteRoleAnnotation.threatLevel,
            serverScope: entry.facts.type === "upgrade" ? "remote" : "server",
          },
        }
      : closedMechanicalHint.remoteRole === undefined
        ? {}
        : { remoteRole: closedMechanicalHint.remoteRole }),
    requiredMechanics: deriveRequiredMechanics(entry),
  } satisfies AiCardHint;
  return hint;
}
