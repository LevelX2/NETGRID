import { requireTemporaryProgramInstall, reportTemporaryProgramInstall, temporaryProgramPhase, type TemporaryProgramBinding } from "./temporary-program-install-origin";
import { requireDirectStackInstall, reportDirectStackInstall } from "./direct-stack-install-chronicle";
import { assertRevealedStackInstallMemoryBinding, requireRevealedStackInstallCursor, reportRevealedStackInstall } from "./revealed-stack-install-chronicle";
import {
  programInstallTargets,
  programInstallOptions,
  programInstallChoiceSelection,
  type InstallSelection,
} from "../install/runner-program-install-targets";
import {
  selectedChoiceCardIds,
  selectedChoiceIds,
} from "../choices/choice-validation";
import { assertStackInspectionOrigin, requireStackInspectionCursor } from "./stack-inspection-origin";
import { deckSearchOrder } from "./deck-search-order";
import { isPlayedRunnerPrepSource } from "../../mechanics/played-runner-prep-source";
import { CHRONICLE_START_SLOTS, isChoiceSourceOf, readCompleteChoiceBindings, readChoiceBindings } from "@netgrid/shared";
import { reportChronicleFlowCursor } from "../../mechanics/chronicle-flow-cursor";
import { revealedSearchInstallEffect, searchOnlyChoiceProfile, revealedSearchOriginMatches } from "../install/runner-draw-install-state";
import {
  choiceResolverFor,
  type ChoiceResolverTable,
} from "../choices/choice-resolver-table";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type { CardToGripSearchFilter, RandomPurpose } from "@netgrid/shared";
import {
  finishStackInspectionRemainder,
  resolveStackInspectionRemainder,
} from "./stack-inspection-remainder";
import { searchToGripCardMatches } from "../../mechanics/search-to-grip-filter";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  ChoiceRequest,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import {
  buildSearchStackInstallChoice,
  buildLookTopStackShowToCorpThenInstallMatchingChoice,
  buildTemporaryProgramInstallChoice,
  type TemporaryProgramInstallSourcePrefix,
} from "./search-choice-builders";
import {
  buildPaidStackProgramInstallMemoryDeferredPayload,
  buildRevealedStackProgramInstallResolvedPayload,
  buildTemporaryProgramSearchInstallResolvedPayload,
  resolveRevealedStackProgramInstallIntent,
  buildPaidStackProgramInstallResolvedPayload,
  resolveTemporaryProgramSearchInstallIntent,
  resolvePaidStackProgramInstallIntent,
} from "./search-install-intents";
import {
  resolveLookTopStackTakeMatchingSelection,
  resolveSearchStackInstallSelection,
  resolveSearchToGripSelections,
} from "./search-choice-resolvers";
import { applyResolvedSearchToGripMoves } from "./search-choice-move-intents";
import {
  applyTopNTakeMatchingMoveIntent,
  buildTopNTakeMatchingResolvedPayload,
  createTopNTakeMatchingMoveIntent,
  toTopNSelectedCardMove,
} from "./topn-move-intents";
import {
  createRevealedStackFreeProgramInstallInput,
  createTemporaryProgramFreeInstallInput,
  executeFreeProgramInstallPlan,
} from "./free-program-install-execution";
import {
  applyTemporaryProgramInstallReturnPlan,
  createTemporaryProgramInstallPostInstallSideEffectPlan,
} from "./post-install-side-effects";
import {
  completeRevealedStackInstallSourceTrash,
  publishRevealedStackInstallPrevention,
  trashRevealedStackInstallSource,
} from "./revealed-stack-install-trash";
import {
  buildRunnerProgramInstallMemoryChoice,
  runnerInstalledProgramMemoryCost,
  resolveRunnerProgramInstallMemoryTrashSelection,
  runnerProgramInstallMemoryDeficit,
  runnerProgramInstallMemoryReachable,
  interruptedProgramInstallChoiceSource,
  parseRunnerProgramInstallMemoryContinuation,
} from "../install/runner-program-install-memory";

type HiddenZonePayload = Record<string, string | number | boolean>;
type SearchInstallCost = "normal" | "free" | "two_reserved_credits";
type SearchInstallSourceZone = "heap" | "stack";

export type HiddenZoneSearchChoiceHandlerHost = {
  choice: ChoiceRequest;
  output?: import("../../mechanics/chronicle-output-context").ChronicleOutputContext;
  playerAction: PlayerAction;
  legalAction: LegalAction;
  state: Pick<
    GameState,
    | "runner"
    | "corp"
    | "cardInstances"
    | "pendingChoice"
    | "randomCounter"
    | "stateVersion"
    | "temporaryProgramInstallReturns"
    | "run"
    | "pendingRevealedStackProgramInstall"
    | "specialZones"
    | "turnSerial"
  >;
  cards: {
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    isUniqueRunnerDefinitionInstalled: (definition: CardDefinition) => boolean;
    runnerProgramUsesMemory: (cardId: CardInstanceId) => boolean;
  };
  zones: {
    removeFromAllZones: (cardId: CardInstanceId) => void;
    addToGrip: (cardId: CardInstanceId) => void;
    trashRunnerInstalledCardToHeap: (cardId: CardInstanceId) => void;
  };
  queueFoundGripInstall?: (
    sourceCardId: CardInstanceId,
    targetCardIds: CardInstanceId[],
    filter: import("@netgrid/shared").CardToGripSearchFilter,
    chronicle?: import("@netgrid/shared").ChronicleFlowCursor,
  ) => void;
  shuffleRunnerStack: (purpose: RandomPurpose) => void;
  trashRunnerInstalledCardWithPrevention: (
    cardId: CardInstanceId,
    sourceDefinitionId: CardDefinitionId,
  ) => boolean;
  spendRunnerCredits: (amount: number) => void;
  installRunnerProgramFromStackWithoutClick: (
    cardId: CardInstanceId,
  ) => boolean;
  startRunnerProgramFreeMemoryChoice: (
    cardId: CardInstanceId,
    sourceCardId: CardInstanceId,
  ) => boolean;
  availableRunnerProgramInstallCredits: () => number;
  runnerMemoryLimit: () => number;
  install: {
    quoteDirectStackInstallPrice?: (cardId:CardInstanceId, installCost: "normal"|"two_reserved_credits")=>number;
    canInstallRunnerProgramFromZone: (
      cardId: CardInstanceId,
      sourceZone: SearchInstallSourceZone,
      installCost: SearchInstallCost,
    ) => boolean;
    installRunnerProgramFromZoneWithoutClick: (
      cardId: CardInstanceId,
      sourceZone: SearchInstallSourceZone,
      installCost: SearchInstallCost,
      selection?: InstallSelection,
    ) => boolean;
    installRunnerProgramForFree: (
      cardId: CardInstanceId,
      options?: {
        checkUnique?: boolean;
        typeError?: string;
        memoryError?: string;
      },
    ) => CardInstanceId;
    searchStackInstallTargets: (
      filter: "program",
      installCost: SearchInstallCost,
    ) => CardInstanceId[];
    temporaryProgramInstallableProgramIds: (
      sourceZone: SearchInstallSourceZone,
    ) => CardInstanceId[];
    lookTopStackShowToCorpThenInstallMatchingTargets: (
      count: 5,
      allowedTypes: readonly "program"[],
      installCost: "free",
    ) => CardInstanceId[];
  };
};

export type HiddenZoneSearchActivationHandlerHost = Omit<
  HiddenZoneSearchChoiceHandlerHost,
  "choice" | "playerAction"
>;

export type HiddenZoneChoiceHandlerResult = {
  handled: boolean;
  stateChanged?: boolean;
  deletePendingChoice?: boolean;
  resolvedPayload?: HiddenZonePayload;
  shufflePerformed?: boolean;
  installedCardId?: CardInstanceId;
  movedCardIds?: CardInstanceId[];
  sourceTrashCardIds?: CardInstanceId[];
};

type SearchChoiceResolver = (
  host: HiddenZoneSearchChoiceHandlerHost,
) => HiddenZoneChoiceHandlerResult;

