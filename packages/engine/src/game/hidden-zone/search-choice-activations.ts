import { bindDirectStackInstall, reportDirectStackInstall, startDirectStackInstallCursor } from "./direct-stack-install-chronicle";
import { deckSearchOrder } from "./deck-search-order";
import { reportRevealedStackInstall } from "./revealed-stack-install-chronicle";
import type { ChronicleOutputContext } from "../../mechanics/chronicle-output-context";
import { bindChoiceSource, CHRONICLE_START_SLOTS } from "@netgrid/shared";
import { createChronicleFlowCursor, reportChronicleFlowCursor } from "../../mechanics/chronicle-flow-cursor";
import type { CardToGripSearchFilter, RandomPurpose } from "@netgrid/shared";
import { searchToGripCardMatches } from "../../mechanics/search-to-grip-filter";
import { bindRevealedSearchOrigin, searchOnlyChoiceProfile } from "../install/runner-draw-install-state";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  ChoiceRequest,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import {
  buildLookTopStackTakeMatchingChoice,
  buildLookTopStackTakeMatchingPayload,
  buildRevealedStackProgramInstallCorpReviewChoice,
  buildRevealedStackProgramInstallChoice,
  buildSearchStackInstallChoice,
  buildSearchStackInstallPayload,
  buildSearchStackToGripChoice,
  buildSearchStackToGripPayload,
  buildSearchTrashToGripChoice,
  buildSearchTrashToGripPayload,
  buildPaidStackProgramInstallChoice,
  buildTemporaryProgramInstallSourceChoice,
  buildTemporaryProgramInstallSourceChoicePayload,
} from "./search-choice-builders";
import {
  buildRevealedStackNoProgramInstallResolvedPayload,
  createRevealedStackNoProgramInstallIntent,
} from "./search-install-intents";
import {
  applySourceOncePerRunPostInstallPlan,
  createSourceOncePerRunPostInstallPlan,
} from "./post-install-side-effects";

type HiddenZonePayload = Record<string, string | number | boolean>;
type SearchInstallCost = "normal" | "free" | "two_reserved_credits";
type SearchInstallSourceZone = "heap" | "stack";
type RunnerSearchCardType = "program" | "event" | "hardware" | "resource";

export type HiddenZoneSearchActivationBaseHost = {
  state: Pick<
    GameState,
    | "runner"
    | "pendingChoice"
    | "stateVersion"
    | "run"
    | "randomCounter"
    | "cardInstances"
    | "turnSerial"
    | "specialZones"
  >;
  cards: {
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    isUniqueRunnerDefinitionInstalled: (definition: CardDefinition) => boolean;
  };
  install: {
    canInstallRunnerProgramFromZone: (
      cardId: CardInstanceId,
      sourceZone: SearchInstallSourceZone,
      installCost: SearchInstallCost,
    ) => boolean;
  };
  runnerMemoryLimit: () => number;
  shuffleRunnerStack: (purpose: RandomPurpose) => void;
};

export type HiddenZoneSearchActivationHost =
  HiddenZoneSearchActivationBaseHost & {
    legalAction: LegalAction;
  };

export type HiddenZoneSearchActivationResult = {
  publicPayload: HiddenZonePayload;
};

export type HiddenZoneSearchActivationHandlerResult = {
  handled: boolean;
  stateChanged?: boolean;
  resolvedPayload?: HiddenZonePayload;
  shufflePerformed?: boolean;
};

type RunnerStackSearchSourceKind =
  | "v098.search_stack"
  | "v1911.search_stack"
  | "v1911.search_stack_card"
  | "v1912.search_stack";

