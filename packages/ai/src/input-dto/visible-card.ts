import { sanitizeCorpStartIncomeQuote } from "../actions/corp-start-income-quote";
import {
  sanitizeVisibleEffectiveIceRunQuote,
  sanitizeVisibleIceRunQuoteUnavailable,
} from "../actions/visible-effective-ice-run-quote";
import { validateCurrentEncounterStrengthQuote } from "../corp/defense/current-encounter-strength-quote";
import {
  type PlayerView,
  type VisibleCard,
  type VisibleCorpIceRezActionResourceExchangeQuote,
  type VisibleCorpEncounterDefenseQuote,
} from "@netgrid/shared";
import { isNonEmptyString } from "./values";
import {
  sanitizeCorpCounterBankPreparationQuote,
  sanitizeInstalledCorpScoreContinuationQuote,
} from "./corp-card-quotes";
import {
  sanitizeInstalledCorpIceRezResourceExchangeQuote,
  sanitizeInstalledCorpRezCostQuote,
  sanitizeVisibleCorpIcePostRezRunQuote,
} from "./corp-rez-quotes";
import { sanitizeCounterDisplay } from "./counter-display";

function sanitizeProgramReserve(
  value: NonNullable<VisibleCard["programReserve"]>,
) {
  if (
    !isNonEmptyString(value.sourceCardId) ||
    !Number.isSafeInteger(value.preparedTurnSerial) ||
    value.preparedTurnSerial < 0
  )
    throw Error("invalid_program_reserve_view");
  return {
    sourceCardId: value.sourceCardId,
    preparedTurnSerial: value.preparedTurnSerial,
  };
}

export function sanitizeVisibleCard(card: VisibleCard): VisibleCard {
  return sanitizeVisibleCardWithOptions(card);
}

function sanitizeVisibleRandomRunStrength(
  card: VisibleCard,
): VisibleCard["randomRunStrengthState"] {
  const state = card.randomRunStrengthState;
  if (!card.known || state === undefined) return undefined;
  if (state?.status === "unresolved") return { status: "unresolved" };
  if (
    state?.status === "resolved" &&
    Number.isSafeInteger(state.actualStrength) &&
    state.actualStrength >= 0 &&
    Number.isSafeInteger(state.currentStrengthAdjustment) &&
    Number.isSafeInteger(card.strength) &&
    card.strength === state.actualStrength + state.currentStrengthAdjustment
  ) {
    return {
      status: "resolved",
      actualStrength: state.actualStrength,
      currentStrengthAdjustment: state.currentStrengthAdjustment,
    };
  }
  throw new Error("Invalid public run-start random breaker strength.", {
    cause: {
      code: "invalid_public_random_run_strength",
      owner: "ai.input-dto.sanitizeVisibleRandomRunStrength",
      cardInstanceId: card.instanceId,
      strength: card.strength,
      status: state?.status,
    },
  });
}

