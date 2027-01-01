import { counterSabotagePrompt } from "./counter-sabotage-presentation";
import { installedIceTargetPresentation } from "./targets";
import type { PlayerView } from "../../lib/presented-player-view";
import type { AppLocale } from "../../i18n/locale";
import {
  type PublicCardPresentationsById,
  requirePublicCardTitle,
  publicCardTitle,
} from "../public-card-presentation";
import {
  type CardDefinitionId,
  AUTOMATIC_TAG_AVOIDANCE_CHOICE,
  readInstalledBreakerCounterSource,
  isChoiceSourceOf,
} from "@netgrid/shared";
import {
  normalizeActionPresentationLocale,
  actionPresentationText,
  actionPresentationNoun,
} from "../../i18n/action-presentation";
import {
  cardChoiceUsesOrderedSelection,
  isImmediateHqBottomCardChoice,
} from "./card-choice";
import { localizedServerDisplayLabel } from "./servers";
import {
  recoveryChoiceCreditCost,
  runnerDrawTaxCreditCost,
  normalMaintenanceDrawAmount,
  encounterAugmentationAmount,
  LEGACY_CHOICE_CARD_IDS,
  SECURITY_PURGE_CARD_DEFINITION_ID,
} from "./choice-values";
import { printedSubroutineModeNumber } from "../../features/actions/printed-subroutine-mode-presentation";

