import {
  CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND,
  readCorpSuccessfulRunInterventionSource,
  type CorpIceInstallChoiceQuote,
  RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
  isCardDefinitionId,
  type LegalAction,
  type PlayerView,
  type Side,
  type VisibleCard,
  type VisibleChoiceRequest,
} from "@netgrid/shared";
import { sanitizeRunnerTrashPreventionQuote } from "../actions/runner-trash-prevention-quote";
import { sanitizeCorpRunStartOptionQuote } from "../actions/corp-run-start-option-quote";
import { sanitizeRunnerProgramTrashQuote } from "../actions/runner-program-trash-quote";
import { sanitizeRunnerPreventionOptionQuote } from "../actions/runner-prevention-option-quote";
import { sanitizeRunnerRunPaymentQuote } from "../actions/runner-run-payment-quote";
import { validateRunnerRunStartExposureQuote } from "../actions/runner-run-start-exposure-facts";
import { sanitizeVisibleEffectiveIceRunQuote } from "../actions/visible-effective-ice-run-quote";
import { currentRunStartIceMoveTarget } from "../actions/run-start-ice-move-facts";
import { currentRunStartIceStrengthTarget } from "../actions/run-start-ice-strength-facts";
import { sanitizeSubroutineModeQuote } from "../actions/printed-subroutine-choice-facts";
import {
  validateCorpDrawChoiceQuote,
  currentPrintedDrawBinding,
} from "../actions/corp-draw-choice-quote";
import { sanitizeCorpArchivesRootRezQuote } from "../runtime/corp-archives-root-input";
import { sanitizeCorpStartDrawQuote } from "../runtime/corp-start-draw-quote-input";
import {
  forcedIceRezChoiceIceId,
  sanitizeForcedIceRezChoiceQuote,
} from "../runtime/forced-ice-rez-choice-quote";
import { validateCorpIceRezPaymentFacts } from "../actions/corp-ice-rez-payment-facts";
import { LEGAL_ACTION_PAYLOAD_KEYS } from "./action-fields";
import {
  isNonEmptyString,
  isNonNegativeSafeInteger,
  sanitizeAllowedPrimitiveRecord,
  sanitizePrimitive,
} from "./values";
import {
  sanitizeVisibleCard,
  sanitizeVisibleCardWithOptions,
} from "./visible-card";
import { sanitizeAgendaPurgeArchivesProtectionQuote } from "./archives-protection";
import { sanitizeChoiceContinuation } from "./choice-continuation";
import { sanitizeCorpOptionalRezChoiceQuote } from "./optional-rez";
import { sanitizeRunnerRunContinuationBoard } from "./continuation-board";
import { sanitizeChoiceOptionMetadata } from "./choice-metadata";

const CORP_ICE_INSTALL_PROJECTION_KEYS = new Set(
  [...LEGAL_ACTION_PAYLOAD_KEYS].filter((key) => key.startsWith("postInstall")),
);

