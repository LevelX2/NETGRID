import { currentExecution } from "../../mechanics/execution-stack";
import { permanentEncounterInstallQuote } from "./permanent-encounter-install-quote";
import { cardReserveBinding } from "../../ability-engine/card-reserve-facts";
import { TRASHED_PROGRAM_RESERVE_CHOICE } from "../install/trashed-program-reserve";
import { isPlayedRunnerPrepSource } from "../../mechanics/played-runner-prep-source";
import {
  NEGOTIATED_EXCHANGE_TARGETS,
  negotiatedTargetKnownTo,
} from "../state/negotiated-target-visibility";
import {
  DISCARD_PRICE_HQ_VIEW,
  bindChoiceSource,
  isChoiceSourceOf,
  readChoiceBindings,
  readCompleteChoiceBindings,
} from "@netgrid/shared";
import { SUCCESSFUL_RUN_HQ_OPERATION_REVIEW } from "@netgrid/shared";
import { runnerTrashPreventionQuotes } from "./runner-trash-prevention-quote";
import { corpRunStartOptionQuote } from "./corp-run-start-option-quote";
// ARCH-6 read-only View-Helfer.
// Keine State-Mutation, keine LegalAction-Erzeugung, kein Import aus index.ts,
// keine PublicPayload-Vertragsaenderung.
import {
  RUNNER_RUN_START_EXPOSURE_SOURCE,
  type CardSearchPresentation,
  type CardInstanceId,
  type ChoiceRequest,
  type GameState,
  type PlayerView,
  type VisibleCard,
} from "@netgrid/shared";
import { definitionFor, visibleOwnCard } from "./card-view";
import { sanitizeChoiceViewForSurface } from "./surface-policy";
import { choiceContext } from "./choice-context";
import { projectHqInstallRezOptionQuote } from "../payment";
import { isBlindTraceProfile } from "../trace/trace-rules-profile";
import { corpPrintedSubroutineFollowupQuote } from "./printed-subroutine-followup-quote";
import { runnerProgramTrashQuote } from "./runner-program-trash-quote";
import { programReplacementMemory } from "../install/program-replacement-memory";
import { runnerPreventionOptionQuote } from "./runner-prevention-option-quote";
import { runnerRunPaymentOptionQuote } from "./runner-run-payment-quote";
import { corpIceInstallChoiceQuote } from "./corp-ice-install-choice-quote";
import { corpDrawChoiceQuote } from "./corp-draw-choice-quote";
import { corpAardvarkInterceptionQuote } from "./corp-aardvark-interception-quote";