/** Owners by choice kind; also the entries of the central choice registry. */
export const HIDDEN_ZONE_SEARCH_CHOICES = {
  "v1911.hidden_stack_program_install":
    handlePaidStackProgramInstallStackChoice,
  "runner.program_free_memory": handlePaidStackProgramInstallFreeMemoryChoice,
  "p3_38.stack_or_trash_program_install_source":
    handleTemporaryProgramInstallSourceChoice,
  "v1911.temporary_program_install_heap_install":
    handleTemporaryProgramInstallChoice,
  "v1911.temporary_program_install_stack_install":
    handleTemporaryProgramInstallChoice,
  "p3_38.stack_or_trash_program_install": handleTemporaryProgramInstallChoice,
  "v1915.revealed_stack_program_install": handleRevealedStackProgramInstallChoice,
  "p3_38.revealed_stack_program_install_corp_review":
    handleRevealedStackProgramInstallCorpReviewChoice,
  "p3_38.search_stack_install": handleSearchStackInstallChoice,
  "p3_38.look_top_stack_show_to_corp_then_install_matching":
    handleLookTopStackShowInstallChoice,
  "p3_37.look_top_stack_order_remainder": resolveStackInspectionRemainder,
  "v1911.aujourdoui_top5": handleAujourdOuiTop5Choice,
  "p3_37.look_top_stack_take_matching":
    handleCardImplementationLookTopStackTakeMatchingChoice,
  "v098.search_stack": handleRunnerStackSearchChoice,
  "v1911.search_stack": handleRunnerStackSearchChoice,
  "v1911.search_stack_card": handleRunnerStackSearchChoice,
  "v1912.search_stack": handleRunnerStackSearchChoice,
  "runner.stack_search_to_grip": handleRunnerStackSearchChoice,
  "p3_37.search_trash_to_grip": handleCardImplementationSearchToGripChoice,
  "p3_37.search_stack_to_grip": handleCardImplementationSearchToGripChoice,
} satisfies ChoiceResolverTable<SearchChoiceResolver>;

export function handleHiddenZoneSearchChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
): HiddenZoneChoiceHandlerResult {
  if (
    parseRunnerProgramInstallMemoryContinuation(host.choice.source)?.kind ===
    "hidden_search"
  )
    return handleHiddenSearchProgramInstallMemoryChoice(host);
  const resolve = choiceResolverFor<SearchChoiceResolver>(
    HIDDEN_ZONE_SEARCH_CHOICES,
    host.choice.source,
  );
  return resolve?.(host) ?? { handled: false };
}

export function handleRevealedStackProgramInstallChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
): HiddenZoneChoiceHandlerResult {
  const { choice, state } = host;
  const selectedId = selectedChoiceCardIds(choice, host.playerAction)[0];
  const currentTopCards = state.runner.stack.slice(0, 5);
  const selectedDefinition = selectedId
    ? host.cards.definitionFor(selectedId)
    : undefined;
  const plan = resolveRevealedStackProgramInstallIntent({
    choice,
    selectedCardId: selectedId,
    topCardIds: currentTopCards,
    selectedCardDefinition: selectedDefinition,
  });
  if (!selectedId)
    throw new Error("Es muss genau ein offengelegtes Programm gewählt werden.");
  const sourceCardId = plan.sourceCardId;
  if (!sourceCardId)
    throw new Error(
      "Die offengelegte Stack-Quelle ist nicht mehr installiert.",
    );
  if (trashRevealedStackInstallSource(host, sourceCardId, selectedId))
    return { handled: true, stateChanged: true };
  const deferred = deferHiddenSearchProgramInstallForMemory(host, selectedId);
  if (deferred) return deferred;
  const execution = executeFreeProgramInstallPlan({
    plan: createRevealedStackFreeProgramInstallInput(plan),
    callbacks: {
      installProgramForFree: (programId) =>
        host.install.installRunnerProgramForFree(programId, {
          checkUnique: false,
          typeError:
            "Der offengelegte Stack-Plan kann nur ein Programm installieren.",
          memoryError:
            "Nicht genug Memory fuer das Programm aus offengelegtem Stack.",
        }),
    },
  });
  if (execution.shuffleNeeded)
    host.shuffleRunnerStack([39, sourceCardId, execution.installedProgramId!]);
  const selfTrashed = completeRevealedStackInstallSourceTrash(host);
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...buildRevealedStackProgramInstallResolvedPayload(
      { ...plan, selfTrashed },
      {
        randomCounterAfter: state.randomCounter,
      },
    ),
  };
  return {
    handled: true,
    stateChanged: true,
    deletePendingChoice: true,
    resolvedPayload: host.legalAction.payload as HiddenZonePayload,
    shufflePerformed: execution.shuffleNeeded,
    installedCardId: execution.installedProgramId,
    sourceTrashCardIds: selfTrashed ? [sourceCardId] : [],
  };
}