export function sanitizeVisibleCardWithOptions(
  card: VisibleCard,
  options: {
    allowRunnerPaymentSupport?: boolean;
    allowRunnerAgendaStealCostQuote?: boolean;
    expectedRunnerStealServerId?: PlayerView["servers"][number]["id"];
    expectedRunnerStealStateVersion?: number;
    allowCorpDiscardHqStrength?: boolean;
    allowCorpRezCostQuote?: boolean;
    allowCorpPostRezRunQuote?: boolean;
    allowRunnerKnownIceRezQuotes?: boolean;
    expectedCorpRezServerId?: PlayerView["servers"][number]["id"];
    expectedCorpRezStateVersion?: number;
    allowCorpScoreContinuationQuote?: boolean;
    expectedCorpScoreServerId?: PlayerView["servers"][number]["id"];
    expectedCorpScoreStateVersion?: number;
    expectedCorpCreditGainDebt?: number;
    allowCorpCounterBankPreparationQuote?: boolean;
    allowEncounteredIceRunQuote?: boolean;
    expectedCorpCounterBankLocation?: "corp_hq" | "installed_root";
    expectedCorpCounterBankServerId?: PlayerView["servers"][number]["id"];
    expectedCorpCounterBankStateVersion?: number;
  } = {},
): VisibleCard {
  if (card.maintenance !== undefined && card.maintenance !== true)
    throw Error("invalid_maintenance_marker");
  const randomRunStrengthState = sanitizeVisibleRandomRunStrength(card);
  const effectiveRunQuote = card.effectiveRunQuote;
  const effectivePostRezRunQuote = card.effectivePostRezRunQuote;
  const effectiveRezCostQuote = card.effectiveRezCostQuote;
  const effectiveRezResourceExchangeQuote =
    card.effectiveRezResourceExchangeQuote;
  const rawEncounterQuotes =
    options.allowCorpRezCostQuote === true
      ? (card.currentEncounterDefenseQuotes ?? [])
      : [];
  if (
    rawEncounterQuotes.some(
      (entry) =>
        entry.kind !== "add_end_the_run" &&
        entry.kind !== "ice_strength" &&
        entry.kind !== "ice_strength_protection" &&
        entry.kind !== "ice_subroutine_augmentation",
    )
  )
    throw new Error("invalid_current_encounter_defense_quote_kind");
  const strengthEncounterQuotes = rawEncounterQuotes
    .filter(
      (entry) =>
        entry.kind === "ice_strength" ||
        entry.kind === "ice_strength_protection" ||
        entry.kind === "ice_subroutine_augmentation",
    )
    .map((entry) => {
      const q = validateCurrentEncounterStrengthQuote(entry);
      if (
        q.targetIceInstanceId !== card.instanceId ||
        q.targetDefinitionId !== card.definitionId ||
        q.targetServerId !== options.expectedCorpRezServerId ||
        q.stateVersion !== options.expectedCorpRezStateVersion
      )
        throw new Error("invalid_current_encounter_strength_target_binding");
      return q;
    });
  const endRunEncounterQuotes =
    options.allowCorpRezCostQuote === true
      ? (card.currentEncounterDefenseQuotes ?? [])
          .filter(
            (
              entry,
            ): entry is Extract<
              VisibleCorpEncounterDefenseQuote,
              { kind: "add_end_the_run" }
            > => entry.kind === "add_end_the_run",
          )
          .filter(
            (entry) =>
              typeof entry.actionId === "string" &&
              entry.actionId.length > 0 &&
              Number.isSafeInteger(entry.creditCost) &&
              entry.creditCost >= 0 &&
              Number.isSafeInteger(entry.existingUnbrokenEndTheRunCount) &&
              entry.existingUnbrokenEndTheRunCount >= 0 &&
              entry.exchange.context === "installed" &&
              entry.exchange.cardId === card.instanceId &&
              entry.exchange.targetServerId ===
                options.expectedCorpRezServerId &&
              entry.exchange.projectedServerId ===
                options.expectedCorpRezServerId &&
              entry.exchange.expiresAtStateVersion ===
                options.expectedCorpRezStateVersion,
          )
          .map((entry) => ({
            kind: "add_end_the_run" as const,
            actionId: entry.actionId,
            creditCost: entry.creditCost,
            existingUnbrokenEndTheRunCount:
              entry.existingUnbrokenEndTheRunCount,
            exchange: sanitizeInstalledCorpIceRezResourceExchangeQuote(
              entry.exchange,
            ),
          }))
      : [];
  const currentEncounterDefenseQuotes = [
    ...endRunEncounterQuotes,
    ...strengthEncounterQuotes,
  ];
  const effectiveRezActionResourceExchangeQuotes =
    card.effectiveRezActionResourceExchangeQuotes;
  const scoreContinuationQuote = card.scoreContinuationQuote;
  const counterBankPreparationQuote = card.counterBankPreparationQuote;
  const includeEffectiveRezCostQuote =
    (options.allowCorpRezCostQuote === true ||
      options.allowRunnerKnownIceRezQuotes === true) &&
    effectiveRezCostQuote?.context === "installed" &&
    effectiveRezCostQuote.cardId === card.instanceId &&
    effectiveRezCostQuote.targetServerId === options.expectedCorpRezServerId &&
    effectiveRezCostQuote.projectedServerId ===
      options.expectedCorpRezServerId &&
    effectiveRezCostQuote.expiresAtStateVersion ===
      options.expectedCorpRezStateVersion;
  const includeEffectivePostRezRunQuote =
    (options.allowCorpPostRezRunQuote === true ||
      options.allowRunnerKnownIceRezQuotes === true) &&
    effectivePostRezRunQuote?.context === "installed_post_rez" &&
    effectivePostRezRunQuote.cardId === card.instanceId &&
    effectivePostRezRunQuote.iceDefinitionId === card.definitionId &&
    effectivePostRezRunQuote.targetServerId ===
      options.expectedCorpRezServerId &&
    effectivePostRezRunQuote.projectedServerId ===
      options.expectedCorpRezServerId &&
    effectivePostRezRunQuote.expiresAtStateVersion ===
      options.expectedCorpRezStateVersion;
  const includeEffectiveRezResourceExchangeQuote =
    options.allowCorpRezCostQuote === true &&
    effectiveRezResourceExchangeQuote?.context === "installed" &&
    effectiveRezResourceExchangeQuote.cardId === card.instanceId &&
    effectiveRezResourceExchangeQuote.targetServerId ===
      options.expectedCorpRezServerId &&
    effectiveRezResourceExchangeQuote.projectedServerId ===
      options.expectedCorpRezServerId &&
    effectiveRezResourceExchangeQuote.expiresAtStateVersion ===
      options.expectedCorpRezStateVersion;
  const sanitizedEffectiveRezActionResourceExchangeQuotes =
    options.allowCorpRezCostQuote === true &&
    Array.isArray(effectiveRezActionResourceExchangeQuotes)
      ? effectiveRezActionResourceExchangeQuotes.flatMap((entry) => {
          if (
            typeof entry.actionId !== "string" ||
            entry.actionId.length === 0 ||
            entry.quote.context !== "installed" ||
            entry.quote.cardId !== card.instanceId ||
            entry.quote.targetServerId !== options.expectedCorpRezServerId ||
            entry.quote.projectedServerId !== options.expectedCorpRezServerId ||
            entry.quote.expiresAtStateVersion !==
              options.expectedCorpRezStateVersion
          ) {
            return [];
          }
          return [
            {
              actionId: entry.actionId,
              quote: sanitizeInstalledCorpIceRezResourceExchangeQuote(
                entry.quote,
              ),
            } satisfies VisibleCorpIceRezActionResourceExchangeQuote,
          ];
        })
      : [];
  const { expectedCorpCreditGainDebt } = options;
  const includeScoreContinuationQuote =
    options.allowCorpScoreContinuationQuote === true &&
    expectedCorpCreditGainDebt !== undefined &&
    scoreContinuationQuote?.context === "installed_agenda" &&
    scoreContinuationQuote.agendaCardId === card.instanceId &&
    scoreContinuationQuote.serverId === options.expectedCorpScoreServerId &&
    scoreContinuationQuote.expiresAtStateVersion ===
      options.expectedCorpScoreStateVersion;
  const counterBankLocationMatches =
    counterBankPreparationQuote !== undefined &&
    counterBankPreparationQuote.location.kind ===
      options.expectedCorpCounterBankLocation &&
    (counterBankPreparationQuote.location.kind !== "installed_root" ||
      counterBankPreparationQuote.location.serverId ===
        options.expectedCorpCounterBankServerId);
  const includeCounterBankPreparationQuote =
    options.allowCorpCounterBankPreparationQuote === true &&
    counterBankPreparationQuote?.context === "corp_counter_bank_preparation" &&
    counterBankPreparationQuote.sourceCardId === card.instanceId &&
    counterBankPreparationQuote.expiresAtStateVersion ===
      options.expectedCorpCounterBankStateVersion &&
    counterBankLocationMatches;
  const sanitizedCounterBankPreparationQuote =
    includeCounterBankPreparationQuote && counterBankPreparationQuote
      ? sanitizeCorpCounterBankPreparationQuote(counterBankPreparationQuote)
      : undefined;
  const restrictedBank = card.restrictedCreditBankQuote;
  const sanitizedRestrictedBank =
    options.allowCorpCounterBankPreparationQuote === true &&
    options.expectedCorpCounterBankLocation === "installed_root" &&
    card.known &&
    restrictedBank?.schemaVersion === "corp-restricted-credit-bank-v1" &&
    restrictedBank.sourceCardInstanceId === card.instanceId &&
    restrictedBank.serverId === options.expectedCorpCounterBankServerId &&
    restrictedBank.expiresAtStateVersion ===
      options.expectedCorpCounterBankStateVersion &&
    restrictedBank.advancementCounters === card.advancementCounters &&
    Number.isSafeInteger(restrictedBank.advancementCounters) &&
    restrictedBank.advancementCounters >= 0 &&
    Number.isSafeInteger(restrictedBank.creditsPerCounter) &&
    restrictedBank.creditsPerCounter > 0 &&
    Number.isSafeInteger(restrictedBank.generalCreditsAvailable) &&
    restrictedBank.generalCreditsAvailable >= 0 &&
    restrictedBank.payoutCounterCost === 1 &&
    restrictedBank.payoutClickCost === 0 &&
    restrictedBank.payoutGeneralCreditCost === 0 &&
    restrictedBank.usableFor === "corp_install_or_rez" &&
    restrictedBank.payoutCleanup === "end_of_turn" &&
    restrictedBank.condition ===
      "source_remains_installed_and_rezzed_at_paid_window"
      ? {
          schemaVersion: restrictedBank.schemaVersion,
          sourceCardInstanceId: restrictedBank.sourceCardInstanceId,
          serverId: restrictedBank.serverId,
          expiresAtStateVersion: restrictedBank.expiresAtStateVersion,
          advancementCounters: restrictedBank.advancementCounters,
          creditsPerCounter: restrictedBank.creditsPerCounter,
          generalCreditsAvailable: restrictedBank.generalCreditsAvailable,
          payoutCounterCost: restrictedBank.payoutCounterCost,
          payoutClickCost: restrictedBank.payoutClickCost,
          payoutGeneralCreditCost: restrictedBank.payoutGeneralCreditCost,
          usableFor: restrictedBank.usableFor,
          payoutCleanup: restrictedBank.payoutCleanup,
          condition: restrictedBank.condition,
          ...(restrictedBank.setupRoutes?.every(
            (route) =>
              typeof route.headActionId === "string" &&
              route.headActionId.length > 0 &&
              (route.headKind === "advance_card" ||
                route.headKind === "rez_card") &&
              [
                route.setupCredits,
                route.setupClicks,
                route.targetCounters,
                route.remainingGeneralCredits,
              ].every((value) => Number.isSafeInteger(value) && value >= 0),
          )
            ? {
                setupRoutes: restrictedBank.setupRoutes.map((route) => ({
                  headActionId: route.headActionId,
                  headKind: route.headKind,
                  setupCredits: route.setupCredits,
                  setupClicks: route.setupClicks,
                  targetCounters: route.targetCounters,
                  remainingGeneralCredits: route.remainingGeneralCredits,
                })),
              }
            : {}),
        }
      : undefined;
  const effectiveRunQuoteUnavailable =
    sanitizeVisibleIceRunQuoteUnavailable(card);
  const sanitizedEffectiveRunQuote =
    card.known === true &&
    card.type === "ice" &&
    (card.rezzed === true || options.allowEncounteredIceRunQuote === true) &&
    effectiveRunQuote?.iceInstanceId === card.instanceId &&
    effectiveRunQuote.iceDefinitionId === card.definitionId
      ? sanitizeVisibleEffectiveIceRunQuote(effectiveRunQuote)
      : undefined;
  const discardStrength = options.allowCorpDiscardHqStrength
    ? card.corpDiscardHqStrength
    : undefined;
  const boosted =
    discardStrength &&
    sanitizeVisibleEffectiveIceRunQuote(discardStrength.quote);
  if (
    discardStrength &&
    (!boosted ||
      !sanitizedEffectiveRunQuote ||
      !card.rezzed ||
      card.maintenance ||
      discardStrength.assumption !== "same_board_accept_strength" ||
      discardStrength.serverId !== "hq" ||
      discardStrength.stateVersion !== options.expectedCorpRezStateVersion ||
      boosted.iceInstanceId !== card.instanceId ||
      boosted.iceDefinitionId !== card.definitionId)
  )
    throw Error("corp_discard_hq_strength_quote_invalid");
  const augmentation = card.runnerFutureEncounterAugmentation;
  if (
    augmentation &&
    (!sanitizedEffectiveRunQuote ||
      card.rezzed !== true ||
      augmentation.iceInstanceId !== card.instanceId ||
      augmentation.iceDefinitionId !== card.definitionId)
  ) {
    throw Error("runner_future_encounter_augmentation_quote_invalid");
  }
  const sanitizedAugmentation = augmentation
    ? sanitizeVisibleEffectiveIceRunQuote(augmentation)
    : undefined;
  const runnerSubtypeQuotes =
    options.allowRunnerKnownIceRezQuotes &&
    includeEffectiveRezCostQuote &&
    includeEffectivePostRezRunQuote &&
    effectiveRezCostQuote?.complete &&
    effectiveRezCostQuote.costKind === "variable" &&
    effectiveRezCostQuote.variableParameter.kind === "alternate_subtype"
      ? card.runnerSubtypeRezQuotes
      : undefined;
  const subtypeQuote = (raw: unknown) => {
    const quote = sanitizeVisibleCorpIcePostRezRunQuote(raw);
    return quote?.complete &&
      quote.cardId === card.instanceId &&
      quote.iceDefinitionId === card.definitionId &&
      quote.targetServerId === options.expectedCorpRezServerId &&
      quote.projectedServerId === options.expectedCorpRezServerId &&
      quote.expiresAtStateVersion === options.expectedCorpRezStateVersion
      ? quote
      : undefined;
  };
  const base = runnerSubtypeQuotes && subtypeQuote(runnerSubtypeQuotes.base);
  const alternate =
    runnerSubtypeQuotes && subtypeQuote(runnerSubtypeQuotes.alternate);
  const sanitizedEffectivePostRezRunQuote =
    includeEffectivePostRezRunQuote && effectivePostRezRunQuote
      ? sanitizeVisibleCorpIcePostRezRunQuote(effectivePostRezRunQuote)
      : undefined;
  const sanitizedPostRezActionQuotes =
    includeEffectivePostRezRunQuote && options.allowCorpPostRezRunQuote === true
      ? (card.effectivePostRezActionRunQuotes ?? []).flatMap((entry) => {
          const quote = sanitizeVisibleCorpIcePostRezRunQuote(entry);
          return quote &&
            effectivePostRezRunQuote !== undefined &&
            isNonEmptyString(entry.actionId) &&
            quote.cardId === card.instanceId &&
            quote.iceDefinitionId === card.definitionId &&
            quote.targetServerId === effectivePostRezRunQuote?.targetServerId &&
            quote.projectedServerId ===
              effectivePostRezRunQuote.projectedServerId &&
            quote.expiresAtStateVersion ===
              effectivePostRezRunQuote.expiresAtStateVersion
            ? [{ ...quote, actionId: entry.actionId }]
            : [];
        })
      : [];
  const installedProgram = card.known
    ? card.installedAsRunnerProgram
    : undefined;
  const stealQuote =
    options.allowRunnerAgendaStealCostQuote &&
    card.known &&
    card.type === "agenda"
      ? card.effectiveStealCostQuote
      : undefined;
  if (
    stealQuote &&
    (stealQuote.agendaInstanceId !== card.instanceId ||
      stealQuote.serverId !== options.expectedRunnerStealServerId ||
      stealQuote.stateVersion !== options.expectedRunnerStealStateVersion ||
      stealQuote.complete !== true ||
      !Number.isSafeInteger(stealQuote.creditCost) ||
      stealQuote.creditCost < 0)
  )
    throw new Error("Invalid Engine installed agenda steal-cost quote.");
  if (
    installedProgram &&
    (card.controller !== "runner" ||
      !Number.isSafeInteger(installedProgram.memoryCost) ||
      installedProgram.memoryCost < 0)
  ) {
    throw new Error("Invalid public installed-as-Runner-program projection.");
  }
  return {
    ...(() => {
      const q = sanitizeCorpStartIncomeQuote(card);
      return q ? { corpStartIncomeQuote: q } : {};
    })(),
    instanceId: card.instanceId,
    ...(stealQuote ? { effectiveStealCostQuote: { ...stealQuote } } : {}),
    known: card.known,
    ...(card.known && card.orderedHostedPrograms
      ? {
          orderedHostedPrograms: card.orderedHostedPrograms.map(
            ({ instanceId, definitionId, title, inPlay }) => ({
              instanceId,
              definitionId,
              title,
              inPlay,
            }),
          ),
        }
      : {}),
    ...(card.title !== undefined ? { title: card.title } : {}),
    ...(card.definitionId !== undefined
      ? { definitionId: card.definitionId }
      : {}),
    ...(card.type !== undefined ? { type: card.type } : {}),
    ...(card.subtypes !== undefined ? { subtypes: card.subtypes.slice() } : {}),
    ...(card.rulesText !== undefined ? { rulesText: card.rulesText } : {}),
    ...(card.cost !== undefined ? { cost: card.cost } : {}),
    ...(card.known && card.playCost !== undefined
      ? {
          playCost:
            card.playCost.kind === "fixed"
              ? { ...card.playCost }
              : {
                  ...card.playCost,
                  maximumX: { ...card.playCost.maximumX },
                },
        }
      : {}),
    ...(card.installCost !== undefined
      ? { installCost: card.installCost }
      : {}),
    ...(card.memoryCost !== undefined ? { memoryCost: card.memoryCost } : {}),
    ...(card.known && card.programReserve
      ? { programReserve: sanitizeProgramReserve(card.programReserve) }
      : {}),
    ...(installedProgram
      ? {
          installedAsRunnerProgram: {
            memoryCost: installedProgram.memoryCost,
            ...(installedProgram.scoreAsAgendaAction === true
              ? { scoreAsAgendaAction: true as const }
              : {}),
            ...(installedProgram.removeFromGameOnLeavePlay === true
              ? { removeFromGameOnLeavePlay: true as const }
              : {}),
            ...(installedProgram.originalType !== undefined
              ? { originalType: installedProgram.originalType }
              : {}),
          },
        }
      : {}),
    ...(card.memoryLimitBonus !== undefined
      ? { memoryLimitBonus: card.memoryLimitBonus }
      : {}),
    ...(card.maxHandSizeBonus !== undefined
      ? { maxHandSizeBonus: card.maxHandSizeBonus }
      : {}),
    ...(card.rezCost !== undefined ? { rezCost: card.rezCost } : {}),
    ...(card.baseLink !== undefined ? { baseLink: card.baseLink } : {}),
    ...(card.rezzed !== undefined ? { rezzed: card.rezzed } : {}),
    ...(card.known &&
    card.type === "ice" &&
    card.rezzed === false &&
    card.temporaryTurnRezLocked === true
      ? { temporaryTurnRezLocked: true as const }
      : {}),

    ...(card.faceup !== undefined ? { faceup: card.faceup } : {}),
    ...(card.maintenance === true ? { maintenance: true as const } : {}),
    ...(card.advancementCounters !== undefined
      ? { advancementCounters: card.advancementCounters }
      : {}),
    ...(card.advancementRequirement !== undefined
      ? { advancementRequirement: card.advancementRequirement }
      : {}),
    ...(card.known && card.overadvanceThreshold !== undefined
      ? { overadvanceThreshold: card.overadvanceThreshold }
      : {}),
    ...(card.known && card.overadvanceReward !== undefined
      ? { overadvanceReward: card.overadvanceReward }
      : {}),
    ...(card.strength !== undefined ? { strength: card.strength } : {}),
    ...(card.known &&
    (card.strengthDebt !== undefined ||
      card.strengthDebtAfterEncounter !== undefined)
      ? (() => {
          for (const debt of [
            card.strengthDebt,
            card.strengthDebtAfterEncounter,
          ])
            if (
              debt !== undefined &&
              (!Number.isSafeInteger(debt) || debt <= 0)
            )
              throw Error("invalid_visible_breaker_strength_debt");
          return {
            ...(card.strengthDebt !== undefined
              ? { strengthDebt: card.strengthDebt }
              : {}),
            ...(card.strengthDebtAfterEncounter !== undefined
              ? { strengthDebtAfterEncounter: card.strengthDebtAfterEncounter }
              : {}),
          };
        })()
      : {}),
    ...(randomRunStrengthState ? { randomRunStrengthState } : {}),
    ...(card.known && card.strengthAfterEncounter !== undefined
      ? { strengthAfterEncounter: card.strengthAfterEncounter }
      : {}),
    ...(card.known && card.conditionalEncounterStrength !== undefined
      ? (() => {
          if (
            !Number.isSafeInteger(card.conditionalEncounterStrength) ||
            card.strength === undefined
          )
            throw Error("invalid_current_conditional_breaker_strength");
          return {
            conditionalEncounterStrength: card.conditionalEncounterStrength,
          };
        })()
      : {}),
    ...(card.selectedSubtype !== undefined
      ? { selectedSubtype: card.selectedSubtype }
      : {}),
    ...(card.agendaPoints !== undefined
      ? { agendaPoints: card.agendaPoints }
      : {}),
    ...(card.runnerAgendaSubtypeStealBonus === 1 &&
    card.known !== false &&
    card.type === "agenda"
      ? { runnerAgendaSubtypeStealBonus: 1 as const }
      : {}),
    ...(card.trashCost !== undefined ? { trashCost: card.trashCost } : {}),
    ...(card.counters !== undefined ? { counters: { ...card.counters } } : {}),
    ...(card.known && card.faceup && !card.maintenance && card.runnerCentralRunCreditBanks &&
        Object.keys(card.runnerCentralRunCreditBanks).length > 0 &&
        Object.entries(card.runnerCentralRunCreditBanks).every(([server, amount]) =>
          ["hq", "rd", "archives"].includes(server) && Number.isSafeInteger(amount) && Number(amount) > 0)
      ? { runnerCentralRunCreditBanks: { ...card.runnerCentralRunCreditBanks } }
      : {}),
    ...(card.counterDisplays !== undefined
      ? { counterDisplays: card.counterDisplays.map(sanitizeCounterDisplay) }
      : {}),
    ...(card.lifecycleMarkers !== undefined
      ? {
          lifecycleMarkers: card.lifecycleMarkers.map((marker) => ({
            ...marker,
          })),
        }
      : {}),
    ...(card.concealed !== undefined ? { concealed: card.concealed } : {}),
    ...(card.hiddenRunnerResource !== undefined
      ? { hiddenRunnerResource: card.hiddenRunnerResource }
      : {}),
    ...(options.allowRunnerPaymentSupport &&
    card.known &&
    card.runnerPaymentSupportAbilities
      ? {
          runnerPaymentSupportAbilities: card.runnerPaymentSupportAbilities.map(
            (ability) => ({
              sourceAbilityId: ability.sourceAbilityId,
              capabilityKey: ability.capabilityKey,
              timing: ability.timing,
              label: ability.label,
              creditCost: ability.creditCost,
              gainCredits: ability.gainCredits,
              trashesSource: ability.trashesSource,
            }),
          ),
        }
      : {}),
    ...(card.hostedOn !== undefined ? { hostedOn: card.hostedOn } : {}),
    ...(card.known && card.deckHost?.capacity === 2 && [card.deckHost.activeDeckCount, card.deckHost.parkedDeckCount].every((n) => Number.isSafeInteger(n) && n >= 0) && card.deckHost.activeDeckCount <= 1 && card.deckHost.activeDeckCount + card.deckHost.parkedDeckCount <= 2 ? { deckHost: { ...card.deckHost } } : {}),
    ...(card.currentTraceIceRezQuotes && card.known && card.owner === "corp"
      ? {
          currentTraceIceRezQuotes: card.currentTraceIceRezQuotes.map((q) => ({
            actionId: q.actionId,
            sourceCardInstanceId: q.sourceCardInstanceId,
            targetServerId: q.targetServerId,
            stateVersion: q.stateVersion,
            runId: q.runId,
            rezCredits: q.rezCredits,
            ...(q.variableValue !== undefined
              ? { variableValue: q.variableValue }
              : {}),
            corpBid: q.corpBid,
            corpTraceStrength: q.corpTraceStrength,
            maximumRunnerTraceStrength: q.maximumRunnerTraceStrength,
            runnerCanBreak: q.runnerCanBreak,
            guaranteedRunEnd: q.guaranteedRunEnd,
          })),
        }
      : {}),
    ...(card.currentPassTaxRezQuote && card.known && card.owner === "corp"
      ? {
          currentPassTaxRezQuote: {
            actionId: card.currentPassTaxRezQuote.actionId,
            sourceCardInstanceId:
              card.currentPassTaxRezQuote.sourceCardInstanceId,
            targetServerId: card.currentPassTaxRezQuote.targetServerId,
            stateVersion: card.currentPassTaxRezQuote.stateVersion,
            runId: card.currentPassTaxRezQuote.runId,
            rezCredits: card.currentPassTaxRezQuote.rezCredits,
            creditsPerPass: card.currentPassTaxRezQuote.creditsPerPass,
            remainingPasses: card.currentPassTaxRezQuote.remainingPasses,
            remainingPassCredits:
              card.currentPassTaxRezQuote.remainingPassCredits,
            runnerSpendableCredits:
              card.currentPassTaxRezQuote.runnerSpendableCredits,
          },
        }
      : {}),
    ...(card.owner !== undefined ? { owner: card.owner } : {}),
    ...(card.controller !== undefined ? { controller: card.controller } : {}),
    ...(discardStrength && boosted
      ? {
          corpDiscardHqStrength: {
            stateVersion: discardStrength.stateVersion,
            serverId: discardStrength.serverId,
            assumption: discardStrength.assumption,
            quote: boosted,
          },
        }
      : {}),
    ...(sanitizedAugmentation
      ? { runnerFutureEncounterAugmentation: sanitizedAugmentation }
      : {}),
    ...(effectiveRunQuoteUnavailable ? { effectiveRunQuoteUnavailable } : {}),
    ...(sanitizedEffectiveRunQuote
      ? {
          effectiveRunQuote: sanitizedEffectiveRunQuote,
        }
      : {}),
    ...(sanitizedEffectivePostRezRunQuote
      ? { effectivePostRezRunQuote: sanitizedEffectivePostRezRunQuote }
      : {}),
    ...(options.allowRunnerKnownIceRezQuotes === true
      ? { runnerKnownIceRezQuotes: true as const }
      : {}),
    ...(base || alternate
      ? {
          runnerSubtypeRezQuotes: {
            ...(base ? { base } : {}),
            ...(alternate ? { alternate } : {}),
          },
        }
      : {}),
    ...(sanitizedPostRezActionQuotes.length > 0
      ? { effectivePostRezActionRunQuotes: sanitizedPostRezActionQuotes }
      : {}),
    ...(includeEffectiveRezCostQuote && effectiveRezCostQuote
      ? {
          effectiveRezCostQuote: sanitizeInstalledCorpRezCostQuote(
            effectiveRezCostQuote,
          ),
        }
      : {}),
    ...(includeEffectiveRezResourceExchangeQuote &&
    effectiveRezResourceExchangeQuote
      ? {
          effectiveRezResourceExchangeQuote:
            sanitizeInstalledCorpIceRezResourceExchangeQuote(
              effectiveRezResourceExchangeQuote,
            ),
        }
      : {}),
    ...(currentEncounterDefenseQuotes.length > 0
      ? { currentEncounterDefenseQuotes }
      : {}),
    ...(sanitizedEffectiveRezActionResourceExchangeQuotes.length > 0
      ? {
          effectiveRezActionResourceExchangeQuotes:
            sanitizedEffectiveRezActionResourceExchangeQuotes,
        }
      : {}),
    ...(includeScoreContinuationQuote && scoreContinuationQuote
      ? {
          scoreContinuationQuote: sanitizeInstalledCorpScoreContinuationQuote(
            scoreContinuationQuote,
            expectedCorpCreditGainDebt,
          ),
        }
      : {}),
    ...(sanitizedCounterBankPreparationQuote
      ? {
          counterBankPreparationQuote: sanitizedCounterBankPreparationQuote,
        }
      : {}),
    ...(sanitizedRestrictedBank
      ? { restrictedCreditBankQuote: sanitizedRestrictedBank }
      : {}),
  };
}