export function visibleChoice(
  state: GameState,
  choice: ChoiceRequest,
  actorView: PlayerView,
): NonNullable<PlayerView["pendingChoice"]> {
  if (actorView.side !== choice.side)
    throw Error("CHOICE_VIEW_ACTOR_SIDE_MISMATCH");
  const caller = currentExecution(state);
  const trashQuote = runnerTrashPreventionQuotes(state, choice, actorView);
  const knownCards = knownChoiceCards(actorView);
  const context = choiceContext(state, choice.continuation);
  const fortExposure = readCompleteChoiceBindings(choice.source,
    "p3_36.expose_installed_cards_fort_select", "p3_36.expose_installed_cards:single_data_fort");
  // The actual source already exists in this actor-private source binding.
  // Do not change the actor DTO when the new mechanical mirrors agree.
  const redundantExposureSource = fortExposure && choice.sourceCardInstanceId === fortExposure.sourceCardId &&
    choice.sourceCardDefinitionId === fortExposure.sourceDefinitionId;
  const stackSearchResolution =
    choice.stackSearchResolution ?? stackSearchResolutionForChoice(choice);
  const cardSearchPresentation =
    choice.cardSearchPresentation ??
    cardSearchPresentationForChoice(choice, stackSearchResolution);
  const classicRunnerBidWithoutBaseLink =
    choice.side === "runner" &&
    choice.kind === "bid_amount" &&
    state.trace?.status === "runner_bid" &&
    choice.source ===
      bindChoiceSource("trace", { traceId: state.trace.traceId }) &&
    isBlindTraceProfile(state.trace.traceRulesProfile) &&
    state.trace.baseLinkSourceId === undefined &&
    choice.options.length === 1 &&
    choice.options[0]?.value === 0;
  const traceSource =
    state.trace &&
    (choice.source ===
      bindChoiceSource("trace", { traceId: state.trace.traceId }) ||
      choice.source ===
        bindChoiceSource("trace", {
          traceId: state.trace.traceId,
          corpPayment: true,
        }))
      ? state.trace
      : undefined;
  if (
    traceSource &&
    choice.sourceCardDefinitionId !== undefined &&
    choice.sourceCardDefinitionId !== traceSource.sourceDefinitionId
  )
    throw Error("trace_choice_source_binding_mismatch");
  const receipt = choice.negotiatedExchange;
  const agendaOffer =
    receipt?.stage === "response" && receipt.unit === "agenda_point"
      ? receipt.targets
      : undefined;
  const exposureOffer =
    receipt?.stage === "response" &&
    receipt.unit === "exposure" &&
    receipt.amount !== undefined
      ? {
          creditsPerExposure: receipt.amount,
          positions: (receipt.exposurePositions ?? []).map((pos, i) => {
            const target = receipt.targets?.[i];
            return {
              ...pos,
              known:
                !!target && knownCards.get(target.instanceId)?.known === true,
            };
          }),
        }
      : undefined;
  const virusOffer =
    receipt?.stage === "response" &&
    receipt.unit === "virus" &&
    receipt.amount !== undefined
      ? {
          price: receipt.amount,
          counters: (receipt.virusCounters ?? []).map(
            ({ type, scope, mandatoryDrawReduction }) => ({
              type,
              scope,
              mandatoryDrawReduction,
            }),
          ),
        }
      : undefined;
  return sanitizeChoiceViewForSurface(
    {
      choiceId: choice.choiceId,
      side: choice.side,
      source: choice.source,
      ...(virusOffer ? { negotiatedVirusOffer: virusOffer } : {}),
      ...(exposureOffer ? { negotiatedExposureOffer: exposureOffer } : {}),
      ...(agendaOffer
        ? {
            negotiatedAgendaOffer: {
              targetCount: agendaOffer.length,
              knownTargets: agendaOffer.flatMap(({ instanceId }) => {
                const card = state.cardInstances[instanceId];
                return card && negotiatedTargetKnownTo(card, actorView.side)
                  ? [
                      {
                        definitionId: card.definitionId,
                        controller: card.controller,
                      },
                    ]
                  : [];
              }),
            },
          }
        : {}),
      ...(choice.resolutionKind
        ? { resolutionKind: choice.resolutionKind }
        : {}),
      ...(!choice.sourceCardInstanceId &&
      actorView.side === "runner" &&
      choice.source === "v120.event_modification.prevent" &&
      caller?.kind === "on_play_damage" &&
      caller.step === "finish_damage" &&
      state.imminentEvent?.source.definitionId ===
        caller.sourceDefinitionId &&
      state.imminentEvent.source.instanceId ===
        caller.sourceCardId
        ? {
            sourceCardInstanceId:
              caller.sourceCardId,
            sourceCardDefinitionId:
              caller.sourceDefinitionId,
          }
        : {}),
      ...(traceSource
        ? {
            sourceCardInstanceId: traceSource.sourceCardInstanceId,
            sourceCardDefinitionId: traceSource.sourceDefinitionId,
          }
        : {}),
      ...(choice.sourceCardInstanceId && !redundantExposureSource
        ? { sourceCardInstanceId: choice.sourceCardInstanceId }
        : {}),
      ...(choice.sourceCardDefinitionId && !redundantExposureSource
        ? { sourceCardDefinitionId: choice.sourceCardDefinitionId }
        : {}),
      ...(context ? { continuation: context } : {}),
      ...(choice.continuation?.family === "runner_program_trash_before_install"
        ? {
            programInstallMemory: programReplacementMemory(state, choice),
          }
        : {}),
      ...(choice.continuation?.family === "corp_scored_agenda_hq_shuffle"
        ? {
            hqAgendaShuffleCreditsPresentation: {
              creditPerAgendaPoint: choice.continuation.creditPerAgendaPoint,
            },
          }
        : {}),
      ...(choice.runnerRunStartExposure
        ? {
            runnerRunStartExposure: structuredClone(
              choice.runnerRunStartExposure,
            ),
          }
        : {}),
      ...(choice.corpStartDrawQuote
        ? { corpStartDrawQuote: { ...choice.corpStartDrawQuote } }
        : {}),
      ...(choice.traceCorpPayment
        ? { traceCorpPayment: { ...choice.traceCorpPayment } }
        : {}),
      ...(choice.corpIceRezPayment
        ? { corpIceRezPayment: structuredClone(choice.corpIceRezPayment) }
        : {}),
      prompt: choice.prompt,
      ...(classicRunnerBidWithoutBaseLink
        ? { presentationKey: "classic_runner_bid_without_base_link" as const }
        : choice.presentationKey
          ? { presentationKey: choice.presentationKey }
          : isStrategicPlanningGroupDrawChoice(choice)
            ? { presentationKey: "corp_draw_extra_then_bottom_one" as const }
            : choice.kind === "select_cards"
              ? { presentationKey: "generic_select_cards" as const }
              : choice.kind === "bid_amount"
                ? { presentationKey: "generic_bid_amount" as const }
                : choice.kind === "select_option"
                  ? { presentationKey: "generic_select_option" as const }
                  : choice.kind === "confirm"
                    ? { presentationKey: "generic_confirm" as const }
                    : {}),
      kind: choice.kind,
      options: choice.options.map((option) => {
        const permanentQuote = permanentEncounterInstallQuote(
          state,
          choice,
          option,
          actorView.legalActions,
        );
        const drawChoiceQuote = corpDrawChoiceQuote(state, choice, option);
        const aardvarkQuote = corpAardvarkInterceptionQuote(state, choice, option, actorView);
        const iceInstallQuote = corpIceInstallChoiceQuote(
          state,
          choice,
          option,
          actorView.legalActions,
        );
        const programTrashQuote = runnerProgramTrashQuote(
          state,
          choice,
          option,
        );
        const corpFollowupQuote = corpPrintedSubroutineFollowupQuote(
          state,
          choice,
          option,
        );
        const hqInstallRezOptionQuote = projectHqInstallRezOptionQuote(
          state,
          choice,
          option,
        );
        const revealedCard = hqInstallRezOptionQuote
          ? visibleOwnCard(state, hqInstallRezOptionQuote.cardId)
          : visibleChoiceCardForOption(state, choice, option);
        const card = revealedCard ?? knownChoiceTarget(knownCards, option);
        const value = visibleChoiceOptionValue(state, choice, option);
        return {
          id: option.id,
          ...(() => {
            const quote = runnerRunPaymentOptionQuote(
              state,
              choice,
              option,
              actorView,
            );
            return quote ? { runnerRunPaymentQuote: quote } : {};
          })(),
          ...(() => {
            const q = corpRunStartOptionQuote(state, choice, option, actorView);
            return q ? { corpRunStartOptionQuote: q } : {};
          })(),
          ...(() => {
            const quote = runnerPreventionOptionQuote(
              state,
              choice,
              option,
              actorView,
            );
            return quote ? { runnerPreventionQuote: quote } : {};
          })(),
          ...(() => {
            const quote = trashQuote?.(option);
            return quote ? { runnerTrashPreventionQuote: quote } : {};
          })(),
          ...(iceInstallQuote ? { corpIceInstallQuote: iceInstallQuote } : {}),
          ...(programTrashQuote
            ? { runnerProgramTrashQuote: programTrashQuote }
            : {}),
          label: option.label,
          ...(option.publicLabel ? { publicLabel: option.publicLabel } : {}),
          ...(option.selectable === false ? { selectable: false } : {}),
          ...(choice.side === "corp" && actorView.side === "corp" && option.paidBreakCountertraceQuote
            ? { paidBreakCountertraceQuote: structuredClone(option.paidBreakCountertraceQuote) }
            : {}),
          ...(option.subroutineModeQuote
            ? {
                subroutineModeQuote: {
                  ...structuredClone(option.subroutineModeQuote),
                  stateVersion: state.stateVersion,
                  ...(corpFollowupQuote &&
                  option.subroutineModeQuote.outcomeQuote
                    ? {
                        outcomeQuote: {
                          ...structuredClone(
                            option.subroutineModeQuote.outcomeQuote,
                          ),
                          corpFollowupQuote,
                        },
                      }
                    : {}),
                },
                subroutineModePresentation: {
                  subroutineIndex: option.subroutineModeQuote.subroutineIndex,
                  costs: structuredClone(option.subroutineModeQuote.costs),
                  subroutine: structuredClone(
                    option.subroutineModeQuote.subroutine,
                  ),
                },
              }
            : {}),
          ...(value !== undefined ? { value } : {}),
          ...(choice.side === "runner" &&
          (choice.source === "runner.draw_then_optional_grip_install" ||
            choice.source === "runner_start.reserve_trade") &&
          option.runnerInstallAction
            ? {
                runnerInstallAction: structuredClone(
                  option.runnerInstallAction,
                ),
              }
            : {}),
          ...(choice.side === "runner" && option.runnerDrawProjection
            ? { runnerDrawProjection: { ...option.runnerDrawProjection } }
            : {}),
          ...(drawChoiceQuote ? { corpDrawChoiceQuote: drawChoiceQuote } : {}),
          ...(aardvarkQuote ? { corpAardvarkInterceptionQuote: aardvarkQuote } : {}),
          ...(option.metadata
            ? {
                metadata: {
                  ...option.metadata,
                  ...(permanentQuote
                    ? { permanentEncounterInstallQuoteJson: permanentQuote }
                    : {}),
                  ...(option.metadata.traceCorpPaymentSource
                    ? {
                        traceCorpPaymentSource: {
                          ...option.metadata.traceCorpPaymentSource,
                        },
                      }
                    : {}),
                },
              }
            : {}),
          ...(choice.side === "corp" && option.corpArchivesRootRezQuote
            ? {
                corpArchivesRootRezQuote: structuredClone(
                  option.corpArchivesRootRezQuote,
                ),
              }
            : {}),
          ...(card ? { card } : {}),
          ...(hqInstallRezOptionQuote ? { hqInstallRezOptionQuote } : {}),
          ...(choice.side === "corp" && option.forcedIceRezPayment
            ? {
                forcedIceRezPayment: structuredClone(
                  option.forcedIceRezPayment,
                ),
              }
            : {}),
          ...(choice.side === "corp" && option.forcedIceRezQuote
            ? { forcedIceRezQuote: structuredClone(option.forcedIceRezQuote) }
            : {}),
        };
      }),
      minSelections: choice.minSelections,
      maxSelections: choice.maxSelections,
      ...(choice.selectionOrdering
        ? { selectionOrdering: choice.selectionOrdering }
        : {}),
      ...(choice.deckTopOrderPresentation
        ? { deckTopOrderPresentation: { ...choice.deckTopOrderPresentation } }
        : {}),
      stateVersion: choice.stateVersion,
      visibility: choice.visibility,
      ...(stackSearchResolution ? { stackSearchResolution } : {}),
      ...(cardSearchPresentation ? { cardSearchPresentation } : {}),
    },
    "actor_private",
  );
}