export function startRunnerStackSearchChoiceActivation(
  host: HiddenZoneSearchActivationHost,
  input: {
    sourcePrefix?: RunnerStackSearchSourceKind;
    choiceIdPrefix?: string;
    filter?: { cardType?: CardDefinition["type"] | "any" };
  } = {},
): void {
  const state = host.state;
  if (state.pendingChoice) throw new Error("Es ist bereits eine Choice offen.");
  const sourcePrefix = input.sourcePrefix ?? "v098.search_stack";
  const choiceIdPrefix = input.choiceIdPrefix ?? "runner_search_stack";
  const cardTypeFilter = input.filter?.cardType ?? "program";
  const hasSearchableCard = state.runner.stack.some((cardId) =>
    runnerStackSearchCardMatchesFilter(host, cardId, cardTypeFilter),
  );
  if (!hasSearchableCard)
    throw new Error(
      cardTypeFilter === "program"
        ? "Keine suchbare Programmkarte im Stack."
        : "Keine suchbare Karte im Stack.",
    );
  state.pendingChoice = {
    choiceId: `${choiceIdPrefix}_${state.stateVersion + 1}`,
    side: "runner",
    source: bindChoiceSource(sourcePrefix, {
      stateVersion: state.stateVersion + 1,
    }),
    prompt: "Stack durchsuchen",
    kind: "select_cards",
    options: deckSearchOrder(state, state.runner.stack).map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      const selectable = runnerStackSearchCardMatchesFilter(
        host,
        cardId,
        cardTypeFilter,
      );
      return {
        id: `card_${cardId}`,
        label: definition.title,
        value: cardId,
        ...(!selectable ? { selectable: false } : {}),
      };
    }),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
}

/** Build one local membership index for wider searches; for small option
 * lists or sparse hits the direct lookup avoids allocating a Set.
 * The cutoffs include index construction in the U35 option benchmarks. */
function searchTargetMembership(
  targets: readonly CardInstanceId[],
  optionCount: number,
): (cardId: CardInstanceId) => boolean {
  if (optionCount < 48 || targets.length < 24)
    return (cardId) => targets.includes(cardId);
  const targetIds = new Set(targets);
  return (cardId) => targetIds.has(cardId);
}

export function startSearchTrashToGripActivation(
  host: HiddenZoneSearchActivationHost,
  input: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    filter: CardToGripSearchFilter;
  },
): HiddenZoneSearchActivationResult {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  const targets = searchTrashToGripTargets(host, input.filter);
  if (targets.length === 0)
    throw new Error("Im Trash liegt keine suchbare Karte.");
  const isTarget = searchTargetMembership(targets, host.state.runner.heap.length);
  host.state.pendingChoice = buildSearchTrashToGripChoice({
    stateVersion: host.state.stateVersion,
    sourceCardId: input.sourceCardId,
    sourceDefinitionId: input.sourceDefinitionId,
    filter: input.filter,
    options: host.state.runner.heap.map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      const selectable = isTarget(cardId);
      return {
        id: `card_${cardId}`,
        label: definition.title,
        publicLabel: definition.title,
        value: cardId,
        ...(!selectable ? { selectable: false } : {}),
      };
    }),
  });
  const heap = searchOnlyChoiceProfile(host.state.pendingChoice) === "heap";
  if (heap) {
    const cursor = createChronicleFlowCursor(host.state, CHRONICLE_START_SLOTS.revealedSearchInstall);
    host.legalAction.revealedSearchInstallChronicle = {
      cursor: reportChronicleFlowCursor(host.state, cursor),
      sourceDefinitionId: input.sourceDefinitionId,
      receipt: { kind: "revealedSearchInstall", phase: "opened", searchOnly: true, searchSourceZone: "heap", shuffled: false },
    };
    host.state.pendingChoice.revealedSearchInstallChronicle = cursor;
    host.state.pendingChoice.revealedSearchOrigin =
      bindRevealedSearchOrigin(host.cards.definitionFor(input.sourceCardId), host.legalAction,
        { sourceZone: "heap", filter: input.filter, revealToCorp: false, shuffleAfterwards: false },
        host.state.pendingChoice.stateVersion, host.state.pendingChoice.maxSelections);
  }
  const payload = {
    ...buildSearchTrashToGripPayload({
      sourceDefinitionId: input.sourceDefinitionId,
      filter: input.filter,
    }),
    ...(heap ? { shufflePerformed: false } : {}),
  };
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...payload,
  };
  return { publicPayload: payload };
}