export function sanitizeVisibleChoiceRequest(
  choice: VisibleChoiceRequest,
  run: PlayerView["run"],
  playerViewStateVersion: number,
  playerViewSide: Side,
  ownCredits: number,
  ownAgendaPoints: number,
  ownScoreArea: readonly VisibleCard[],
  ownGrip: readonly VisibleCard[],
  ownRig: readonly VisibleCard[],
  servers: readonly PlayerView["servers"][number][],
  sanitizeLegalAction: (action: LegalAction) => LegalAction,
): VisibleChoiceRequest {
  const runStartExposure = validateRunnerRunStartExposureQuote(choice, run);
  const stackSearchResolution = sanitizeStackSearchResolution(
    choice.stackSearchResolution,
  );
  const cardSearchPresentation = sanitizeCardSearchPresentation(
    choice.cardSearchPresentation,
  );
  const continuation = sanitizeChoiceContinuation(
    choice.continuation,
    playerViewStateVersion,
    playerViewSide,
    choice.side,
    choice.sourceCardInstanceId,
    choice.sourceCardDefinitionId,
  );
  const corpStartDrawQuote = sanitizeCorpStartDrawQuote(
    choice,
    playerViewStateVersion,
    playerViewSide,
  );
  const candidatePayment = choice.traceCorpPayment;
  const iceRezPayment =
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    choice.source === "corp.ice_rez_payment" &&
    choice.stateVersion === playerViewStateVersion
      ? validateCorpIceRezPaymentFacts(choice.corpIceRezPayment)
      : undefined;
  const traceCorpPayment =
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    choice.stateVersion === playerViewStateVersion &&
    /^trace:\d+:corp_payment$/.test(choice.source) &&
    candidatePayment &&
    Number.isSafeInteger(candidatePayment.bid) &&
    Number.isSafeInteger(candidatePayment.minimumSpecializedAmount) &&
    Number.isSafeInteger(candidatePayment.requiredTraceCounters)
      ? candidatePayment
      : undefined;
  const agendaPurgeArchivesProtectionQuote =
    sanitizeAgendaPurgeArchivesProtectionQuote(
      choice,
      playerViewStateVersion,
      playerViewSide,
    );
  const forcedIceId =
    playerViewSide === "corp" && choice.side === "corp"
      ? forcedIceRezChoiceIceId(choice.source, playerViewStateVersion)
      : undefined;
  const forcedServer =
    forcedIceId === undefined
      ? undefined
      : servers.find((server) =>
          server.ice.some((ice) => ice.instanceId === forcedIceId),
        );
  const forcedIce = forcedServer?.ice.find(
    (ice) => ice.instanceId === forcedIceId,
  );
  return {
    choiceId: choice.choiceId,
    side: choice.side,
    source: choice.source,
    ...(choice.resolutionKind === "corp_credit_gain_allocation" &&
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    choice.stateVersion === playerViewStateVersion &&
    choice.kind === "select_option"
      ? { resolutionKind: choice.resolutionKind }
      : {}),
    ...(playerViewSide === choice.side &&
    isNonEmptyString(choice.sourceCardInstanceId)
      ? { sourceCardInstanceId: choice.sourceCardInstanceId }
      : {}),
    ...(playerViewSide === choice.side &&
    isCardDefinitionId(choice.sourceCardDefinitionId)
      ? { sourceCardDefinitionId: choice.sourceCardDefinitionId }
      : {}),
    ...(continuation ? { continuation } : {}),
    ...(runStartExposure ? { runnerRunStartExposure: runStartExposure } : {}),
    ...(corpStartDrawQuote ? { corpStartDrawQuote } : {}),
    ...(iceRezPayment ? { corpIceRezPayment: iceRezPayment } : {}),
    ...(traceCorpPayment
      ? {
          traceCorpPayment: {
            bid: traceCorpPayment.bid,
            minimumSpecializedAmount: traceCorpPayment.minimumSpecializedAmount,
            requiredTraceCounters: traceCorpPayment.requiredTraceCounters,
          },
        }
      : {}),
    ...(agendaPurgeArchivesProtectionQuote
      ? { agendaPurgeArchivesProtectionQuote }
      : {}),
    prompt: choice.prompt,
    kind: choice.kind,
    options: choice.options.map((option) => {
      const drawChoiceQuote =
        playerViewSide === "corp" && choice.side === "corp"
          ? validateCorpDrawChoiceQuote(
              choice,
              option,
              currentPrintedDrawBinding(choice, servers),
            )
          : undefined;
      const value = sanitizePrimitive(option.value);
      let metadata = sanitizeChoiceOptionMetadata(
        option.metadata,
        ownRig,
        servers,
      );
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source === "successful_run.program_reserve" &&
        option.id !== "decline"
      ) {
        const discount = option.metadata?.installDiscount;
        if (
          typeof discount !== "number" ||
          !Number.isSafeInteger(discount) ||
          discount < 0 ||
          !isNonEmptyString(option.metadata?.targetCardInstanceId) ||
          !isCardDefinitionId(option.metadata?.targetDefinitionId) ||
          !["hq", "rd", "archives"].includes(
            option.metadata?.successfulRunServerId ?? "",
          ) ||
          value !== option.id ||
          option.id !== option.metadata.targetCardInstanceId
        )
          throw Error("invalid_program_reserve_option");
        metadata = {
          ...metadata,
          targetCardInstanceId: option.metadata.targetCardInstanceId,
          targetDefinitionId: option.metadata.targetDefinitionId,
          installDiscount: discount,
          successfulRunServerId: option.metadata.successfulRunServerId!,
        };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source === "successful_run.tags_for_credits" &&
        option.id === "take_tags"
      ) {
        const tagAmount = option.metadata?.tagAmount;
        const creditAmount = option.metadata?.creditAmount;
        if (
          choice.stateVersion !== playerViewStateVersion ||
          !isNonEmptyString(choice.sourceCardInstanceId) ||
          !isCardDefinitionId(choice.sourceCardDefinitionId) ||
          value !== "take_tags" ||
          typeof tagAmount !== "number" ||
          !Number.isSafeInteger(tagAmount) ||
          tagAmount <= 0 ||
          typeof creditAmount !== "number" ||
          !Number.isSafeInteger(creditAmount) ||
          creditAmount <= 0
        )
          throw Error("invalid_successful_run_tag_credit_metadata");
        metadata = { tagAmount, creditAmount };
      }
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        (choice.source === "ice_encounter.optional_counter_subroutine" ||
          choice.source === "ice_encounter.optional_strength_counter") &&
        option.id === "use"
      ) {
        const amount = option.metadata?.amount;
        if (
          choice.stateVersion !== playerViewStateVersion ||
          typeof amount !== "number" ||
          !Number.isSafeInteger(amount) ||
          amount <= 0
        )
          throw Error("invalid_encounter_augmentation_counter_metadata");
        metadata = { ...metadata, amount };
        if (choice.source === "ice_encounter.optional_strength_counter") {
          const strength = option.metadata?.strength;
          if (
            typeof strength !== "number" ||
            !Number.isSafeInteger(strength) ||
            strength <= 0
          )
            throw Error("invalid_encounter_augmentation_strength_metadata");
          metadata = { ...metadata, strength };
        }
      }
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source.startsWith("corp.start_of_run_redirect:") &&
        option.id.startsWith("ice_move_")
      ) {
        const context = /^corp\.start_of_run_redirect:\d+:([^:]+)$/.exec(
          choice.source,
        );
        if (
          choice.stateVersion !== playerViewStateVersion ||
          !context ||
          !currentRunStartIceMoveTarget(servers, context[1]!, option)
        )
          throw Error("invalid_run_start_ice_move_metadata");
        metadata = { ...option.metadata };
      }
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source.startsWith("corp.start_of_run_redirect:") &&
        option.id.startsWith("ice_strength_")
      ) {
        const context = /^corp\.start_of_run_redirect:\d+:([^:]+)$/.exec(
          choice.source,
        );
        if (
          choice.stateVersion !== playerViewStateVersion ||
          !context ||
          !currentRunStartIceStrengthTarget(servers, context[1]!, option)
        )
          throw Error("invalid_run_start_ice_strength_metadata");
        metadata = { ...option.metadata };
      }
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source.startsWith("corp_hand_archive.hq_before_access:") &&
        option.id === "overload_zero"
      ) {
        const m = option.metadata;
        if (
          value !== 0 ||
          choice.stateVersion !== playerViewStateVersion ||
          m?.optionKind !== "overload_without_targets" ||
          m.maintenanceSourceCardId !== choice.sourceCardInstanceId ||
          !servers.some((server) =>
            server.root.some(
              (card) =>
                card.known &&
                card.rezzed &&
                !card.maintenance &&
                card.controller === "corp" &&
                card.owner === "corp" &&
                card.instanceId === choice.sourceCardInstanceId &&
                card.definitionId === choice.sourceCardDefinitionId,
            ),
          )
        )
          throw Error("invalid_corp_hand_archive_zero_overload_metadata");
        metadata = {
          optionKind: "overload_without_targets",
          maintenanceSourceCardId: m.maintenanceSourceCardId!,
        };
      }
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source.startsWith("corp_hand_archive.") &&
        option.metadata?.targetCardInstanceId !== undefined
      ) {
        const m = option.metadata;
        if (
          typeof value !== "string" ||
          m.targetCardInstanceId !== value ||
          !isCardDefinitionId(m.targetDefinitionId)
        )
          throw Error("invalid_corp_hand_archive_target_metadata");
        metadata = {
          ...metadata,
          targetCardInstanceId: m.targetCardInstanceId,
          targetDefinitionId: m.targetDefinitionId,
        };
        if (choice.source.startsWith("corp_hand_archive.access_recovery:")) {
          if (
            m.sourceCardInstanceId !== choice.sourceCardInstanceId ||
            m.maintenanceSourceCardId !== choice.sourceCardInstanceId ||
            typeof m.creditCost !== "number" ||
            !Number.isSafeInteger(m.creditCost) ||
            m.creditCost < 0 ||
            !servers.some((s) =>
              s.root.some(
                (c) =>
                  c.instanceId === m.sourceCardInstanceId &&
                  c.known &&
                  c.controller === "corp",
              ),
            )
          )
            throw Error("invalid_corp_hand_archive_recovery_cost");
          metadata = {
            ...metadata,
            sourceCardInstanceId: m.sourceCardInstanceId!,
            maintenanceSourceCardId: m.maintenanceSourceCardId!,
            creditCost: m.creditCost,
          };
        }
      }
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source ===
          `scored_agenda.draw_or_install:${choice.sourceCardInstanceId}`
      ) {
        const m = option.metadata;
        if (option.id === "draw") {
          if (
            value !== "draw" ||
            !Number.isSafeInteger(m?.amount) ||
            m!.amount! < 1
          )
            throw Error("score_build_draw_metadata_invalid");
          metadata = { ...metadata, amount: m!.amount! };
        } else if (m?.secondaryAmount !== undefined) {
          if (!Number.isSafeInteger(m.secondaryAmount) || m.secondaryAmount < 1)
            throw Error("score_build_replacement_metadata_invalid");
          metadata = { ...metadata, secondaryAmount: m.secondaryAmount };
        }
      }
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source === "corp.install_hq_upgrades_same_fort"
      ) {
        const m = option.metadata;
        if (
          typeof value !== "string" ||
          m?.targetCardInstanceId !== value ||
          !isCardDefinitionId(m.targetDefinitionId) ||
          !m.targetServerId ||
          (m.targetServerId !== "new_remote" &&
            !servers.some((s) => s.id === m.targetServerId)) ||
          !Number.isSafeInteger(m.creditCost) ||
          m.creditCost! < 0 ||
          !Number.isSafeInteger(m.secondaryAmount) ||
          m.secondaryAmount! < 0
        )
          throw Error("hq_upgrade_install_metadata_invalid");
        metadata = {
          ...metadata,
          targetCardInstanceId: value,
          targetDefinitionId: m.targetDefinitionId,
          targetServerId: m.targetServerId,
          creditCost: m.creditCost!,
          secondaryAmount: m.secondaryAmount!,
        };
      }
      if (choice.source === "successful_run.tag_toll") {
        const m = option.metadata;
        if (
          playerViewSide !== "runner" ||
          choice.side !== "runner" ||
          choice.stateVersion !== playerViewStateVersion ||
          !isCardDefinitionId(choice.sourceCardDefinitionId) ||
          !choice.sourceCardInstanceId ||
          !["pay", "take_tag"].includes(option.id) ||
          value !== option.id ||
          typeof m?.creditCost !== "number" ||
          !Number.isSafeInteger(m.creditCost) ||
          m.creditCost < 0 ||
          typeof m.amount !== "number" ||
          !Number.isSafeInteger(m.amount) ||
          m.amount <= 0 ||
          !servers.some((s) => s.id === m.targetServerId)
        )
          throw Error("successful_run_tag_toll_metadata_invalid");
        metadata = {
          creditCost: m.creditCost,
          amount: m.amount,
          targetServerId: m.targetServerId!,
        };
      }
      const scoredInstallServerId = option.metadata?.targetServerId;
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        (choice.source ===
          `card_implementation.score_install_hq_ice_on_distinct_forts:${choice.sourceCardInstanceId}` ||
          choice.source ===
            `scored_agenda.draw_or_install:${choice.sourceCardInstanceId}`) &&
        typeof scoredInstallServerId === "string" &&
        (scoredInstallServerId === "new_remote" ||
          servers.some((server) => server.id === scoredInstallServerId))
      )
        metadata = { ...metadata, targetServerId: scoredInstallServerId };
      const source = option.metadata?.traceCorpPaymentSource;
      const iceRezSource = option.metadata?.corpIceRezPaymentSource;
      if (iceRezPayment && iceRezSource) {
        const current = iceRezPayment.sources.find(
          (s) => s.sourceCardInstanceId === iceRezSource.sourceCardInstanceId,
        );
        if (current && JSON.stringify(current) === JSON.stringify(iceRezSource))
          metadata = { ...metadata, corpIceRezPaymentSource: { ...current } };
      }
      if (
        traceCorpPayment &&
        source &&
        (source.kind === "corp_trace_bit_pool" ||
          source.kind === "corp_trace_counter_pool") &&
        Number.isSafeInteger(source.maxAmount) &&
        Number.isSafeInteger(source.recommendedAmount)
      ) {
        metadata = {
          ...metadata,
          traceCorpPaymentSource: {
            kind: source.kind,
            maxAmount: source.maxAmount,
            recommendedAmount: source.recommendedAmount,
          },
        };
      }
      const runnerStartDelayedAgendaPoints =
        option.metadata?.runnerStartDelayedAgendaPoints;
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.kind === "select_cards" &&
        choice.visibility === "hidden_info_barrier" &&
        choice.stateVersion === playerViewStateVersion &&
        choice.source === "runner_start.order:" + playerViewStateVersion &&
        typeof value === "string" &&
        option.id === "source_" + value &&
        isNonNegativeSafeInteger(runnerStartDelayedAgendaPoints)
      ) {
        metadata = { ...metadata, runnerStartDelayedAgendaPoints };
      }
      const optionKind = option.metadata?.optionKind;
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        ([
          "v120.event_modification.prevent",
          "v120.event_modification.avoid",
        ].includes(choice.source) ||
          choice.source.startsWith("v120.event_modification.trash_targets:")) &&
        option.metadata?.preventionSourceIndex !== undefined
      ) {
        const m = option.metadata;
        if (
          !Number.isSafeInteger(m.preventionSourceIndex) ||
          m.preventionSourceIndex! < 0 ||
          typeof m.sourceCardInstanceId !== "string" ||
          !ownRig.some(
            (c) => c.instanceId === m.sourceCardInstanceId && c.known,
          ) ||
          !Number.isSafeInteger(m.creditCost) ||
          m.creditCost! < 0 ||
          !Number.isSafeInteger(m.amount) ||
          m.amount! <= 0 ||
          (m.maintenanceSourceCardId !== undefined &&
            m.maintenanceSourceCardId !== m.sourceCardInstanceId) ||
          (m.tagAvoidanceDrawAmount !== undefined &&
            (!Number.isSafeInteger(m.tagAvoidanceDrawAmount) ||
              m.tagAvoidanceDrawAmount <= 0))
        )
          throw Error("invalid_current_maintenance_prevention_option");
        metadata = {
          ...metadata,
          sourceCardInstanceId: m.sourceCardInstanceId,
          preventionSourceIndex: m.preventionSourceIndex!,
          ...(m.optionKind === "select_protected_cards" ||
          m.optionKind === "protect_installed_card"
            ? { optionKind: m.optionKind }
            : {}),
          ...(m.optionKind === "protect_installed_card" &&
          typeof m.targetCardInstanceId === "string" &&
          ownRig.some((c) => c.known && c.instanceId === m.targetCardInstanceId)
            ? { targetCardInstanceId: m.targetCardInstanceId }
            : {}),
          creditCost: m.creditCost!,
          ...(m.preventionPoolCreditCost !== undefined &&
          Number.isSafeInteger(m.preventionPoolCreditCost) &&
          m.preventionPoolCreditCost >= 0 &&
          m.preventionPoolCreditCost <= m.creditCost!
            ? { preventionPoolCreditCost: m.preventionPoolCreditCost }
            : {}),
          amount: m.amount!,
          ...(m.maintenanceSourceCardId
            ? { maintenanceSourceCardId: m.maintenanceSourceCardId }
            : {}),
          ...(m.tagAvoidanceDrawAmount !== undefined
            ? { tagAvoidanceDrawAmount: m.tagAvoidanceDrawAmount }
            : {}),
        };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.stateVersion === playerViewStateVersion &&
        choice.source === "v120.event_modification.avoid" &&
        optionKind === "prevent_tag" &&
        option.metadata?.tagAvoidanceSpendsMeatProtectionWhileTagged === true
      ) {
        metadata = {
          ...metadata,
          tagAvoidanceSpendsMeatProtectionWhileTagged: true,
        };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source === "v120.event_modification.prevent" &&
        optionKind === "prevent_damage"
      ) {
        const amount = option.metadata?.amount;
        if (
          typeof amount !== "number" ||
          !Number.isSafeInteger(amount) ||
          amount <= 0
        )
          throw new Error("invalid_runner_damage_prevention_amount");
        metadata = { ...metadata, optionKind, amount };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source === "v120.event_modification.interrupt" &&
        (optionKind === "backup_trashed_programs" ||
          optionKind === "allow_trash")
      ) {
        if (
          optionKind === "backup_trashed_programs" &&
          (!metadata?.sourceCardInstanceId ||
            !Number.isSafeInteger(option.metadata?.amount) ||
            Number(option.metadata?.amount) <= 0)
        )
          throw new Error("invalid_runner_program_backup_source_binding");
        metadata = { ...metadata, optionKind };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source.startsWith("v120.event_modification.trash_targets:") &&
        optionKind === "backup_program_target"
      ) {
        const target = option.metadata?.targetCardInstanceId;
        if (
          !target ||
          !ownRig.some(
            (card) =>
              card.known &&
              card.type === "program" &&
              card.instanceId === target,
          )
        )
          throw new Error("invalid_runner_program_backup_target_binding");
        metadata = { ...metadata, optionKind, targetCardInstanceId: target };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source === "v121.replacement.damage" &&
        (option.metadata?.optionKind === "flatline_replacement_from_grip" ||
          option.metadata?.optionKind === "flatline_replacement_installed" ||
          option.metadata?.optionKind === "play_identity_donor" ||
          option.metadata?.optionKind === "do_not_replace")
      ) {
        metadata = {
          ...metadata,
          optionKind: option.metadata.optionKind,
          ...(Number.isSafeInteger(option.metadata.amount) &&
          Number(option.metadata.amount) > 0
            ? { amount: Number(option.metadata.amount) }
            : {}),
        };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source === "v121.replacement.damage" &&
        option.metadata?.sourceCardInstanceId !== undefined
      ) {
        const sourceId = option.metadata.sourceCardInstanceId;
        if (
          !isNonEmptyString(sourceId) ||
          ![...ownGrip, ...ownRig].some(
            (card) => card.known && card.instanceId === sourceId,
          )
        ) {
          throw new Error("invalid_runner_damage_replacement_source_binding");
        }
        metadata = { ...metadata, sourceCardInstanceId: sourceId };
      }
      if (
        metadata &&
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        readCorpSuccessfulRunInterventionSource(choice.source)?.kind ===
          CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND &&
        option.metadata
      ) {
        const kinds = option.metadata.temporaryEncounterSubroutineTypes;
        const additional =
          option.metadata.temporaryEncounterHasAdditionalMechanics;
        if (
          Array.isArray(kinds) &&
          kinds.every((kind) => typeof kind === "string") &&
          typeof additional === "boolean"
        ) {
          metadata.temporaryEncounterSubroutineTypes = [...kinds];
          metadata.temporaryEncounterHasAdditionalMechanics = additional;
        }
        if (
          typeof option.metadata.temporaryEncounterBreakQuoteJson === "string"
        ) {
          metadata.temporaryEncounterBreakQuoteJson =
            option.metadata.temporaryEncounterBreakQuoteJson;
        }
      }
      if (
        metadata &&
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source.startsWith("p3_35.access_payment:") &&
        typeof option.metadata?.accessPaymentNoOpCertified === "boolean"
      ) {
        metadata.accessPaymentNoOpCertified =
          option.metadata.accessPaymentNoOpCertified;
      }
      const hqInstallRezOptionQuote = sanitizeCorpOptionalRezChoiceQuote(
        option.hqInstallRezOptionQuote,
        {
          choiceId: choice.choiceId,
          optionId: option.id,
          stateVersion: playerViewStateVersion,
          choiceStateVersion: choice.stateVersion,
          actorPrivateCorpChoice:
            playerViewSide === "corp" && choice.side === "corp",
          optionValue: option.value,
          optionCard: option.card,
          ownCredits,
          ownAgendaPoints,
          ownScoreArea,
          servers,
        },
      );
      const offeredIceInstall = option.corpIceInstallQuote;
      if (
        offeredIceInstall &&
        (playerViewSide !== "corp" ||
          choice.side !== "corp" ||
          offeredIceInstall.schemaVersion !== 1 ||
          offeredIceInstall.stateVersion !== playerViewStateVersion ||
          choice.stateVersion !== playerViewStateVersion ||
          offeredIceInstall.choiceId !== choice.choiceId ||
          offeredIceInstall.optionId !== option.id ||
          offeredIceInstall.sourceCardInstanceId !==
            choice.sourceCardInstanceId ||
          offeredIceInstall.sourceDefinitionId !==
            choice.sourceCardDefinitionId ||
          offeredIceInstall.cardId !== option.value ||
          offeredIceInstall.targetServerId !==
            option.metadata?.targetServerId ||
          offeredIceInstall.installCredits !== option.metadata?.creditCost ||
          typeof offeredIceInstall.actionId !== "string" ||
          !Number.isSafeInteger(offeredIceInstall.definitionId) ||
          offeredIceInstall.definitionId <= 0 ||
          !Number.isSafeInteger(offeredIceInstall.installCredits) ||
          offeredIceInstall.installCredits < 0 ||
          !offeredIceInstall.projection)
      )
        throw Error("corp_ice_install_choice_quote_invalid");
      const corpIceInstallQuote = offeredIceInstall
        ? ({
            schemaVersion: offeredIceInstall.schemaVersion,
            actionId: offeredIceInstall.actionId,
            stateVersion: offeredIceInstall.stateVersion,
            choiceId: offeredIceInstall.choiceId,
            optionId: offeredIceInstall.optionId,
            sourceCardInstanceId: offeredIceInstall.sourceCardInstanceId,
            sourceDefinitionId: offeredIceInstall.sourceDefinitionId,
            cardId: offeredIceInstall.cardId,
            definitionId: offeredIceInstall.definitionId,
            targetServerId: offeredIceInstall.targetServerId,
            installCredits: offeredIceInstall.installCredits,
            projection: sanitizeAllowedPrimitiveRecord(
              offeredIceInstall.projection,
              CORP_ICE_INSTALL_PROJECTION_KEYS,
            ),
          } satisfies CorpIceInstallChoiceQuote)
        : undefined;
      const forcedIceRezQuote =
        playerViewSide === "corp" && choice.side === "corp"
          ? sanitizeForcedIceRezChoiceQuote(
              option.forcedIceRezQuote,
              {
                choice,
                option,
                stateVersion: playerViewStateVersion,
                ownCredits,
                ownAgendaPoints,
                ice: forcedIce,
                serverId: forcedServer?.id,
              },
              sanitizeVisibleEffectiveIceRunQuote,
            )
          : undefined;
      const archivesRezQuote =
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source === "corp.archives_root_install_rez"
          ? sanitizeCorpArchivesRootRezQuote(option, playerViewStateVersion)
          : undefined;
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source === "corp.normal_root_advance_reward"
      ) {
        const m = option.metadata;
        const server = servers.find((s) => s.id === m?.targetServerId);
        const target = server?.root.find(
          (c) => c.instanceId === m?.targetCardInstanceId,
        );
        if (
          choice.stateVersion !== playerViewStateVersion ||
          !m ||
          !target?.known ||
          !isNonNegativeSafeInteger(m.creditCost) ||
          !isNonNegativeSafeInteger(m.amount) ||
          m.amount === 0 ||
          typeof m.targetRezQuoteComplete !== "boolean" ||
          (m.targetRezQuoteComplete === true &&
            !isNonNegativeSafeInteger(m.targetRezCredits)) ||
          !isNonNegativeSafeInteger(m.sourceRootPosition) ||
          server!.root.indexOf(target) + 1 !== m.sourceRootPosition
        )
          throw Error("invalid_normal_advance_reward_quote");
        metadata = {
          ...metadata,
          targetCardInstanceId: target.instanceId,
          targetServerId: server!.id,
          sourceRootPosition: m.sourceRootPosition,
          creditCost: m.creditCost,
          amount: m.amount,
          targetRezQuoteComplete: m.targetRezQuoteComplete,
          ...(m.targetRezQuoteComplete === true
            ? { targetRezCredits: m.targetRezCredits }
            : {}),
        };
      }
      const normalDraw =
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        (choice.source === "maintenance.normal_completion_draw" ||
          choice.source === "damage.first_suffered_draw") &&
        option.id === "draw";
      let runnerDrawProjection: typeof option.runnerDrawProjection;
      if (normalDraw) {
        const q = option.runnerDrawProjection;
        if (
          choice.stateVersion !== playerViewStateVersion ||
          !q ||
          q.schemaVersion !== RUNNER_DRAW_PROJECTION_SCHEMA_VERSION ||
          ![
            q.projectedGrossDrawCount,
            q.projectedPostDrawDispositionCount,
            q.projectedNetHandDelta,
            q.visibleDrawTaxSourceCount,
          ].every(isNonNegativeSafeInteger) ||
          q.projectedGrossDrawCount - q.projectedPostDrawDispositionCount !==
            q.projectedNetHandDelta ||
          !isNonNegativeSafeInteger(option.metadata?.amount) ||
          option.metadata!.amount! <= 0 ||
          !ownRig.some(
            (c) =>
              c.known &&
              c.instanceId === choice.sourceCardInstanceId &&
              c.definitionId === choice.sourceCardDefinitionId,
          )
        )
          throw Error("invalid_normal_maintenance_draw_quote");
        runnerDrawProjection = {
          schemaVersion: q.schemaVersion,
          projectedGrossDrawCount: q.projectedGrossDrawCount,
          projectedPostDrawDispositionCount:
            q.projectedPostDrawDispositionCount,
          projectedNetHandDelta: q.projectedNetHandDelta,
          visibleDrawTaxSourceCount: q.visibleDrawTaxSourceCount,
        };
        metadata = { ...metadata, amount: option.metadata!.amount! };
      }
      let runnerInstallAction: LegalAction | undefined;
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source === "runner.draw_then_optional_grip_install"
      ) {
        const q = option.runnerInstallAction;
        if (
          !q ||
          choice.stateVersion !== playerViewStateVersion ||
          q.expiresAtStateVersion !== playerViewStateVersion ||
          q.side !== "runner" ||
          q.type !== "install_card" ||
          !option.card?.known ||
          option.card.instanceId !== option.value ||
          q.payload?.cardId !== option.value ||
          !["program", "hardware"].includes(option.card.type ?? "") ||
          q.costs.some((cost) => (cost.clicks ?? 0) !== 0)
        )
          throw Error("invalid_runner_optional_grip_install_quote");
        runnerInstallAction = sanitizeLegalAction(q);
      }
      const subroutineModeQuote =
        choice.source === "printed_subroutine.mode" ||
        choice.source === "printed_subroutine.payment"
          ? sanitizeSubroutineModeQuote(option.subroutineModeQuote)
          : undefined;
      const runnerProgramTrashQuote = sanitizeRunnerProgramTrashQuote(
        option.runnerProgramTrashQuote,
        {
          side: playerViewSide,
          stateVersion: playerViewStateVersion,
          choice,
          optionId: option.id,
          target: value,
        },
        sanitizeVisibleCard,
      );
      return {
        id: option.id,
        ...(() => {
          const q = sanitizeCorpRunStartOptionQuote(
            option,
            choice,
            playerViewSide,
            playerViewStateVersion,
            sanitizeVisibleCard,
          );
          return q ? { corpRunStartOptionQuote: q } : {};
        })(),
        ...(() => {
          const q = sanitizeRunnerPreventionOptionQuote(
            option.runnerPreventionQuote,
            {
              side: playerViewSide,
              stateVersion: playerViewStateVersion,
              choice,
              optionId: option.id,
            },
            sanitizeVisibleCard,
          );
          return q ? { runnerPreventionQuote: q } : {};
        })(),
        ...(() => {
          const q = sanitizeRunnerRunPaymentQuote(
            option.runnerRunPaymentQuote,
            {
              side: playerViewSide,
              stateVersion: playerViewStateVersion,
              choiceId: choice.choiceId,
              optionId: option.id,
            },
          );
          return q
            ? {
                runnerRunPaymentQuote: q.complete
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
        ...(() => {
          const q = sanitizeRunnerTrashPreventionQuote(
            option.runnerTrashPreventionQuote,
            {
              side: playerViewSide,
              stateVersion: playerViewStateVersion,
              choice,
              optionId: option.id,
            },
          );
          return q
            ? {
                runnerTrashPreventionQuote: q.complete
                  ? {
                      ...q,
                      outcomes: q.outcomes.map((o) => ({
                        ...o,
                        after: sanitizeRunnerRunContinuationBoard(
                          o.after,
                          q.stateVersion,
                        ),
                        ...(o.currentEncounterIce
                          ? {
                              currentEncounterIce:
                                sanitizeVisibleCardWithOptions(
                                  o.currentEncounterIce,
                                  { allowEncounteredIceRunQuote: true },
                                ),
                            }
                          : {}),
                      })),
                    }
                  : q,
              }
            : {};
        })(),
        ...(runnerProgramTrashQuote ? { runnerProgramTrashQuote } : {}),
        label: option.label,
        ...(option.publicLabel !== undefined
          ? { publicLabel: option.publicLabel }
          : {}),
        ...(value !== undefined ? { value } : {}),
        ...(option.selectable !== undefined
          ? { selectable: option.selectable }
          : {}),
        ...(metadata ? { metadata } : {}),
        ...(option.card ? { card: sanitizeVisibleCard(option.card) } : {}),
        ...(hqInstallRezOptionQuote ? { hqInstallRezOptionQuote } : {}),
        ...(corpIceInstallQuote ? { corpIceInstallQuote } : {}),
        ...(forcedIceRezQuote ? { forcedIceRezQuote } : {}),
        ...(archivesRezQuote
          ? { corpArchivesRootRezQuote: archivesRezQuote }
          : {}),
        ...(subroutineModeQuote ? { subroutineModeQuote } : {}),
        ...(runnerDrawProjection ? { runnerDrawProjection } : {}),
        ...(drawChoiceQuote ? { corpDrawChoiceQuote: drawChoiceQuote } : {}),
        ...(runnerInstallAction ? { runnerInstallAction } : {}),
      };
    }),
    minSelections: choice.minSelections,
    maxSelections: choice.maxSelections,
    ...(choice.selectionOrdering
      ? { selectionOrdering: choice.selectionOrdering }
      : {}),
    stateVersion: choice.stateVersion,
    visibility: choice.visibility,
    ...(stackSearchResolution ? { stackSearchResolution } : {}),
    ...(cardSearchPresentation ? { cardSearchPresentation } : {}),
  };
}

function sanitizeStackSearchResolution(
  value: VisibleChoiceRequest["stackSearchResolution"],
): VisibleChoiceRequest["stackSearchResolution"] | undefined {
  if (!value) return undefined;
  return {
    reveal: value.reveal,
    destination: value.destination,
    shuffleAfter: value.shuffleAfter,
    ...(value.publicRevealKind
      ? { publicRevealKind: value.publicRevealKind }
      : {}),
  };
}

function sanitizeCardSearchPresentation(
  value: VisibleChoiceRequest["cardSearchPresentation"],
): VisibleChoiceRequest["cardSearchPresentation"] | undefined {
  if (!value) return undefined;
  return {
    sourceZone: value.sourceZone,
    selectableFilter: value.selectableFilter,
    reveal: value.reveal,
    destination: value.destination,
    shuffleAfter: value.shuffleAfter,
    showNonMatchingCards: value.showNonMatchingCards,
    ...(value.publicRevealKind
      ? { publicRevealKind: value.publicRevealKind }
      : {}),
    ...(value.temporaryReturnAtEndOfTurn
      ? { temporaryReturnAtEndOfTurn: value.temporaryReturnAtEndOfTurn }
      : {}),
  };
}