export function handleSearchStackInstallChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
  resumed?: ReturnType<typeof requireDirectStackInstall>,
): HiddenZoneChoiceHandlerResult {
  const { choice, state } = host;
  const direct=resumed??requireDirectStackInstall(state,choice,choice.installProgramId!==undefined?"target":"selection");
  const selection = resolveSearchStackInstallSelection({
    choice,
    selectedCardId: selectedChoiceCardIds(choice, host.playerAction)[0],
    legalTargetIdsFor: ({ filter, installCost }) =>
      host.install.searchStackInstallTargets(filter, installCost),
  });
  if (
    !state.cardInstances[selection.sourceCardId] ||
    host.cards.definitionFor(selection.sourceCardId).id !==
      selection.sourceDefinitionId
  )
    throw new Error("Die CardImplementation-Install-Choice ist ungueltig.");
  if (selection.installCost!==direct.origin.installCost) throw Error("direct_stack_install_profile_invalid");
  if(direct&&!resumed&&!choice.installProgramId){
    const legal=new Set(host.install.searchStackInstallTargets(selection.filter,selection.installCost));
    if(choice.options.some(o=>typeof o.value!=="string"||((o.selectable!==false)!==legal.has(o.value))||(direct.origin.installCost==="two_reserved_credits"&&legal.has(o.value)&&o.metadata?.optionKind!==(host.install.canInstallRunnerProgramFromZone(o.value,"stack",selection.installCost)?"installable_with_reserve":"not_installable_with_reserve"))))throw Error("direct_stack_install_options_invalid");
  }
  const cardId = selection.selectedCardId;
  const definition = host.cards.definitionFor(cardId);
  const price=direct?host.install.quoteDirectStackInstallPrice?.(cardId,direct.origin.installCost):undefined;
  if(direct && (price===undefined || !Number.isSafeInteger(price) || price<0 || (choice.directStackInstallSelection && (choice.directStackInstallSelection.programId!==cardId || choice.directStackInstallSelection.definitionId!==definition.id || (!resumed && choice.directStackInstallSelection.fullPrice!==price))))) throw Error("direct_stack_install_price_or_selection_invalid");
  if(direct && choice.installProgramId && !choice.directStackInstallSelection) throw Error("direct_stack_install_selection_missing");
  const reserved = selection.installCost === "two_reserved_credits";
  const boundProgram = choice.installProgramId;
  if (boundProgram !== undefined && boundProgram !== cardId)
    throw Error("search_program_install_changed");
  if (
    reserved &&
    !host.install.canInstallRunnerProgramFromZone(
      cardId,
      "stack",
      selection.installCost,
    )
  ) {
    if (boundProgram) throw Error("search_program_install_unavailable");
    host.shuffleRunnerStack([41, choice.stateVersion]);
    host.legalAction.payload = {
      ...host.legalAction.payload,
      hiddenZoneBarrier: true,
      hiddenZoneAction: "p3_38_search_stack_install",
      searchedZone: "runner_stack",
      sourceDefinitionId: selection.sourceDefinitionId,
      selectedCount: 1,
      installed: false,
      shufflePerformed: true,
      shuffled: true,
      runnerRecombinedSourceDefinitionId: selection.sourceDefinitionId,
      runnerRecombinedInstallResolved: true,
      runnerRecombinedInstalled: false,
      runnerRecombinedReserveSpent: 0,
      runnerRecombinedReserveReturned: 2,
    };
    if(direct)reportDirectStackInstall(state,host.legalAction,direct.origin,direct.cursor,{kind:"directStackInstall",phase:"unavailable",reserveSpent:0,reserveReturned:direct.origin.reserve});
    return {
      handled: true,
      stateChanged: true,
      deletePendingChoice: true,
      resolvedPayload: host.legalAction.payload as HiddenZonePayload,
      shufflePerformed: true,
    };
  }
  const deferred = deferHiddenSearchProgramInstallForMemory(host, cardId);
  if (deferred) {
    if(direct) {
      const next=state.pendingChoice!;
      next.directStackInstallOrigin=direct.origin;next.directStackInstallChronicle=direct.cursor;
      next.directStackInstallSelection={programId:cardId,definitionId:definition.id,fullPrice:price!,originalChoiceId:choice.choiceId,originalChoiceSource:choice.source};
      reportDirectStackInstall(state,host.legalAction,direct.origin,direct.cursor,{kind:"directStackInstall",phase:"memory"});
    }
    return deferred;
  }
  // Bind the target only after any required memory choice. The program and
  // its source stay private until installation actually succeeds.
  let target: InstallSelection | undefined;
  if (boundProgram) {
    const [optionId] = selectedChoiceIds(host.playerAction.selectedChoices);
    const option = choice.options.find((item) => item.id === optionId);
    if (!option || option.metadata?.targetDefinitionId !== definition.id)
      throw Error("search_program_install_target_missing");
    if(direct) {
      const all=programInstallOptions(state,definition,[{id:"rig",value:cardId,label:definition.title,metadata:{optionKind:"rig"}}]);
      const same=(o:ChoiceRequest["options"][number])=>{
        const canonical=all.find(c=>c.id===o.id);
        return !!canonical&&canonical.value===o.value&&canonical.installIceId===o.installIceId&&canonical.metadata?.targetDefinitionId===o.metadata?.targetDefinitionId&&canonical.metadata?.targetServerId===o.metadata?.targetServerId&&canonical.metadata?.targetIcePosition===o.metadata?.targetIcePosition&&canonical.metadata?.delayedInstallSubtype===o.metadata?.delayedInstallSubtype&&canonical.metadata?.installIceDefinitionId===o.metadata?.installIceDefinitionId&&canonical.metadata?.optionKind===o.metadata?.optionKind&&o.selectable!==false;
      };
      if(choice.options.length!==all.length||new Set(choice.options.map(o=>o.id)).size!==all.length||!choice.options.every(same))throw Error("direct_stack_install_target_invalid");
    }
    target = programInstallChoiceSelection(state, definition, option);
  } else if (programInstallTargets(state, definition)[0]) {
    const next = buildSearchStackInstallChoice({
      ...selection,
      stateVersion: state.stateVersion,
      shuffleAfterwards: true,
      options: programInstallOptions(state, definition, [
        {
          id: "rig",
          value: cardId,
          label: definition.title,
          metadata: { optionKind: "rig" },
        },
      ]),
    });
    delete next.cardSearchPresentation;
    delete next.stackSearchResolution;
    next.kind = "select_option";
    next.installProgramId = cardId;
    next.presentationKey = "delayed_install_destination";
    if(direct){
      next.directStackInstallOrigin=direct.origin;next.directStackInstallChronicle=direct.cursor;
      next.directStackInstallSelection={programId:cardId,definitionId:definition.id,fullPrice:price!};
      reportDirectStackInstall(state,host.legalAction,direct.origin,direct.cursor,{kind:"directStackInstall",phase:"target"});
    }
    state.pendingChoice = next;
    return { handled: true, stateChanged: true };
  }
  const installed = host.install.installRunnerProgramFromZoneWithoutClick(
    cardId,
    "stack",
    selection.installCost,
    target,
  );
  if (!installed)
    throw new Error("Das Programm kann nicht installiert werden.");
  if (selection.shuffleNeeded)
    host.shuffleRunnerStack([41, choice.stateVersion]);
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "p3_38_search_stack_install",
    sourceDefinitionId: selection.sourceDefinitionId,
    searchedZone: "runner_stack",
    selectedCount: 1,
    ...(target && { boundProgramInstallId: cardId }),
    publicRevealKind: "reveal",
    publicRevealDefinitionId: definition.id,
    installed: true,
    installedProgramCount: 1,
    ...(reserved
      ? {
          runnerRecombinedSourceDefinitionId: selection.sourceDefinitionId,
          runnerRecombinedInstallResolved: true,
          runnerRecombinedInstalled: true,
        }
      : {}),
    searchDestination: "runner_rig",
    shufflePerformed: true,
    shuffled: true,
  };
  if(direct) {
    const p=host.legalAction.payload!;
    const paid=p.installCostPaid, spent=p.runnerRecombinedReserveSpent, returned=p.runnerRecombinedReserveReturned;
    if(typeof paid!=="number" || paid<0 || (reserved ? typeof spent!=="number" || typeof returned!=="number" || spent+returned!==direct.origin.reserve || paid+spent!==price : paid!==price))throw Error("direct_stack_install_payment_invalid");
    const program=state.cardInstances[cardId];
    let targetReceipt:import("@netgrid/shared").DirectStackInstallTarget|undefined;
    if(target?.selectedCardId) {
      const ice=state.cardInstances[target.selectedCardId],zone=ice?.zone;
      const server=zone?.side==="corp"&&zone.zone==="serverIce"?state.corp.servers.find(s=>s.id===zone.serverId):undefined;
      const position=server?server.ice.indexOf(ice!.instanceId)+1:0;
      if(program?.selectedCardId!==target.selectedCardId || !server || position<1)throw Error("direct_stack_install_target_receipt_invalid");
      targetReceipt={kind:"ice",serverId:server.id,position,...(ice!.rezzed&&{definitionId:ice!.definitionId})};
    } else if(target?.selectedSubtype) {
      if(program?.selectedSubtype!==target.selectedSubtype)throw Error("direct_stack_install_target_receipt_invalid");
      targetReceipt={kind:"subtype",subtype:target.selectedSubtype};
    }
    reportDirectStackInstall(state,host.legalAction,direct.origin,direct.cursor,{kind:"directStackInstall",phase:"installed",definitionId:definition.id,creditsPaid:paid,...(reserved&&{reserveSpent:spent as number,reserveReturned:returned as number}),...(targetReceipt&&{target:targetReceipt})});
  }
  return {
    handled: true,
    stateChanged: true,
    deletePendingChoice: true,
    resolvedPayload: host.legalAction.payload as HiddenZonePayload,
    shufflePerformed: selection.shuffleNeeded,
    installedCardId: cardId,
  };
}

export function handleRevealedStackProgramInstallCorpReviewChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
): HiddenZoneChoiceHandlerResult {
  const { choice, state } = host;
  const cursor = requireRevealedStackInstallCursor(state, state.pendingRevealedStackProgramInstall?.choice ?? choice);
  const bindings = readChoiceBindings(
    choice.source,
    "p3_38.revealed_stack_program_install_corp_review",
  );
  if (!bindings)
    throw new Error("Es ist keine Revealed-Stack-Korp-Review-Choice offen.");
  if (!selectedChoiceIds(host.playerAction.selectedChoices).includes("done"))
    throw new Error("Die Revealed-Stack-Korp-Review wurde nicht bestaetigt.");
  const { sourceCardId, sourceDefinitionId, topCardIds } = bindings;
  if (
    !sourceCardId ||
    !state.runner.rig.programs.includes(sourceCardId) ||
    host.cards.definitionFor(sourceCardId).id !== sourceDefinitionId
  )
    throw new Error("Die Stack-Show-Quelle ist nicht mehr installiert.");
  const run = requireRun(host);
  const topCardsAtReveal = topCardIds ?? [];
  const currentTopCards = state.runner.stack.slice(0, topCardsAtReveal.length);
  if (
    topCardsAtReveal.length === 0 ||
    topCardsAtReveal.some((cardId, index) => currentTopCards[index] !== cardId)
  )
    throw new Error("Die Stack-Spitze hat sich seit dem Reveal veraendert.");
  const revealedCardDefinitionIds = topCardsAtReveal.map(
    (cardId) => host.cards.definitionFor(cardId).id,
  );
  const installableProgramIds = topCardsAtReveal.filter(
    (cardId) =>
      host.cards.definitionFor(cardId).type === "program" &&
      host.install.canInstallRunnerProgramFromZone(cardId, "stack", "free"),
  );
  if (!installableProgramIds.length) {
    host.shuffleRunnerStack([42, sourceCardId, run.runId]);
    host.legalAction.payload = {
      ...(host.legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction:
        "p3_38_look_top_stack_show_to_corp_then_install_matching",
      sourceDefinitionId,
      revealCount: topCardsAtReveal.length,
      shownCardDefinitionIds: revealedCardDefinitionIds.join(","),
      revealedCardDefinitionIds: revealedCardDefinitionIds.join(","),
      revealedProgramCount: topCardsAtReveal.filter(
        (cardId) => host.cards.definitionFor(cardId).type === "program",
      ).length,
      programFound: false,
      installedProgramCount: 0,
      selfTrashed: false,
      shufflePerformed: true,
      shuffled: true,
      randomCounterAfter: host.state.randomCounter,
    };
    reportRevealedStackInstall(state, host.legalAction, cursor, sourceDefinitionId!, "empty");
    return {
      handled: true,
      stateChanged: true,
      deletePendingChoice: true,
      resolvedPayload: host.legalAction.payload as HiddenZonePayload,
      shufflePerformed: true,
    };
  }

  state.pendingChoice = buildLookTopStackShowToCorpThenInstallMatchingChoice({
    stateVersion: state.stateVersion,
    sourceCardId: sourceCardId as CardInstanceId,
    sourceDefinitionId: sourceDefinitionId as CardDefinitionId,
    topCards: topCardsAtReveal,
    options: installableProgramIds.map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      return {
        id: `card_${cardId}`,
        label: definition.title,
        publicLabel: definition.title,
        value: cardId,
      };
    }),
  });
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "p3_38_look_top_stack_show_to_corp_then_install_matching",
    sourceDefinitionId,
    revealCount: topCardsAtReveal.length,
    shownCardDefinitionIds: revealedCardDefinitionIds.join(","),
    revealedCardDefinitionIds: revealedCardDefinitionIds.join(","),
    revealedProgramCount: topCardsAtReveal.filter(
      (cardId) => host.cards.definitionFor(cardId).type === "program",
    ).length,
    programFound: true,
    choiceVisibility: "public",
    shufflePerformed: false,
  };
  state.pendingChoice!.revealedStackInstallChronicle = cursor;
  reportRevealedStackInstall(state, host.legalAction, cursor, sourceDefinitionId!, "offered");
  return {
    handled: true,
    stateChanged: true,
    resolvedPayload: host.legalAction.payload as HiddenZonePayload,
  };
}

export function handleLookTopStackShowInstallChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
): HiddenZoneChoiceHandlerResult {
  const { choice, state } = host;
  requireRevealedStackInstallCursor(state, state.pendingRevealedStackProgramInstall?.choice ?? choice);
  const bindings = readChoiceBindings(
    choice.source,
    "p3_38.look_top_stack_show_to_corp_then_install_matching",
  );
  if (!bindings)
    throw new Error("Es ist keine Stack-Show-Install-Choice offen.");
  const { sourceCardId, sourceDefinitionId, topCardIds } = bindings;
  if (
    !sourceCardId ||
    host.cards.definitionFor(sourceCardId).id !== sourceDefinitionId
  )
    throw new Error("Die Stack-Show-Quelle ist nicht mehr installiert.");
  requireRun(host);
  const topCardsAtReveal = topCardIds ?? [];
  const currentTopCards = state.runner.stack.slice(0, topCardsAtReveal.length);
  if (
    topCardsAtReveal.length === 0 ||
    topCardsAtReveal.some((cardId, index) => currentTopCards[index] !== cardId)
  )
    throw new Error("Die Stack-Spitze hat sich seit dem Reveal veraendert.");
  const revealedCardDefinitionIds = topCardsAtReveal.map(
    (cardId) => host.cards.definitionFor(cardId).id,
  );
  const selectedId = selectedChoiceCardIds(choice, host.playerAction)[0];
  if (
    !selectedId ||
    !topCardsAtReveal.includes(selectedId) ||
    !host.install.canInstallRunnerProgramFromZone(selectedId, "stack", "free")
  )
    throw new Error("Das gewaehlte Programm ist nicht legal installierbar.");
  const selectedDefinition = host.cards.definitionFor(selectedId);
  const sourceInstanceId = sourceCardId as CardInstanceId;
  const waitingForTrash = trashRevealedStackInstallSource(host, sourceInstanceId, selectedId);
  const carried = state.pendingRevealedStackProgramInstall!.choice.revealedStackInstallChronicle!;
  if (waitingForTrash) {
    reportRevealedStackInstall(state, host.legalAction, carried, sourceDefinitionId!, "trash_prevention");
    return { handled: true, stateChanged: true };
  }
  const deferred = deferHiddenSearchProgramInstallForMemory(host, selectedId);
  if (deferred) {
    reportRevealedStackInstall(state, host.legalAction, carried, sourceDefinitionId!, "memory");
    return deferred;
  }
  const installed = host.install.installRunnerProgramFromZoneWithoutClick(
    selectedId,
    "stack",
    "free",
  );
  if (!installed)
    throw new Error("Das Programm kann nicht installiert werden.");
  host.shuffleRunnerStack([43, choice.stateVersion]);
  const selfTrashed = completeRevealedStackInstallSourceTrash(host);
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "p3_38_look_top_stack_show_to_corp_then_install_matching",
    revealCount: topCardsAtReveal.length,
    shownCardDefinitionIds: revealedCardDefinitionIds.join(","),
    revealedCardDefinitionIds: revealedCardDefinitionIds.join(","),
    revealedProgramCount: topCardsAtReveal.filter(
      (cardId) => host.cards.definitionFor(cardId).type === "program",
    ).length,
    programFound: true,
    publicRevealKind: "reveal",
    publicRevealDefinitionId: selectedDefinition.id,
    installed: true,
    installedProgramDefinitionId: selectedDefinition.id,
    installedProgramCount: 1,
    selfTrashed,
    shufflePerformed: true,
    shuffled: true,
    randomCounterAfter: host.state.randomCounter,
  };
  reportRevealedStackInstall(state, host.legalAction, carried, sourceDefinitionId!, "installed");
  return {
    handled: true,
    stateChanged: true,
    deletePendingChoice: true,
    resolvedPayload: host.legalAction.payload as HiddenZonePayload,
    shufflePerformed: true,
    installedCardId: selectedId,
    sourceTrashCardIds: selfTrashed ? [sourceCardId as CardInstanceId] : [],
  };
}

function handleTemporaryProgramInstallSourceChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
): HiddenZoneChoiceHandlerResult {
  const { choice } = host;
  const binding=requireTemporaryProgramInstall(host.state,choice,"source",host.install.temporaryProgramInstallableProgramIds);
  const bindings = readChoiceBindings(
    choice.source,
    "p3_38.stack_or_trash_program_install_source",
  );
  if (!bindings)
    throw new Error("Es ist keine Sneak-Preview-Quellenwahl offen.");
  const { sourceCardId, sourceDefinitionId } = bindings;
  if (!sourceCardId || !sourceDefinitionId)
    throw new Error(
      "Die temporaere Programminstallation ist nicht kanonisch gebunden.",
    );
  const optionId =
    selectedChoiceIds(host.playerAction.selectedChoices)[0] ?? "";
  const option = choice.options.find((candidate) => candidate.id === optionId);
  const selectedSource = option?.value;
  if (selectedSource !== "heap" && selectedSource !== "stack")
    throw new Error("Die Sneak-Preview-Quelle ist ungueltig.");
  startTemporaryProgramInstallChoice(host, {
    sourceZone: selectedSource,
    sourcePrefix: "p3_38.stack_or_trash_program_install",
    sourceCardId,
    sourceDefinitionId,
  });
  const next=host.state.pendingChoice!;
  next.temporaryProgramInstallOrigin=binding.origin;
  next.temporaryProgramInstallChronicle=binding.cursor;
  next.temporaryProgramInstallZone=selectedSource;
  reportTemporaryProgramInstall(host.state,host.legalAction,binding,{kind:"temporaryProgramInstall",phase:"selection"});
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "p3_38_stack_or_trash_program_install_source_selected",
    sourceDefinitionId,
    choiceVisibility: "runner_private",
  };
  return {
    handled: true,
    stateChanged: true,
    resolvedPayload: host.legalAction.payload as HiddenZonePayload,
  };
}

function handleTemporaryProgramInstallChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
  resumed?: TemporaryProgramBinding,
  muTrashedDefinitionIds:CardDefinitionId[]=[],
): HiddenZoneChoiceHandlerResult {
  const { choice } = host;
  const binding=resumed??(temporaryProgramPhase(choice)?requireTemporaryProgramInstall(host.state,choice,"program",host.install.temporaryProgramInstallableProgramIds):undefined);
  const selectedCardId = selectedChoiceCardIds(choice, host.playerAction)[0];
  const selectedDefinition =
    selectedCardId && host.state.cardInstances[selectedCardId]
      ? host.cards.definitionFor(selectedCardId)
      : undefined;
  const plan = resolveTemporaryProgramSearchInstallIntent({
    choice,
    selectedCardId,
    legalTargetIdsForSourceZone: (sourceZone) =>
      host.install.temporaryProgramInstallableProgramIds(sourceZone),
    selectedCardDefinition: selectedDefinition,
    defaultSourceDefinitionId: undefined,
  });
  const deferred = deferHiddenSearchProgramInstallForMemory(
    host,
    plan.selectedCardId,
  );
  if (deferred) {
    if(binding){const next=host.state.pendingChoice!;next.temporaryProgramInstallOrigin=binding.origin;next.temporaryProgramInstallChronicle=binding.cursor;next.temporaryProgramInstallZone=plan.sourceZone;next.temporaryProgramInstallSelection={programId:plan.selectedCardId,definitionId:plan.selectedCardDefinitionId,originalChoiceId:choice.choiceId,originalChoiceSource:choice.source};reportTemporaryProgramInstall(host.state,host.legalAction,binding,{kind:"temporaryProgramInstall",phase:"memory"});}
    return deferred;
  }
  const execution = executeFreeProgramInstallPlan({
    plan: createTemporaryProgramFreeInstallInput(plan),
    callbacks: {
      installProgramForFree: (programId) =>
        host.install.installRunnerProgramForFree(programId),
    },
  });
  const postInstall = createTemporaryProgramInstallPostInstallSideEffectPlan({
    execution,
    sourceCardDefinitionId: plan.sourceDefinitionId,
    ...(binding&&{chronicle:{sourceDefinitionId:binding.origin.sourceDefinitionId,sourceAbilityId:binding.origin.sourceAbilityId,installationOriginStateVersion:binding.origin.originStateVersion,installedStateVersion:host.state.stateVersion+1,turnSerial:binding.origin.turnSerial,definitionId:plan.selectedCardDefinitionId}}),
  });
  applyTemporaryProgramInstallReturnPlan(postInstall, {
    recordTemporaryReturn: (record) => {
      host.state.temporaryProgramInstallReturns ??= [];
      host.state.temporaryProgramInstallReturns.push(record);
      if(record.chronicle)host.state.cardInstances[record.cardId]!.temporaryProgramReturnAnchor={originStateVersion:record.chronicle.installationOriginStateVersion,installedStateVersion:record.chronicle.installedStateVersion};
    },
  });
  if (execution.shuffleNeeded)
    host.shuffleRunnerStack([44, choice.stateVersion]);
  if(binding){
    if(!host.state.runner.rig.programs.includes(execution.installedProgramId)||!execution.shuffleNeeded)throw Error("temporary_program_install_result_invalid");
    delete host.state.cardInstances[binding.origin.sourceCardId]!.temporaryProgramInstallOriginVersion;
    reportTemporaryProgramInstall(host.state,host.legalAction,binding,{kind:"temporaryProgramInstall",phase:"installed",zone:plan.sourceZone,definitionId:plan.selectedCardDefinitionId,creditsPaid:0,shuffled:true,muTrashedDefinitionIds});
  }
  const sourceTitle = plan.sourceCardId
    ? host.cards.definitionFor(plan.sourceCardId).title
    : undefined;
  if (plan.isCardImplementationChoice && sourceTitle === undefined)
    throw new Error(
      "Die kanonische temporaere Programminstallation hat keinen sichtbaren Quellentitel.",
    );
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...buildTemporaryProgramSearchInstallResolvedPayload(plan),
    ...(sourceTitle !== undefined ? { sourceTitle } : {}),
  };
  return {
    handled: true,
    stateChanged: true,
    deletePendingChoice: true,
    resolvedPayload: host.legalAction.payload as HiddenZonePayload,
    shufflePerformed: execution.shuffleNeeded,
    installedCardId: execution.installedProgramId,
  };
}

function startTemporaryProgramInstallChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
  input: {
    sourceZone: SearchInstallSourceZone;
    sourcePrefix: TemporaryProgramInstallSourcePrefix;
    sourceCardId?: CardInstanceId | undefined;
    sourceDefinitionId: CardDefinitionId;
  },
): void {
  const sourceCards =
    input.sourceZone === "heap"
      ? host.state.runner.heap
      : deckSearchOrder(host.state, host.state.runner.stack);
  const targets = host.install.temporaryProgramInstallableProgramIds(
    input.sourceZone,
  );
  const options = sourceCards.map((cardId) => {
    const definition = host.cards.definitionFor(cardId);
    const selectable = targets.includes(cardId);
    return {
      id: `card_${cardId}`,
      label: definition.title,
      value: cardId,
      ...(!selectable ? { selectable: false } : {}),
    };
  });
  if (targets.length === 0)
    throw new Error(
      "In dieser Sneak-Preview-Quelle liegt kein legales Programm.",
    );
  host.state.pendingChoice = buildTemporaryProgramInstallChoice({
    stateVersion: host.state.stateVersion,
    sourceZone: input.sourceZone,
    sourcePrefix: input.sourcePrefix,
    sourceCardId: input.sourceCardId,
    sourceDefinitionId: input.sourceDefinitionId,
    options,
  });
}

function handleRunnerStackSearchChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
): HiddenZoneChoiceHandlerResult {
  const { choice, state } = host;
  const cardId = selectedChoiceCardIds(choice, host.playerAction)[0];
  if (!cardId || !state.runner.stack.includes(cardId))
    throw new Error("Die gewaehlte Karte liegt nicht im Stack.");
  if (
    !isChoiceSourceOf(choice.source, "v1911.search_stack_card") &&
    host.cards.definitionFor(cardId).type !== "program"
  )
    throw new Error("Nur Programme sind in dieser Search-Harness legal.");
  host.zones.removeFromAllZones(cardId);
  host.zones.addToGrip(cardId);
  const instance = state.cardInstances[cardId];
  if (!instance) throw new Error(`CardInstance fehlt: ${cardId}`);
  state.cardInstances[cardId] = {
    ...instance,
    zone: { side: "runner", zone: "grip" },
  };
  let stackSearchGripSourceCardId: CardInstanceId | undefined;
  const boundSearch = readChoiceBindings(
    choice.source,
    "runner.stack_search_to_grip",
  );
  if (boundSearch) {
    stackSearchGripSourceCardId = boundSearch.sourceCardId;
    if (
      !stackSearchGripSourceCardId ||
      !state.runner.rig.resources.includes(stackSearchGripSourceCardId)
    )
      throw new Error("Die Quelle der Stack-Suche ist nicht mehr installiert.");
  }
  host.shuffleRunnerStack([45, choice.stateVersion]);
  const payload: HiddenZonePayload = {
    ...(host.legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: stackSearchGripSourceCardId
      ? "runner_stack_search_to_grip"
      : "search_stack",
    selectedCount: 1,
    searchDestination: "runner_grip",
    shuffled: true,
    ...(stackSearchGripSourceCardId
      ? {
          sourceDefinitionId: host.cards.definitionFor(
            stackSearchGripSourceCardId,
          ).id,
          cardDefinitionId: host.cards.definitionFor(cardId).id,
          publicRevealDefinitionId: host.cards.definitionFor(cardId).id,
          publicRevealKind: "reveal",
        }
      : {}),
  };
  host.legalAction.payload = payload;
  return {
    handled: true,
    stateChanged: true,
    deletePendingChoice: true,
    resolvedPayload: payload,
    shufflePerformed: true,
    movedCardIds: [cardId],
  };
}

function handleCardImplementationSearchToGripChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
): HiddenZoneChoiceHandlerResult {
  const { choice, state } = host;
  const selectedCardIds = selectedChoiceCardIds(choice, host.playerAction);
  const selection = resolveSearchToGripSelections({
    choice,
    selectedCardIds,
    legalTargetIdsFor: ({ sourceZone, filter }) =>
      sourceZone === "heap"
        ? searchTrashToGripTargets(host, filter)
        : searchStackToGripTargets(host, filter),
  });
  const source = state.cardInstances[selection.sourceCardId];
  const migrated = selection.sourceZone === "stack" && source &&
    revealedSearchInstallEffect(source.definitionId);
  const cursor = choice.revealedSearchInstallChronicle;
  const searchOnly = searchOnlyChoiceProfile(choice);
  if (searchOnly || migrated || cursor || choice.revealedSearchOrigin) {
    const install = choice.cardSearchPresentation?.installFoundCard === true;
    if (!(install ? migrated && revealedSearchInstallEffect(source!.definitionId, selection.filter) : searchOnly) ||
        !source || !cursor || !revealedSearchOriginMatches(state, choice, host.cards.definitionFor(selection.sourceCardId)) ||
        choice.side !== "runner" || host.legalAction.side !== "runner" ||
        choice.sourceCardInstanceId !== source.instanceId || selection.sourceDefinitionId !== source.definitionId ||
        selection.revealToCorp !== (searchOnly !== "private" && searchOnly !== "heap") ||
        selection.sourceZone !== (searchOnly === "heap" ? "heap" : "stack") || selection.shuffleNeeded !== (searchOnly !== "heap") ||
        choice.cardSearchPresentation?.reveal !== (searchOnly === "private" || searchOnly === "heap" ? "hidden" : "public") ||
        cursor.startId !== CHRONICLE_START_SLOTS.revealedSearchInstall || cursor.step !== 0 ||
        cursor.originStateVersion !== state.stateVersion || cursor.lastReportedStateVersion !== state.stateVersion ||
        !Number.isSafeInteger(cursor.originStateVersion) || cursor.originStateVersion <= 0)
      throw Error(install || migrated ? "revealed_search_install_origin_invalid" : "revealed_search_only_origin_invalid");
  }
  const limit = choice.cardSearchPresentation?.distinctTitleLimit;
  if (limit !== undefined) {
    const titles = selection.selectedCardIds.map(
      (id) => host.cards.definitionFor(id).title,
    );
    if (
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      titles.length > limit ||
      new Set(titles).size !== titles.length
    )
      throw Error("search_requires_distinct_titles");
  }
  if (
    selection.sourceZone === "stack" &&
    selection.filter === "cyberpunk_resource"
  ) {
    const source = state.cardInstances[selection.sourceCardId];
    const definition =
      source && cardImplementationForDefinitionId(source.definitionId);
    const effect = definition?.abilities
      ?.flatMap((a) => a.effects ?? [])
      .filter((e) => e.kind === "search_stack_to_grip")
      .find((e) => e.filter === selection.filter);
    const targetCount = searchStackToGripTargets(host, selection.filter).length;
    if (
      !source ||
      !isPlayedRunnerPrepSource(state, source.instanceId) ||
      !effect?.selectionCount ||
      effect.optional !== true ||
      effect.revealToCorp !== selection.revealToCorp ||
      !selection.shuffleNeeded ||
      choice.minSelections !== 0 ||
      choice.maxSelections !== Math.min(effect.selectionCount, targetCount) ||
      choice.sourceCardInstanceId !== source.instanceId ||
      choice.sourceCardDefinitionId !== source.definitionId
    )
      throw Error("bounded_stack_search_source_changed");
  }
  let territorySearch = false;
  if (selection.sourceZone === "stack") {
    const source = state.cardInstances[selection.sourceCardId];
    const model =
      source && cardImplementationForDefinitionId(source.definitionId);
    territorySearch = model?.runnerTerritory !== undefined;
    if (
      model?.runnerTerritory &&
      (!source ||
        !state.runner.rig.resources.includes(source.instanceId) ||
        choice.sourceCardInstanceId !== source.instanceId ||
        choice.sourceCardDefinitionId !== source.definitionId ||
        !model.abilities?.some(
          (a) =>
            a.kind === "activated" &&
            a.effects.some(
              (e) =>
                e.kind === "search_stack_to_grip" &&
                e.filter === selection.filter &&
                e.revealToCorp &&
                e.shuffleAfterwards,
            ),
        ) ||
        !selection.revealToCorp ||
        !selection.shuffleNeeded)
    )
      throw Error("territory_stack_search_source_unbound");
  }
  const move = applyResolvedSearchToGripMoves({
    selection,
    sourceCardIds:
      selection.sourceZone === "heap" ? state.runner.heap : state.runner.stack,
    sourceDefinition: host.cards.definitionFor(selection.sourceCardId),
    selectedCards: selection.selectedCardIds.map((cardId) => ({
      cardId,
      definitionId: host.cards.definitionFor(cardId).id,
    })),
    installedRunnerResourceIds: state.runner.rig.resources,
    cardInstances: state.cardInstances,
    removeFromAllZones: host.zones.removeFromAllZones,
    addToGrip: host.zones.addToGrip,
  });
  if (selection.shuffleNeeded)
    host.shuffleRunnerStack([46, choice.stateVersion]);
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...move.payload,
    ...(selection.filter === "cyberpunk_resource" ||
    selection.filter === "resource" ||
    (territorySearch && selection.filter === "hardware")
      ? { searchFilter: selection.filter }
      : {}),
  };
  if (cursor) {
    const foundDefinitionIds = searchOnly === "private" ? [] : move.results.map((result) => result.selectedCardDefinitionId);
    const reported = reportChronicleFlowCursor(state, cursor);
    // The private native origin does not leave the current pending choice.
    const { originStateVersion, startId, step, lastReportedStateVersion } = reported;
    host.legalAction.revealedSearchInstallChronicle = {
      cursor: { originStateVersion, startId, step, ...(lastReportedStateVersion === undefined ? {} : { lastReportedStateVersion }) },
      sourceDefinitionId: selection.sourceDefinitionId,
      receipt: searchOnly === "private"
        ? { kind: "revealedSearchInstall", phase: "searched", searchVisibility: "private", foundCount: move.results.length }
        : searchOnly === "heap"
          ? { kind: "revealedSearchInstall", phase: "searched", searchSourceZone: "heap", shuffled: false, foundDefinitionIds }
          : { kind: "revealedSearchInstall", phase: searchOnly ? "searched" : foundDefinitionIds.length ? "found" : "empty", foundDefinitionIds },
    };
  }
  if (
    choice.cardSearchPresentation?.installFoundCard &&
    selection.selectedCardIds.length
  ) {
    if (!host.queueFoundGripInstall)
      throw Error("search_found_install_continuation_missing");
    host.queueFoundGripInstall(
      selection.sourceCardId,
      [...selection.selectedCardIds],
      selection.filter,
      cursor,
    );
  }
  return {
    handled: true,
    stateChanged: true,
    deletePendingChoice: true,
    resolvedPayload: host.legalAction.payload as HiddenZonePayload,
    shufflePerformed: selection.shuffleNeeded,
    movedCardIds: move.results.map((result) => result.movedCardId),
  };
}

function handleAujourdOuiTop5Choice(
  host: HiddenZoneSearchChoiceHandlerHost,
): HiddenZoneChoiceHandlerResult {
  const { choice, state } = host;
  const bindings = readChoiceBindings(choice.source, "v1911.aujourdoui_top5");
  if (!bindings)
    throw new Error("Es ist keine Aujourd'Oui-Top-5-Choice offen.");
  const { sourceCardId } = bindings;
  if (!sourceCardId || !state.runner.rig.resources.includes(sourceCardId)) {
    throw new Error("Aujourd'Oui ist nicht mehr installiert.");
  }

  const topCardIds = choice.options
    .map((option) => option.value)
    .filter((value): value is CardInstanceId => typeof value === "string");
  const selectedIds = selectedChoiceCardIds(choice, host.playerAction);
  const uniqueSelectedIds = [...new Set(selectedIds)];
  if (uniqueSelectedIds.length !== selectedIds.length)
    throw new Error("Die Aujourd'Oui-Auswahl enthaelt doppelte Karten.");
  if (uniqueSelectedIds.some((cardId) => !topCardIds.includes(cardId)))
    throw new Error("Aujourd'Oui darf nur Karten aus den obersten 5 waehlen.");
  if (
    uniqueSelectedIds.some(
      (cardId) => host.cards.definitionFor(cardId).type !== "program",
    )
  )
    throw new Error("Aujourd'Oui darf nur Programme auf die Hand nehmen.");
  const creditCost = uniqueSelectedIds.length;
  if (state.runner.credits < creditCost)
    throw new Error("Der Runner kann die Aujourd'Oui-Kosten nicht bezahlen.");

  host.spendRunnerCredits(creditCost);
  for (const cardId of uniqueSelectedIds) {
    host.zones.removeFromAllZones(cardId);
    host.zones.addToGrip(cardId);
    const instance = state.cardInstances[cardId];
    if (!instance) throw new Error(`CardInstance fehlt: ${cardId}`);
    state.cardInstances[cardId] = {
      ...instance,
      zone: { side: "runner", zone: "grip" },
    };
  }
  host.shuffleRunnerStack([47, choice.stateVersion]);
  const revealedDefinitionIds = uniqueSelectedIds.map(
    (cardId) => host.cards.definitionFor(cardId).id,
  );
  const revealPayload: HiddenZonePayload =
    revealedDefinitionIds.length > 0
      ? {
          publicRevealKind: "reveal",
          publicRevealDefinitionId: revealedDefinitionIds[0]!,
          publicRevealDefinitionIds: revealedDefinitionIds.join(","),
          revealedCount: revealedDefinitionIds.length,
        }
      : { revealedCount: 0 };
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "v1911_aujourdoui_top5",
    sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    selectedCount: uniqueSelectedIds.length,
    searchedTopCount: topCardIds.length,
    searchDestination: "runner_grip",
    creditCostPaid: creditCost,
    runnerCreditsAfter: state.runner.credits,
    shuffled: true,
    ...revealPayload,
  };
  return {
    handled: true,
    stateChanged: true,
    deletePendingChoice: true,
    resolvedPayload: host.legalAction.payload as HiddenZonePayload,
    shufflePerformed: true,
    movedCardIds: uniqueSelectedIds,
  };
}