export function startSearchStackToGripActivation(
  host: HiddenZoneSearchActivationHost,
  input: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    filter: CardToGripSearchFilter;
    revealToCorp: boolean;
    shuffleAfterwards: true;
    selectionCount?: number;
    gripTrashedCount?: number;
    optional?: true;
    installFoundCard?: true;
    distinctTitleLimit?: number;
  },
): HiddenZoneSearchActivationResult {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  const targets = searchStackToGripTargets(host, input.filter);
  if (targets.length === 0 && !input.optional)
    throw new Error("Im Stack liegt keine suchbare Karte.");
  const isTarget = searchTargetMembership(targets, host.state.runner.stack.length);
  host.state.pendingChoice = buildSearchStackToGripChoice({
    stateVersion: host.state.stateVersion,
    sourceCardId: input.sourceCardId,
    sourceDefinitionId: input.sourceDefinitionId,
    filter: input.filter,
    revealToCorp: input.revealToCorp,
    shuffleAfterwards: input.shuffleAfterwards,
    ...(input.optional ? { optional: true } : {}),
    ...(input.installFoundCard ? { installFoundCard: true } : {}),
    ...(input.distinctTitleLimit === undefined
      ? {}
      : {
          distinctTitleLimit: input.distinctTitleLimit,
          availableTitles: new Set(
            targets.map((id) => host.cards.definitionFor(id).title),
          ).size,
        }),
    ...(input.selectionCount !== undefined
      ? { selectionCount: input.selectionCount }
      : {}),
    options: deckSearchOrder(host.state, host.state.runner.stack).map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      const selectable = isTarget(cardId);
      return {
        id: `card_${cardId}`,
        label: definition.title,
        value: cardId,
        ...(!selectable ? { selectable: false } : {}),
      };
    }),
  });
  const searchOnly = searchOnlyChoiceProfile(host.state.pendingChoice);
  if (input.shuffleAfterwards && ((input.revealToCorp && input.installFoundCard) || searchOnly)) {
    const cursor = createChronicleFlowCursor(host.state, CHRONICLE_START_SLOTS.revealedSearchInstall);
    host.legalAction.revealedSearchInstallChronicle = {
      cursor: reportChronicleFlowCursor(host.state, cursor),
      sourceDefinitionId: input.sourceDefinitionId,
      receipt: { kind: "revealedSearchInstall", phase: "opened", ...(searchOnly ? { searchOnly: true as const, ...(searchOnly === "private" ? { searchVisibility: "private" as const,
        ...(input.gripTrashedCount === undefined ? {} : { gripTrashedCount: input.gripTrashedCount }) } : {}) } : {}) },
    };
    host.state.pendingChoice.revealedSearchInstallChronicle = cursor;
    host.state.pendingChoice.revealedSearchOrigin =
      bindRevealedSearchOrigin(host.cards.definitionFor(input.sourceCardId), host.legalAction, input,
        host.state.pendingChoice.stateVersion, host.state.pendingChoice.maxSelections);
  }
  const payload = buildSearchStackToGripPayload({
    sourceDefinitionId: input.sourceDefinitionId,
    filter: input.filter,
    revealToCorp: input.revealToCorp,
  });
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...payload,
  };
  return { publicPayload: payload };
}