function knownChoiceCards(view: PlayerView): ReadonlyMap<string, VisibleCard> {
  const cards = [
    view.own.identity,
    ...view.own.gripOrHq,
    ...view.own.heapOrArchives,
    ...view.own.scoreArea,
    ...(view.own.rig ?? []),
    view.opponent.identity,
    ...view.opponent.scoreArea,
    ...(view.opponent.discardCards ?? []),
    ...(view.opponent.rig ?? []),
    ...view.servers.flatMap((server) => [...server.ice, ...server.root]),
    ...(view.specialZones?.setAside ?? []),
    ...(view.specialZones?.removedFromGame ?? []),
    ...(view.run?.accessedCard ? [view.run.accessedCard] : []),
  ];
  return new Map(
    cards.filter((card) => card.known).map((card) => [card.instanceId, card]),
  );
}

/** Ordinary targets refer only to identities already present in this actor's view. */
function knownChoiceTarget(
  knownCards: ReadonlyMap<string, VisibleCard>,
  option: ChoiceRequest["options"][number],
): VisibleCard | undefined {
  const reference =
    option.metadata?.targetCardInstanceId ??
    option.metadata?.sourceCardInstanceId ??
    (typeof option.value === "string" ? option.value : undefined);
  if (!reference) return undefined;
  const card = knownCards.get(reference);
  if (
    card &&
    option.metadata?.targetCardInstanceId === reference &&
    option.metadata.targetDefinitionId !== undefined &&
    option.metadata.targetDefinitionId !== card.definitionId
  )
    throw Error("CHOICE_VIEW_TARGET_DEFINITION_MISMATCH");
  return card;
}

