import { formatSubtypeLabel } from "./ice-badges";
import { counterSabotageOption } from "./counter-sabotage-presentation";
import { isCardDefinitionId } from "@netgrid/shared";
import { installedIceTargetPresentation } from "./targets";
import { type OptionContext, optionContext } from "./option-context";
import {
  successfulRunTagsForCreditsOption,
  successfulRunCreditReplacementOption,
  successfulRunTagTollOption,
  accessAbilityOption,
  startRunRedirectOption,
} from "./option-run";
import {
  uniqueCleanupOption,
  genericSelectOption,
  runnerDrawTaxRezOption,
  extraDrawOption,
  corpEconomyCreditChoiceOption,
  playfulAiSplitOption,
  gypsyRevealOption,
  onPlayRemoveTagsOption,
  hostedCreditWithdrawalOption,
} from "./option-card";
import {
  corpInstallOption,
  corpArchivesRootRezOption,
  iceReserveOption,
  advancementPlacementOption,
  advancementMoveOption,
  corpStartRezOption,
  reserveTradeOption,
  runnerDrawInstallOption,
  normalAdvanceRewardOption,
  securityPurgeTargetsOption,
} from "./option-install";
import {
  actionPresentationText,
  actionPresentationNoun,
  normalizeActionPresentationLocale,
} from "../../i18n/action-presentation";
import {
  optionPresentation,
  type PlayerView,
  type VisibleChoiceOption,
  optionBidAmount,
  optionServer,
} from "../../lib/presented-player-view";
import {
  recoveryChoiceCreditCost,
  runnerDrawTaxCreditCost,
  LEGACY_CHOICE_CARD_IDS,
  normalMaintenanceDrawAmount,
  encounterAugmentationAmount,
} from "./choice-values";
import {
  damageReplacementOption,
  damagePreventionOption,
  investmentFirmRedirectOption,
} from "./option-prevention";
import {
  incubatorTransformOption,
  encounterCounterSubroutineOption,
  printedSubroutinePaymentOption,
} from "./option-encounter";
import {
  requirePublicCardTitle,
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../public-card-presentation";
import {
  tracePostBidLinkOption,
  optionalTraceOption,
  traceStartReactionOption,
} from "./option-trace";
import type { AppLocale } from "../../i18n/locale";
import { isHqBottomCardChoice, isHandDiscardChoice } from "./card-choice";
import { localizedServerDisplayLabel } from "./servers";

function specificOptionLabel(data: OptionContext): string | undefined {
  const {
    option,
    locale,
    cardTitle,
    choice,
    creditLabel,
    metadata,
    numericValue,
    cardLabel,
    cardPresentationsById,
    normalizedLocale,
    rezVariantLabel,
  } = data;
  if (choice.source === "runner_end.rez_temporarily_derezzed_ice") {
    if (option.id === "decline")
      return actionPresentationText(locale, "choiceKeepTemporarilyDerezzedIce");
    return actionPresentationText(locale, "choiceFreeRezTempDerezzedIce", {
      card: cardTitle ?? option.label,
    });
  }
  switch (choice.presentationKey) {
    case "corp_maintenance_pair_strain_repair":
    case "corp_start_subtype_strain_repair":
      return option.id === "decline" ? actionPresentationText(locale, "choiceDecline") : cardTitle ?? option.label;
    case "corp_successful_run_ice_strain": {
      const mode = optionPresentation(option);
      if (mode === "decline")
        return actionPresentationText(locale, "choiceDecline");
      const server = data.view?.servers.find(
        (fort) => fort.id === metadata?.targetServerId,
      );
      const index = server?.ice.findIndex(
        (ice) => ice.instanceId === metadata?.targetCardInstanceId,
      );
      const ice = index !== undefined ? server?.ice[index] : undefined;
      const amount = metadata?.amount;
      if (
        (mode !== "credit_loss" && mode !== "trace") ||
        !server ||
        index === undefined ||
        !ice?.known ||
        !metadata?.targetCardInstanceId ||
        !isCardDefinitionId(metadata.targetDefinitionId) ||
        ice.definitionId !== metadata.targetDefinitionId ||
        typeof amount !== "number" ||
        !Number.isSafeInteger(amount) ||
        amount < 1
      )
        throw Error("choice_corp_successful_run_ice_strain_binding_missing");
      const title =
        publicCardTitle(ice.definitionId, cardPresentationsById, normalizedLocale) ??
        ice.title;
      if (!title) throw Error("card_action_ice_target_title_missing");
      const target = installedIceTargetPresentation(
        server.id,
        index,
        title,
        normalizedLocale,
      );
      return actionPresentationText(
        locale,
        mode === "trace"
          ? "choiceCorpSuccessfulRunIceStrainTrace"
          : "choiceCorpSuccessfulRunIceStrainCredits",
        { target, amount },
      );
    }

    case "accessed_ice_installation": {
      const target = metadata?.targetDefinitionId;
      const serverId = metadata?.targetServerId;
      if (!target || !serverId)
        throw Error("accessed_ice_choice_missing_visible_binding");
      const ice =
        publicCardTitle(
          target,
          cardPresentationsById,
          normalizedLocale === "de" ? "de" : "en",
        ) ?? metadata?.targetTitle;
      if (!ice) return option.label;
      const fort = localizedServerDisplayLabel(serverId, normalizedLocale);
      return actionPresentationText(locale, "choiceAccessedIceFort", {
        ice,
        fort,
      });
    }
    case "corp_program_install_software_marker": {
      if (option.id === "pass")
        return actionPresentationText(
          locale,
          "choiceProgramSoftwareMarkDecline",
        );
      if (
        option.id !== "mark" ||
        typeof metadata?.creditCost !== "number" ||
        !isCardDefinitionId(metadata.targetDefinitionId)
      )
        throw Error("software_marker_option_presentation_unbound");
      const card = requirePublicCardTitle(
        metadata.targetDefinitionId,
        cardPresentationsById,
        normalizedLocale === "de" ? "de" : "en",
      );
      return actionPresentationText(locale, "choiceProgramSoftwareMarkPay", {
        card,
        amount: metadata.creditCost,
      });
    }
    case "negotiated_exchange_amount": {
      if (
        typeof option.value !== "number" ||
        !Number.isSafeInteger(option.value)
      )
        throw Error("negotiation_amount_presentation_unbound");
      return actionPresentationText(locale, "choiceNegotiationCredits", {
        amount: option.value,
      });
    }
    case "negotiated_exchange_exposure_targets":
    case "negotiated_exchange_agenda_targets":
    case "negotiated_exchange_targets":
      return (
        cardTitle ??
        actionPresentationText(locale, "choiceNegotiationHiddenTarget")
      );
    case "negotiated_exchange_scored_amount": {
      if (
        typeof option.value !== "number" ||
        !Number.isSafeInteger(option.value)
      )
        throw Error("negotiation_scored_amount_unbound");
      return actionPresentationText(locale, "choiceNegotiationScoredOffer", {
        amount: option.value,
      });
    }
    case "local_install_then_die_advance":
      return actionPresentationText(
        locale,
        option.id === "advance" ? "choicePlaceLocalDieAdvance" : "choicePass",
      );
    case "selective_virus_counter_removal": {
      const location = metadata?.targetServerId
        ? localizedServerDisplayLabel(metadata.targetServerId, normalizedLocale)
        : (cardTitle ??
          (metadata?.targetTitle === "Korp"
            ? actionPresentationText(locale, "choiceNegotiationLocationCorp")
            : (metadata?.targetTitle ??
              actionPresentationText(
                locale,
                "choiceNegotiationLocationCorp",
              ))));
      const target =
        metadata?.targetIcePosition === undefined
          ? location
          : actionPresentationText(locale, "choiceSelectiveVirusIceLocation", {
              location,
              position: metadata.targetIcePosition,
            });
      const kind = metadata?.optionKind;
      const name =
        kind && kind !== "virus"
          ? kind.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())
          : "";
      return actionPresentationText(locale, "choiceSelectiveVirusCounter", {
        location: target,
        number: metadata?.amount ?? 1,
        name,
      });
    }
    case "damage_control_virus_choice":
      return actionPresentationText(locale, "choiceDamageControlVirus", {
        location:
          metadata?.targetTitle === "Korp"
            ? actionPresentationText(locale, "choiceNegotiationLocationCorp")
            : (metadata?.targetTitle ?? option.label),
        counter: metadata?.optionKind ?? "virus",
      });
    case "damage_control_ice_trash":
      if (option.id === "pass")
        return actionPresentationText(locale, "choiceDamageControlIcePass");
      return actionPresentationText(locale, "choiceDamageControlIcePay", {
        card: cardTitle ?? option.label,
        amount: metadata?.amount ?? 4,
      });
    case "damage_control_bad_publicity":
      return actionPresentationText(locale, "choiceDamageControlPublicity", {
        amount: typeof option.value === "number" ? option.value : 0,
      });
    case "local_install_then_die_install":
    case "corp_install_hq_in_sequence":
      return actionPresentationText(
        locale,
        metadata?.secondaryAmount !== undefined
          ? "choiceLocalInstallDieIce"
          : "choiceDamageControlInstall",
        {
          position: metadata?.secondaryAmount ?? 0,
          card: cardTitle ?? option.label,
          fort: metadata?.targetServerId
            ? localizedServerDisplayLabel(
                metadata.targetServerId,
                normalizedLocale,
              )
            : option.label,
          cost: metadata?.creditCost ?? 0,
        },
      );
    case "runner_stack_recall": {
      const stack = metadata?.amount;
      const installed = metadata?.secondaryAmount;
      if (stack === undefined || installed === undefined)
        throw Error("stack_recall_option_presentation_unbound");
      return actionPresentationText(locale, "choiceStackRecallTarget", {
        card: cardTitle ?? option.label,
        stack,
        installed,
      });
    }
    case "scored_agenda_runner_response":
      return option.id === "pass"
        ? actionPresentationText(locale, "choiceScoreBonusPass")
        : actionPresentationText(locale, "choiceScoreBonusPrevent", {
            card: cardTitle ?? option.label,
            amount: metadata?.amount ?? 6,
          });
    case "negotiated_exchange_scored_response": {
      if (option.value === "decline")
        return actionPresentationText(locale, "choiceDecline");
      if (option.value !== "accept" || !Number.isSafeInteger(metadata?.amount))
        throw Error("negotiation_scored_offer_unbound");
      return actionPresentationText(locale, "choiceNegotiationScoredAccept", {
        amount: metadata!.amount!,
      });
    }
    case "negotiated_exchange_publicity_response": {
      if (option.value === "decline")
        return actionPresentationText(locale, "choiceDecline");
      if (option.value !== "accept" || !Number.isSafeInteger(metadata?.amount))
        throw Error("negotiation_publicity_offer_unbound");
      return actionPresentationText(
        locale,
        "choiceNegotiationPublicityAccept",
        { amount: metadata!.amount! },
      );
    }
    case "negotiated_exchange_publicity_amount":
    case "negotiated_exchange_virus_amount": {
      if (
        typeof option.value !== "number" ||
        !Number.isSafeInteger(option.value)
      )
        throw Error("negotiation_virus_price_unbound");
      return actionPresentationText(locale, "choiceNegotiationVirusPrice", {
        amount: option.value,
      });
    }
    case "advancement_run_credits": {
      if (!metadata?.targetDefinitionId || !metadata.targetServerId || !metadata.amount || !metadata.secondaryAmount)
        throw Error("advancement_run_option_missing");
      const server = localizedServerDisplayLabel(metadata.targetServerId, normalizedLocale);
      const location = metadata.targetIcePosition
        ? actionPresentationText(locale, "choiceNegotiationExposureIce", {server, position: metadata.targetIcePosition})
        : server;
      return actionPresentationText(locale, "choiceAdvancementRunCounter", {
        location, card: requirePublicCardTitle(metadata.targetDefinitionId, cardPresentationsById, normalizedLocale),
        index: metadata.secondaryAmount, ordinal: metadata.amount,
      });
    }
    case "negotiated_exchange_virus_targets": {
      if (!metadata?.optionKind || !metadata.secondaryAmount)
        return option.label;
      const location = metadata.targetServerId
        ? metadata.targetIcePosition
          ? actionPresentationText(locale, "choiceNegotiationExposureIce", {
              server: localizedServerDisplayLabel(
                metadata.targetServerId,
                normalizedLocale,
              ),
              position: metadata.targetIcePosition,
            })
          : localizedServerDisplayLabel(
              metadata.targetServerId,
              normalizedLocale,
            )
        : actionPresentationText(locale, "choiceNegotiationLocationCorp");
      return actionPresentationText(locale, "choiceNegotiationVirusTarget", {
        location,
        counter: metadata.optionKind,
        ordinal: metadata.secondaryAmount,
      });
    }
    case "negotiated_exchange_virus_response": {
      if (option.value === "decline")
        return actionPresentationText(locale, "choiceDecline");
      const terms = choice.negotiatedVirusOffer;
      if (option.value !== "accept" || !terms)
        throw Error("negotiation_virus_offer_unbound");
      const places = terms.counters.map(({ type, scope }) => {
        const location =
          scope.kind === "installed_corp_card"
            ? actionPresentationText(locale, "choiceNegotiationExposureIce", {
                server: localizedServerDisplayLabel(
                  scope.serverId,
                  normalizedLocale,
                ),
                position: Number(scope.positionKey.split(":")[1]) + 1,
              })
            : scope.kind === "server"
              ? localizedServerDisplayLabel(scope.serverId, normalizedLocale)
              : actionPresentationText(locale, "choiceNegotiationLocationCorp");
        return `${location}: ${type}`;
      });
      return places.length
        ? actionPresentationText(locale, "choiceNegotiationVirusAccept", {
            amount: terms.price,
            counters: places.join(", "),
          })
        : actionPresentationText(locale, "choiceNegotiationVirusAcceptNone", {
            amount: terms.price,
          });
    }
    case "negotiated_exchange_exposure_response": {
      if (option.value === "decline")
        return actionPresentationText(locale, "choiceDecline");
      const terms = choice.negotiatedExposureOffer;
      if (option.value !== "accept" || !terms)
        throw Error("negotiation_exposure_offer_unbound");
      if (terms.positions.length === 0)
        return actionPresentationText(
          locale,
          "choiceNegotiationExposureAcceptNone",
        );
      const positions = terms.positions
        .map((pos) =>
          actionPresentationText(
            locale,
            pos.area === "ice"
              ? "choiceNegotiationExposureIce"
              : "choiceNegotiationExposureRoot",
            {
              server: localizedServerDisplayLabel(
                pos.serverId,
                normalizedLocale,
              ),
              position: pos.index + 1,
            },
          ),
        )
        .join(", ");
      return actionPresentationText(locale, "choiceNegotiationExposureAccept", {
        positions,
        amount: terms.creditsPerExposure,
      });
    }
    case "negotiated_exchange_agenda_response": {
      if (option.value === "decline")
        return actionPresentationText(locale, "choiceDecline");
      const terms = choice.negotiatedAgendaOffer;
      if (option.value !== "accept" || !terms)
        throw Error("negotiation_agenda_offer_unbound");
      const knownCards = terms.knownTargets.map(({ definitionId }) =>
        requirePublicCardTitle(
          definitionId,
          cardPresentationsById,
          normalizedLocale,
        ),
      );
      return knownCards.length
        ? actionPresentationText(locale, "choiceNegotiationAgendaAcceptKnown", {
            count: terms.targetCount,
            cards: knownCards.join(", "),
          })
        : actionPresentationText(locale, "choiceNegotiationAgendaAccept", {
            count: terms.targetCount,
          });
    }
    case "negotiated_exchange_response": {
      if (option.value === "decline")
        return actionPresentationText(locale, "choiceDecline");
      if (option.value !== "accept" || !Number.isSafeInteger(metadata?.amount))
        throw Error("negotiation_response_presentation_unbound");
      return cardTitle
        ? actionPresentationText(locale, "choiceNegotiationAcceptKnown", {
            amount: metadata!.amount!,
            card: cardTitle,
          })
        : actionPresentationText(locale, "choiceNegotiationAccept", {
            amount: metadata!.amount!,
          });
    }
    case "runner_license_archives_shuffle":
      return actionPresentationText(
        locale,
        option.value === "shuffle"
          ? "choiceLicenseShuffleArchives"
          : "choiceLicenseKeepArchives",
      );
    case "runner_license_hardware_install": {
      if (option.value === "decline")
        return actionPresentationText(locale, "choiceLicenseHardwareDecline");
      const id = metadata?.licenseFreeHardwareDefinitionId;
      if (!id || !isCardDefinitionId(id))
        throw Error("license_hardware_install_presentation_unbound");
      return actionPresentationText(locale, "choiceLicenseHardwareTarget", {
        card: requirePublicCardTitle(
          id,
          cardPresentationsById,
          normalizedLocale,
        ),
      });
    }
    case "runner_license_breaker_trash": {
      if (option.value === "decline")
        return actionPresentationText(locale, "choiceLicenseBreakerDecline");
      const targets = String(metadata?.licenseTrashTargetDefinitionIds ?? "")
        .split(",")
        .map(Number);
      if (
        targets.length < 1 ||
        targets.length > 2 ||
        !targets.every(isCardDefinitionId)
      )
        throw Error("license_breaker_trash_presentation_unbound");
      return actionPresentationText(locale, "choiceLicenseBreakerTarget", {
        targets: targets
          .map((id) =>
            requirePublicCardTitle(id, cardPresentationsById, normalizedLocale),
          )
          .join(" + "),
      });
    }
    case "unique_cleanup":
      return uniqueCleanupOption(data);
    case "runner_ordered_program_upkeep": {
      const id = option.metadata?.targetDefinitionId;
      if (!id) return undefined;
      const program = requirePublicCardTitle(
        id,
        cardPresentationsById,
        normalizedLocale,
      );
      return option.id === "keep"
        ? actionPresentationText(locale, "choiceOrderedProgramKeep", {
            program,
            credits: option.metadata?.creditCost ?? 0,
          })
        : actionPresentationText(locale, "choiceOrderedProgramRotate", {
            program,
          });
    }
    case "runner_hardware_reserve_roll":
      if (option.value === "roll")
        return actionPresentationText(locale, "choiceHardwareReserveRoll");
      if (option.value === "decline")
        return actionPresentationText(locale, "choiceHardwareReserveSkip");
      return undefined;
    case "bad_publicity_trade_amount":
      if (
        Number.isSafeInteger(option.value) &&
        typeof option.value === "number" &&
        option.value >= 0
      )
        return actionPresentationText(locale, "choiceBadPublicityTradeAmount", {
          amount: option.value,
        });
      return undefined;
    case "corp_run_start_self_move": {
      const id = metadata?.sourceDefinitionId;
      const server = metadata?.targetServerId;
      const amount = metadata?.creditCost;
      if (!isCardDefinitionId(id) || !server || amount !== 1) return undefined;
      return actionPresentationText(locale, "choiceCorpRunStartSelfMove", {
        card:
          cardTitle ??
          requirePublicCardTitle(id, cardPresentationsById, normalizedLocale),
        server: localizedServerDisplayLabel(server, normalizedLocale),
        amount,
      });
    }
    case "corp_swapped_ice_rez": {
      const id = metadata?.targetDefinitionId;
      const amount = metadata?.creditCost;
      if (
        !isCardDefinitionId(id) ||
        typeof amount !== "number" ||
        !Number.isSafeInteger(amount) ||
        amount < 0
      )
        return undefined;
      return actionPresentationText(locale, "choiceRezCardForCredits", {
        card:
          cardTitle ??
          requirePublicCardTitle(id, cardPresentationsById, normalizedLocale),
        amount,
        credits: creditLabel(amount),
      });
    }
    case "corp_printed_fort_advance": {
      const id = metadata?.targetDefinitionId;
      if (!isCardDefinitionId(id) || metadata?.creditCost !== 1)
        return undefined;
      return actionPresentationText(locale, "choiceCorpFortAdvance", {
        card:
          cardTitle ??
          requirePublicCardTitle(id, cardPresentationsById, normalizedLocale),
      });
    }
    case "generic_select_option":
      return genericSelectOption(data);
    case "corp_upgrade_exchange":
    case "corp_hq_upgrade_install":
    case "corp_score_draw_or_install":
    case "corp_scored_ice_install":
      return corpInstallOption(data);
    case "corp_archives_root_rez":
      return corpArchivesRootRezOption(data);
    case "ice_reserve_prepare_hq_or_archives": {
      const zone = metadata?.iceReserveSourceZone;
      if (!cardTitle || (zone !== "hq" && zone !== "archives"))
        throw Error("ice_reserve_prepare_source_binding_missing");
      return actionPresentationText(
        locale,
        zone === "hq" ? "actionPrepareIceReserveHq" : "actionPrepareIceReserve",
        { card: cardTitle },
      );
    }
    case "ice_reserve_prepare":
      if (!cardTitle) throw Error("ice_reserve_prepare_title_missing");
      return actionPresentationText(locale, "actionPrepareIceReserve", {
        card: cardTitle,
      });
    case "ice_reserve_turn":
    case "ice_reserve":
      return iceReserveOption(data);
    case "corp_maintenance_draw":
      return actionPresentationText(
        locale,
        option.value === "decline" ? "choicePass" : "choiceCorpDraw",
      );
    case "corp_maintenance_repair": {
      if (option.value === "decline")
        return actionPresentationText(locale, "choicePass");
      const server = metadata?.targetServerId,
        position = metadata?.amount;
      if (
        !server ||
        typeof position !== "number" ||
        !Number.isInteger(position) ||
        position < 1 ||
        !cardTitle
      )
        throw Error("maintenance_ice_target_invalid");
      return actionPresentationText(locale, "choiceRemoveWear", {
        target: installedIceTargetPresentation(
          server,
          position - 1,
          cardTitle,
          normalizedLocale,
        ),
      });
    }
    case "stack_hardware_search":
      return actionPresentationText(
        locale,
        option.value === "search" ? "choiceSearchHardware" : "choicePass",
      );
    case "stack_hardware_install":
      if (option.value === "decline")
        return actionPresentationText(locale, "choiceShuffleWithoutInstall");
      if (!cardTitle) throw Error("stack_hardware_title_missing");
      if (option.selectable === false) return cardTitle;
      return actionPresentationText(locale, "choiceInstallFreeHardware", {
        card: cardTitle,
      });
    case "spare_part_lock":
      if (option.value === "decline")
        return actionPresentationText(locale, "choicePass");
      if (!cardTitle) throw Error("spare_part_lock_title_missing");
      return actionPresentationText(locale, "choiceLockSparePart", {
        card: cardTitle,
      });
    case "spare_part_salvage":
      if (option.value === "decline")
        return actionPresentationText(locale, "choicePass");
      if (!cardTitle) throw Error("spare_part_salvage_title_missing");
      return actionPresentationText(locale, "choiceSalvageSparePart", {
        card: cardTitle,
      });
    case "spare_part_return":
      if (option.value === "decline")
        return actionPresentationText(locale, "choicePass");
      if (!cardTitle) throw Error("spare_part_return_title_missing");
      return actionPresentationText(locale, "choiceReturnSparePart", {
        card: cardTitle,
      });
    case "program_reserve":
      if (option.value === "decline")
        return actionPresentationText(locale, "choicePass");
      if (!cardTitle) throw Error("program_reserve_choice_title_missing");
      return actionPresentationText(locale, "choicePrepareProgramReserve", {
        card: cardTitle,
      });
    case "successful_run_tags_for_credits":
      return successfulRunTagsForCreditsOption(data);
    case "successful_run_credit_replacement":
      return successfulRunCreditReplacementOption(data);
    case "corp_ice_rez_payment":
    case "trace_corp_payment":
      return cardTitle ?? option.label;
    case "corp_hand_archive_recovery":
      if (optionPresentation(option) === "pass")
        return actionPresentationText(locale, "choicePass");
      if (optionPresentation(option) === "recover")
        return actionPresentationText(locale, "choiceCorpHandArchiveRecovery", {
          credits: recoveryChoiceCreditCost(choice),
          creditUnit: creditLabel(recoveryChoiceCreditCost(choice)),
        });
      return undefined;
    case "delayed_install_destination": {
      const destination =
        optionPresentation(option) === "rig" ||
        option.value === "rig" ||
        metadata?.optionKind === "rig"
          ? actionPresentationText(locale, "choiceInstallInMemory")
          : cardTitle
            ? actionPresentationText(locale, "choiceInstallOnHost", {
                card: cardTitle,
              })
            : undefined;
      if (
        destination &&
        metadata?.targetServerId &&
        metadata.targetIcePosition
      ) {
        const location = actionPresentationText(
          locale,
          "choiceNegotiationExposureIce",
          {
            server: localizedServerDisplayLabel(
              metadata.targetServerId,
              normalizedLocale,
            ),
            position: metadata.targetIcePosition,
          },
        );
        const ice = metadata.installIceDefinitionId;
        return [
          destination,
          location,
          ...(ice
            ? [
                requirePublicCardTitle(
                  ice,
                  cardPresentationsById,
                  normalizedLocale,
                ),
              ]
            : []),
        ].join(" · ");
      }
      const subtype = metadata?.delayedInstallSubtype;
      return subtype && destination
        ? `${destination} · ${formatSubtypeLabel(subtype)}`
        : destination;
    }
    case "successful_run_tag_toll":
      return successfulRunTagTollOption(data);
    case "runner_draw_tax":
      if (optionPresentation(option) === "pay_credit") {
        const amount = runnerDrawTaxCreditCost(choice);
        return actionPresentationText(locale, "choicePayCredits", { amount, credits: creditLabel(amount) });
      }
      if (optionPresentation(option) === "take_tag")
        return actionPresentationText(locale, "choiceTakeOneTag");
      return undefined;
    case "runner_draw_tax_rez":
      return runnerDrawTaxRezOption(data);
    case "access_ability":
      return accessAbilityOption(data);
    case "printed_subroutine_draw":
      if (option.value === 0 && metadata?.amount === 0)
        return actionPresentationText(locale, "choiceDeclineDraw");
      return extraDrawOption(data);
    case "franchise_mandatory_draw": {
      const presentation = optionPresentation(option);
      if (presentation === "skip")
        return actionPresentationText(locale, "choiceSkipMandatoryDraw");
      if (presentation === "draw")
        return actionPresentationText(locale, "choiceKeepMandatoryDraw");
      throw new Error("franchise_mandatory_draw_option_missing");
    }
    case "extra_draw":
      return extraDrawOption(data);
    case "runner_departure_order":
      if (!isCardDefinitionId(option.value)) throw Error("runner_departure_option_invalid");
      return requirePublicCardTitle(option.value, cardPresentationsById, normalizedLocale);
    case "corp_run_start_marker_order": {
      const { sourceDefinitionId, amount, secondaryAmount, optionKind } = metadata ?? {};
      if (!isCardDefinitionId(sourceDefinitionId) || !amount || !secondaryAmount ||
          (optionKind !== "core" && optionKind !== "net"))
        throw Error("corp_marker_order_option_invalid");
      return actionPresentationText(locale,
        optionKind === "core" ? "choiceCorpMarkerCore" : "choiceCorpMarkerNet", {
          card: requirePublicCardTitle(sourceDefinitionId, cardPresentationsById, normalizedLocale),
          amount, count: secondaryAmount,
        });
    }
    case "pdca_damage_replacement":
      const amount = Number(metadata?.amount ?? option.value);
      if (Number.isFinite(amount))
        return actionPresentationText(
          locale,
          amount === 0 ? "choiceReplaceNoDamage" : "choiceUsePdcaCounters",
          { amount },
        );
      return undefined;
    case "damage_replacement":
      return damageReplacementOption(data);
    case "trash_prevention_targets":
      if (!cardTitle)
        throw new Error("trash_prevention_target_presentation_missing");
      return cardTitle;
    case "deck_host_switch": {
      const target =
        publicCardTitle(
          metadata?.targetDefinitionId,
          cardPresentationsById,
          normalizedLocale,
        ) ??
        cardTitle ??
        option.label;
      if (metadata?.optionKind === "restore_parked_deck")
        return actionPresentationText(locale, "choiceRestoreHostedDeck", {
          target,
        });
      const credits = metadata?.creditCost ?? 0;
      const points = metadata?.deckHostInstallAgendaPointCost ?? 0;
      return actionPresentationText(
        locale,
        points
          ? "choiceInstallHostedDeckWithPoints"
          : "choiceInstallHostedDeck",
        { target, credits, creditUnit: creditLabel(credits), points },
      );
    }
    case "damage_prevention":
      return damagePreventionOption(data);
    case "investment_firm_redirect":
      return investmentFirmRedirectOption(data);
    case "black_ice_or_bad_publicity":
      if (optionPresentation(option) === "derez" && cardTitle)
        return actionPresentationText(locale, "choiceDerezCard", {
          card: cardTitle,
        });
      if (optionPresentation(option) === "bad_publicity")
        return actionPresentationText(locale, "choiceTakeBadPublicity", {
          amount: 2,
        });
      return undefined;
    case "hidden_resource_after_meat_damage":
      if (cardTitle && Number.isFinite(numericValue))
        return actionPresentationText(locale, "choiceUseHiddenResource", {
          card: cardTitle,
          amount: numericValue,
          cards: cardLabel(numericValue),
        });
      return undefined;
    case "advancement_placement":
      return advancementPlacementOption(data);
    case "advancement_move":
      return advancementMoveOption(data);
    case "corp_economy_credit_choice":
      return corpEconomyCreditChoiceOption(data);
    case "expose_prevention":
      if (metadata?.optionKind === "rez" && cardTitle)
        return actionPresentationText(locale, "choiceRezCard", {
          card: cardTitle,
        });
      if (metadata?.optionKind === "prevent_expose" && cardTitle)
        return actionPresentationText(locale, "choicePreventExposeWithCard", {
          card: cardTitle,
        });
      return undefined;
    case "start_run_redirect":
      return startRunRedirectOption(data);
    case "run_bit_spend":
      if (Number.isFinite(numericValue))
        return actionPresentationText(locale, "choiceRunBitAmount", {
          amount: numericValue,
        });
      return undefined;
    case "playful_ai_split":
      return playfulAiSplitOption(data);
    case "rez_or_trash_ice":
      if (cardTitle && metadata?.optionKind === "rez")
        return actionPresentationText(locale, "choiceRezCard", {
          card: cardTitle,
        });
      if (cardTitle && metadata?.optionKind === "trash")
        return actionPresentationText(locale, "choiceTrashCard", {
          card: cardTitle,
        });
      return undefined;
    case "paid_source_return":
      if (optionPresentation(option) === "leave_in_heap")
        return actionPresentationText(locale, "choiceLeaveInHeap");
      if (optionPresentation(option) === "pay_1_return_to_grip")
        return actionPresentationText(locale, "choicePayOneReturnToGrip");
      return undefined;
    case "counter_prevention":
      if (optionPresentation(option) === "pass")
        return actionPresentationText(locale, "choiceReceiveVirusCounter");
      if (cardTitle)
        return actionPresentationText(locale, "choicePayOneWithCard", {
          card: cardTitle,
        });
      return undefined;
    case "corp_start_rez":
      return corpStartRezOption(data);
    case "satellite_monitors":
      if (optionPresentation(option) === "use")
        return actionPresentationText(locale, "choiceResolveDiceSeries");
      return undefined;
    case "incubator_transform":
      return incubatorTransformOption(data);
    case "corp_ice_redistribution_select":
      return cardTitle ?? option.label;
    case "corp_ice_redistribution_place":
      if (!metadata?.targetServerId || typeof metadata.targetIcePosition !== "number") return undefined;
      return actionPresentationText(locale, "choiceCorpIceRedistributionPlace", {
        server: localizedServerDisplayLabel(metadata.targetServerId, normalizedLocale),
        position: metadata.targetIcePosition + 1,
      });
    case "corp_ice_redistribution_rez":
      if (option.id === "decline") return actionPresentationText(locale, "choiceDecline");
      if (cardTitle && typeof metadata?.creditCost === "number" && (metadata.amount ?? 0) === 0)
        return actionPresentationText(locale, "choiceRezCardForCredits", { card: cardTitle, amount: metadata.creditCost, credits: creditLabel(metadata.creditCost) });
      return option.label;
    case "corp_archives_ice_host_rez":
      return cardTitle ?? option.label;
    case "corp_hosted_ice_program_trash": {
      if (option.id === "decline") return actionPresentationText(locale, "choiceDecline");
      const hosted = publicCardTitle(metadata?.sourceDefinitionId, cardPresentationsById, normalizedLocale === "de" ? "de" : "en");
      const target = publicCardTitle(metadata?.targetDefinitionId, cardPresentationsById, normalizedLocale === "de" ? "de" : "en");
      return hosted && target ? actionPresentationText(locale, "choiceCorpHostedIceTrashProgram", { hosted, target }) : undefined;
    }
    case "corp_start_ice_convoy":
      if (option.id === "decline") return actionPresentationText(locale, "choiceDecline");
      if (!metadata?.targetServerId || typeof metadata.amount !== "number") return undefined;
      return actionPresentationText(
        locale,
        metadata.targetCardInstanceId ? "choiceCorpIceConvoyPair" : "choiceCorpIceConvoySolo",
        { server: localizedServerDisplayLabel(metadata.targetServerId, normalizedLocale), amount: metadata.amount },
      );
    case "first_outermost_rewind":
      if (optionPresentation(option) === "restart_outermost")
        return actionPresentationText(locale, "choiceContinueBeforeOutermostIce");
      if (optionPresentation(option) === "jack_out")
        return actionPresentationText(locale, "choiceJackOut");
      return undefined;
    case "vacuum_link":
      if (optionPresentation(option) === "resume_from_rezzed_ice_back")
        return actionPresentationText(
          locale,
          "choiceContinueFromDesignatedIce",
        );
      if (optionPresentation(option) === "jack_out")
        return actionPresentationText(locale, "choiceJackOut");
      return undefined;
    case "aardvark_rez":
      if (optionPresentation(option) === "rez_trash_worm")
        return actionPresentationText(locale, "choiceRezCard", {
          card: requirePublicCardTitle(
            LEGACY_CHOICE_CARD_IDS.aardvark,
            cardPresentationsById,
            normalizedLocale,
          ),
        });
      return undefined;
    case "shuffle_grip":
      if (optionPresentation(option) === "shuffle_grip")
        return actionPresentationText(locale, "choiceShuffleRunnerGrip");
      return undefined;
    case "gypsy_reveal":
      return gypsyRevealOption(data);
    case "credit_loss_spend":
      if (Number.isFinite(numericValue))
        return actionPresentationText(locale, "choicePayCredits", {
          amount: numericValue,
          credits: creditLabel(numericValue),
        });
      return undefined;
    case "rd_cut":
      if (Number.isFinite(numericValue))
        return actionPresentationText(locale, "choiceCutCards", {
          amount: numericValue,
          cards: cardLabel(numericValue),
        });
      return undefined;
    case "jack_out_after_rez":
      if (optionPresentation(option) === "jack_out")
        return actionPresentationText(locale, "choiceJackOut");
      return undefined;
    case "trace_base_link":
      if (optionPresentation(option) === "pass")
        return actionPresentationText(locale, "choiceDoNotUseBaseLink");
      if (cardTitle && Number.isFinite(numericValue))
        return actionPresentationText(locale, "choiceUseBaseLinkCard", {
          card: cardTitle,
          amount: numericValue,
        });
      return undefined;
    case "trace_link_payment":
      if (Number.isSafeInteger(numericValue))
        return actionPresentationText(locale, "choicePayCredits", {
          amount: numericValue,
          credits: creditLabel(numericValue),
        });
      return undefined;
    case "trace_post_bid_link":
      return tracePostBidLinkOption(data);
    case "run_tag_receipt_removal":
      return option.value === 1
        ? actionPresentationText(locale, "choiceRunTagReceiptRemoval")
        : actionPresentationText(locale, "choiceDecline");
    case "normal_maintenance_ice_wear":
      if (option.value === "decline")
        return actionPresentationText(locale, "choiceDecline");
      return cardTitle
        ? actionPresentationText(locale, "choiceNormalMaintenanceIceWear", {
            card: cardTitle,
          })
        : undefined;
    case "on_play_hardware_reveal":
      if (option.id === "decline")
        return actionPresentationText(locale, "choiceDecline");
      return cardTitle
        ? actionPresentationText(locale, "choiceGripHardwareReveal", {
            card: cardTitle,
          })
        : undefined;
    case "on_play_free_maintenance":
      if (option.id === "decline")
        return actionPresentationText(locale, "choiceDecline");
      return cardTitle
        ? actionPresentationText(locale, "choiceFreeMaintenance", {
            card: cardTitle,
          })
        : undefined;
    case "on_play_remove_tags":
      return onPlayRemoveTagsOption(data);
    case "trashed_program_reserve":
      if (option.id === "decline")
        return actionPresentationText(
          locale,
          "choiceDeclineTrashedProgramReserve",
        );
      if (typeof option.id !== "string" || !option.id.startsWith("store:") || !cardTitle)
        throw Error("trashed_program_reserve_option_binding_invalid");
      return actionPresentationText(locale, "choicePrepareProgramReserve", {
        card: cardTitle,
      });
    case "fort_trash_damage":
      if (option.id === "decline")
        return actionPresentationText(locale, "choiceDeclineFortTrashDamage");
      if (option.id !== "pay_damage" || !Number.isSafeInteger(option.metadata?.creditCost) ||
        !Number.isSafeInteger(option.metadata?.amount))
        throw Error("fort_trash_damage_option_invalid");
      return actionPresentationText(locale, "choicePayFortTrashDamage", {
        credits: option.metadata!.creditCost!,
        amount: option.metadata!.amount!,
      });
    case "reserve_trade":
      return reserveTradeOption(data);
    case "corp_start_overload_advance": {
      if (option.value === "decline" || option.id === "decline")
        return actionPresentationText(locale, "choicePass");
      const placement = metadata?.placements?.[0];
      const credits = metadata?.creditCost;
      if (
        metadata?.placements?.length !== 1 ||
        !placement?.serverId ||
        !Number.isSafeInteger(placement.rootPosition) ||
        placement.rootPosition! <= 0 ||
        credits === undefined ||
        !Number.isSafeInteger(credits) ||
        credits < 0 ||
        !Number.isSafeInteger(placement.amount) ||
        placement.amount <= 0
      )
        throw Error("corp_start_overload_advance_option_invalid");
      const title =
        publicCardTitle(placement.definitionId, cardPresentationsById, normalizedLocale) ??
        placement.title;
      if (!title) throw Error("corp_start_overload_advance_title_missing");
      return actionPresentationText(locale, "choiceCorpStartOverloadAdvance", {
        card: title,
        server: localizedServerDisplayLabel(placement.serverId, normalizedLocale),
        position: placement.rootPosition!,
        credits,
        amount: placement.amount,
      });
    }
    case "runner_start_install_overload":
      return actionPresentationText(
        locale,
        option.id === "overload" ? "choiceOverloadForAction" : "choicePass",
      );
    case "runner_hardware_install_bundle":
    case "runner_grip_install_required":
    case "runner_draw_install":
      return runnerDrawInstallOption(data);
    case "hosted_credit_withdrawal":
      return hostedCreditWithdrawalOption(data);
    case "normal_advance_reward":
      return normalAdvanceRewardOption(data);
    case "optional_trace":
      return optionalTraceOption(data);
    case "first_damage_draw":
    case "runner_installation_draw":
    case "normal_maintenance_draw":
      if (optionPresentation(option) === "draw")
        return actionPresentationText(locale, "choiceNormalMaintenanceDraw", {
          amount: normalMaintenanceDrawAmount(choice),
        });
      if (optionPresentation(option) === "decline")
        return actionPresentationText(locale, "choiceNormalMaintenanceDecline");
      return undefined;
    case "encounter_profile_copy":
      if (option.id === "decline")
        return actionPresentationText(locale, "choiceEncounterProfileDecline");
      return actionPresentationText(locale, "choiceEncounterProfileCopy", {
        card: option.label,
        strength: Number(metadata?.strength),
        cost: Number(metadata?.creditCost),
      });
    case "encounter_strength_copy":
      if (option.id === "decline")
        return actionPresentationText(locale, "choiceEncounterCopyDecline");
      return actionPresentationText(locale, "choiceEncounterCopy", {
        card: option.label,
        strength: Number(metadata?.strength),
        cost: Number(metadata?.creditCost),
      });
    case "encounter_strength_counter":
      if (optionPresentation(option) === "use")
        return actionPresentationText(locale, "choiceEncounterStrengthAdd", {
          strength: encounterAugmentationAmount(choice, "strength"),
          amount: encounterAugmentationAmount(choice),
        });
      if (optionPresentation(option) === "decline")
        return actionPresentationText(locale, "choiceEncounterStrengthDecline");
      return undefined;
    case "encounter_counter_subroutine":
      return encounterCounterSubroutineOption(data);
    case "runner_connection_upkeep":
      return option.id === "take_tag"
        ? actionPresentationText(locale, "choiceConnectionUpkeepTag")
        : actionPresentationText(locale, "choiceConnectionUpkeepTrash", {
            card: cardTitle ?? option.label,
          });
    case "scored_agenda_host_operations": {
      const zone = metadata?.optionKind;
      const position = metadata?.amount;
      const name =
        cardTitle ??
        (isCardDefinitionId(metadata?.targetDefinitionId)
          ? requirePublicCardTitle(
              metadata.targetDefinitionId,
              cardPresentationsById,
              normalizedLocale,
            )
          : undefined);
      if (
        !name ||
        (zone !== "hq" && zone !== "archives") ||
        typeof position !== "number"
      )
        throw Error("scored_agenda_operation_option_unbound");
      return actionPresentationText(locale, "choiceScoredAgendaHostOperation", {
        card: name,
        location: localizedServerDisplayLabel(zone, normalizedLocale),
        position,
      });
    }
    case "installed_ice_trash_protection": {
      if (option.id === "decline")
        return actionPresentationText(locale, "choiceInstalledIceTrashAllow");
      const sourceId = metadata?.sourceCardInstanceId;
      const sourceDefinition = metadata?.sourceDefinitionId;
      const targetDefinition = metadata?.targetDefinitionId;
      const position = metadata?.targetIcePosition;
      const targetServer = metadata?.targetServerId;
      const amount = metadata?.amount;
      const sourceServer = metadata?.sourceServerId;
      const sourcePosition = metadata?.sourceRootPosition;
      if (
        !sourceId ||
        !isCardDefinitionId(sourceDefinition) ||
        !isCardDefinitionId(targetDefinition) ||
        typeof position !== "number" ||
        !targetServer ||
        typeof amount !== "number" ||
        !sourceServer ||
        typeof sourcePosition !== "number"
      )
        throw Error("ice_trash_protection_option_presentation_unbound");
      const source = requirePublicCardTitle(
        sourceDefinition,
        cardPresentationsById,
        normalizedLocale,
      );
      const targetCard = requirePublicCardTitle(
        targetDefinition,
        cardPresentationsById,
        normalizedLocale,
      );
      const target =
        position === 0
          ? actionPresentationText(locale, "choiceTemporaryEncounterIce", {
              card: targetCard,
            })
          : installedIceTargetPresentation(
              targetServer,
              position - 1,
              targetCard,
              normalizedLocale,
            );
      const location = `${localizedServerDisplayLabel(sourceServer, normalizedLocale)} · ${sourcePosition}`;
      return actionPresentationText(
        locale,
        metadata.optionKind === "rez_installed_ice_protector"
          ? "choiceInstalledIceTrashRez"
          : "choiceInstalledIceTrashPrevent",
        {
          source,
          target,
          location,
          credits: creditLabel(amount),
        },
      );
    }
    case "paid_break_countertrace":
      if (option.id === "decline")
        return actionPresentationText(locale, "choicePass");
      if (option.paidBreakCountertraceQuote?.hostedAgenda && cardTitle)
        return actionPresentationText(locale, "choiceHostedCountertrace", {
          card: cardTitle,
          host: requirePublicCardTitle(
            option.paidBreakCountertraceQuote.hostedAgenda.definitionId,
            cardPresentationsById,
            normalizedLocale,
          ),
          position: Number(metadata?.amount),
          trace: option.paidBreakCountertraceQuote.traceLimit,
          credits: option.paidBreakCountertraceQuote.playCredits,
        });
      if (option.paidBreakCountertraceQuote && cardTitle)
        return actionPresentationText(
          locale,
          "choicePaidBreakCountertracePlay",
          {
            card: cardTitle,
            position: Number(metadata?.amount),
            trace: option.paidBreakCountertraceQuote.traceLimit,
            credits: option.paidBreakCountertraceQuote.playCredits,
          },
        );
      return undefined;
    case "printed_subroutine_mode":
      if (optionPresentation(option) === "normal")
        return actionPresentationText(locale, "choicePrintedNormalMode");
      if (optionPresentation(option) === "maintenance")
        return actionPresentationText(locale, "choicePrintedMaintenanceMode");
      return undefined;
    case "runner_bad_publicity_response": {
      if (option.id === "decline")
        return actionPresentationText(locale, "choiceDecline");
      if (
        !isCardDefinitionId(metadata?.targetDefinitionId) ||
        typeof metadata.creditCost !== "number" ||
        !metadata.targetServerId
      )
        throw Error("bad_publicity_response_presentation_missing");
      const source = requirePublicCardTitle(
        metadata.targetDefinitionId,
        cardPresentationsById,
        normalizedLocale === "de" ? "de" : "en",
      );
      const cost = {
        amount: metadata.creditCost,
        credits: creditLabel(metadata.creditCost),
      };
      if (metadata.optionKind === "bad_publicity_response_rez")
        return actionPresentationText(locale, "choiceRunnerBadPublicityRez", {
          ...cost,
          card: source,
          server: localizedServerDisplayLabel(
            metadata.targetServerId,
            normalizedLocale,
          ),
        });
      if (
        metadata.optionKind !== "bad_publicity_response_prevent" ||
        !isCardDefinitionId(metadata.sourceDefinitionId)
      )
        throw Error("bad_publicity_sysop_presentation_missing");
      return actionPresentationText(locale, "choiceRunnerBadPublicityPrevent", {
        ...cost,
        sysop: requirePublicCardTitle(
          metadata.sourceDefinitionId,
          cardPresentationsById,
          normalizedLocale === "de" ? "de" : "en",
        ),
      });
    }
    case "corp_paid_rd_maintenance_search": {
      const id = metadata?.targetDefinitionId;
      const title =
        publicCardTitle(id, cardPresentationsById, normalizedLocale) ??
        cardTitle;
      return title
        ? actionPresentationText(locale, "choiceCriticalPathTake", {
            card: title,
          })
        : undefined;
    }
    case "corp_paid_multicompile": {
      if (option.id === "commit" && typeof metadata?.amount === "number")
        return actionPresentationText(locale, "choiceMulticompileCommit", {
          count: metadata.amount,
        });
      const { creditCost, targetServerId, amount } = metadata ?? {};
      if (
        !cardTitle ||
        typeof creditCost !== "number" ||
        !targetServerId ||
        typeof amount !== "number"
      )
        return undefined;
      return actionPresentationText(locale, "choiceMulticompileAdd", {
        card: cardTitle,
        server: localizedServerDisplayLabel(targetServerId, normalizedLocale),
        position: amount,
        amount: creditCost,
        credits: creditLabel(creditCost),
      });
    }
    case "corp_root_support_install":
    case "corp_root_support_rez": {
      if (option.id === "decline")
        return actionPresentationText(locale, "choiceDecline");
      if (typeof metadata?.creditCost !== "number") return undefined;
      const amount = metadata.creditCost;
      if (choice.presentationKey === "corp_root_support_rez") {
        return actionPresentationText(locale, "choiceRootSupportRez", {
          amount,
          credits: creditLabel(amount),
        });
      }
      const target = metadata.targetServerId;
      if (!target || !cardTitle || typeof metadata.amount !== "number")
        return undefined;
      return actionPresentationText(locale, "choiceRootSupportInstall", {
        card: cardTitle,
        position: metadata.amount,
        server: localizedServerDisplayLabel(target, normalizedLocale),
        amount,
        credits: creditLabel(amount),
      });
    }
    case "corp_paid_run_subroutine":
      if (option.id === "decline")
        return actionPresentationText(locale, "choiceDecline");
      if (option.id === "pay" && typeof metadata?.creditCost === "number")
        return actionPresentationText(locale, "choicePayCredits", {
          amount: metadata.creditCost,
          credits: creditLabel(metadata.creditCost),
        });
      return undefined;
    case "random_fort_or_jack_out":
      if (optionPresentation(option) === "jack_out")
        return typeof metadata?.creditCost === "number" &&
          metadata.creditCost > 0
          ? actionPresentationText(locale, "choiceJackOutWithCost", {
              amount: metadata.creditCost,
              credits: creditLabel(metadata.creditCost),
            })
          : actionPresentationText(locale, "choiceJackOut");
      if (optionPresentation(option) === "redirect")
        return actionPresentationText(locale, "choiceRandomOtherFort");
      return undefined;
    case "printed_subroutine_payment":
      return printedSubroutinePaymentOption(data);
    case "trace_start_boost":
      if (optionPresentation(option) === "pass")
        return actionPresentationText(locale, "choiceKeepTraceSource");
      if (cardTitle && typeof metadata?.amount === "number")
        return actionPresentationText(locale, "choiceTraceBoost", {
          card: cardTitle,
          amount: metadata.amount,
        });
      return undefined;
    case "trace_start_reaction":
      return traceStartReactionOption(data);
    case "trace_success_cancel":
      if (optionPresentation(option) === "pass")
        return actionPresentationText(locale, "choiceDoNotCancelTrace");
      if (cardTitle)
        return actionPresentationText(locale, "choiceCancelTraceWithCard", {
          card: cardTitle,
        });
      return undefined;
    case "crash_draw":
      if (cardTitle && metadata?.optionKind === "trash")
        return actionPresentationText(locale, "choiceTrashCard", {
          card: cardTitle,
        });
      if (cardTitle && metadata?.optionKind === "top_of_stack")
        return actionPresentationText(locale, "choicePutCardOnTop", {
          card: cardTitle,
        });
      return undefined;
    case "delayed_success":
      if (cardTitle)
        return actionPresentationText(locale, "choiceSelectIce", {
          card: cardTitle,
        });
      return undefined;
    case "resource_trash_for_credits":
      if (optionPresentation(option) === "card")
        return cardTitle ?? option.label;
      return undefined;
    case "free_rez_ice":
      if (cardTitle) return rezVariantLabel(cardTitle);
      return undefined;
    case "security_purge_targets":
      return securityPurgeTargetsOption(data);
  }
}