export function startLookTopStackTakeMatchingActivation(
  host: HiddenZoneSearchActivationBaseHost & { legalAction?: LegalAction },
  input: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    count: number;
    allowedTypes: readonly RunnerSearchCardType[];
    costPerTaken: number;
    revealTakenToCorp: true;
    shuffleRemainder: boolean;
    maxTaken?: number;
  },
): HiddenZoneSearchActivationResult {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  const topCards = host.state.runner.stack.slice(
    0,
    Math.max(0, Math.floor(input.count)),
  );
  if (topCards.length === 0) {
    const publicPayload = {
      ...buildLookTopStackTakeMatchingPayload({
        sourceDefinitionId: input.sourceDefinitionId,
        privateLookCount: 0,
        costPerTaken: input.costPerTaken,
      }),
      takenCardCount: 0,
      stackRemainderCount: 0,
      stackRemainderPending: false,
      shufflePerformed: false,
    };
    if (host.legalAction)
      host.legalAction.payload = {
        ...host.legalAction.payload,
        ...publicPayload,
      };
    return { publicPayload };
  }
  const allowed = new Set(input.allowedTypes);
  const maxAffordable =
    input.costPerTaken <= 0
      ? topCards.length
      : Math.floor(host.state.runner.credits / input.costPerTaken);
  host.state.pendingChoice = buildLookTopStackTakeMatchingChoice({
    stateVersion: host.state.stateVersion,
    sourceCardId: input.sourceCardId,
    sourceDefinitionId: input.sourceDefinitionId,
    count: input.count,
    allowedTypes: input.allowedTypes,
    costPerTaken: input.costPerTaken,
    revealTakenToCorp: input.revealTakenToCorp,
    shuffleRemainder: input.shuffleRemainder,
    options: topCards.map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      const selectable = cardTypeMatchesSearchTypes(definition.type, allowed);
      return {
        id: `card_${cardId}`,
        label: definition.title,
        value: cardId,
        ...(!selectable ? { selectable: false } : {}),
      };
    }),
    maxSelections: Math.min(
      lookTopStackTakeMatchingTargets(host, input.count, input.allowedTypes)
        .length,
      maxAffordable,
      input.maxTaken ?? topCards.length,
    ),
  });
  const payload = buildLookTopStackTakeMatchingPayload({
    sourceDefinitionId: input.sourceDefinitionId,
    privateLookCount: topCards.length,
    costPerTaken: input.costPerTaken,
  });
  if (host.legalAction)
    host.legalAction.payload = {
      ...(host.legalAction.payload ?? {}),
      ...payload,
    };
  return { publicPayload: payload };
}

/** Pure native choice construction, shared by the actual owner and narrowly scoped option tests. */
export function buildDirectStackInstallChoiceForHost(
  host: HiddenZoneSearchActivationBaseHost,
  input: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    filter: "program";
    installCost: SearchInstallCost;
    shuffleAfterwards: true;
  },
): ChoiceRequest {
  const targets = searchStackInstallTargets(
    host,
    input.filter,
    input.installCost,
  );
  if (targets.length === 0)
    throw new Error("Im Stack liegt kein legal installierbares Programm.");
  const isTarget = searchTargetMembership(targets, host.state.runner.stack.length);
  return buildSearchStackInstallChoice({
    stateVersion: host.state.stateVersion,
    sourceCardId: input.sourceCardId,
    sourceDefinitionId: input.sourceDefinitionId,
    filter: input.filter,
    installCost: input.installCost,
    shuffleAfterwards: input.shuffleAfterwards,
    options: deckSearchOrder(host.state, host.state.runner.stack).map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      const selectable = isTarget(cardId);
      return {
        id: `card_${cardId}`,
        label: definition.title,
        value: cardId,
        ...(input.installCost === "two_reserved_credits" && selectable
          ? {
              metadata: {
                optionKind: host.install.canInstallRunnerProgramFromZone(
                  cardId,
                  "stack",
                  input.installCost,
                )
                  ? "installable_with_reserve"
                  : "not_installable_with_reserve",
              },
            }
          : {}),
        ...(!selectable ? { selectable: false } : {}),
      };
    }),
  });
}