function visibleChoiceOptionValue(
  state: GameState,
  choice: ChoiceRequest,
  option: ChoiceRequest["options"][number],
): ChoiceRequest["options"][number]["value"] | undefined {
  if (
    option.value === undefined ||
    choice.traceCorpPayment ||
    (choice.negotiatedExchange?.unit === "virus" &&
      choice.negotiatedExchange.stage === "targets")
  )
    return undefined;
  if (
    choice.source === NEGOTIATED_EXCHANGE_TARGETS &&
    typeof option.value === "string"
  ) {
    const target = state.cardInstances[option.value];
    if (!target || !negotiatedTargetKnownTo(target, choice.side))
      return undefined;
  }
  if (
    isChoiceSourceOf(
      choice.source,
      "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target",
    )
  )
    return undefined;
  if (
    choice.visibility === "public" &&
    option.publicLabel &&
    typeof option.value === "string" &&
    option.id.startsWith("ice_")
  )
    return undefined;
  if (choiceOptionValueIsHiddenInstalledCorpExposeTarget(state, choice, option))
    return undefined;
  return option.value;
}

function choiceOptionValueIsHiddenInstalledCorpExposeTarget(
  state: GameState,
  choice: ChoiceRequest,
  option: ChoiceRequest["options"][number],
): boolean {
  if (choice.kind !== "select_cards") return false;
  if (
    choice.source !== RUNNER_RUN_START_EXPOSURE_SOURCE &&
    choice.runnerRunStartExposure === undefined &&
    !isChoiceSourceOf(choice.source, "p3_36.expose_installed_card") &&
    !isChoiceSourceOf(
      choice.source,
      "p3_36.expose_installed_cards",
      "p3_36.expose_installed_cards_fort_select",
      "p3_36.expose_installed_cards_review",
    ) &&
    !isChoiceSourceOf(
      choice.source,
      "card_implementation.multi_expose_installed_corp_cards",
    )
  )
    return false;
  if (typeof option.value !== "string") return false;
  const instance = state.cardInstances[option.value as CardInstanceId];
  if (
    !instance ||
    instance.owner !== "corp" ||
    instance.zone.side !== "corp" ||
    (instance.zone.zone !== "serverIce" && instance.zone.zone !== "serverRoot")
  )
    return false;
  return !instance.faceup && !instance.rezzed;
}

function isRunnerStackSearchChoice(choice: ChoiceRequest): boolean {
  return (
    choice.kind === "select_cards" &&
    (isChoiceSourceOf(choice.source, "v098.search_stack") ||
      isChoiceSourceOf(choice.source, "v1911.hidden_stack_program_install") ||
      isChoiceSourceOf(choice.source, "v1911.search_stack_card") ||
      isChoiceSourceOf(
        choice.source,
        "v1911.search_stack",
        "v1911.search_stack_card",
      ) ||
      isChoiceSourceOf(choice.source, "v1911.aujourdoui_top5") ||
      isChoiceSourceOf(choice.source, "v1912.search_stack") ||
      isChoiceSourceOf(choice.source, "runner.stack_search_to_grip") ||
      isChoiceSourceOf(
        choice.source,
        "v1911.temporary_program_install_stack_install",
      ) ||
      isChoiceSourceOf(choice.source, "p3_38.search_stack_install") ||
      isChoiceSourceOf(
        choice.source,
        "p3_38.stack_or_trash_program_install",
        "p3_38.stack_or_trash_program_install_source",
      ))
  );
}

