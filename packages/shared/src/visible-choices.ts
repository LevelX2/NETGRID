import type { CardInstanceId, CardDefinitionId } from "./identifiers";
import type { ServerId } from "./server-ids";
import type { VisibleMandatoryCorpRezCosts } from "./rez-quotes";
import type { ChoiceContinuation, ChoiceOption, ChoiceRequest } from "./pending-choices";
import type { RunnerRunPaymentQuote } from "./runner-run-payment-quote";
import type { CorpRunStartOptionQuote } from "./corp-board-run-projection";
import type { RunnerPreventionOptionQuote } from "./runner-prevention-option-quote";
import type { RunnerProgramTrashQuote } from "./runner-program-trash-quote";
import type { VisibleCard } from "./visible-card";
import type { MaintenanceEntryCostDefinition } from "./card-definitions";
import type { VisibleEffectiveSubroutine } from "./ice-quotes";
import type { LegalActionPayload } from "./action-payload";
import type { CounterType, Side } from "./game-types";
import type { PublicCounterMutationScope } from "./events";

export const CORP_OPTIONAL_REZ_CHOICE_QUOTE_SCHEMA_VERSION =
  "corp-optional-rez-choice-quote-v2" as const;

export const CORP_OPTIONAL_REZ_CHOICE_QUOTE_KIND =
  "optional_rez_installed_corp_card_with_temporary_credits" as const;

export type CorpOptionalRezChoiceQuoteBinding = {
  schemaVersion: typeof CORP_OPTIONAL_REZ_CHOICE_QUOTE_SCHEMA_VERSION;
  kind: typeof CORP_OPTIONAL_REZ_CHOICE_QUOTE_KIND;
  context: "hq_to_new_remote_optional_rez";
  choiceId: string;
  optionId: string;
  sourceAgendaId: CardInstanceId;
  cardId: CardInstanceId;
  cardDefinitionId: CardDefinitionId;
  targetServerId: Exclude<ServerId, "new_remote">;
  installedZone: "serverIce" | "serverRoot";
  sequencePosition: number;
  stateVersion: number;
};

export type CorpOptionalRezChoiceQuote = CorpOptionalRezChoiceQuoteBinding &
  (
    | { complete: false }
    | {
        complete: true;
        cardType: "ice" | "asset" | "upgrade";
        baseCredits: number;
        finalCredits: number;
        mandatoryAdditionalCosts: VisibleMandatoryCorpRezCosts;
        reductionSourceDefinitionIds?: CardDefinitionId[];
        increaseSourceDefinitionIds?: CardDefinitionId[];
        temporaryCreditsAvailable: number;
        temporaryCreditsApplied: number;
        regularCreditsAvailable: number;
        regularCreditsRequired: number;
        creditPayable: boolean;
        additionalCostsPayable: boolean;
        affordable: boolean;
        mandatoryContinuationComplete: boolean;
        rezAndMandatoryContinuationExecutable: boolean;
      }
  );

export type CardToGripSearchFilter =
  | "hardware"
  | "program"
  | "non_icebreaker_program"
  | "cyberpunk_resource"
  | "resource"
  | "faceup_program"
  | "any_card";

/** Corp-private, current native price and immediate interruption comparison. */
export type CorpAardvarkInterceptionQuote = {
  choiceId: string;
  actionId: string;
  stateVersion: number;
  runId: import("./identifiers").RunId;
  serverId: Exclude<ServerId, "new_remote">;
  sourceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  breakerId: CardInstanceId;
  breakerDefinitionId: CardDefinitionId;
  iceId: CardInstanceId;
  rezCredits: number;
  payableWithCredits: boolean;
  /** A currently available ETR break is prevented, not a future run prediction. */
  interruptsStopBreak: boolean;
};

export type VisibleChoiceOption = Omit<ChoiceOption, "installIceId"> & {
  corpAardvarkInterceptionQuote?: CorpAardvarkInterceptionQuote;
  runnerRunPaymentQuote?: RunnerRunPaymentQuote;
  corpRunStartOptionQuote?: CorpRunStartOptionQuote;
  runnerPreventionQuote?: RunnerPreventionOptionQuote;
  runnerTrashPreventionQuote?: import("./runner-trash-prevention-quote").RunnerTrashPreventionQuote;
  runnerProgramTrashQuote?: RunnerProgramTrashQuote;
  card?: VisibleCard;
  hqInstallRezOptionQuote?: CorpOptionalRezChoiceQuote;
  corpIceInstallQuote?: CorpIceInstallChoiceQuote;
  /** Public mode effects for UI presentation, without execution bindings. */
  subroutineModePresentation?: {
    subroutineIndex: number;
    costs: readonly MaintenanceEntryCostDefinition[];
    subroutine: VisibleEffectiveSubroutine;
  };
};

/** Actor-private current choice binding for the same post-install facts used
 * by ordinary ICE installations. Projection contains only postInstall fields,
 * never a hypothetical LegalAction or a promise of future affordability. */
export type CorpIceInstallChoiceQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  choiceId: string;
  optionId: string;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  cardId: CardInstanceId;
  definitionId: CardDefinitionId;
  targetServerId: ServerId;
  installCredits: number;
  /** Explicit zero-based placement; absent means the effect installs outermost. */
  iceInstallIndex?: number;
  projection: LegalActionPayload;
};

/** Engine comparison of complete, actually offered Security Purge choices.
 * Only the Corp decision adapter receives the result. */
export type VisibleAgendaPurgeArchivesProtectionQuote = {
  choiceId: string;
  stateVersion: number;
  revealedAgendaId: CardInstanceId;
  packages: {
    optionIds: string[];
    archivesIce: VisibleCard[];
    corpCreditsAfter: number;
    corpAgendaPointsAfter: number;
    corpClicksAfter: number;
  }[];
};

export type ProgramInstallMemoryTarget = {
  hostOnCardId?: CardInstanceId;
  requiredMemoryToFree: number;
  freedByCard: Record<CardInstanceId, number>;
};

/** Match only a destination quoted for every selected card. Never pool MU across hosts. */
export function programInstallMemoryForSelection(
  memory: NonNullable<VisibleChoiceRequest["programInstallMemory"]>,
  selected: readonly CardInstanceId[],
): ProgramInstallMemoryTarget & { selectedMemoryFreed: number } {
  let destination: ProgramInstallMemoryTarget = memory;
  if (selected.length && memory.daemonTargets) {
    for (const target of memory.daemonTargets) {
      if (selected.every((id) => Object.hasOwn(target.freedByCard, id))) {
        destination = target;
        break;
      }
    }
  }
  const selectedMemoryFreed = selected.reduce((sum, id) => {
    const freed = destination.freedByCard[id];
    if (freed === undefined)
      throw Error("program_install_option_memory_missing");
    return sum + freed;
  }, 0);
  return { ...destination, selectedMemoryFreed };
}

type FortCleanup = Extract<ChoiceContinuation, { family: "corp_fort_capacity_cleanup" }>;

/** Provenance of an offered decision. Resuming the effect is private to the Engine. */
type ChoiceContext =
  | Extract<
      ChoiceContinuation,
      {
        family:
          | "card_effect_discard_from_grip"
          | "corp_archives_root_install_rez"
          | "corp_advancement_counter"
          | "corp_start_turn_tag_roll"
          | "corp_scored_agenda_hq_shuffle"
          | "corp_hq_agenda_reveal_credits"
          | "runner_grip_install_with_temporary_credits"
          | "runner_hidden_draw_keep_or_top_replacement"
          | "runner_post_break_stealth_loss";
      }
    >
  | Omit<
      Extract<ChoiceContinuation, { family: "optional_trace" }>,
      "returnActiveSide"
    >
  | Omit<
      Extract<
        ChoiceContinuation,
        { family: "runner_program_trash_before_install" }
      >,
      | "preEncounterInstallOriginActionId"
      | "programSwapOriginActionId"
      | "installActionGrant"
      | "restrictedInstallGrant"
    >
  | (Omit<FortCleanup, "paidActivatedAbility"> & {
      paidActivatedAbility?: Pick<
        NonNullable<FortCleanup["paidActivatedAbility"]>,
        "kind" | "sourceCardId" | "sourceDefinitionId" | "sourceAbilityId"
      > & { sourceServerId: FortCleanup["serverId"] };
    });

export type VisibleChoiceRequest = Pick<
  ChoiceRequest,
  | "choiceId"
  | "kind"
  | "prompt"
  | "sourceCardInstanceId"
  | "sourceCardDefinitionId"
  | "minSelections"
  | "maxSelections"
  | "selectionOrdering"
  | "stateVersion"
  | "visibility"
  | "presentationKey"
  | "resolutionKind"
  | "deckTopOrderPresentation"
  | "stackSearchResolution"
  | "cardSearchPresentation"
  | "runnerRunStartExposure"
  | "corpIceRezPayment"
  | "corpStartDrawQuote"
  | "traceCorpPayment"
> & {
  continuation?: ChoiceContext;
  /** Read only here. Only the Engine resolves a choice by its typed source. */
  source: string;
  side: Side;
  negotiatedVirusOffer?: {
    price: number;
    counters: {
      type: CounterType;
      scope: PublicCounterMutationScope;
      mandatoryDrawReduction: number;
    }[];
  };
  negotiatedExposureOffer?: {
    creditsPerExposure: number;
    positions: {
      serverId: ServerId;
      area: "root" | "ice";
      index: number;
      known: boolean;
    }[];
  };
  negotiatedAgendaOffer?: {
    targetCount: number;
    knownTargets: { definitionId: CardDefinitionId; controller: Side }[];
  };
  programInstallMemory?: ProgramInstallMemoryTarget & {
    daemonTargets?: (ProgramInstallMemoryTarget & {
      hostOnCardId: CardInstanceId;
    })[];
  };
  options: VisibleChoiceOption[];
  hqAgendaShuffleCreditsPresentation?: {
    creditPerAgendaPoint: number;
  };
  agendaPurgeArchivesProtectionQuote?: VisibleAgendaPurgeArchivesProtectionQuote;
};