export function startSearchStackInstallActivation(host:HiddenZoneSearchActivationHost,input:Parameters<typeof buildDirectStackInstallChoiceForHost>[1]&{
  continuation?: {origin:NonNullable<ChoiceRequest["directStackInstallOrigin"]>;cursor:NonNullable<ChoiceRequest["directStackInstallChronicle"]>;uninstalledDefinitionIds:[CardDefinitionId,CardDefinitionId];preShuffled:true};
}):HiddenZoneSearchActivationResult {
  if(host.state.pendingChoice)throw Error("Es ist bereits eine Choice offen.");
  if(input.installCost==="free")throw Error("direct_stack_install_profile_invalid");
  const carried=input.continuation;
  if(input.installCost==="two_reserved_credits" ? !carried||carried.origin.installCost!==input.installCost||carried.origin.sourceCardId!==input.sourceCardId||carried.origin.sourceDefinitionId!==input.sourceDefinitionId||carried.cursor.step!==0||carried.cursor.lastReportedStateVersion!==host.state.stateVersion||carried.preShuffled!==true||carried.uninstalledDefinitionIds.length!==2 : carried!==undefined)throw Error("direct_stack_install_transition_invalid");
  const next=buildDirectStackInstallChoiceForHost(host,input);
  {
    const binding=input.continuation ?? {origin:bindDirectStackInstall(host.state,host.legalAction,input.sourceCardId,input.sourceDefinitionId,input.installCost),cursor:startDirectStackInstallCursor(host.state)};
    next.directStackInstallOrigin=binding.origin;
    next.directStackInstallChronicle=binding.cursor;
    reportDirectStackInstall(host.state,host.legalAction,binding.origin,binding.cursor,{kind:"directStackInstall",phase:"selection",...(carried&&{uninstalledDefinitionIds:carried.uninstalledDefinitionIds,preShuffled:carried.preShuffled})});
  }
  host.state.pendingChoice=next;
  const payload = buildSearchStackInstallPayload({
    sourceDefinitionId: input.sourceDefinitionId,
    filter: input.filter,
  });
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...payload,
  };
  return { publicPayload: payload };
}

export function startStackOrTrashProgramInstallActivation(
  host: HiddenZoneSearchActivationHost,
  input: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    installCost: "free";
    shuffleStackAfterwards: true;
    returnInstalledCardToGripAtEndOfTurn: true;
  },
): HiddenZoneSearchActivationResult {
  if (
    input.installCost !== "free" ||
    input.shuffleStackAfterwards !== true ||
    input.returnInstalledCardToGripAtEndOfTurn !== true
  )
    throw new Error("Diese Programminstallation ist nicht unterstuetzt.");
  startTemporaryProgramInstallSourceActivation(host, {
    sourcePrefix: "p3_38.stack_or_trash_program_install",
    sourceCardId: input.sourceCardId,
    sourceDefinitionId: input.sourceDefinitionId,
  });
  const payload = {
    hiddenZoneBarrier: true,
    hiddenZoneAction: "p3_38_stack_or_trash_program_install_source_choice",
    sourceDefinitionId: input.sourceDefinitionId,
    temporaryReturnAtEndOfTurn: true,
  };
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...payload,
  };
  return { publicPayload: payload };
}

export function startLookTopStackShowToCorpThenInstallMatchingActivation(
  host: HiddenZoneSearchActivationHost,
  input: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    count: 5;
    allowedTypes: readonly "program"[];
    installCost: "free";
    trashSourceIfInstalled: true;
    shuffleAfterwards: true;
  },
  output?: ChronicleOutputContext,
): HiddenZoneSearchActivationResult {
  if (!output || output.originStateVersion !== host.state.stateVersion + 1)
    throw Error("revealed_stack_install_current_output_missing");
  if (
    input.count !== 5 ||
    input.installCost !== "free" ||
    input.trashSourceIfInstalled !== true ||
    input.shuffleAfterwards !== true ||
    input.allowedTypes.some((type) => type !== "program")
  )
    throw new Error("Diese Stack-Reveal-Installation ist nicht unterstuetzt.");
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  requireRun(host);
  const topCards = host.state.runner.stack.slice(0, input.count);
  if (topCards.length === 0) throw new Error("Der Stack ist leer.");
  const installableProgramIds =
    lookTopStackShowToCorpThenInstallMatchingTargets(
      host,
      input.count,
      input.allowedTypes,
      input.installCost,
    );
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "p3_38_look_top_stack_show_to_corp_then_install_matching",
    sourceDefinitionId: input.sourceDefinitionId,
    revealCount: topCards.length,
    shownCardDefinitionIds: topCards
      .map((cardId) => host.cards.definitionFor(cardId).id)
      .join(","),
    revealedCardDefinitionIds: topCards
      .map((cardId) => host.cards.definitionFor(cardId).id)
      .join(","),
    revealedProgramCount: topCards.filter(
      (cardId) => host.cards.definitionFor(cardId).type === "program",
    ).length,
    programFound: installableProgramIds.length > 0,
    choiceVisibility: "corp_review",
    shufflePerformed: false,
  };
  host.state.pendingChoice = buildRevealedStackProgramInstallCorpReviewChoice({
    stateVersion: host.state.stateVersion,
    sourceCardId: input.sourceCardId,
    sourceDefinitionId: input.sourceDefinitionId,
    topCards,
    programFound: installableProgramIds.length > 0,
    options: topCards.map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      return {
        id: `shown_${cardId}`,
        label: definition.title,
        publicLabel: definition.title,
        value: cardId,
        selectable: false,
      };
    }),
  });
  const cursor = output.reserveStart();
  host.state.pendingChoice.revealedStackInstallChronicle = cursor;
  reportRevealedStackInstall(host.state, host.legalAction, cursor, input.sourceDefinitionId, "opened");
  return { publicPayload: host.legalAction.payload as HiddenZonePayload };
}