function handleCardImplementationLookTopStackTakeMatchingChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
): HiddenZoneChoiceHandlerResult {
  const { choice, state } = host;
  if (!isChoiceSourceOf(choice.source, "p3_37.look_top_stack_take_matching"))
    throw new Error("Es ist keine Stack-Look-Choice offen.");
  assertStackInspectionOrigin(state, choice, host.cards.definitionFor);
  const cursor = requireStackInspectionCursor(state, choice, 0);
  if (!host.output || host.output.originStateVersion !== state.stateVersion + 1)
    throw Error("stack_inspection_current_output_missing");
  const selection = resolveLookTopStackTakeMatchingSelection({
    choice,
    selectedCardIds: selectedChoiceCardIds(choice, host.playerAction),
    topCardIdsForCount: (count) => state.runner.stack.slice(0, count),
    legalTargetIdsFor: ({ count, allowedTypes }) =>
      lookTopStackTakeMatchingTargets(host, count, allowedTypes),
    runnerCredits: state.runner.credits,
  });
  const topCards = state.runner.stack.slice(0, selection.count);
  const moveIntent = createTopNTakeMatchingMoveIntent({
    selection,
    topCardIds: topCards,
    sourceDefinition: host.cards.definitionFor(selection.sourceCardId),
    installedRunnerResourceIds: state.runner.rig.resources,
    selectedCards: selection.selectedCardIds.map((cardId) =>
      toTopNSelectedCardMove(cardId, host.cards.definitionFor(cardId)),
    ),
  });
  host.spendRunnerCredits(selection.paidCredits);
  const moveResult = applyTopNTakeMatchingMoveIntent(moveIntent, {
    cardInstances: state.cardInstances,
    removeFromAllZones: host.zones.removeFromAllZones,
    addToGrip: host.zones.addToGrip,
  });
  if (moveResult.shuffleNeeded)
    host.shuffleRunnerStack([48, choice.stateVersion]);
  const remaining = topCards.filter(
    (id) => !selection.selectedCardIds.includes(id),
  );
  const ordering =
    !moveResult.shuffleNeeded &&
    finishStackInspectionRemainder(host, remaining, selection);
  if (ordering) state.pendingChoice!.stackInspectionChronicle = cursor;
  host.output.reportStackInspection({
    cursor, sourceDefinitionId: moveResult.sourceDefinitionId,
    facts: { phase: "selected", lookedCount: moveResult.privateLookCount,
      foundDefinitionIds: [...moveResult.revealedDefinitionIds], paidCredits: moveResult.paidCredits,
      remainderCount: remaining.length, remainder: moveResult.shuffleNeeded ? "shuffled" : ordering ? "ordering" : "bottom" },
  });
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...buildTopNTakeMatchingResolvedPayload(moveResult, {
      runnerCreditsAfter: state.runner.credits,
    }),
    ...(!moveResult.shuffleNeeded
      ? {
          stackRemainderCount: remaining.length,
          stackRemainderPending: ordering,
        }
      : {}),
  };
  return {
    handled: true,
    stateChanged: true,
    deletePendingChoice: !ordering,
    resolvedPayload: host.legalAction.payload as HiddenZonePayload,
    shufflePerformed: moveResult.shuffleNeeded,
    movedCardIds: moveResult.movedCardIds,
  };
}

function handlePaidStackProgramInstallStackChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
): HiddenZoneChoiceHandlerResult {
  const { choice, state } = host;
  const selectedCardId = selectedChoiceCardIds(choice, host.playerAction)[0];
  const selectedDefinition = selectedCardId
    ? host.cards.definitionFor(selectedCardId)
    : undefined;
  const plan = resolvePaidStackProgramInstallIntent({
    choice,
    selectedCardId,
    stackCardIds: state.runner.stack,
    selectedCardDefinition: selectedDefinition,
    availableInstallCredits: host.availableRunnerProgramInstallCredits(),
    runnerMemoryUsed: state.runner.memoryUsed,
    runnerMemoryLimit: host.runnerMemoryLimit(),
    sourceDefinitionId: sourceDefinitionIdForChoice(host),
  });
  const cardId = plan.selectedCardId;
  if (plan.shouldOpenMemoryChoice) {
    if (plan.shuffleNeeded) host.shuffleRunnerStack([49, choice.stateVersion]);
    const sourceCardId = readChoiceBindings(
      choice.source,
      "v1911.hidden_stack_program_install",
    )?.sourceCardId;
    if (!sourceCardId)
      throw new Error(
        "Die Stack-Programminstallation hat keine gebundene Quelle.",
      );
    const opened = host.startRunnerProgramFreeMemoryChoice(
      cardId,
      sourceCardId,
    );
    host.legalAction.payload = {
      ...(host.legalAction.payload ?? {}),
      ...buildPaidStackProgramInstallMemoryDeferredPayload(plan, {
        installDeferredForMemory: opened,
      }),
    };
    return {
      handled: true,
      stateChanged: true,
      deletePendingChoice: !opened,
      resolvedPayload: host.legalAction.payload as HiddenZonePayload,
      shufflePerformed: plan.shuffleNeeded,
    };
  }

  const installed = plan.canAttemptInstall
    ? host.installRunnerProgramFromStackWithoutClick(cardId)
    : false;
  if (plan.shuffleNeeded) host.shuffleRunnerStack([49, choice.stateVersion]);
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...buildPaidStackProgramInstallResolvedPayload(plan, { installed }),
  };
  return {
    handled: true,
    stateChanged: true,
    deletePendingChoice: true,
    resolvedPayload: host.legalAction.payload as HiddenZonePayload,
    shufflePerformed: plan.shuffleNeeded,
    ...(installed ? { installedCardId: cardId } : {}),
  };
}

function handlePaidStackProgramInstallFreeMemoryChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
): HiddenZoneChoiceHandlerResult {
  const { choice, state } = host;
  const bindings = readChoiceBindings(
    choice.source,
    "runner.program_free_memory",
  );
  if (!bindings)
    throw new Error("Es ist keine Self-Modifying-Code-MU-Choice offen.");
  const selectedProgramId = bindings.targetCardId;
  if (!selectedProgramId || !state.runner.stack.includes(selectedProgramId))
    throw new Error(
      "Das Self-Modifying-Code-Programm liegt nicht mehr im Stack.",
    );
  const trashIds = selectedChoiceCardIds(choice, host.playerAction);
  if (trashIds.length === 0) throw new Error("Es wurde kein Programm gewählt.");
  const uniqueTrashIds = [...new Set(trashIds)];
  if (uniqueTrashIds.length !== trashIds.length)
    throw new Error("Die MU-Auswahl enthält doppelte Karten.");
  for (const cardId of uniqueTrashIds) {
    if (!state.runner.rig.programs.includes(cardId))
      throw new Error("Die MU-Auswahl enthält kein installiertes Programm.");
    if (!host.cards.runnerProgramUsesMemory(cardId))
      throw new Error("Dieses Programm macht keine MU frei.");
  }
  const trashedDefinitionIds = uniqueTrashIds.map(
    (cardId) => host.cards.definitionFor(cardId).id,
  );
  for (const cardId of uniqueTrashIds)
    host.zones.trashRunnerInstalledCardToHeap(cardId);
  const installed =
    host.installRunnerProgramFromStackWithoutClick(selectedProgramId);
  if (!installed)
    throw new Error(
      "Nach der MU-Auswahl kann das Programm nicht installiert werden.",
    );
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    sourceDefinitionId: sourceDefinitionIdForChoice(host),
    hiddenZoneAction: "runner_program_free_memory",
    publicRevealKind: "reveal",
    publicRevealDefinitionId: host.cards.definitionFor(selectedProgramId).id,
    trashedCount: uniqueTrashIds.length,
    trashedCardDefinitionIds: trashedDefinitionIds.join(","),
    installed: true,
  };
  return {
    handled: true,
    stateChanged: true,
    deletePendingChoice: true,
    resolvedPayload: host.legalAction.payload as HiddenZonePayload,
    installedCardId: selectedProgramId,
    sourceTrashCardIds: uniqueTrashIds,
  };
}

function sourceDefinitionIdForChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
): CardDefinitionId {
  const sourceCardId = readChoiceBindings(
    host.choice.source,
    "runner.program_free_memory",
    "v1911.hidden_stack_program_install",
  )?.sourceCardId;
  if (!sourceCardId)
    throw new Error("Die Hidden-Zone-Choice hat keine gebundene Quelle.");
  return host.cards.definitionFor(sourceCardId).id;
}