function isRunnerStackArrangeChoice(choice: ChoiceRequest): boolean {
  return (
    choice.kind === "select_cards" &&
    (isChoiceSourceOf(choice.source, "p3_37.look_top_stack_order_remainder") ||
      isChoiceSourceOf(choice.source, "v098.arrange_stack_top2") ||
      isChoiceSourceOf(choice.source, "v1911.arrange_stack_top2") ||
      isChoiceSourceOf(
        choice.source,
        "v1922.runner_stack_top5_choose_one_arrange_rest",
      ) ||
      isChoiceSourceOf(
        choice.source,
        "p3_37.runner_stack_top5_choose_one_arrange_rest",
      ))
  );
}

function isCorpRdArrangeChoice(choice: ChoiceRequest): boolean {
  return (
    choice.kind === "select_cards" &&
    (isChoiceSourceOf(choice.source, "v1911.corp_rd_arrange_top2") ||
      isChoiceSourceOf(choice.source, "v1922.corp_rd_arrange_top5") ||
      isChoiceSourceOf(choice.source, "corp_hand_archive.rd_reorder_draw"))
  );
}

function isStrategicPlanningGroupDrawChoice(choice: ChoiceRequest): boolean {
  return (
    choice.kind === "select_cards" &&
    isChoiceSourceOf(
      choice.source,
      "card_implementation.strategic_planning_group_draw",
    )
  );
}

function stackSearchResolutionForChoice(
  choice: ChoiceRequest,
): ChoiceRequest["stackSearchResolution"] | undefined {
  if (!isRunnerStackSearchChoice(choice)) return undefined;
  return {
    reveal:
      isChoiceSourceOf(choice.source, "runner.stack_search_to_grip") ||
      isChoiceSourceOf(choice.source, "v1911.aujourdoui_top5") ||
      isChoiceSourceOf(choice.source, "v1911.hidden_stack_program_install") ||
      isChoiceSourceOf(
        choice.source,
        "v1911.temporary_program_install_stack_install",
      ) ||
      isChoiceSourceOf(choice.source, "p3_38.search_stack_install") ||
      temporaryProgramInstallZone(choice) === "stack"
        ? "public"
        : "hidden",
    destination:
      isChoiceSourceOf(choice.source, "v1911.hidden_stack_program_install") ||
      isChoiceSourceOf(
        choice.source,
        "v1911.temporary_program_install_stack_install",
      ) ||
      isChoiceSourceOf(choice.source, "p3_38.search_stack_install") ||
      isChoiceSourceOf(
        choice.source,
        "p3_38.stack_or_trash_program_install",
        "p3_38.stack_or_trash_program_install_source",
      )
        ? "install_program"
        : "grip",
    shuffleAfter: true,
    ...(isChoiceSourceOf(choice.source, "v1911.hidden_stack_program_install") ||
    isChoiceSourceOf(
      choice.source,
      "v1911.temporary_program_install_stack_install",
    ) ||
    isChoiceSourceOf(choice.source, "p3_38.search_stack_install") ||
    isChoiceSourceOf(
      choice.source,
      "p3_38.stack_or_trash_program_install",
      "p3_38.stack_or_trash_program_install_source",
    )
      ? { publicRevealKind: "reveal" }
      : {}),
  };
}

function cardSearchPresentationForChoice(
  choice: ChoiceRequest,
  stackSearchResolution: ChoiceRequest["stackSearchResolution"] | undefined,
): CardSearchPresentation | undefined {
  if (choice.kind !== "select_cards") return undefined;
  if (stackSearchResolution) {
    return {
      ...stackSearchResolution,
      sourceZone: "stack",
      selectableFilter: stackSearchSelectableFilter(choice),
      showNonMatchingCards: true,
      ...(isTemporaryProgramInstallChoiceSource(choice.source) ||
      isChoiceSourceOf(
        choice.source,
        "p3_38.stack_or_trash_program_install",
        "p3_38.stack_or_trash_program_install_source",
      )
        ? { temporaryReturnAtEndOfTurn: true }
        : {}),
    };
  }
  if (
    isChoiceSourceOf(choice.source, "p3_37.search_trash_to_grip") ||
    isChoiceSourceOf(
      choice.source,
      "v1911.temporary_program_install_heap_install",
    ) ||
    temporaryProgramInstallZone(choice) === "heap"
  ) {
    const temporaryInstall =
      isTemporaryProgramInstallChoiceSource(choice.source) ||
      isChoiceSourceOf(
        choice.source,
        "p3_38.stack_or_trash_program_install",
        "p3_38.stack_or_trash_program_install_source",
      );
    return {
      sourceZone: "heap",
      selectableFilter: searchesAnyCard(choice) ? "any_card" : "program",
      reveal: "hidden",
      destination: temporaryInstall ? "install_program" : "grip",
      shuffleAfter: isChoiceSourceOf(
        choice.source,
        "p3_38.stack_or_trash_program_install",
        "p3_38.stack_or_trash_program_install_source",
      ),
      showNonMatchingCards: true,
      ...(temporaryInstall ? { temporaryReturnAtEndOfTurn: true } : {}),
    };
  }
  return undefined;
}