export function startAujourdOuiTop5Activation(
  host: HiddenZoneSearchActivationHost,
  sourceCardId: CardInstanceId,
): void {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  if (!host.state.runner.rig.resources.includes(sourceCardId)) {
    throw new Error("Aujourd'Oui ist nicht mehr installiert.");
  }
  const topCards = host.state.runner.stack.slice(0, 5);
  if (topCards.length === 0) throw new Error("Der Stack ist leer.");
  const selectableProgramCount = topCards.filter(
    (cardId) => host.cards.definitionFor(cardId).type === "program",
  ).length;
  const maxSelections = Math.min(
    selectableProgramCount,
    host.state.runner.credits,
  );
  host.state.pendingChoice = {
    choiceId: `v1911_aujourdoui_top5_${host.state.stateVersion + 1}`,
    side: "runner",
    source: bindChoiceSource("v1911.aujourdoui_top5", {
      sourceCardId,
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: "Top 5 nach Programmen prüfen",
    kind: "select_cards",
    options: topCards.map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      const selectable = definition.type === "program" && maxSelections > 0;
      return {
        id: `card_${cardId}`,
        label: definition.title,
        value: cardId,
        ...(!selectable ? { selectable: false } : {}),
      };
    }),
    minSelections: 0,
    maxSelections,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
    stackSearchResolution: {
      reveal: "public",
      destination: "grip",
      shuffleAfter: true,
      publicRevealKind: "reveal",
    },
    cardSearchPresentation: {
      sourceZone: "stack",
      selectableFilter: "program",
      reveal: "public",
      destination: "grip",
      shuffleAfter: true,
      publicRevealKind: "reveal",
      showNonMatchingCards: true,
    },
  };
}

export function startHiddenStackProgramInstallActivation(
  host: HiddenZoneSearchActivationHost,
  sourceCardId: CardInstanceId,
): void {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  const hasSearchableCard = host.state.runner.stack.some((cardId) =>
    runnerStackSearchCardMatchesFilter(host, cardId, "program"),
  );
  if (!hasSearchableCard)
    throw new Error("Keine suchbare Programmkarte im Stack.");
  host.state.pendingChoice = buildPaidStackProgramInstallChoice({
    stateVersion: host.state.stateVersion,
    sourceCardId,
    options: deckSearchOrder(host.state, host.state.runner.stack).map((cardId) => {
      const definition = host.cards.definitionFor(cardId);
      const selectable = runnerStackSearchCardMatchesFilter(
        host,
        cardId,
        "program",
      );
      return {
        id: `card_${cardId}`,
        label: definition.title,
        value: cardId,
        ...(!selectable ? { selectable: false } : {}),
      };
    }),
  });
}

