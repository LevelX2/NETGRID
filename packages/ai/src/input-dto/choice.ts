import { sanitizeCorpIceHostAndMoveOption } from "./corp-ice-host-and-move-option";
import {
  ACCESSED_ICE_INSTALLATION,
  isChoiceSourceOf,
  isBoundChoiceSource,
  readCompleteChoiceBindings,
} from "@netgrid/shared";
import { sanitizeCounterSabotageOption } from "./counter-sabotage-choice";
import { sanitizeCorpIceTrashResponseMetadata } from "./installed-ice-trash-protection";
import { sanitizePaidBreakCountertraceChoiceQuote } from "./paid-break-countertrace-choice";
import { sanitizeCorpAardvarkInterceptionQuote } from "./corp-aardvark-interception-choice";
import {
  isCardDefinitionId,
  type LegalAction,
  type PlayerView,
  type VisibleChoiceRequest,
} from "@netgrid/shared";
import { sanitizeRunnerTrashPreventionQuote } from "../actions/runner-trash-prevention-quote";
import { sanitizeCorpRunStartOptionQuote } from "../actions/corp-run-start-option-quote";
import { sanitizeRunnerProgramTrashQuote } from "../actions/runner-program-trash-quote";
import { sanitizeRunnerPreventionOptionQuote } from "../actions/runner-prevention-option-quote";
import { sanitizeRunnerRunPaymentQuote } from "../actions/runner-run-payment-quote";
import { validateRunnerRunStartExposureQuote } from "../actions/runner-run-start-exposure-facts";
import { sanitizeSubroutineModeQuote } from "../actions/printed-subroutine-choice-facts";
import {
  validateCorpDrawChoiceQuote,
  currentPrintedDrawBinding,
} from "../actions/corp-draw-choice-quote";
import { sanitizeCorpStartDrawQuote } from "../runtime/corp-start-draw-quote-input";
import { forcedIceRezChoiceIceId } from "../runtime/forced-ice-rez-choice-quote";
import { validateCorpIceRezPaymentFacts } from "../actions/corp-ice-rez-payment-facts";
import {
  isNonEmptyString,
  isNonNegativeSafeInteger,
  sanitizePrimitive,
} from "./values";
import {
  sanitizeVisibleCard,
  sanitizeVisibleCardWithOptions,
} from "./visible-card";
import { sanitizeAgendaPurgeArchivesProtectionQuote } from "./archives-protection";
import { sanitizeChoiceContinuation } from "./choice-continuation";
import { sanitizeRunnerRunContinuationBoard } from "./continuation-board";
import { sanitizeChoiceOptionMetadata } from "./choice-metadata";