function deferHiddenSearchProgramInstallForMemory(
  host: HiddenZoneSearchChoiceHandlerHost,
  targetCardId: CardInstanceId,
  automaticFreedMemory = 0,
  excludedTrashCardIds: readonly CardInstanceId[] = [],
): HiddenZoneChoiceHandlerResult | undefined {
  const targetDefinition = host.cards.definitionFor(targetCardId);
  const deficit = runnerProgramInstallMemoryDeficit({
    memoryUsed: host.state.runner.memoryUsed,
    targetMemoryCost: targetDefinition.memoryCost ?? 0,
    memoryLimit: host.runnerMemoryLimit(),
    automaticFreedMemory,
  });
  if (deficit <= 0) return undefined;
  const excluded = new Set(excludedTrashCardIds);
  const trashableProgramIds = host.state.runner.rig.programs.filter(
    (cardId) => !excluded.has(cardId),
  );
  if (
    !runnerProgramInstallMemoryReachable({
      memoryUsed: host.state.runner.memoryUsed,
      targetMemoryCost: targetDefinition.memoryCost ?? 0,
      memoryLimit: host.runnerMemoryLimit(),
      automaticFreedMemory,
      trashableMemoryCosts: trashableProgramIds.map((cardId) =>
        host.cards.runnerProgramUsesMemory(cardId)
          ? runnerInstalledProgramMemoryCost(
              host.state.cardInstances[cardId],
              host.cards.definitionFor(cardId),
            )
          : 0,
      ),
    })
  )
    throw new Error(
      "Durch Programmtrash kann nicht genug MU freigemacht werden.",
    );
  host.state.pendingChoice = buildRunnerProgramInstallMemoryChoice({
    stateVersion: host.state.stateVersion,
    kind: "hidden_search",
    targetCardId,
    originalChoiceId: host.choice.choiceId,
    originalChoiceSource: host.choice.source,
    automaticFreedMemory,
    options: trashableProgramIds.map((cardId) => ({
      id: `card_${cardId}`,
      label: host.cards.definitionFor(cardId).title,
      value: cardId,
    })),
  });
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    installDeferredForMemory: true,
    runnerProgramTrashBeforeInstall: true,
    ...(host.state.pendingRevealedStackProgramInstall
      ? {
          revealedStackInstallStatus: "memory",
          revealedStackInstallSourceDefinitionId:
            host.state.pendingRevealedStackProgramInstall.sourceDefinitionId,
          revealedStackInstallProgramDefinitionId: targetDefinition.id,
          selfTrashed:
            host.state.pendingRevealedStackProgramInstall.sourceTrashed!,
        }
      : {}),
  };
  publishRevealedStackInstallPrevention(host.state, host.legalAction);
  return {
    handled: true,
    stateChanged: true,
    resolvedPayload: host.legalAction.payload as HiddenZonePayload,
  };
}

function handleHiddenSearchProgramInstallMemoryChoice(
  host: HiddenZoneSearchChoiceHandlerHost,
): HiddenZoneChoiceHandlerResult {
  const targetCardId = parseRunnerProgramInstallMemoryTarget(host.choice);
  const targetDefinition = host.cards.definitionFor(targetCardId);
  const selection = resolveRunnerProgramInstallMemoryTrashSelection({
    choice: host.choice,
    selectedOptionIds: selectedChoiceIds(host.playerAction.selectedChoices),
    installedProgramIds: host.state.runner.rig.programs,
    memoryUsed: host.state.runner.memoryUsed,
    targetMemoryCost: targetDefinition.memoryCost ?? 0,
    memoryLimit: host.runnerMemoryLimit(),
    memoryCostFor: (cardId) =>
      runnerInstalledProgramMemoryCost(
        host.state.cardInstances[cardId],
        host.cards.definitionFor(cardId),
      ),
    usesMemory: host.cards.runnerProgramUsesMemory,
  });
  if (selection.continuation.kind !== "hidden_search")
    throw new Error(
      "Die MU-Choice gehört nicht zu einer Hidden-Search-Installation.",
    );
  const originalChoiceSource = interruptedProgramInstallChoiceSource(
    selection.continuation,
  );
  assertRevealedStackInstallMemoryBinding(host.state, host.choice);
  const fromDirect=isChoiceSourceOf(originalChoiceSource,"p3_38.search_stack_install") || selection.continuation.originalChoiceId.startsWith("p3_38_search_stack_install_") || host.choice.directStackInstallOrigin!==undefined || host.choice.directStackInstallChronicle!==undefined || host.choice.directStackInstallSelection!==undefined;
  const direct=fromDirect ? requireDirectStackInstall(host.state,host.choice,"memory") : undefined;
  if (direct) {
    const binding=host.choice.directStackInstallSelection;
    const original=readCompleteChoiceBindings(originalChoiceSource,"p3_38.search_stack_install");
    if(!binding || binding.programId!==targetCardId || binding.definitionId!==targetDefinition.id || binding.originalChoiceId!==selection.continuation.originalChoiceId || binding.originalChoiceSource!==originalChoiceSource || original?.sourceCardId!==direct.origin.sourceCardId || original.sourceDefinitionId!==direct.origin.sourceDefinitionId || original.installCost!==direct.origin.installCost || original.filter!=="program" || original.shuffle!=="shuffle" || original.stateVersion!==host.state.stateVersion-1 || binding.fullPrice!==host.install.quoteDirectStackInstallPrice?.(targetCardId,direct.origin.installCost)) throw Error("direct_stack_install_memory_invalid");
  }
  const temporary=temporaryProgramPhase(host.choice)?requireTemporaryProgramInstall(host.state,host.choice,"memory",host.install.temporaryProgramInstallableProgramIds):undefined;
  const trashedDefinitionIds = selection.trashCardIds.map(
    (cardId) => host.cards.definitionFor(cardId).id,
  );
  for (const cardId of selection.trashCardIds)
    host.zones.trashRunnerInstalledCardToHeap(cardId);
  const originalChoice: ChoiceRequest = {
    ...host.choice,
    choiceId: selection.continuation.originalChoiceId,
    source: originalChoiceSource,
    options: [
      {
        id: `card_${targetCardId}`,
        label: targetDefinition.title,
        value: targetCardId,
      },
    ],
  };
  const resumedHost={
    ...host,
    choice: originalChoice,
    playerAction: {
      ...host.playerAction,
      selectedChoices: {
        choiceId: originalChoice.choiceId,
        selectedOptionIds: [`card_${targetCardId}`],
      },
    },
  };
  const continued=direct?handleSearchStackInstallChoice(resumedHost,direct):temporary?handleTemporaryProgramInstallChoice(resumedHost,temporary,trashedDefinitionIds):handleHiddenZoneSearchChoice(resumedHost);
  if (continued.resolvedPayload?.installDeferredForMemory === true)
    throw new Error(
      "Die MU-Installation konnte nach dem Trash nicht fortgesetzt werden.",
    );
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    runnerProgramTrashBeforeInstall: true,
    runnerProgramTrashBeforeInstallResolved: true,
    trashedCount: selection.trashCardIds.length,
    trashedCardDefinitionIds: trashedDefinitionIds.join(","),
  };
  return {
    ...continued,
    resolvedPayload: host.legalAction.payload as HiddenZonePayload,
    sourceTrashCardIds: [
      ...(continued.sourceTrashCardIds ?? []),
      ...selection.trashCardIds,
    ],
  };
}

function parseRunnerProgramInstallMemoryTarget(
  choice: ChoiceRequest,
): CardInstanceId {
  const continuation = parseRunnerProgramInstallMemoryContinuation(
    choice.source,
  );
  if (!continuation)
    throw new Error("Der MU-Installationschoice fehlt das Zielprogramm.");
  return continuation.targetCardId;
}


function searchStackToGripTargets(
  host: HiddenZoneSearchChoiceHandlerHost,
  filter: CardToGripSearchFilter,
): CardInstanceId[] {
  return host.state.runner.stack.filter((cardId) =>
    searchToGripCardMatches(
      filter,
      host.cards.definitionFor(cardId),
      host.state.cardInstances[cardId],
    ),
  );
}

function searchTrashToGripTargets(
  host: HiddenZoneSearchChoiceHandlerHost,
  filter: CardToGripSearchFilter,
): CardInstanceId[] {
  return host.state.runner.heap.filter((cardId) =>
    searchToGripCardMatches(
      filter,
      host.cards.definitionFor(cardId),
      host.state.cardInstances[cardId],
    ),
  );
}

function lookTopStackTakeMatchingTargets(
  host: HiddenZoneSearchChoiceHandlerHost,
  count: number,
  allowedTypes: readonly string[],
): CardInstanceId[] {
  return host.state.runner.stack
    .slice(0, count)
    .filter((cardId) =>
      allowedTypes.includes(host.cards.definitionFor(cardId).type),
    );
}

function requireRun(
  host:
    | HiddenZoneSearchActivationHandlerHost
    | HiddenZoneSearchChoiceHandlerHost,
): NonNullable<GameState["run"]> {
  if (!host.state.run) throw new Error("Es läuft kein Run.");
  return host.state.run;
}