export function temporaryProgramInstallableProgramIds(
  host: HiddenZoneSearchActivationBaseHost,
  zone: SearchInstallSourceZone,
): CardInstanceId[] {
  const source =
    zone === "heap" ? host.state.runner.heap : host.state.runner.stack;
  return source.filter((cardId) => {
    const definition = host.cards.definitionFor(cardId);
    return (
      definition.type === "program" &&
      host.install.canInstallRunnerProgramFromZone(cardId, zone, "free")
    );
  });
}

export function temporaryProgramInstallSourceOptions(
  host: HiddenZoneSearchActivationBaseHost,
): ChoiceRequest["options"] {
  const options: ChoiceRequest["options"] = [];
  if (temporaryProgramInstallableProgramIds(host, "heap").length > 0)
    options.push({ id: "source_heap", label: "Heap", value: "heap" });
  if (temporaryProgramInstallableProgramIds(host, "stack").length > 0)
    options.push({ id: "source_stack", label: "Stack", value: "stack" });
  return options;
}

export function startTemporaryProgramInstallSourceActivation(
  host: HiddenZoneSearchActivationHost,
  input: {
    sourcePrefix: "p3_38.stack_or_trash_program_install";
    sourceCardId?: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
  },
): void {
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  const options = temporaryProgramInstallSourceOptions(host);
  if (options.length === 0)
    throw new Error(
      "Die temporaere Programminstallation findet kein legal installierbares Programm.",
    );
  host.state.pendingChoice = buildTemporaryProgramInstallSourceChoice({
    stateVersion: host.state.stateVersion,
    sourcePrefix: input.sourcePrefix,
    sourceCardId: input.sourceCardId,
    sourceDefinitionId: input.sourceDefinitionId,
    options,
  });
  host.legalAction.payload = {
    ...(host.legalAction.payload ?? {}),
    ...buildTemporaryProgramInstallSourceChoicePayload(),
  };
}