export function choiceOptionPresentationLabel(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  option: VisibleChoiceOption,
  locale: AppLocale | string = "de",
  cardPresentationsById?: PublicCardPresentationsById,
  view?: PlayerView,
): string {
  if (choice.presentationKey === "run_counter_bypass_allocate") {
    const amount = option.metadata?.amount;
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    )
      throw Error("run_counter_bypass_allocation_presentation_missing");
    return amount === 0
      ? actionPresentationText(locale, "choiceRunCounterBypassSpendNone")
      : actionPresentationText(locale, "choiceRunCounterBypassSpend", {
          amount,
        });
  }
  if (choice.presentationKey === "run_counter_bypass_approach") {
    if (option.value !== true && option.value !== false)
      throw Error("run_counter_bypass_approach_presentation_missing");
    return actionPresentationText(
      locale,
      option.value
        ? "choiceRunCounterBypassUse"
        : "choiceRunCounterBypassContinue",
    );
  }
  if (choice.presentationKey === "successful_run_counter_sabotage")
    return counterSabotageOption(option, locale, cardPresentationsById, view);
  if (choice.presentationKey === "corp_run_start_counter_rez") {
    if (option.value === "pass")
      return actionPresentationText(locale, "choiceRunStartCounterDecline");
    const credits = option.metadata?.creditCost;
    if (option.value !== "rez" || typeof credits !== "number")
      throw Error("corp_run_start_counter_rez_display_option_missing");
    return actionPresentationText(locale, "choiceRunStartCounterPay", {
      credits,
    });
  }
  if (choice.presentationKey === "corp_shuffle_rd_after_runner_inspection") {
    if (option.value !== "shuffle" && option.value !== "decline")
      throw Error("corp_rd_shuffle_presentation_option_missing");
    return actionPresentationText(
      locale,
      option.value === "shuffle"
        ? "choiceRunnerInspectionShufflePay"
        : "choiceRunnerInspectionShuffleDecline",
    );
  }

  if (
    isHqBottomCardChoice(choice) &&
    option.metadata?.optionKind === "overload_without_targets"
  )
    return actionPresentationText(locale, "choiceHqBottomOverloadZero");
  if (choice.presentationKey === "scored_run_start_tag_toll") {
    const credits = option.metadata?.creditCost;
    if (typeof credits !== "number")
      throw Error("scored_run_toll_presentation_amount_missing");
    if (option.value !== "pay" && option.value !== "end")
      throw Error("scored_run_toll_presentation_option_missing");
    return actionPresentationText(
      locale,
      option.value === "pay"
        ? "choiceScoredRunStartTagTollPay"
        : "choiceScoredRunStartTagTollEnd",
      { credits },
    );
  }
  if (choice.presentationKey === "runner_territory_upkeep") {
    if (option.value === "pay") {
      const cost = option.metadata?.creditCost;
      if (typeof cost !== "number")
        throw Error("territory_upkeep_display_cost_missing");
      return actionPresentationText(locale, "choiceTerritoryPay", { cost });
    }
    if (option.value === "trash")
      return actionPresentationText(locale, "choiceTerritoryTrash");
  }
  const data = optionContext(
    choice,
    option,
    locale,
    cardPresentationsById,
    view,
  );
  const specific = specificOptionLabel(data);
  if (specific !== undefined) return specific;
  const { normalizedLocale, cardTitle } = data;
  switch (optionPresentation(option)) {
    case "keep":
      return actionPresentationText(locale, "choiceKeepHand");
    case "mulligan":
      return actionPresentationText(locale, "choiceMulligan");
    case "skip":
      return actionPresentationText(locale, "choiceSkip");
    case "done":
      return actionPresentationText(locale, "choiceDone");
    case "pass":
      return actionPresentationText(locale, "choicePass");
    case "decline":
      return actionPresentationText(locale, "choiceDecline");
  }
  const amount = optionBidAmount(option);
  if (amount !== undefined) {
    return actionPresentationText(locale, "choiceBid", {
      amount,
      credits: actionPresentationNoun(locale, "credit", amount),
    });
  }
  if (
    choice.presentationKey === "generic_bid_amount" &&
    typeof option.value === "number" &&
    Number.isFinite(option.value)
  ) {
    return new Intl.NumberFormat(normalizedLocale).format(option.value);
  }
  const serverId = optionServer(option);
  if (serverId) {
    return localizedServerDisplayLabel(
      serverId,
      normalizeActionPresentationLocale(locale),
    );
  }
  if (
    isHandDiscardChoice(choice) ||
    isHqBottomCardChoice(choice) ||
    (choice.kind === "select_cards" &&
      option.card?.known &&
      option.value === option.card.instanceId) ||
    optionPresentation(option) === "card"
  ) {
    return cardTitle ?? option.label;
  }
  if (choice.presentationKey && normalizedLocale !== "de")
    return `[missing choice option: ${choice.presentationKey}/${option.id}]`;
  return option.label;
}

export function choiceOptionPresentationTooltip(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  option: VisibleChoiceOption,
  locale: AppLocale | string = "de",
): string | undefined {
  if (choice.presentationKey !== "encounter_counter_subroutine")
    return undefined;
  switch (optionPresentation(option)) {
    case "use":
      return actionPresentationText(
        locale,
        "choiceEncounterAugmentationAddHint",
        { amount: encounterAugmentationAmount(choice) },
      );
    case "decline":
      return actionPresentationText(
        locale,
        "choiceEncounterAugmentationDeclineHint",
      );
    default:
      throw Error("choice_encounter_augmentation_option_presentation_missing");
  }
}