import type { ChoiceContext } from "./choice-context";
import { sanitizeRunMetadata } from "./run-option";
import { sanitizeCorpMetadata, sanitizeAdvanceReward } from "./corp-option";
import { sanitizeEventMetadata } from "./event-option";
import { sanitizeInstallQuotes } from "./install-option";
import { sanitizeRunnerDrawOption } from "./runner-draw-option";
export function sanitizeVisibleChoiceRequest(
  context: ChoiceContext,
  run: PlayerView["run"],
  sanitizeLegalAction: (action: LegalAction) => LegalAction,
): VisibleChoiceRequest {
  const { choice, playerViewStateVersion, playerViewSide, ownRig, servers } =
    context;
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
  const agendaOffer =
    choice.source === "card_effect.negotiated_exchange.response" &&
    choice.side === playerViewSide &&
    choice.stateVersion === playerViewStateVersion
      ? choice.negotiatedAgendaOffer
      : undefined;
  if (
    agendaOffer &&
    (!Number.isSafeInteger(agendaOffer.targetCount) ||
      agendaOffer.targetCount < 0 ||
      agendaOffer.targetCount > 2 ||
      agendaOffer.knownTargets.length > agendaOffer.targetCount ||
      agendaOffer.knownTargets.some(
        (target) =>
          !isCardDefinitionId(target.definitionId) ||
          (target.controller !== "corp" && target.controller !== "runner"),
      ))
  )
    throw Error("negotiated_agenda_offer_view_invalid");
  const exposureOffer =
    choice.source === "card_effect.negotiated_exchange.response" &&
    choice.side === playerViewSide &&
    choice.stateVersion === playerViewStateVersion
      ? choice.negotiatedExposureOffer
      : undefined;
  if (
    exposureOffer &&
    (!Number.isSafeInteger(exposureOffer.creditsPerExposure) ||
      exposureOffer.creditsPerExposure <= 0 ||
      exposureOffer.positions.length > 5 ||
      exposureOffer.positions.some(
        (pos) =>
          (pos.area !== "root" && pos.area !== "ice") ||
          !Number.isSafeInteger(pos.index) ||
          pos.index < 0 ||
          typeof pos.known !== "boolean" ||
          !servers.some((server) => server.id === pos.serverId),
      ))
  )
    throw Error("negotiated_exposure_offer_view_invalid");
  const virusOffer =
    choice.source === "card_effect.negotiated_exchange.response" &&
    choice.side === playerViewSide &&
    choice.stateVersion === playerViewStateVersion
      ? choice.negotiatedVirusOffer
      : undefined;
  if (
    virusOffer &&
    (!Number.isSafeInteger(virusOffer.price) ||
      virusOffer.price < 0 ||
      virusOffer.counters.length > 3 ||
      virusOffer.counters.some(
        (counter) =>
          !Number.isSafeInteger(counter.mandatoryDrawReduction) ||
          counter.mandatoryDrawReduction < 0 ||
          (counter.scope.kind === "side"
            ? counter.scope.side !== "corp"
            : counter.scope.kind !== "server" &&
              counter.scope.kind !== "installed_corp_card"),
      ))
  )
    throw Error("negotiated_virus_offer_view_invalid");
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
    readCompleteChoiceBindings(choice.source, "trace")?.corpPayment &&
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
    ...(virusOffer
      ? {
          negotiatedVirusOffer: {
            price: virusOffer.price,
            counters: virusOffer.counters.map(
              ({ type, scope, mandatoryDrawReduction }) => ({
                type,
                scope: { ...scope },
                mandatoryDrawReduction,
              }),
            ),
          },
        }
      : {}),
    ...(exposureOffer
      ? {
          negotiatedExposureOffer: {
            creditsPerExposure: exposureOffer.creditsPerExposure,
            positions: exposureOffer.positions.map(
              ({ serverId, area, index, known }) => ({
                serverId,
                area,
                index,
                known,
              }),
            ),
          },
        }
      : {}),
    ...(agendaOffer
      ? {
          negotiatedAgendaOffer: {
            targetCount: agendaOffer.targetCount,
            knownTargets: agendaOffer.knownTargets.map(
              ({ definitionId, controller }) => ({ definitionId, controller }),
            ),
          },
        }
      : {}),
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
              currentPrintedDrawBinding(choice, servers, run),
            )
          : undefined;
      const value = sanitizePrimitive(option.value);
      const paidBreakCountertraceQuote =
        sanitizePaidBreakCountertraceChoiceQuote(
          playerViewSide,
          playerViewStateVersion,
          choice,
          option,
          run,
        );
      let metadata = sanitizeChoiceOptionMetadata(
        option.metadata,
        ownRig,
        servers,
      );
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source === "corp.ice_reserve_score"
      ) {
        const zone = option.metadata?.iceReserveSourceZone;
        if ((zone !== "hq" && zone !== "archives") || value !== option.id)
          throw Error("corp_ice_reserve_choice_zone_invalid");
        metadata = { ...metadata, iceReserveSourceZone: zone };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        isChoiceSourceOf(choice.source, "runner.delayed_install_destination") &&
        option.metadata?.delayedInstallSubtype !== undefined
      ) {
        const { delayedInstallSubtype, targetDefinitionId } = option.metadata;
        if (
          !isCardDefinitionId(targetDefinitionId) ||
          (delayedInstallSubtype !== "code_gate" &&
            delayedInstallSubtype !== "sentry" &&
            delayedInstallSubtype !== "wall")
        )
          throw Error("delayed_install_subtype_option_invalid");
        metadata = { ...metadata, delayedInstallSubtype, targetDefinitionId };
      }
      const iceProtection = sanitizeCorpIceTrashResponseMetadata(
        playerViewSide,
        choice,
        option,
        servers,
        run,
      );
      if (iceProtection) metadata = iceProtection;
      const declineOutcome = option.metadata?.corpPaidRunDeclineOutcome;
      const paidRoutineKind = option.metadata?.optionKind;
      if (
        choice.source === "printed_subroutine.corp_paid_run" &&
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        option.id === "pay" &&
        (paidRoutineKind === "corp_pay_to_end_run" ||
          paidRoutineKind === "corp_pay_to_redirect_or_jack_out") &&
        (declineOutcome === "free_stop" ||
          declineOutcome === "cheaper_paid_stop" ||
          declineOutcome === "no_certified_stop")
      )
        metadata = {
          ...metadata,
          optionKind: paidRoutineKind,
          corpPaidRunDeclineOutcome: declineOutcome,
        };
      if (
        isChoiceSourceOf(choice.source, "runner_license.free_hardware") &&
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        option.id !== "decline"
      ) {
        const definition = option.metadata?.licenseFreeHardwareDefinitionId;
        const price = option.metadata?.licenseFreeHardwarePrintedCost;
        if (
          choice.stateVersion !== playerViewStateVersion ||
          typeof value !== "string" ||
          option.id !== `install:${value}` ||
          !isCardDefinitionId(definition) ||
          typeof price !== "number" ||
          !Number.isSafeInteger(price) ||
          price < 0
        )
          throw Error("free_license_hardware_option_binding_invalid");
        metadata = {
          ...metadata,
          licenseFreeHardwareDefinitionId: definition,
          licenseFreeHardwarePrintedCost: price,
        };
      }
      if (
        choice.source === "runner_run_start.scored_tag_toll" &&
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        option.id === "pay"
      ) {
        const optionKind = option.metadata?.optionKind;
        if (
          choice.stateVersion !== playerViewStateVersion ||
          value !== option.id ||
          (optionKind !== "scored_toll_pay_bound" &&
            optionKind !== "scored_toll_pay_insufficient_for_remaining") ||
          typeof metadata?.creditCost !== "number" ||
          typeof metadata?.amount !== "number" ||
          metadata.creditCost <= 0 ||
          metadata.amount < metadata.creditCost
        )
          throw Error("invalid_scored_run_start_toll_pay_quote");
        metadata = { ...metadata, optionKind };
      }
      if (
        (choice.source === "successful_run.return_spare_part" ||
          choice.source === "successful_run.install_stack_hardware") &&
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        option.id !== "decline"
      ) {
        if (
          choice.stateVersion !== playerViewStateVersion ||
          value !== option.id ||
          option.id !== option.metadata?.targetCardInstanceId ||
          !isCardDefinitionId(option.metadata?.targetDefinitionId) ||
          !option.metadata.targetServerId ||
          !servers.some((s) => s.id === option.metadata?.targetServerId)
        )
          throw Error("invalid_spare_part_return_option");
        metadata = {
          ...metadata,
          targetCardInstanceId: option.metadata.targetCardInstanceId,
          targetDefinitionId: option.metadata.targetDefinitionId,
          targetServerId: option.metadata.targetServerId,
        };
      }

      if (choice.source === "scoped_exposure.choose_one_per_fort") {
        const targetServerId = option.metadata?.targetServerId;
        const optionKind = option.metadata?.optionKind;
        if (
          playerViewSide !== "runner" ||
          choice.side !== "runner" ||
          choice.stateVersion !== playerViewStateVersion ||
          value !== option.id ||
          !targetServerId ||
          !servers.some((s) => s.id === targetServerId) ||
          (optionKind !== "ice" && optionKind !== "root")
        )
          throw Error("invalid_one_per_fort_exposure_option");
        metadata = { ...metadata, targetServerId, optionKind };
      }

      metadata = sanitizeRunMetadata(context, option, value, metadata, run);
      metadata = sanitizeCorpMetadata(context, option, value, metadata);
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
        isBoundChoiceSource(choice.source, "runner_start.order", {
          stateVersion: playerViewStateVersion,
        }) &&
        typeof value === "string" &&
        option.id === "source_" + value &&
        isNonNegativeSafeInteger(runnerStartDelayedAgendaPoints)
      ) {
        metadata = { ...metadata, runnerStartDelayedAgendaPoints };
      }

      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        (choice.source === "corp.root_support_install" ||
          choice.source === "corp.root_support_rez") &&
        option.id !== "decline"
      ) {
        const {
          targetServerId,
          targetDefinitionId,
          targetCardInstanceId,
          creditCost,
        } = option.metadata ?? {};
        const install = choice.source === "corp.root_support_install";
        const server = servers.find((s) => s.id === targetServerId);
        const card = (install ? context.ownGrip : server?.root)?.find(
          (c) =>
            c.known &&
            c.instanceId === targetCardInstanceId &&
            c.definitionId === targetDefinitionId &&
            c.rezzed !== true,
        );
        if (
          choice.stateVersion !== playerViewStateVersion ||
          !card ||
          !targetCardInstanceId ||
          !isCardDefinitionId(targetDefinitionId) ||
          !targetServerId ||
          (!server && (!install || targetServerId !== "new_remote")) ||
          !isNonNegativeSafeInteger(creditCost) ||
          !(install
            ? value === targetCardInstanceId &&
              option.id === `install:${targetCardInstanceId}:${targetServerId}`
            : value === true && option.id === "rez")
        )
          throw Error("invalid_sysop_root_support_option");
        metadata = {
          ...metadata,
          targetServerId,
          targetDefinitionId,
          targetCardInstanceId,
          creditCost,
        };
      }
      if (choice.source === "runner_start.connection_upkeep") {
        const { targetDefinitionId, targetCardInstanceId, optionKind, amount } =
          option.metadata ?? {};
        const source = ownRig.find(
          (c) =>
            c.known &&
            c.instanceId === choice.sourceCardInstanceId &&
            c.definitionId === choice.sourceCardDefinitionId,
        );
        if (
          !source ||
          playerViewSide !== "runner" ||
          choice.side !== "runner" ||
          choice.stateVersion !== playerViewStateVersion
        )
          throw Error("invalid_connection_upkeep_source");
        if (option.id === "take_tag") {
          if (value !== "take_tag" || optionKind !== "take_tag" || amount !== 1)
            throw Error("invalid_connection_upkeep_tag");
          metadata = { ...metadata, optionKind, amount };
        } else {
          const target = ownRig.find(
            (c) =>
              c.known &&
              c.type === "resource" &&
              c.instanceId === targetCardInstanceId &&
              c.definitionId === targetDefinitionId &&
              c.subtypes?.includes("connection"),
          );
          if (
            !target ||
            !isCardDefinitionId(targetDefinitionId) ||
            typeof targetCardInstanceId !== "string" ||
            option.id !== `trash:${targetCardInstanceId}` ||
            value !== targetCardInstanceId ||
            optionKind !== "trash_connection"
          )
            throw Error("invalid_connection_upkeep_target");
          metadata = {
            ...metadata,
            optionKind,
            targetDefinitionId,
            targetCardInstanceId,
          };
        }
      }
      if (
        choice.source === ACCESSED_ICE_INSTALLATION &&
        playerViewSide === "runner" &&
        choice.side === "runner"
      ) {
        const { targetDefinitionId, targetServerId, creditCost } =
          option.metadata ?? {};
        if (
          choice.stateVersion !== playerViewStateVersion ||
          !isCardDefinitionId(targetDefinitionId) ||
          !targetServerId ||
          !servers.some((s) => s.id === targetServerId) ||
          creditCost !== 0
        )
          throw Error("accessed_ice_installation_option_unbound");
        metadata = {
          ...metadata,
          targetDefinitionId,
          targetServerId,
          creditCost,
        };
      }
      if (choice.source === "runner_start.ordered_program_upkeep") {
        const { targetDefinitionId, creditCost } = option.metadata ?? {};
        const host = context.ownRig.find(
          (card) =>
            card.instanceId === choice.sourceCardInstanceId &&
            card.definitionId === choice.sourceCardDefinitionId,
        );
        const cards = host?.orderedHostedPrograms;
        const expected =
          option.id === "keep" ? cards?.[0] : (cards?.[1] ?? cards?.[0]);
        if (
          !expected ||
          choice.stateVersion !== playerViewStateVersion ||
          targetDefinitionId !== expected.definitionId ||
          (option.id !== "keep" && option.id !== "rotate") ||
          !isNonNegativeSafeInteger(creditCost) ||
          (option.id === "keep" ? creditCost <= 0 : creditCost !== 0)
        )
          throw Error("invalid_ordered_program_upkeep_option");
        metadata = { ...metadata, targetDefinitionId, creditCost };
      }
      if (
        choice.source === "corp.paid_rd_maintenance_search" &&
        playerViewSide === "corp" &&
        choice.side === "corp"
      ) {
        const definitionId = option.metadata?.targetDefinitionId;
        if (
          choice.stateVersion !== playerViewStateVersion ||
          typeof value !== "string" ||
          option.id !== `card_${value}` ||
          !isCardDefinitionId(definitionId)
        )
          throw Error("paid_rd_maintenance_dto_unbound");
        metadata = { ...metadata, targetDefinitionId: definitionId };
      }
      if (
        choice.source === "corp.paid_same_title_multicompile" &&
        playerViewSide === "corp" &&
        choice.side === "corp"
      ) {
        if (choice.stateVersion !== playerViewStateVersion)
          throw Error("multicompile_dto_stale");
        if (option.id === "commit") {
          if (
            value !== false ||
            !isNonNegativeSafeInteger(option.metadata?.amount) ||
            option.metadata!.amount! < 1
          )
            throw Error("multicompile_dto_commit_unbound");
          metadata = { ...metadata, amount: option.metadata!.amount! };
        } else {
          const {
            targetServerId,
            targetDefinitionId,
            targetCardInstanceId,
            creditCost,
          } = option.metadata ?? {};
          if (
            !targetServerId ||
            typeof value !== "string" ||
            value !== targetCardInstanceId ||
            !isCardDefinitionId(targetDefinitionId) ||
            !isNonNegativeSafeInteger(creditCost) ||
            !context.ownGrip.some(
              (c) =>
                c.known &&
                c.instanceId === targetCardInstanceId &&
                c.definitionId === targetDefinitionId,
            )
          )
            throw Error("multicompile_dto_hq_route_unbound");
          metadata = {
            ...metadata,
            targetServerId,
            targetDefinitionId,
            targetCardInstanceId,
            creditCost,
          };
        }
      }
      if (
        choice.source === "scored_agenda.runner_bonus_response" &&
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        option.id !== "pass"
      ) {
        const receipt = option.metadata;
        const resource = ownRig.find(
          (card) =>
            card.known &&
            card.instanceId === value &&
            card.definitionId === receipt?.sourceDefinitionId,
        );
        if (
          choice.stateVersion !== playerViewStateVersion ||
          typeof value !== "string" ||
          option.id !== `interrupt:${value}` ||
          !resource ||
          !receipt ||
          receipt.amount !== 6 ||
          !isNonNegativeSafeInteger(receipt.secondaryAmount) ||
          !isNonNegativeSafeInteger(receipt.creditAmount) ||
          !isNonNegativeSafeInteger(receipt.scoreBonusOptionalDraw)
        )
          throw Error("invalid_scored_agenda_bonus_response_quote");
        metadata = {
          ...metadata,
          sourceDefinitionId: receipt.sourceDefinitionId!,
          amount: receipt.amount,
          secondaryAmount: receipt.secondaryAmount,
          creditAmount: receipt.creditAmount,
          scoreBonusOptionalDraw: receipt.scoreBonusOptionalDraw,
        };
      }
      if (
        choice.source === "operation.runner_stack_recall" &&
        playerViewSide === "corp" &&
        choice.side === "corp"
      ) {
        const copied = option.metadata?.amount;
        const installed = option.metadata?.secondaryAmount;
        if (
          choice.stateVersion !== playerViewStateVersion ||
          !isCardDefinitionId(value) ||
          option.id !== `recall:${value}` ||
          !isNonNegativeSafeInteger(copied) ||
          copied < 1 ||
          !isNonNegativeSafeInteger(installed)
        )
          throw Error("invalid_stack_recall_choice_quote");
        metadata = { ...metadata, amount: copied, secondaryAmount: installed };
      }
      if (
        choice.source === "corp.program_install_software_marker" &&
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        option.id === "mark"
      ) {
        const definitionId = option.metadata?.targetDefinitionId;
        if (
          choice.stateVersion !== playerViewStateVersion ||
          typeof value !== "string" ||
          !isCardDefinitionId(definitionId) ||
          !isNonNegativeSafeInteger(metadata?.creditCost) ||
          (metadata?.creditCost ?? 0) <= 0
        )
          throw Error("corp_software_marker_option_binding_invalid");
        metadata = { ...metadata, targetDefinitionId: definitionId };
      }
      if (
        (isChoiceSourceOf(
          choice.source,
          "corp.damage_control.choose_virus",
          "corp.damage_control.prevent_ice_trash",
          "corp.damage_control.remove_publicity",
        ) ||
          choice.source === "corp.install_hq_in_sequence") &&
        playerViewSide === choice.side &&
        choice.stateVersion === playerViewStateVersion
      ) {
        const m = option.metadata;
        if (m)
          metadata = {
            ...metadata,
            ...(isNonNegativeSafeInteger(m.amount) ? { amount: m.amount } : {}),
            ...(isNonNegativeSafeInteger(m.secondaryAmount)
              ? { secondaryAmount: m.secondaryAmount }
              : {}),
            ...(isNonNegativeSafeInteger(m.creditCost)
              ? { creditCost: m.creditCost }
              : {}),
            ...(typeof m.optionKind === "string"
              ? { optionKind: m.optionKind }
              : {}),
            ...(isCardDefinitionId(m.targetDefinitionId)
              ? { targetDefinitionId: m.targetDefinitionId }
              : {}),
            ...(typeof m.targetServerId === "string" &&
            (m.targetServerId === "new_remote" ||
              servers.some((s) => s.id === m.targetServerId))
              ? { targetServerId: m.targetServerId }
              : {}),
          };
      }
      metadata = sanitizeCounterSabotageOption(
        context,
        option,
        value,
        metadata,
      );
      metadata = sanitizeEventMetadata(context, option, metadata);
      metadata = sanitizeCorpIceHostAndMoveOption(context, option, metadata);
      const {
        hqInstallRezOptionQuote,
        corpIceInstallQuote,
        forcedIceRezQuote,
        forcedIceRezPayment,
        archivesRezQuote,
      } = sanitizeInstallQuotes(context, option, forcedIce, forcedServer);
      metadata = sanitizeAdvanceReward(context, option, metadata);
      const {
        metadata: finalMetadata,
        runnerDrawProjection,
        runnerInstallAction,
      } = sanitizeRunnerDrawOption(
        context,
        option,
        metadata,
        sanitizeLegalAction,
      );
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
              run,
              publicSetAside: context.publicSetAside ?? [],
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
        ...(finalMetadata ? { metadata: finalMetadata } : {}),
        ...(option.card ? { card: sanitizeVisibleCard(option.card) } : {}),
        ...(hqInstallRezOptionQuote ? { hqInstallRezOptionQuote } : {}),
        ...(corpIceInstallQuote ? { corpIceInstallQuote } : {}),
        ...(forcedIceRezQuote ? { forcedIceRezQuote } : {}),
        ...(forcedIceRezPayment ? { forcedIceRezPayment } : {}),
        ...(archivesRezQuote
          ? { corpArchivesRootRezQuote: archivesRezQuote }
          : {}),
        ...(subroutineModeQuote ? { subroutineModeQuote } : {}),
        ...(paidBreakCountertraceQuote ? { paidBreakCountertraceQuote } : {}),
        ...(() => {
          const q = sanitizeCorpAardvarkInterceptionQuote(context, run, option);
          return q ? { corpAardvarkInterceptionQuote: q } : {};
        })(),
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
    ...(choice.deckTopOrderPresentation
      ? {
          deckTopOrderPresentation: sanitizeDeckOrderPresentation(
            choice.deckTopOrderPresentation,
          ),
        }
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

function sanitizeDeckOrderPresentation(
  value: NonNullable<VisibleChoiceRequest["deckTopOrderPresentation"]>,
) {
  if (
    (value.deck !== "rd" && value.deck !== "stack") ||
    !Number.isSafeInteger(value.drawCount) ||
    value.drawCount < 0 ||
    (value.placement !== undefined && value.placement !== "bottom")
  )
    throw Error("invalid_deck_order_presentation");
  return {
    deck: value.deck,
    drawCount: value.drawCount,
    ...(value.placement ? { placement: value.placement } : {}),
  };
}

function sanitizeCardSearchPresentation(
  value: VisibleChoiceRequest["cardSearchPresentation"],
): VisibleChoiceRequest["cardSearchPresentation"] | undefined {
  if (!value) return undefined;
  if (
    value.costPerTaken !== undefined &&
    (!Number.isSafeInteger(value.costPerTaken) || value.costPerTaken < 0)
  )
    throw Error("invalid_card_search_price");
  return {
    ...(value.costPerTaken === undefined
      ? {}
      : { costPerTaken: value.costPerTaken }),
    sourceZone: value.sourceZone,
    selectableFilter: value.selectableFilter,
    ...(value.distinctTitleLimit === undefined
      ? {}
      : { distinctTitleLimit: value.distinctTitleLimit }),
    ...(value.installFoundCard === true
      ? { installFoundCard: true as const }
      : {}),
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