export function handleTopFiveProgramInstallActivation(
  host: HiddenZoneSearchActivationHost,
): HiddenZoneSearchActivationHandlerResult {
  if (host.legalAction.side !== "runner")
    throw new Error("Nur der Runner darf Mystery Box nutzen.");
  const run = requireRun(host);
  const sourceCardId = String(
    host.legalAction.payload?.cardId ?? "",
  ) as CardInstanceId;
  if (!host.state.runner.rig.programs.includes(sourceCardId))
    throw new Error("Die offengelegte Stack-Quelle ist nicht installiert.");
  const oncePerRunPlan = createSourceOncePerRunPostInstallPlan({
    sourceCardId,
    usedSourceIdsThisRun: run.successfulRunAbilityUsedSourceIds ?? [],
  });
  const topCards = host.state.runner.stack.slice(0, 5);
  if (topCards.length === 0) throw new Error("Der Stack ist leer.");
  const programIds = topCards.filter(
    (cardId) => host.cards.definitionFor(cardId).type === "program",
  );
  applySourceOncePerRunPostInstallPlan(oncePerRunPlan, {
    markUsedThisRun: (usedSourceIds) => {
      run.successfulRunAbilityUsedSourceIds = usedSourceIds;
    },
  });
  host.legalAction.payload = {
    ...host.legalAction.payload,
    revealCount: topCards.length,
    revealedCardDefinitionIds: topCards.map((id) => host.cards.definitionFor(id).id).join(","),
    revealedProgramCount: programIds.length,
  };
  if (programIds.length === 0) {
    host.shuffleRunnerStack([40, sourceCardId, run.runId]);
    host.legalAction.payload = {
      ...(host.legalAction.payload ?? {}),
      ...buildRevealedStackNoProgramInstallResolvedPayload(
        createRevealedStackNoProgramInstallIntent({
          sourceCardId,
          topCardIds: topCards,
          programCandidateIds: programIds,
        }),
        { randomCounterAfter: host.state.randomCounter },
      ),
    };
    return {
      handled: true,
      stateChanged: true,
      resolvedPayload: host.legalAction.payload as HiddenZonePayload,
      shufflePerformed: true,
    };
  }
  host.state.pendingChoice = buildRevealedStackProgramInstallChoice({
    stateVersion: host.state.stateVersion,
    sourceCardId,
    sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    topCards,
    options: programIds.map((cardId) => {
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
    programFound: true,
    choiceVisibility: "public",
  };
  return {
    handled: true,
    stateChanged: true,
    resolvedPayload: host.legalAction.payload as HiddenZonePayload,
  };
}

export function searchTrashToGripTargets(
  host: HiddenZoneSearchActivationBaseHost,
  filter: CardToGripSearchFilter,
): CardInstanceId[] {
  return host.state.runner.heap
    .filter((cardId) =>
      searchToGripCardMatches(
        filter,
        host.cards.definitionFor(cardId),
        host.state.cardInstances[cardId],
      ),
    )
    .sort();
}

export function searchStackToGripTargets(
  host: HiddenZoneSearchActivationBaseHost,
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

export function runnerProgramInstallFromZoneTargets(
  host: HiddenZoneSearchActivationBaseHost,
  zone: SearchInstallSourceZone,
  installCost: SearchInstallCost,
): CardInstanceId[] {
  const source =
    zone === "heap" ? host.state.runner.heap : host.state.runner.stack;
  return source.filter((cardId) =>
    host.install.canInstallRunnerProgramFromZone(cardId, zone, installCost),
  );
}

export function searchStackInstallTargets(
  host: HiddenZoneSearchActivationBaseHost,
  filter: "program",
  installCost: SearchInstallCost,
): CardInstanceId[] {
  if (filter !== "program") return [];
  if (installCost === "two_reserved_credits")
    return host.state.runner.stack.filter(
      (id) => host.cards.definitionFor(id).type === "program",
    );
  return runnerProgramInstallFromZoneTargets(host, "stack", installCost);
}

export function stackOrTrashProgramInstallTargets(
  host: HiddenZoneSearchActivationBaseHost,
  installCost: "free",
): CardInstanceId[] {
  return [
    ...runnerProgramInstallFromZoneTargets(host, "heap", installCost),
    ...runnerProgramInstallFromZoneTargets(host, "stack", installCost),
  ];
}

export function lookTopStackShowToCorpThenInstallMatchingTargets(
  host: HiddenZoneSearchActivationBaseHost,
  count: 5,
  allowedTypes: readonly "program"[],
  installCost: "free",
): CardInstanceId[] {
  if (count !== 5 || installCost !== "free") return [];
  const allowed = new Set(allowedTypes);
  return host.state.runner.stack
    .slice(0, count)
    .filter(
      (cardId) =>
        allowed.has("program") &&
        host.install.canInstallRunnerProgramFromZone(
          cardId,
          "stack",
          installCost,
        ),
    );
}

export function lookTopStackTakeMatchingTargets(
  host: HiddenZoneSearchActivationBaseHost,
  count: number,
  allowedTypes: readonly RunnerSearchCardType[],
): CardInstanceId[] {
  const allowed = new Set(allowedTypes);
  return host.state.runner.stack
    .slice(0, Math.max(0, Math.floor(count)))
    .filter((cardId) =>
      cardTypeMatchesSearchTypes(
        host.cards.definitionFor(cardId).type,
        allowed,
      ),
    );
}

function runnerStackSearchCardMatchesFilter(
  host: HiddenZoneSearchActivationBaseHost,
  cardId: CardInstanceId,
  cardTypeFilter: CardDefinition["type"] | "any",
): boolean {
  if (cardTypeFilter === "any") return true;
  return host.cards.definitionFor(cardId).type === cardTypeFilter;
}

function cardTypeMatchesSearchTypes(
  cardType: CardDefinition["type"],
  allowed: ReadonlySet<RunnerSearchCardType>,
): boolean {
  return (
    (cardType === "program" ||
      cardType === "event" ||
      cardType === "hardware" ||
      cardType === "resource") &&
    allowed.has(cardType)
  );
}

function requireRun(
  host: HiddenZoneSearchActivationHost,
): NonNullable<GameState["run"]> {
  if (!host.state.run) throw new Error("Es läuft kein Run.");
  return host.state.run;
}