function stackSearchSelectableFilter(
  choice: ChoiceRequest,
): CardSearchPresentation["selectableFilter"] {
  if (searchesAnyCard(choice)) return "any_card";
  if (isChoiceSourceOf(choice.source, "p3_37.look_top_stack_take_matching"))
    return "matching_cards";
  return "program";
}

function temporaryProgramInstallZone(
  choice: ChoiceRequest,
): "heap" | "stack" | undefined {
  return readChoiceBindings(
    choice.source,
    "p3_38.stack_or_trash_program_install",
  )?.sourceZone;
}

function searchesAnyCard(choice: ChoiceRequest): boolean {
  return (
    readChoiceBindings(
      choice.source,
      "p3_37.search_stack_to_grip",
      "p3_37.search_trash_to_grip",
    )?.filter === "any_card"
  );
}

function isTemporaryProgramInstallChoiceSource(source: string): boolean {
  return isChoiceSourceOf(
    source,
    "v1911.temporary_program_install_heap_install",
    "v1911.temporary_program_install_stack_install",
  );
}

export function visibleChoiceCardForOption(
  state: GameState,
  choice: ChoiceRequest,
  option: ChoiceRequest["options"][number],
): VisibleCard | undefined {
  if (
    choice.source === "successful_run.install_stack_hardware" &&
    option.id !== "decline"
  ) {
    if (
      choice.side !== "runner" ||
      choice.visibility !== "hidden_info_barrier" ||
      option.id !== option.value ||
      !state.runner.stack.includes(option.id) ||
      option.metadata?.targetDefinitionId !== definitionFor(state, option.id).id
    )
      throw Error("stack_hardware_view_binding_invalid");
    return visibleOwnCard(state, option.id);
  }
  if (choice.source === TRASHED_PROGRAM_RESERVE_CHOICE) {
    if (option.id === "decline") return undefined;
    const target = state.pendingTrashedProgramReserve?.find(
      (row) =>
        row.sourceId === choice.sourceCardInstanceId &&
        row.targetId === option.value,
    );
    if (!target || !state.runner.heap.includes(target.targetId))
      throw Error("trashed_program_reserve_view_binding_invalid");
    return visibleOwnCard(state, target.targetId);
  }
  if (choice.source === "runner_start.reserve_trade") {
    const p = state.pendingRunnerReserveTrade;
    const targetId =
      typeof option.value === "string" ? option.value : undefined;
    if (
      !p ||
      p.stage !== "choosing" ||
      !targetId ||
      cardReserveBinding(state, targetId)?.sourceCardId !== p.sourceCardId ||
      choice.sourceCardInstanceId !== p.sourceCardId
    )
      throw Error("reserve_trade_view_binding_invalid");
    return visibleOwnCard(state, targetId);
  }
  if (choice.presentationKey === "corp_hand_archive_hq") {
    const sequence = state.corpHandArchiveSequence;
    if (
      choice.side !== "corp" ||
      choice.kind !== "select_cards" ||
      !sequence ||
      (sequence.kind !== "draw_bottom" &&
        sequence.kind !== "hq_before_access") ||
      sequence.stage !== "choose" ||
      choice.source !==
        bindChoiceSource(`corp_hand_archive.${sequence.kind}`, {
          sourceCardId: sequence.sourceId,
        }) ||
      choice.sourceCardInstanceId !== sequence.sourceId ||
      choice.sourceCardDefinitionId !== sequence.sourceDefinitionId
    )
      throw Error("CORP_HQ_BOTTOM_CHOICE_VIEW_BINDING_INVALID");
    if (option.metadata?.optionKind === "overload_without_targets") {
      if (
        sequence.kind !== "hq_before_access" ||
        option.id !== "overload_zero" ||
        option.value !== 0 ||
        option.metadata.maintenanceSourceCardId !== sequence.sourceId
      )
        throw Error("CORP_HQ_ZERO_OVERLOAD_CHOICE_VIEW_BINDING_INVALID");
      return undefined;
    }
    const cardId = option.value;
    if (
      typeof cardId !== "string" ||
      !state.corp.hq.includes(cardId) ||
      option.metadata?.targetCardInstanceId !== cardId ||
      option.metadata.targetDefinitionId !== definitionFor(state, cardId).id
    )
      throw Error("CORP_HQ_BOTTOM_CHOICE_VIEW_BINDING_INVALID");
    return visibleOwnCard(state, cardId);
  }
  if (typeof option.value !== "string") return undefined;
  const agendaPurgeCardId = agendaPurgeChoiceCardIdForOption(
    state,
    choice,
    option,
  );
  if (agendaPurgeCardId) return visibleOwnCard(state, agendaPurgeCardId);
  const cardId = option.value as CardInstanceId;
  if (choice.source === SUCCESSFUL_RUN_HQ_OPERATION_REVIEW) {
    const receipt = choice.privateHqOperationReview;
    const run = state.run;
    if (
      !receipt ||
      choice.side !== "runner" ||
      choice.visibility !== "hidden_info_barrier" ||
      run?.runId !== receipt.runId ||
      !run.successful ||
      run.breach ||
      run.successfulRunAccessReplacement !== "private_hq_operation_review" ||
      run.successfulRunSourceDefinitionId !== choice.sourceCardDefinitionId ||
      !state.corp.hq.includes(cardId) ||
      receipt.hqIds[choice.options.indexOf(option)] !== cardId
    )
      throw Error("private_hq_operation_review_view_binding_invalid");
    return visibleOwnCard(state, cardId);
  }
  if (choice.source === DISCARD_PRICE_HQ_VIEW) {
    if (option.value === "done") return undefined;
    if (
      choice.side !== "runner" ||
      choice.visibility !== "hidden_info_barrier" ||
      !choice.discardPriceHqInspection ||
      option.selectable !== false ||
      !state.corp.hq.includes(cardId)
    )
      throw Error("discard_price_hq_view_unbound");
    return visibleOwnCard(state, cardId);
  }
  if (
    choice.source === "runner_start.private_inspection_stack_view" ||
    choice.source === "runner_start.private_inspection_rd_view"
  ) {
    if (option.value === "done") return undefined;
    const rd = choice.source === "runner_start.private_inspection_rd_view";
    const pile = rd ? state.corp.rd : state.runner.stack;
    const ordered = choice.options.filter((o) => o.selectable === false);
    if (
      choice.side !== "runner" ||
      option.selectable !== false ||
      option.id !== `card_${cardId}` ||
      choice.visibility !== "hidden_info_barrier" ||
      pile[ordered.indexOf(option)] !== cardId
    )
      throw Error("runner_start_inspection_stack_view_unbound");
    return visibleOwnCard(state, cardId);
  }
  if (choice.source === "runner_start.private_inspection_view") {
    if (option.value === "done") return undefined;
    if (
      choice.side !== "runner" ||
      option.selectable !== false ||
      option.id !== `card_${cardId}` ||
      !state.corp.hq.includes(cardId)
    )
      throw Error("runner_start_inspection_private_view_unbound");
    return visibleOwnCard(state, cardId);
  }
  if (choice.source === "corp.exchange_rezzed_upgrade_from_rd") {
    if (
      choice.side !== "corp" ||
      !state.corp.rd.includes(cardId) ||
      state.cardInstances[cardId]?.controller !== "corp" ||
      definitionFor(state, cardId).type !== "upgrade"
    )
      throw Error("upgrade_exchange_private_card_binding_invalid");
    return visibleOwnCard(state, cardId);
  }
  if (choice.source === "rules.unique_cleanup") {
    const instance = state.cardInstances[cardId];
    if (!instance || instance.owner !== choice.side)
      throw Error("unique_choice_target_owner_invalid");
    return visibleOwnCard(state, cardId);
  }
  if (isChoiceSourceOf(choice.source, "pre_access.top_rd_reorder_prefix")) {
    const run = state.run;
    if (
      choice.side !== "runner" ||
      choice.kind !== "select_cards" ||
      !run?.successful ||
      run.phase !== "access" ||
      run.attackedServerId !== "rd" ||
      choice.source !==
        bindChoiceSource("pre_access.top_rd_reorder_prefix", {
          runId: run.runId,
          stateVersion: state.stateVersion,
        }) ||
      choice.sourceCardInstanceId !== run.successfulRunSourceCardId ||
      choice.sourceCardDefinitionId !== run.successfulRunSourceDefinitionId ||
      !choice.options.some(
        (o, i) => o.id === cardId && state.corp.rd[i] === cardId,
      )
    )
      throw Error("RUN_RD_REORDER_VIEW_BINDING_INVALID");
    return visibleOwnCard(state, cardId);
  }
  const cardSearchPresentation =
    choice.cardSearchPresentation ??
    cardSearchPresentationForChoice(
      choice,
      choice.stackSearchResolution ?? stackSearchResolutionForChoice(choice),
    );
  const isStackChoice = isRunnerStackSearchChoice(choice);
  const isRunnerArrangeChoice = isRunnerStackArrangeChoice(choice);
  const isCorpArrangeChoice = isCorpRdArrangeChoice(choice);
  const isCorpDrawChoice = isStrategicPlanningGroupDrawChoice(choice);
  const isRunnerHiddenDrawReplacementChoice =
    choice.continuation?.family ===
    "runner_hidden_draw_keep_or_top_replacement";
  const isTemporaryHeapInstallChoice =
    isChoiceSourceOf(
      choice.source,
      "v1911.temporary_program_install_heap_install",
    ) || temporaryProgramInstallZone(choice) === "heap";
  const isScoredAgendaFreeRezChoice = isChoiceSourceOf(
    choice.source,
    "card_implementation.scored_agenda_free_rez",
  );
  const isCorpStartRezChoice = isChoiceSourceOf(
    choice.source,
    "corp_start.rez",
  );
  const isP333PrivateLookChoice = isChoiceSourceOf(
    choice.source,
    "p3_33.private_look",
  );
  if (
    !cardSearchPresentation &&
    !isStackChoice &&
    !isRunnerArrangeChoice &&
    !isCorpArrangeChoice &&
    !isCorpDrawChoice &&
    !isRunnerHiddenDrawReplacementChoice &&
    !isTemporaryHeapInstallChoice &&
    !isScoredAgendaFreeRezChoice &&
    !isCorpStartRezChoice &&
    !isP333PrivateLookChoice
  )
    return undefined;
  if (isP333PrivateLookChoice) {
    const instance = state.cardInstances[cardId];
    if (!instance) return undefined;
    if (
      readChoiceBindings(choice.source, "p3_33.private_look")?.zone ===
      "runner_stack"
    ) {
      if (instance.owner !== "runner" || state.runner.stack[0] !== cardId)
        return undefined;
    } else if (instance.owner !== "corp") return undefined;
    return visibleOwnCard(state, cardId);
  }
  if (isScoredAgendaFreeRezChoice) {
    const instance = state.cardInstances[cardId];
    if (
      !instance ||
      instance.owner !== "corp" ||
      instance.zone.side !== "corp" ||
      instance.zone.zone !== "serverIce" ||
      instance.rezzed ||
      definitionFor(state, cardId).type !== "ice"
    )
      return undefined;
    return visibleOwnCard(state, cardId);
  }
  if (isCorpStartRezChoice) {
    const instance = state.cardInstances[cardId];
    if (
      !instance ||
      instance.owner !== "corp" ||
      instance.zone.side !== "corp" ||
      instance.zone.zone !== "serverRoot" ||
      instance.rezzed
    )
      return undefined;
    return visibleOwnCard(state, cardId);
  }
  if (
    (cardSearchPresentation?.sourceZone === "stack" ||
      isStackChoice ||
      isRunnerArrangeChoice) &&
    !state.runner.stack.includes(cardId)
  )
    return undefined;
  if (isCorpArrangeChoice && !state.corp.rd.includes(cardId)) return undefined;
  if (
    (cardSearchPresentation?.sourceZone === "heap" ||
      isTemporaryHeapInstallChoice) &&
    !isPlayedRunnerPrepSource(state, cardId)
  )
    return undefined;
  const instance = state.cardInstances[cardId];
  if (isCorpArrangeChoice) {
    if (!instance || instance.owner !== "corp") return undefined;
    return visibleOwnCard(state, cardId);
  }
  if (isCorpDrawChoice) {
    if (
      !instance ||
      instance.owner !== "corp" ||
      !state.pendingCorpDraw?.drawnCardIds.includes(cardId) ||
      !(state.specialZones?.setAside ?? []).includes(cardId)
    )
      return undefined;
    return visibleOwnCard(state, cardId);
  }
  if (isRunnerHiddenDrawReplacementChoice) {
    const hiddenDrawContinuation = choice.continuation;
    if (
      hiddenDrawContinuation?.family !==
      "runner_hidden_draw_keep_or_top_replacement"
    )
      return undefined;
    const [drawnCardId, disposition] = option.value.split(":");
    if (
      !drawnCardId ||
      (disposition !== "trash" && disposition !== "top") ||
      !hiddenDrawContinuation.drawnCardInstanceIds.includes(drawnCardId) ||
      !state.runner.grip.includes(drawnCardId as CardInstanceId)
    )
      return undefined;
    const drawnInstance = state.cardInstances[drawnCardId];
    if (!drawnInstance || drawnInstance.owner !== "runner") return undefined;
    return visibleOwnCard(state, drawnCardId as CardInstanceId);
  }
  if (!instance || instance.owner !== "runner") return undefined;
  if (
    !cardSearchPresentation &&
    !isStackChoice &&
    !isRunnerArrangeChoice &&
    definitionFor(state, cardId).type !== "program"
  )
    return undefined;
  return visibleOwnCard(state, cardId);
}

function agendaPurgeChoiceCardIdForOption(
  state: GameState,
  choice: ChoiceRequest,
  option: ChoiceRequest["options"][number],
): CardInstanceId | undefined {
  if (
    !isChoiceSourceOf(
      choice.source,
      "card_implementation.agenda_purge_install_targets",
    ) &&
    !isChoiceSourceOf(
      choice.source,
      "card_implementation.agenda_purge_runner_review",
    )
  )
    return undefined;
  if (typeof option.value !== "string") return undefined;
  const candidateId = option.value.split("|")[0] as CardInstanceId | undefined;
  if (!candidateId) return undefined;
  const revealedCardIds = readChoiceBindings(
    choice.source,
    "card_implementation.agenda_purge_install_targets",
    "card_implementation.agenda_purge_runner_review",
  )?.revealedCardIds;
  if (!revealedCardIds?.includes(candidateId)) return undefined;
  const instance = state.cardInstances[candidateId];
  if (!instance || instance.owner !== "corp") return undefined;
  if (!state.corp.rd.slice(0, 3).includes(candidateId)) return undefined;
  return candidateId;
}