export function choicePromptPresentationLabel(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  locale: AppLocale | string = "de",
  cardPresentationsById?: PublicCardPresentationsById,
): string {
  if (choice.presentationKey === "run_counter_bypass_allocate")
    return actionPresentationText(locale, "choiceRunCounterBypassAllocate");
  if (choice.presentationKey === "run_counter_bypass_approach")
    return actionPresentationText(locale, "choiceRunCounterBypassApproach");
  if (choice.presentationKey === "accessed_ice_installation")
    return actionPresentationText(locale, "choiceAccessedIceInstallation");
  if (choice.source === AUTOMATIC_TAG_AVOIDANCE_CHOICE)
    return actionPresentationText(locale, "choicePromptTagShield", {
      card: requirePublicCardTitle(
        choice.sourceCardDefinitionId!,
        cardPresentationsById,
        normalizeActionPresentationLocale(locale),
      ),
    });
  if (choice.source === "runner_end.rez_temporarily_derezzed_ice") {
    const option = choice.options[0];
    const target = option?.metadata;
    const targetTitle = option?.card?.title ?? target?.cardTitle;
    if (
      target?.targetServerId === undefined ||
      target.targetIcePosition === undefined ||
      !targetTitle
    )
      throw Error("temporary_named_ice_rez_presentation_missing");
    const title =
      publicCardTitle(
        option?.card?.definitionId ?? target.targetDefinitionId,
        cardPresentationsById,
        normalizeActionPresentationLocale(locale),
      ) ?? targetTitle;
    return actionPresentationText(locale, "choiceFreeRezTempDerezzedIce", {
      card: installedIceTargetPresentation(
        target.targetServerId,
        target.targetIcePosition,
        title,
        normalizeActionPresentationLocale(locale),
      ),
    });
  }
  const search = choice.cardSearchPresentation;
  if (
    search?.distinctTitleLimit !== undefined &&
    search.selectableFilter === "hardware"
  )
    return actionPresentationText(locale, "choicePromptDistinctHardware", {
      amount: search.distinctTitleLimit,
    });
  if (choice.presentationKey === "trash_cybernetics_before_meat_damage")
    return actionPresentationText(locale, "choiceCyberneticHardwareTrash", {
      count: choice.maxSelections,
    });
  if (choice.presentationKey === "scored_run_start_tag_toll") {
    const credits = choice.options[0]?.metadata?.creditCost;
    if (typeof credits !== "number")
      throw Error("scored_run_toll_presentation_amount_missing");
    return actionPresentationText(locale, "choiceScoredRunStartTagToll", {
      credits,
    });
  }
  if (choice.presentationKey === "corp_run_start_counter_rez") {
    const credits = choice.options.find((o) => o.value === "rez")?.metadata
      ?.creditCost;
    if (typeof credits !== "number")
      throw Error("corp_run_start_counter_rez_display_cost_missing");
    return actionPresentationText(locale, "choiceRunStartCounterRez", {
      credits,
    });
  }
  if (choice.presentationKey === "runner_territory_upkeep")
    return actionPresentationText(locale, "choiceTerritoryUpkeep");
  if (search?.selectableFilter === "resource" && search.sourceZone === "stack")
    return actionPresentationText(locale, "choiceTerritoryResourceSearch");
  if (
    search?.selectableFilter === "hardware" &&
    search.sourceZone === "stack" &&
    isChoiceSourceOf(choice.source, "p3_37.search_stack_to_grip")
  )
    return actionPresentationText(locale, "choiceTerritoryHardwareSearch");
  if (choice.source === "runner_start.private_inspection_hq_select")
    return actionPresentationText(locale, "choiceRunnerInspectionSelectHq");
  if (choice.source === "runner_start.private_inspection_stack_view")
    return actionPresentationText(locale, "choiceRunnerInspectionViewStack");
  if (choice.source === "runner_start.private_inspection_rd_view")
    return actionPresentationText(locale, "choiceRunnerInspectionViewRd");
  if (choice.presentationKey === "corp_shuffle_rd_after_runner_inspection")
    return actionPresentationText(locale, "choiceRunnerInspectionShuffleRd");
  if (choice.source === "runner_start.private_inspection_view")
    return actionPresentationText(locale, "choiceRunnerInspectionViewHq");
  if (
    isChoiceSourceOf(
      choice.source,
      "runner.program_free_memory",
      "runner.program_install_memory",
    )
  )
    return actionPresentationText(locale, "choicePromptFreeMemoryForInstall");
  if (choice.source === "run_end.hack_counter_decay")
    return actionPresentationText(locale, "choicePromptRemoveHackCounter");
  const titleOf = (definitionId: CardDefinitionId | undefined) =>
    requirePublicCardTitle(
      definitionId,
      cardPresentationsById,
      normalizeActionPresentationLocale(locale),
    );
  if (
    choice.presentationKey === "generic_select_cards" &&
    cardChoiceUsesOrderedSelection(choice)
  )
    return actionPresentationText(locale, "choicePromptOrderedCards");
  switch (choice.presentationKey) {
    case "resource_control_discard":
      return actionPresentationText(locale, "choiceResourceControlDiscard");
    case "murphy_program_counter_target":
      return actionPresentationText(locale, "choiceMurphyProgramCounterTarget");
    case "corp_program_install_software_marker":
      return actionPresentationText(locale, "choiceProgramSoftwareMarkPrompt");
    case "runner_license_archives_shuffle":
      return actionPresentationText(
        locale,
        "choicePromptLicenseArchivesShuffle",
      );
    case "runner_license_hardware_install":
      return actionPresentationText(
        locale,
        "choicePromptLicenseHardwareInstall",
      );
    case "runner_license_breaker_trash":
      return actionPresentationText(locale, "choicePromptLicenseBreakerTrash");
    case "corp_upgrade_exchange":
      return actionPresentationText(locale, "choicePromptUpgradeExchange");
    case "corp_hq_upgrade_install":
      return actionPresentationText(
        locale,
        choice.minSelections === 0
          ? "choicePromptCorpHqUpgradeNext"
          : "choicePromptCorpHqUpgradeFirst",
      );
    case "corp_score_draw_or_install":
      return actionPresentationText(locale, "choicePromptCorpScoreBuild");
    case "corp_scored_ice_install":
      return actionPresentationText(locale, "choicePromptCorpScoredIceInstall");
    case "corp_archives_root_rez":
      return actionPresentationText(locale, "choicePromptCorpArchivesRootRez");
    case "corp_ice_rez_payment":
      return actionPresentationText(locale, "choicePromptCorpIceRezPayment");
    case "ice_reserve_prepare_hq_or_archives":
      if (choice.maxSelections === 0)
        return actionPresentationText(locale, "choicePromptIceReservePrepareEmpty");
      return actionPresentationText(locale, "choicePromptIceReservePrepareHqOrArchives", {
        amount: choice.maxSelections,
      });
    case "ice_reserve_prepare":
      return actionPresentationText(locale, "choicePromptIceReservePrepare", {
        amount: choice.maxSelections,
      });
    case "ice_reserve_turn":
      return actionPresentationText(locale, "choicePromptIceReserveTurn");
    case "ice_reserve":
      return actionPresentationText(locale, "choicePromptIceReserve");
    case "stack_hardware_search": {
      const amount = choice.options.find((o) => o.value === "search")?.metadata
        ?.amount;
      if (amount === undefined || !Number.isSafeInteger(amount) || amount < 0)
        throw Error("hardware_search_limit_missing");
      return actionPresentationText(locale, "choicePromptHardwareSearch", {
        amount,
      });
    }
    case "stack_hardware_install":
      return actionPresentationText(locale, "choicePromptHardwareInstall");
    case "corp_maintenance_draw":
      return actionPresentationText(locale, "choicePromptCorpDraw");
    case "corp_start_overload_advance":
      return actionPresentationText(
        locale,
        "choicePromptCorpStartOverloadAdvance",
      );
    case "corp_maintenance_repair":
      return actionPresentationText(locale, "choicePromptRemoveWear");
    case "spare_part_lock":
      return actionPresentationText(locale, "choicePromptSparePartLock");
    case "spare_part_salvage":
      return actionPresentationText(locale, "choicePromptSparePartSalvage");
    case "spare_part_return":
      return actionPresentationText(locale, "choicePromptSparePartReturn");
    case "program_reserve":
      return actionPresentationText(locale, "choicePromptProgramReserve");
    case "trashed_program_reserve":
      return actionPresentationText(
        locale,
        "choicePromptTrashedProgramReserve",
      );
    case "fort_trash_damage":
      return actionPresentationText(locale, "choicePromptFortTrashDamage");
    case "reserve_trade":
      return actionPresentationText(locale, "choicePromptReserveTrade");
    case "successful_run_tags_for_credits":
      return actionPresentationText(locale, "choicePromptTagsForCredits");
    case "successful_run_credit_replacement":
      return actionPresentationText(
        locale,
        "choicePromptSuccessfulRunCreditReplacement",
      );
    case "card_effect_discard_from_grip":
      return actionPresentationText(locale, "choicePromptHandDiscard");
    case "corp_root_departure_discard":
      return actionPresentationText(
        locale,
        "choicePromptCorpRootDepartureDiscard",
        { amount: choice.minSelections },
      );
    case "discard_price_hq_select":
      return actionPresentationText(
        locale,
        "choicePromptDiscardPriceHqSelect",
        {
          count: choice.minSelections,
        },
      );
    case "discard_price_hq_view":
      return actionPresentationText(locale, "choicePromptDiscardPriceHqView");
    case "private_hq_operation_review":
      return actionPresentationText(locale, "choicePromptHqOperationReview", {
        count: choice.maxSelections,
      });
    case "negotiated_exchange_amount":
      return actionPresentationText(locale, "choicePromptNegotiationAmount");
    case "negotiated_exchange_scored_amount":
      return actionPresentationText(
        locale,
        "choicePromptNegotiationScoredAmount",
      );
    case "negotiated_exchange_publicity_amount":
    case "negotiated_exchange_virus_amount":
      return actionPresentationText(
        locale,
        "choicePromptNegotiationVirusPrice",
      );
    case "negotiated_exchange_virus_targets":
      return actionPresentationText(
        locale,
        "choicePromptNegotiationVirusTargets",
      );
    case "negotiated_exchange_exposure_targets":
      return actionPresentationText(
        locale,
        "choicePromptNegotiationExposureTargets",
      );
    case "negotiated_exchange_agenda_targets":
      return actionPresentationText(
        locale,
        "choicePromptNegotiationAgendaTargets",
      );
    case "negotiated_exchange_targets":
      return actionPresentationText(locale, "choicePromptNegotiationTargets");
    case "selective_virus_counter_removal":
      return actionPresentationText(
        locale,
        "choicePromptSelectiveVirusRemoval",
      );
    case "damage_control_virus_choice":
      return actionPresentationText(locale, "choicePromptDamageControlVirus");
    case "damage_control_ice_trash":
      return actionPresentationText(locale, "choicePromptDamageControlIce");
    case "damage_control_bad_publicity":
      return actionPresentationText(
        locale,
        "choicePromptDamageControlPublicity",
      );
    case "local_install_then_die_install":
      return actionPresentationText(locale, "choicePromptLocalInstallDie");
    case "local_install_then_die_advance":
      return actionPresentationText(locale, "choicePromptLocalDieAdvance");
    case "corp_install_hq_in_sequence":
      return actionPresentationText(
        locale,
        "choicePromptDamageControlInstall",
        {
          remaining: choice.options[0]?.metadata?.amount ?? 0,
        },
      );
    case "runner_stack_recall":
      return actionPresentationText(locale, "choicePromptStackRecall");
    case "scored_agenda_runner_response":
      return actionPresentationText(locale, "choicePromptScoreBonusResponse");
    case "negotiated_exchange_scored_response":
    case "negotiated_exchange_publicity_response":
    case "negotiated_exchange_virus_response":
    case "negotiated_exchange_exposure_response":
    case "negotiated_exchange_agenda_response":
    case "negotiated_exchange_response":
      return actionPresentationText(locale, "choicePromptNegotiationResponse");
    case "matched_runner_hand_discard":
      return actionPresentationText(
        locale,
        "choicePromptMatchedRunnerDiscard",
        { count: choice.maxSelections },
      );
    case "advancement_run_credits":
      return actionPresentationText(locale, "choiceAdvancementRunCredits");
    case "matched_corp_hand_discard":
      return actionPresentationText(locale, "choicePromptMatchedCorpDiscard", {
        count: choice.minSelections,
      });
    case "corp_hand_archive_discard":
      return actionPresentationText(
        locale,
        "choicePromptCorpHandArchiveDiscard",
      );
    case "corp_hand_archive_bottom":
      return actionPresentationText(
        locale,
        "choicePromptCorpHandArchiveBottom",
      );
    case "successful_run_tag_toll": {
      const metadata = choice.options[0]?.metadata;
      if (
        typeof metadata?.creditCost !== "number" ||
        typeof metadata.amount !== "number"
      )
        throw Error("choice_tag_toll_prompt_amount_missing");
      return actionPresentationText(locale, "choicePromptTagToll", {
        credits: metadata.creditCost,
        tags: metadata.amount,
        creditLabel: actionPresentationNoun(
          locale,
          "credit",
          metadata.creditCost,
        ),
        tagLabel: actionPresentationNoun(locale, "tag", metadata.amount),
      });
    }
    case "corp_maintenance_pair_strain_repair":
      return actionPresentationText(locale, "choicePromptCorpMaintenancePairStrainRepair");
    case "corp_start_subtype_strain_repair":
      return actionPresentationText(locale, "choicePromptCorpStartSubtypeStrainRepair");
    case "corp_successful_run_ice_strain":
      return actionPresentationText(
        locale,
        "choicePromptCorpSuccessfulRunIceStrain",
      );
    case "corp_root_to_hq": {
      const credits = choice.options[0]?.metadata?.creditCost;
      if (
        typeof credits !== "number" ||
        !Number.isSafeInteger(credits) ||
        credits < 0 ||
        !choice.options.every((o) => o.metadata?.creditCost === credits)
      )
        throw Error("choice_root_to_hq_cost_missing");
      return actionPresentationText(locale, "choicePromptCorpRootToHq", {
        credits,
      });
    }
    case "corp_hand_archive_hq":
      return actionPresentationText(
        locale,
        choice.maxSelections === 1
          ? "choicePromptCorpHandArchiveHqOne"
          : "choicePromptCorpHandArchiveHq",
        {
          count:
            choice.minSelections === choice.maxSelections
              ? choice.maxSelections
              : `${choice.minSelections}–${choice.maxSelections}`,
          confirm: isImmediateHqBottomCardChoice(choice)
            ? ""
            : actionPresentationText(locale, "choiceHqBottomConfirmHint"),
          pass:
            choice.minSelections === 0
              ? actionPresentationText(locale, "choiceHqBottomPassHint")
              : "",
        },
      );
    case "corp_hand_archive_recovery":
      return actionPresentationText(
        locale,
        "choicePromptCorpHandArchiveRecovery",
        {
          credits: recoveryChoiceCreditCost(choice),
          creditUnit: actionPresentationNoun(
            locale,
            "credit",
            recoveryChoiceCreditCost(choice),
          ),
        },
      );
    case "delayed_install_destination":
      return actionPresentationText(
        locale,
        "choicePromptDelayedInstallDestination",
        {
          card: titleOf(choice.sourceCardDefinitionId),
        },
      );
    case "run_start_exposure": {
      const quote = choice.runnerRunStartExposure;
      if (
        !quote ||
        quote.stateVersion !== choice.stateVersion ||
        quote.maxTargets !== choice.maxSelections ||
        !Number.isSafeInteger(quote.creditCost) ||
        quote.creditCost <= 0
      )
        throw Error("choice_run_start_exposure_presentation_missing");
      return actionPresentationText(locale, "choicePromptRunStartExposure", {
        count:
          quote.minTargets === quote.maxTargets
            ? quote.maxTargets
            : `${quote.minTargets}–${quote.maxTargets}`,
        credits: quote.creditCost,
      });
    }
    case "trash_rip_marked_programs":
      return actionPresentationText(
        locale,
        "choicePromptTrashRipMarkedPrograms",
        {
          count: choice.maxSelections,
        },
      );
    case "trash_own_installed_cards":
      return actionPresentationText(
        locale,
        "choicePromptTrashOwnInstalledCards",
        { count: choice.maxSelections },
      );
    case "generic_select_cards":
      return actionPresentationText(locale, "choicePromptGenericSelectCards");
    case "unique_cleanup":
      return actionPresentationText(locale, "choicePromptUniqueCleanup");
    case "turn_start_order":
      return actionPresentationText(locale, "choicePromptTurnStartOrder");
    case "corp_draw_extra_then_bottom_one":
      return actionPresentationText(locale, "choicePromptCorpDrawBottomOne");
    case "scored_agenda_hq_shuffle_credits": {
      const presentation = choice.hqAgendaShuffleCreditsPresentation;
      if (
        !presentation ||
        !Number.isSafeInteger(presentation.creditPerAgendaPoint) ||
        presentation.creditPerAgendaPoint <= 0
      )
        return "[missing choice context: scored_agenda_hq_shuffle_credits]";
      return actionPresentationText(
        locale,
        "choicePromptScoredAgendaHqShuffleCredits",
        { rate: presentation.creditPerAgendaPoint },
      );
    }
    case "installed_breaker_rip_counter": {
      const context = readInstalledBreakerCounterSource(choice.source);
      if (context?.counterType !== "rip")
        throw Error(
          "installed_breaker_rip_counter_presentation_binding_missing",
        );
      return actionPresentationText(
        locale,
        "choicePromptInstalledBreakerRipCounter",
        { amount: context.amount },
      );
    }
    case "installed_breaker_strength_counter": {
      const context = readInstalledBreakerCounterSource(choice.source);
      if (!context)
        throw Error("installed_breaker_counter_presentation_binding_missing");
      return actionPresentationText(
        locale,
        "choicePromptInstalledBreakerCounter",
        { amount: context.amount },
      );
    }
    case "trash_installed_hardware":
      return actionPresentationText(
        locale,
        "choicePromptTrashInstalledHardware",
      );
    case "trash_installed_program":
      if (
        choice.minSelections === choice.maxSelections &&
        choice.minSelections > 1
      )
        return actionPresentationText(
          locale,
          "choicePromptTrashInstalledPrograms",
          { count: choice.minSelections },
        );
      return actionPresentationText(
        locale,
        "choicePromptTrashInstalledProgram",
      );
    case "generic_bid_amount":
      return actionPresentationText(locale, "choicePromptGenericBidAmount");
    case "classic_runner_bid_without_base_link":
      return actionPresentationText(
        locale,
        "choicePromptClassicRunnerBidWithoutBaseLink",
      );
    case "corp_run_start_self_move":
      return actionPresentationText(locale, "choicePromptCorpRunStartSelfMove");
    case "corp_swapped_ice_rez":
      return actionPresentationText(locale, "choicePromptCorpSwappedIceRez");
    case "corp_printed_fort_advance":
      return actionPresentationText(locale, "choicePromptCorpFortAdvance");
    case "runner_temporary_connection_search":
      return actionPresentationText(
        locale,
        "choiceRunnerTemporaryConnectionSearch",
      );
    case "runner_reserved_program_search":
      return actionPresentationText(
        locale,
        "choiceRunnerReservedProgramSearch",
      );
    case "runner_uninstall_two_programs":
      return actionPresentationText(
        locale,
        "choicePromptRunnerUninstallTwoPrograms",
      );
    case "runner_ordered_program_upkeep":
      return actionPresentationText(locale, "choicePromptRunnerOrderedProgram");
    case "runner_hardware_reserve_roll":
      return actionPresentationText(
        locale,
        "choicePromptRunnerHardwareReserveRoll",
      );
    case "bad_publicity_trade_amount":
      return actionPresentationText(
        locale,
        "choicePromptBadPublicityTradeAmount",
      );
    case "generic_select_option":
      return actionPresentationText(locale, "choicePromptGenericSelectOption");
    case "run_tag_receipt_removal":
      return actionPresentationText(locale, "choicePromptRunTagReceiptRemoval");
    case "normal_maintenance_ice_wear":
      return actionPresentationText(
        locale,
        "choicePromptNormalMaintenanceIceWear",
      );
    case "on_play_hardware_reveal":
      return actionPresentationText(locale, "choicePromptGripHardwareReveal");
    case "on_play_free_maintenance":
      return actionPresentationText(locale, "choicePromptFreeMaintenance");
    case "on_play_remove_tags":
      return actionPresentationText(locale, "choicePromptOnPlayTags");
    case "runner_hardware_install_bundle":
      return actionPresentationText(
        locale,
        "choicePromptHardwareInstallBundle",
      );
    case "runner_start_install_overload":
      return actionPresentationText(
        locale,
        "choicePromptRunnerStartInstallOverload",
      );
    case "runner_grip_install_required":
      return actionPresentationText(
        locale,
        "choicePromptRunnerRequiredGripInstall",
      );
    case "runner_install_then_central_run":
      return actionPresentationText(
        locale,
        "choicePromptRunnerInstallThenRunTarget",
      );
    case "runner_draw_install":
      return actionPresentationText(locale, "choicePromptRunnerDrawInstall");
    case "hosted_credit_withdrawal":
      return actionPresentationText(locale, "choicePromptHostedWithdrawal");
    case "normal_advance_reward":
      return actionPresentationText(locale, "choicePromptNormalAdvance");
    case "optional_trace":
      return actionPresentationText(locale, "choicePromptOptionalTrace");
    case "first_damage_draw":
      return actionPresentationText(locale, "choicePromptFirstDamageDraw", {
        amount: normalMaintenanceDrawAmount(choice),
      });
    case "runner_installation_draw":
      return actionPresentationText(
        locale,
        "choicePromptRunnerInstallationDraw",
        { amount: normalMaintenanceDrawAmount(choice) },
      );
    case "normal_maintenance_draw":
      return actionPresentationText(
        locale,
        "choicePromptNormalMaintenanceDraw",
        { amount: normalMaintenanceDrawAmount(choice) },
      );
    case "encounter_profile_copy":
      return actionPresentationText(locale, "choicePromptEncounterProfileCopy");
    case "encounter_strength_copy":
      return actionPresentationText(locale, "choicePromptEncounterCopy");
    case "encounter_strength_counter":
      return actionPresentationText(locale, "choicePromptEncounterStrength", {
        strength: encounterAugmentationAmount(choice, "strength"),
        amount: encounterAugmentationAmount(choice),
      });
    case "encounter_counter_subroutine":
      return actionPresentationText(
        locale,
        "choicePromptEncounterAugmentation",
        { amount: encounterAugmentationAmount(choice) },
      );
    case "runner_connection_upkeep":
      return actionPresentationText(locale, "choiceConnectionUpkeepPrompt");
    case "scored_agenda_host_operations":
      return actionPresentationText(
        locale,
        "choicePromptScoredAgendaHostOperations",
        {
          amount: choice.maxSelections,
        },
      );
    case "successful_run_counter_sabotage": {
      const prompt = counterSabotagePrompt(choice, locale);
      if (!prompt) throw Error("counter_sabotage_choice_prompt_missing");
      return prompt;
    }
    case "installed_ice_trash_protection":
      return actionPresentationText(
        locale,
        "choicePromptInstalledIceTrashProtection",
      );
    case "paid_break_countertrace":
      return actionPresentationText(
        locale,
        "choicePromptPaidBreakCountertrace",
      );
    case "printed_subroutine_mode":
      return actionPresentationText(
        locale,
        "choicePromptPrintedSubroutineMode",
        { number: printedSubroutineModeNumber(choice) },
      );
    case "runner_bad_publicity_response":
      return actionPresentationText(locale, "choicePromptRunnerBadPublicity");
    case "corp_paid_rd_maintenance_search":
      return actionPresentationText(locale, "choicePromptCriticalPath");
    case "corp_paid_multicompile":
      return actionPresentationText(locale, "choicePromptMulticompile");
    case "corp_root_support_install":
      return actionPresentationText(locale, "choicePromptRootSupportInstall");
    case "corp_root_support_rez":
      return actionPresentationText(locale, "choicePromptRootSupportRez");
    case "corp_paid_run_subroutine":
      return actionPresentationText(
        locale,
        "choicePromptCorpPaidRunSubroutine",
      );
    case "random_fort_or_jack_out":
      return actionPresentationText(
        locale,
        "choicePromptRunnerRandomFortOrJackOut",
      );
    case "printed_subroutine_payment":
      return actionPresentationText(
        locale,
        "choicePromptPrintedSubroutinePayment",
      );
    case "generic_confirm":
      return actionPresentationText(locale, "choicePromptGenericConfirm");
    case "access_ability":
      return actionPresentationText(
        locale,
        choice.options.some(
          (option) =>
            option.metadata?.optionKind === "pay_credits" &&
            typeof option.metadata.amount === "number",
        )
          ? "choicePromptAccessDamageQuantity"
          : "choicePromptAccessAbility",
      );
    case "aardvark_rez":
      return actionPresentationText(locale, "choicePromptAardvarkRez", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.aardvark),
        target: titleOf(LEGACY_CHOICE_CARD_IDS.worm),
      });
    case "advancement_move":
      return actionPresentationText(locale, "choicePromptAdvancementMove");
    case "advancement_placement":
      return actionPresentationText(locale, "choicePromptAdvancementPlacement");
    case "black_ice_or_bad_publicity":
      return actionPresentationText(
        locale,
        "choicePromptBlackIceOrBadPublicity",
      );
    case "corp_economy_credit_choice":
      return actionPresentationText(
        locale,
        "choicePromptCorpEconomyCreditChoice",
      );
    case "corp_start_rez":
      return actionPresentationText(locale, "choicePromptCorpStartRez");
    case "counter_prevention":
      return actionPresentationText(locale, "choicePromptCounterPrevention");
    case "crash_draw":
      return actionPresentationText(locale, "choicePromptCrashDraw", {
        card: titleOf(choice.sourceCardDefinitionId),
      });
    case "credit_loss_spend":
      return actionPresentationText(locale, "choicePromptCreditLossSpend");
    case "deck_host_switch":
      return actionPresentationText(locale, "choicePromptDeckHostSwitch", {
        card: titleOf(choice.sourceCardDefinitionId),
      });
    case "damage_prevention":
      return actionPresentationText(
        locale,
        choice.options.some((o) => o.metadata?.optionKind === "allow_trash")
          ? "choicePromptTrashPrevention"
          : "choicePromptDamagePrevention",
      );
    case "trash_prevention_targets":
      return actionPresentationText(
        locale,
        "choicePromptTrashPreventionTargets",
      );
    case "damage_replacement":
      return actionPresentationText(locale, "choicePromptDamageReplacement");
    case "delayed_success": {
      const card = publicCardTitle(
        choice.sourceCardDefinitionId,
        cardPresentationsById,
        normalizeActionPresentationLocale(locale),
      );
      if (!card) return "[missing choice source: delayed_success]";
      return actionPresentationText(locale, "choicePromptDelayedSuccess", {
        card,
      });
    }
    case "expose_fort":
      return actionPresentationText(locale, "choicePromptExposeFort");
    case "expose_prevention":
      return actionPresentationText(locale, "choicePromptExposePrevention");
    case "printed_subroutine_draw":
      return actionPresentationText(locale, "choicePromptPrintedDraw");
    case "franchise_mandatory_draw":
      return actionPresentationText(locale, "choicePromptFranchise");
    case "extra_draw":
      if (choice.options.every((o) => typeof o.value === "number"))
        return actionPresentationText(locale, "choicePromptDrawAmount");
      return actionPresentationText(locale, "choicePromptExtraDraw");
    case "free_rez_ice":
      return actionPresentationText(locale, "choicePromptFreeRezIce", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.priorityRequisition),
      });
    case "gypsy_reveal":
      return actionPresentationText(locale, "choicePromptGypsyReveal", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.gypsyScheduleAnalyzer),
      });
    case "hidden_resource_after_meat_damage":
      return actionPresentationText(
        locale,
        "choicePromptHiddenResourceAfterMeatDamage",
      );
    case "incubator_transform":
      return actionPresentationText(locale, "choicePromptIncubatorTransform", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.incubator),
      });
    case "investment_firm_redirect":
      return actionPresentationText(
        locale,
        "choicePromptInvestmentFirmRedirect",
        {
          amount: Math.max(0, choice.options.length - 1),
          card: titleOf(LEGACY_CHOICE_CARD_IDS.investmentFirm),
        },
      );
    case "jack_out_after_rez":
      return actionPresentationText(locale, "choicePromptJackOutAfterRez");
    case "paid_source_return":
      return actionPresentationText(locale, "choicePromptPaidSourceReturn");
    case "runner_departure_order":
      return actionPresentationText(locale, "choicePromptRunnerDepartureOrder");
    case "corp_run_start_marker_order":
      return actionPresentationText(locale, "choicePromptCorpMarkerOrder");
    case "pdca_damage_replacement":
      return actionPresentationText(
        locale,
        "choicePromptPdcaDamageReplacement",
        {
          card: titleOf(LEGACY_CHOICE_CARD_IDS.pleaseDontChokeAnyone),
        },
      );
    case "playful_ai_split":
      return actionPresentationText(locale, "choicePromptPlayfulAiSplit", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.playfulAi),
      });
    case "rd_cut":
      return actionPresentationText(locale, "choicePromptRdCut");
    case "resource_trash_for_credits":
      return actionPresentationText(
        locale,
        "choicePromptResourceTrashForCredits",
      );
    case "review_card":
      return actionPresentationText(locale, "choicePromptReviewCard");
    case "review_installed_corp_cards":
      return actionPresentationText(
        locale,
        "choicePromptReviewInstalledCorpCards",
      );
    case "rez_or_trash_ice":
      return actionPresentationText(locale, "choicePromptRezOrTrashIce");
    case "run_bit_spend":
      return actionPresentationText(locale, "choicePromptRunBitSpend");
    case "runner_draw_tax": {
      const amount = runnerDrawTaxCreditCost(choice);
      if (choice.sourceCardDefinitionId === undefined) throw Error("runner_draw_tax_presentation_source_missing");
      return actionPresentationText(locale, "choicePromptRunnerDrawTax", {
        card: titleOf(choice.sourceCardDefinitionId),
        amount,
        credits: actionPresentationNoun(locale, "credit", amount),
      });
    }
    case "runner_draw_tax_rez":
      return actionPresentationText(locale, "choicePromptRunnerDrawTaxRez", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.citySurveillance),
      });
    case "satellite_monitors":
      return actionPresentationText(locale, "choicePromptSatelliteMonitors", {
        card: titleOf(LEGACY_CHOICE_CARD_IDS.satelliteMonitors),
      });
    case "security_purge_targets":
      return actionPresentationText(
        locale,
        "choicePromptSecurityPurgeTargets",
        {
          card: titleOf(SECURITY_PURGE_CARD_DEFINITION_ID),
        },
      );
    case "setup_mulligan":
      return actionPresentationText(locale, "choicePromptSetupMulligan");
    case "shuffle_grip": {
      const card = publicCardTitle(
        choice.sourceCardDefinitionId,
        cardPresentationsById,
        normalizeActionPresentationLocale(locale),
      );
      if (!card) return "[missing choice source: shuffle_grip]";
      return actionPresentationText(locale, "choicePromptShuffleGrip", {
        card,
      });
    }
    case "start_run_redirect":
      return actionPresentationText(
        locale,
        choice.options.some(
          (o) =>
            o.metadata?.optionKind ===
            "swap_rezzed_ice_between_forts_at_run_start",
        )
          ? "choicePromptRunStartEffects"
          : "choicePromptStartRunRedirect",
      );
    case "trace_base_link":
      return actionPresentationText(locale, "choicePromptTraceBaseLink");
    case "trace_start_boost":
      return actionPresentationText(locale, "choicePromptTraceStartBoost");
    case "trace_start_reaction":
      return actionPresentationText(locale, "choicePromptTraceStartReaction");
    case "trace_corp_payment":
      return actionPresentationText(locale, "choicePromptTraceCorpPayment");
    case "trace_link_payment": {
      const card = publicCardTitle(
        choice.sourceCardDefinitionId,
        cardPresentationsById,
      );
      if (!card) throw Error("trace_link_payment_source_missing");
      return actionPresentationText(locale, "choicePromptTraceLinkPayment", {
        card,
      });
    }
    case "trace_post_bid_link":
      return actionPresentationText(locale, "choicePromptTracePostBidLink");
    case "trace_success_cancel":
      return actionPresentationText(locale, "choicePromptTraceSuccessCancel");
    case "corp_ice_redistribution_select":
      return actionPresentationText(locale, "choicePromptCorpIceRedistributionSelect");
    case "corp_ice_redistribution_place": {
      const ice = choice.options[0]?.card;
      if (
        !ice?.known ||
        !choice.options.every(
          (option) =>
            option.metadata?.sourceCardInstanceId === ice.instanceId &&
            option.card?.known &&
            option.card.instanceId === ice.instanceId &&
            option.card.definitionId === ice.definitionId,
        )
      )
        throw Error("corp_ice_redistribution_prompt_ice_unbound");
      return actionPresentationText(
        locale,
        "choicePromptCorpIceRedistributionPlace",
        { card: titleOf(ice.definitionId) },
      );
    }
    case "corp_ice_redistribution_rez":
      return actionPresentationText(locale, "choicePromptCorpIceRedistributionRez");
    case "corp_archives_ice_host_rez":
      return actionPresentationText(locale, "choicePromptCorpArchivesIceHostRez");
    case "corp_hosted_ice_program_trash":
      return actionPresentationText(locale, "choicePromptCorpHostedIceTrashProgram");
    case "corp_start_ice_convoy":
      return actionPresentationText(locale, "choicePromptCorpStartIceConvoy");
    case "first_outermost_rewind":
      return actionPresentationText(locale, "choicePromptFirstOutermostRewind");
    case "vacuum_link":
      return actionPresentationText(locale, "choicePromptVacuumLink", {
        card: titleOf(choice.sourceCardDefinitionId),
      });
    default:
      if (choice.presentationKey) {
        const exhaustivePresentationKey: never = choice.presentationKey;
        return exhaustivePresentationKey;
      }
      return choice.prompt;
  }
}
