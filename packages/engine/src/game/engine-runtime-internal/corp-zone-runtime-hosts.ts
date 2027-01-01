import { sameOrder } from "../../mechanics/same-order";
import {
  CHRONICLE_START_SLOTS,
  type ChronicleFlowCursor,
  type ScopedExposureProfile,
  type ScopedExposureReceipt,
  type ScopeExposureReaction,
  sameScopedExposureOrigin, sameScopedExposureCursor, sameScopedExposureSlot, sameScopedExposureSlots, sameScopedExposureSelection,
  bindChoiceSource,
  isChoiceSourceOf,
  readChoiceBindings,
  isCardDefinitionId,
  readCompleteChoiceBindings,
  matchesHqBreachExposureOrigin,
} from "@netgrid/shared";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  CounterType,
  CorpServer,
  CorpZoneChoiceHandlerHost,
  GameState,
  LegalAction,
  PlayerAction,
  RuntimeDeps,
  ServerId,
} from "./runtime-shared";
import type { ChoiceHiddenZoneRuntimeLinks } from "./choice-hidden-zone-runtime-links";
import {
  costQuotePublicPayload,
  costQuoteToLegalActionCosts,
  quoteCorpRootRezCost,
} from "../payment";
import { rezCard as executeRezCard } from "../rez/rez-card";
import { chosenExposureProfile, scopedExposureProfile, printedCostOnPlayImplementation } from "../../ability-engine/card-implementation-runtime-shared";
import { createChronicleFlowCursor, reportExposure } from "../../mechanics/chronicle-flow-cursor";
import { isPlayedRunnerPrepSource } from "../../mechanics/played-runner-prep-source";
import { activeRunnerHeapTopPlayGrant } from "../play/runner-heap-top-play";
import { hqBreachExposureSource, unrezzedInstalledCorpCardIds } from "../access/access-breach-lifecycle";
import { moveCard } from "../state/move-card";
import { cleanupEmptyRemotes } from "../state/zone-mutation";
import type { ScopedExposureOrigin, ScopedExposureBatch, ScopedExposureSlot } from "@netgrid/shared";
import { buildLegalAction, makeActionId } from "../turn/action-builders";
import { canonicalCapabilityId, engineCardByDefinitionId } from "@netgrid/cards/engine";
import { hiddenVisibleCardId } from "../view/hidden-card-slot";
import {
  installedCorpCardServerContext,
  installedCorpExposureBindings,
} from "../mechanics/installed-corp-exposure";

export function createCorpZoneRuntimeHosts(
  deps: RuntimeDeps,
  links: ChoiceHiddenZoneRuntimeLinks,
): import("./corp-zone-runtime-port").CorpZoneRuntimePort {
  const { selectedChoiceCardIds } = links;

  function corpZoneChoiceHandlerHost(
    state: GameState,
    legalAction: LegalAction,
    playerAction?: PlayerAction,
  ): CorpZoneChoiceHandlerHost {
    return {
      state,
      legalAction,
      ...(playerAction ? { playerAction } : {}),
      cards: {
        definitionFor: (cardId) => deps.definitionFor(state, cardId),
        hasLifecycleEffect: (cardId, effectKind) =>
          deps
            .cardImplementationForDefinitionId(
              deps.definitionFor(state, cardId).id,
            )
            ?.lifecycle?.start_of_corp_turn?.some((ability) =>
              ability.effects.some((effect) => effect.kind === effectKind),
            ) === true,
        mustInstance: (cardId) =>
          deps.mustInstance(state.cardInstances, cardId),
        scoredAgendaKind: (cardId) =>
          deps.scoredAgendaImplementationForDefinition(
            deps.definitionFor(state, cardId),
          )?.kind,
        scoredAgendaCreditPerAgendaPoint: (cardId) => {
          const implementation = deps.scoredAgendaImplementationForDefinition(
            deps.definitionFor(state, cardId),
          );
          return implementation?.kind ===
            "shuffle_selected_hq_agendas_into_rd_gain_credits"
            ? implementation.creditPerAgendaPoint
            : undefined;
        },
        lifecycleCreditPerRevealedAgenda: (cardId) => {
          const abilities = deps.cardImplementationForDefinitionId(
            deps.definitionFor(state, cardId).id,
          )?.lifecycle?.start_of_corp_turn;
          const matchingEffects = (abilities ?? []).flatMap((ability) =>
            ability.effects.filter(
              (effect) => effect.kind === "show_hq_agendas_for_credits",
            ),
          );
          if (matchingEffects.length !== 1) return undefined;
          return matchingEffects[0]?.kind === "show_hq_agendas_for_credits"
            ? matchingEffects[0].creditPerAgenda
            : undefined;
        },
        scoredAgendaDrawCount: (cardId) => {
          const implementation = deps.scoredAgendaImplementationForDefinition(
            deps.definitionFor(state, cardId),
          );
          return implementation?.kind ===
            "shuffle_hq_archives_into_rd_then_draw"
            ? implementation.drawCount
            : 5;
        },
      },
      zones: {
        rezzedCorpRootCardIds: () => deps.rezzedCorpRootCardIds(state),
        shuffleCorpRnd: (cardIds, randomPurpose) =>
          deps.shuffleStateIds(state, cardIds, randomPurpose),
      },
      credits: {
        gainCorpCredits: (amount) => deps.credits(state, "corp", amount),
      },
      draw: {
        drawCorpCards: (amount) => deps.drawCorpCards(state, amount),
      },
    };
  }

  function corpAgendaPointTotal(state: GameState): number {
    const scoredPoints = state.corp.scoreArea.reduce(
      (sum, cardId) => sum + deps.agendaPointsForScoredCard(state, cardId),
      0,
    );
    return (
      scoredPoints + Math.max(0, Math.floor(state.corpBonusAgendaPoints ?? 0))
    );
  }

  function chooseCorpAgendasForPointCost(
    state: GameState,
    requiredPoints: number,
  ): CardInstanceId[] {
    let total = 0;
    const selected: CardInstanceId[] = [];
    for (const cardId of deps.corpScoredAgendaForfeitTargets(state)) {
      selected.push(cardId);
      total += deps.agendaPointsForScoredCard(state, cardId);
      if (total >= requiredPoints) return selected;
    }
    return [];
  }

  function exposedCorpCardInServer(
    state: GameState,
    serverId: Exclude<ServerId, "new_remote">,
  ): CardInstanceId | undefined {
    const server = deps.mustServer(state, serverId);
    return [...server.root, ...server.ice].find((cardId) => {
      const instance = deps.mustInstance(state.cardInstances, cardId);
      return !instance.rezzed;
    });
  }

  function exposeCorpCardInServer(
    state: GameState,
    serverId: Exclude<ServerId, "new_remote">,
    legalAction: LegalAction,
  ): void {
    const cardId = exposedCorpCardInServer(state, serverId);
    if (!cardId)
      throw new Error(
        "In diesem Server liegt keine unrezzed installierte Korp-Karte.",
      );
    const definition = deps.definitionFor(state, cardId);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      publicRevealKind: "expose",
      publicRevealDefinitionId: definition.id,
    };
  }

  function exposeInstalledCorpCardTargets(
    state: GameState,
    scope: "inside_data_fort" | "any_installed",
  ): CardInstanceId[] {
    const targets: CardInstanceId[] = [];
    for (const server of state.corp.servers) {
      const candidates =
        scope === "inside_data_fort"
          ? server.root
          : [...server.root, ...server.ice];
      for (const cardId of candidates) {
        const instance = deps.mustInstance(state.cardInstances, cardId);
        if (!instance.rezzed) targets.push(cardId);
      }
    }
    return targets;
  }

  function exposeInstalledCorpCardLabel(
    state: GameState,
    cardId: CardInstanceId,
  ): string {
    const context = installedCorpCardServerContext(state, cardId);
    if (!context) return "Installierte Korp-Karte";
    return context.area === "ice"
      ? `${context.server.label} ICE ${context.index + 1}`
      : `${context.server.label} Root ${context.index + 1}`;
  }

  function exposeInstalledCorpCardChoiceOptionId(
    state: GameState,
    cardId: CardInstanceId,
  ): string {
    return `card_${hiddenVisibleCardId(state, cardId)}`;
  }

  function startExposeInstalledCorpCardReviewChoice(
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    targetCardId: CardInstanceId,
    scope: "inside_data_fort" | "any_installed",
    chronicle: ChronicleFlowCursor | undefined,
  ): { publicPayload: Record<string, string | number | boolean> } {
    const batch = state.pendingScopedExposure;
    if (
      batch?.current === targetCardId &&
      batch.sourceCardId === sourceCardId
    ) {
      if (!batch.processed) throw Error("scoped_exposure_origin_invalid");
      batch.revealed.push(targetCardId);
      batch.processed.push("revealed");
      delete batch.current;
      state.activeSide = "runner";
      return { publicPayload: {} };
    }
    const targetDefinition = deps.definitionFor(state, targetCardId);
    const sourceDefinition = deps.CARD_DEFINITIONS_BY_ID[sourceDefinitionId];
    const context = installedCorpCardServerContext(state, targetCardId);
    if (!chronicle) throw Error("exposure_chronicle_missing");
    reportExposure(state, legalAction, chronicle, sourceDefinitionId, "revealed");
    state.pendingChoice = {
      exposureChronicle: chronicle,
      choiceId: `p3_36_expose_installed_card_review_${state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource("p3_36.expose_installed_card_review", {
        targetCardId,
        sourceCardId,
        sourceDefinitionId,
        scope,
        stateVersion: state.stateVersion + 1,
      }),
      prompt: "Karte ansehen",
      presentationKey: "review_card",
      kind: "select_option",
      options: [{ id: "done", label: "Ansehen beenden", value: "done" }],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };
    state.activeSide = "runner";
    const payload = {
      hiddenZoneBarrier: true,
      hiddenZoneAction: "expose_installed_card_review",
      publicRevealKind: "expose",
      publicRevealDefinitionId: targetDefinition.id,
      cardDefinitionId: targetDefinition.id,
      targetDefinitionId: targetDefinition.id,
      exposedCardDefinitionId: targetDefinition.id,
      exposedCardTitle: targetDefinition.title,
      sourceCardId,
      sourceDefinitionId,
      ...(sourceDefinition ? { sourceTitle: sourceDefinition.title } : {}),
      ...(context
        ? {
            exposedServerId: context.server.id,
            exposedServerLabel: context.server.label,
            exposedArea: context.area,
            exposedIndex: context.index,
            exposedPositionKey: `${context.area}:${context.index}`,
          }
        : {}),
    };
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      ...payload,
    };
    return { publicPayload: payload };
  }

  function exposePreventionOptionIds(state:GameState):CardInstanceId[] {
    return deps
      .corpInstalledCardIds(state)
      .filter((cardId) => {
        const utility = deps.corpUtilityImplementationForCard(state, cardId);
        if (utility?.kind !== "expose_prevention") return false;
        const instance = state.cardInstances[cardId];
        if (!instance || instance.controller !== "corp") return false;
        if (!instance.rezzed) {
          return (
            utility.mayRezAtWindow === true &&
            quoteCorpRootRezCost(state, cardId).canPay
          );
        }
        const cost = utility.cost.kind === "credit" ? utility.cost.amount : 0;
        return state.corp.credits >= cost;
      })
      .sort();
  }

  function exposeInstalledCorpCardForImplementation(
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    targetCardId: CardInstanceId,
    scope: "inside_data_fort" | "any_installed",
    continuedChronicle?: ChronicleFlowCursor,
  ): { publicPayload: Record<string, string | number | boolean> } {
    const scoped = state.pendingScopedExposure?.current === targetCardId &&
      state.pendingScopedExposure.sourceCardId === sourceCardId;
    const chronicle = scoped ? undefined : continuedChronicle ??
      createChronicleFlowCursor(state, CHRONICLE_START_SLOTS.expose);
    const legalTargets = new Set(exposeInstalledCorpCardTargets(state, scope));
    if (!legalTargets.has(targetCardId))
      throw new Error(
        "Diese installierte Korp-Karte kann nicht exposed werden.",
      );
    const preventionOptions=exposePreventionOptionIds(state);
    if (preventionOptions.length > 0) {
      if (chronicle) reportExposure(state, legalAction, chronicle, sourceDefinitionId, "prevention");
      state.pendingChoice = {
        ...(chronicle && { exposureChronicle: chronicle }),
        choiceId: `corp_expose_prevention_${state.stateVersion + 1}`,
        side: "corp",
        source: bindChoiceSource("corp.expose_prevention", {
          targetCardId,
          sourceCardId,
          sourceDefinitionId,
          scope,
        }),
        prompt: "Expose verhindern",
        presentationKey: "expose_prevention",
        kind: "select_option",
        options: [
          { id: "pass", label: "Expose nicht verhindern" },
          ...preventionOptions.map((cardId) => {
            const instance = state.cardInstances[cardId];
            const title = deps.definitionFor(state, cardId).title;
            return {
              id: `department_${cardId}`,
              label: instance?.rezzed
                ? `${title}: Expose verhindern`
                : `${title} rezzen`,
              publicLabel: instance?.rezzed
                ? "Expose Prevention"
                : "Expose-Fenster-Rez",
              value: cardId,
              metadata: {
                cardTitle: title,
                optionKind: instance?.rezzed ? "prevent_expose" : "rez",
              },
            };
          }),
        ],
        minSelections: 1,
        maxSelections: 1,
        stateVersion: state.stateVersion + 1,
        visibility: "public",
      };
      state.activeSide = "corp";
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenZoneBarrier: true,
        hiddenZoneAction: "expose_prevention_choice",
        sourceCardId,
        sourceDefinitionId,
      };
      return { publicPayload: legalAction.payload ?? {} };
    }
    return startExposeInstalledCorpCardReviewChoice(
      state,
      legalAction,
      sourceCardId,
      sourceDefinitionId,
      targetCardId,
      scope,
      chronicle,
    );
  }

  function installedRunnerIcebreakerIds(state: GameState): CardInstanceId[] {
    return state.runner.rig.programs
      .filter((cardId) =>
        deps.cardHasSubtype(deps.definitionFor(state, cardId), "icebreaker"),
      )
      .sort();
  }

  function addCounterToAllInstalledRunnerIcebreakers(
    state: GameState,
    counterType: CounterType,
    amount: number,
  ): {
    amount: number;
    counterType: Extract<
      CounterType,
      "militech" | "pattel" | "breaker_strength_penalty"
    >;
    countersAfter: number;
    publicPayload: Record<string, string | number | boolean>;
  } {
    if (
      counterType !== "militech" &&
      counterType !== "pattel" &&
      counterType !== "breaker_strength_penalty"
    )
      throw new Error("Dieser Icebreaker-Counter-Typ wird nicht unterstuetzt.");
    const targetIds = installedRunnerIcebreakerIds(state);
    for (const cardId of targetIds)
      deps.addCardCounter(state, cardId, counterType, amount);
    return {
      amount: targetIds.length * amount,
      counterType,
      countersAfter: targetIds.reduce(
        (sum, cardId) => sum + deps.cardCounter(state, cardId, counterType),
        0,
      ),
      publicPayload: {
        counterType,
        addedCounterAmount: targetIds.length * amount,
        targetCount: targetIds.length,
        targetCardDefinitionIds: targetIds
          .map((cardId) => deps.definitionFor(state, cardId).id)
          .join(","),
      },
    };
  }

  function shuffleCorpCardIntoRd(
    state: GameState,
    cardId: CardInstanceId,
    sourceDefinitionId: CardDefinitionId,
    reason: "lifecycle" | "access" | "operation",
  ): { publicPayload: Record<string, string | number | boolean> } {
    const instance = deps.mustInstance(state.cardInstances, cardId);
    if (instance.owner !== "corp")
      throw new Error("Nur Korp-Karten koennen in R&D gemischt werden.");
    const leavesFort = instance.zone.side === "corp" &&
      (instance.zone.zone === "serverRoot" || instance.zone.zone === "serverIce");
    moveCard(
      state,
      cardId,
      { side: "corp", zone: "rd" },
      { faceup: false, rezzed: false },
    );
    if (leavesFort) cleanupEmptyRemotes(state);
    state.corp.rd = deps.shuffleStateIds(state, state.corp.rd, [
      34,
      sourceDefinitionId,
      reason === "lifecycle" ? 0 : reason === "access" ? 1 : 2,
    ]);
    for (const rdCardId of state.corp.rd) {
      state.cardInstances[rdCardId] = {
        ...deps.mustInstance(state.cardInstances, rdCardId),
        zone: { side: "corp", zone: "rd" },
      };
    }
    return {
      publicPayload: {
        hiddenZoneBarrier: true,
        hiddenZoneAction: "shuffle_source_into_corp_rd",
        movedCardCount: 1,
        sourceDefinitionId,
      },
    };
  }

  function trashCorpInstalledCardsInScoredSourceServer(
    state: GameState,
    legalAction: LegalAction | undefined,
    _sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinitionId,
  ): { publicPayload: Record<string, string | number | boolean> } {
    const serverId =
      typeof legalAction?.payload?.scoredFromServerId === "string"
        ? legalAction.payload.scoredFromServerId
        : undefined;
    if (!serverId || serverId === "new_remote")
      throw new Error(
        "Die gescorte Agenda hat keinen gueltigen Installationsserver.",
      );
    const server = deps.mustServer(
      state,
      serverId as Exclude<ServerId, "new_remote">,
    );
    const targetIds = [...server.root, ...server.ice].sort();
    const publicDefinitionIds = targetIds
      .filter((targetId) => {
        const instance = deps.mustInstance(state.cardInstances, targetId);
        return instance.rezzed === true || instance.faceup === true;
      })
      .map((targetId) => deps.definitionFor(state, targetId).id);
    for (const targetId of targetIds) {
      deps.trashCorpInstalledCardToArchives(state, targetId, legalAction);
    }
    return {
      publicPayload: {
        hiddenZoneBarrier: true,
        hiddenZoneAction: "proteus_trash_source_server_installed_corp_cards",
        sourceDefinitionId,
        scoredFromServerId: server.id,
        trashedInstalledCount: targetIds.length,
        publicTrashedCardDefinitionIds: publicDefinitionIds.join(","),
      },
    };
  }

  function resolveRunnerIcebreakerCounterEvent(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    if (!deps.runnerStoleAgendaSubtypeThisTurn(state, "research"))
      throw new Error(
        "Deal with Militech benoetigt eine befreite Research-Agenda in diesem Zug.",
      );
    const result = addCounterToAllInstalledRunnerIcebreakers(
      state,
      "militech",
      1,
    );
    const sourceCardId = String(legalAction.payload?.cardId ?? "");
    if (!state.runner.grip.includes(sourceCardId))
      throw new Error("Die Militech-Quelle ist nicht mehr auf der Hand.");
    const sourceDefinitionId = deps.definitionFor(state, sourceCardId).id;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      sourceDefinitionId,
      ...result.publicPayload,
    };
  }

  function multiExposeInstalledCorpCardTargets(
    state: GameState,
  ): CardInstanceId[] {
    return exposeInstalledCorpCardTargets(state, "any_installed");
  }

  function multiExposeInstalledCorpCardOptionLabel(
    state: GameState,
    cardId: CardInstanceId,
  ): string {
    return exposeInstalledCorpCardLabel(state, cardId);
  }

  function exposeInstalledCorpCardsChoiceOptions(
    state: GameState,
    scope: "inside_data_fort" | "any_installed" = "any_installed",
  ) {
    return exposeInstalledCorpCardTargets(state, scope).map((cardId) => ({
      id: exposeInstalledCorpCardChoiceOptionId(state, cardId),
      label: exposeInstalledCorpCardLabel(state, cardId),
      value: cardId,
    }));
  }

  function installedCorpCardIdsInFort(
    state: GameState,
    serverId: string,
  ): CardInstanceId[] {
    const server = state.corp.servers.find(
      (candidate) => candidate.id === serverId,
    );
    if (!server) return [];
    return [...server.root, ...server.ice].filter((cardId) =>
      exposeInstalledCorpCardTargets(state, "any_installed").includes(cardId),
    );
  }

  function dataFortExposeChoiceOptions(state: GameState, serverId: string) {
    return installedCorpCardIdsInFort(state, serverId).map((cardId) => ({
      id: exposeInstalledCorpCardChoiceOptionId(state, cardId),
      label: exposeInstalledCorpCardLabel(state, cardId),
      value: cardId,
    }));
  }

  function dataFortSelectionOptions(state: GameState) {
    return [
      { id: "fort_none", label: "Keine Karten exposen", value: "none" },
      ...state.corp.servers
        .filter(
          (server) => installedCorpCardIdsInFort(state, server.id).length > 0,
        )
        .sort((left, right) => left.id.localeCompare(right.id))
        .map((server) => ({
          id: `fort_${server.id}`,
          label: server.label,
          value: server.id,
        })),
    ];
  }

  function startMultiExposeInstalledCorpCardsChoice(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    if (state.pendingChoice)
      throw new Error("Es ist bereits eine Choice offen.");
    const options = multiExposeInstalledCorpCardTargets(state).map(
      (cardId) => ({
        id: exposeInstalledCorpCardChoiceOptionId(state, cardId),
        label: multiExposeInstalledCorpCardOptionLabel(state, cardId),
        value: cardId,
      }),
    );
    if (options.length === 0)
      throw new Error(
        "Die Multi-Expose-Choice findet keine installierte verdeckte Korp-Karte.",
      );
    state.pendingChoice = {
      choiceId: `card_implementation_multi_expose_installed_corp_cards_${state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource(
        "card_implementation.multi_expose_installed_corp_cards",
        { stateVersion: state.stateVersion + 1 },
      ),
      prompt: "Bis zu drei installierte Korp-Karten exposen",
      kind: "select_cards",
      options,
      minSelections: 0,
      maxSelections: Math.min(3, options.length),
      stateVersion: state.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: "multi_expose_installed_corp_cards_choice",
      choiceVisibility: "runner_private",
    };
  }

  type BoundScopeBatch = ScopedExposureBatch & Required<Pick<ScopedExposureBatch,
    "origin"|"chronicle"|"stage"|"candidates"|"forts"|"selected"|"processed">>;

  function scopeSlots(state:GameState,profile:ScopedExposureProfile):ScopedExposureSlot[] {
    return state.corp.servers.flatMap(server=>[...server.ice,...(profile==="one_card_each_of_distinct_forts"?server.root:[])].flatMap(cardId=>{
      const slot=installedCorpCardServerContext(state,cardId),card=state.cardInstances[cardId];
      if (!slot || !card || (profile==="one_card_each_of_distinct_forts" && (card.rezzed||card.faceup||card.publiclyKnownInstallation))) return [];
      return [{cardId,serverId:server.id,area:slot.area,index:slot.index}];
    }));
  }
  function isScopeSource(state:GameState,sourceId:CardInstanceId|undefined):boolean{
    return !!sourceId && !!state.cardInstances[sourceId] && !!scopedExposureProfile(printedCostOnPlayImplementation(deps.definitionFor(state,sourceId)));
  }
  function scopeActionIdMatches(origin:ScopedExposureOrigin,state:GameState):boolean {
    const ability=engineCardByDefinitionId(origin.sourceDefinitionId)?.engine.abilities?.find(candidate=>candidate.kind==="on_play");
    if (!ability || scopedExposureProfile(printedCostOnPlayImplementation(deps.definitionFor(state,origin.sourceCardId)))?.scope!==origin.profile) return false;
    return origin.actionId===makeActionId("play_event","runner",{cardId:origin.sourceCardId,
      cardImplementationCapabilityBindingKind:"card_spec_capability_key",cardImplementationAbilityId:canonicalCapabilityId(origin.sourceDefinitionId,ability.capabilityKey)},origin.sourceCardId);
  }
  function scopePlayedSourceMatches(state:GameState,origin:ScopedExposureOrigin):boolean {
    const card=state.cardInstances[origin.sourceCardId];
    if (!card || card.definitionId!==origin.sourceDefinitionId || card.owner!=="runner" || card.controller!=="runner" ||
        !card.faceup || !isPlayedRunnerPrepSource(state,origin.sourceCardId)) return false;
    if (origin.heapPlayGrantSourceId===undefined && origin.heapPlayGrantDefinitionId===undefined)
      return card.zone.side==="runner" && card.zone.zone==="heap";
    const grant=activeRunnerHeapTopPlayGrant(state);
    return card.zone.side==="special" && card.zone.zone==="removed_from_game" && card.zone.visibility==="public" &&
      card.playedFromHeapTurnSerial===origin.turnSerial && !!grant && grant.instanceId===origin.heapPlayGrantSourceId &&
      grant.definitionId===origin.heapPlayGrantDefinitionId;
  }
  function scopePlayGrant(action:LegalAction,sourceDefinitionId:CardDefinitionId):Pick<ScopedExposureOrigin,"heapPlayGrantSourceId"|"heapPlayGrantDefinitionId"> {
    const p=action.payload,source=p?.runnerHeapTopPlayGrantSourceId,definition=p?.runnerHeapTopPlayGrantDefinitionId;
    if (source===undefined && definition===undefined && p?.runnerHeapTopPrepRemoved!==true) return {};
    // The regular executePlayEventAction owner already revalidated the real
    // offered top-of-Heap grant before payment and set these removal facts.
    if (typeof source!=="string" || !source || !isCardDefinitionId(definition) || p?.runnerHeapTopPrepRemoved!==true ||
        p.sourceRemoved!==true || p.removedCardDefinitionId!==sourceDefinitionId || p.specialZone!=="removed_from_game" || p.specialZoneVisibility!=="public")
      throw Error("scoped_exposure_heap_play_grant_invalid");
    return {heapPlayGrantSourceId:source,heapPlayGrantDefinitionId:definition};
  }
  function requireScopeBatch(state:GameState):BoundScopeBatch {
    const batch=state.pendingScopedExposure,origin=batch?.origin,cursor=batch?.chronicle;
    if (!batch || !origin || !cursor || !batch.stage || !Array.isArray(batch.candidates) || !Array.isArray(batch.forts) || !Array.isArray(batch.selected) || !Array.isArray(batch.processed) || !Array.isArray(batch.remaining) || !Array.isArray(batch.revealed) ||
        !sameScopedExposureOrigin(origin,origin) || !sameScopedExposureCursor(cursor,cursor) || state.turnSerial!==origin.turnSerial || origin.sourceCardId!==batch.sourceCardId || origin.sourceDefinitionId!==batch.sourceDefinitionId ||
        !scopePlayedSourceMatches(state,origin) ||
        scopedExposureProfile(printedCostOnPlayImplementation(deps.definitionFor(state,batch.sourceCardId)))?.scope!==origin.profile ||
        (origin.profile==="one_card_each_of_distinct_forts" && !state.runnerTurnRunHistory?.current?.includes("archives")) ||
        !scopeActionIdMatches(origin,state) || !Number.isSafeInteger(origin.paidCredits) || origin.paidCredits<0 ||
        cursor.startId!==CHRONICLE_START_SLOTS.expose || cursor.originStateVersion!==origin.originStateVersion ||
        cursor.lastReportedStateVersion!==state.stateVersion || cursor.originStateVersion+cursor.step!==state.stateVersion)
      throw Error("scoped_exposure_origin_invalid");
    const chosen=batch.selected;
    const processed=batch.processed;
    if (!sameScopedExposureSlots(batch.candidates,batch.candidates) || !sameScopedExposureSlots(chosen,chosen) || !sameScopedExposureSlots(batch.remaining,batch.remaining))
      throw Error("scoped_exposure_target_slot_changed");
    if (new Set(chosen.map(t=>t.cardId)).size!==chosen.length || chosen.some(t=>!batch.candidates!.some(c=>sameScopedExposureSlot(c,t))) ||
        (origin.profile==="all_ice_single_fort" ? (batch.stage==="selection" ? batch.selectedFortId!==undefined :
          !batch.selectedFortId || !batch.forts.includes(batch.selectedFortId) || !sameScopedExposureSlots(chosen,batch.candidates.filter(t=>t.serverId===batch.selectedFortId))) ||
          chosen.some(t=>t.area!=="ice" || t.serverId!==chosen[0]?.serverId) :
          batch.selectedFortId!==undefined || chosen.length>5 || new Set(chosen.map(t=>t.serverId)).size!==chosen.length) ||
        chosen.some(t=>{const current=installedCorpCardServerContext(state,t.cardId);return !current||current.server.id!==t.serverId||current.area!==t.area||current.index!==t.index;}) ||
        processed.length>chosen.length || processed.some(outcome=>outcome!=="revealed" && outcome!=="prevented" && outcome!=="known") ||
        !sameScopedExposureSlots(batch.remaining,chosen.slice(processed.length+(batch.current?1:0))) ||
        (batch.current!==undefined && chosen[processed.length]?.cardId!==batch.current) ||
        !sameOrder(batch.revealed, chosen.slice(0,processed.length).filter((_,i)=>processed[i]==="revealed").map(t=>t.cardId)))
      throw Error("scoped_exposure_target_slot_changed");
    return batch as BoundScopeBatch;
  }
  function scopeChoice(state:GameState,action:LegalAction,input:PlayerAction,stage:BoundScopeBatch["stage"]):BoundScopeBatch {
    const batch=requireScopeBatch(state),choice=state.pendingChoice;
    const side=stage==="prevention"?"corp":"runner";
    const expectedId=stage==="selection" ? (batch.origin.profile==="all_ice_single_fort"?"scoped_exposure_choose_ice_fort_":"scoped_exposure_choose_one_per_fort_") :
      stage==="prevention"?"corp_expose_prevention_":"scoped_exposure_review_";
    if (!choice || batch.stage!==stage || choice.choiceId!==`${expectedId}${state.stateVersion}` || choice.side!==side || state.activeSide!==side ||
        choice.stateVersion!==state.stateVersion || action.side!==side || action.type!=="resolve_choice" || action.expiresAtStateVersion!==state.stateVersion ||
        input.selectedChoices?.choiceId!==choice.choiceId || action.choiceRequirements?.[0]?.choiceId!==choice.choiceId ||
        !sameScopedExposureOrigin(batch.origin,choice.scopedExposureOrigin) || !sameScopedExposureCursor(batch.chronicle,choice.exposureChronicle) ||
        !sameScopedExposureSelection(batch.selected,batch.selectedFortId,choice.scopedExposureSelection))
      throw Error("scoped_exposure_choice_origin_invalid");
    if (stage==="selection" && (batch.selected.length || batch.current || batch.processed.length || batch.chronicle.step!==0 ||
        choice.sourceCardInstanceId!==batch.sourceCardId || choice.sourceCardDefinitionId!==batch.sourceDefinitionId ||
        JSON.stringify(batch.forts)!==JSON.stringify(state.corp.servers.map(s=>s.id))))
      throw Error("scoped_exposure_selection_origin_invalid");
    if (stage==="selection" && !sameScopedExposureSlots(batch.candidates,scopeSlots(state,batch.origin.profile))) throw Error("scoped_exposure_target_slot_changed");
    if (stage==="prevention") {
      const binding=readCompleteChoiceBindings(choice.source,"corp.expose_prevention");
      if (!binding || !batch.current || binding.targetCardId!==batch.current || binding.sourceCardId!==batch.sourceCardId ||
          binding.sourceDefinitionId!==batch.sourceDefinitionId || binding.scope!=="any_installed" || choice.kind!=="select_option" ||
          choice.visibility!=="public" || choice.minSelections!==1 || choice.maxSelections!==1 ||
          choice.options[0]?.id!=="pass" || choice.options[0]?.value!==undefined ||
          choice.options.length!==exposePreventionOptionIds(state).length+1 ||
          exposePreventionOptionIds(state).some((id,i)=>choice.options[i+1]?.id!==`department_${id}` || choice.options[i+1]?.value!==id ||
            choice.options[i+1]?.metadata?.optionKind!==(state.cardInstances[id]?.rezzed?"prevent_expose":"rez")))
        throw Error("scoped_exposure_prevention_binding_invalid");
    }
    if (stage==="review") {
      const binding=readCompleteChoiceBindings(choice.source,"p3_36.expose_installed_cards_review");
      if (!binding || binding.sourceCardId!==batch.sourceCardId || binding.sourceDefinitionId!==batch.sourceDefinitionId ||
          binding.stateVersion!==state.stateVersion || !batch.revealed.length || batch.current || batch.remaining.length ||
          !sameOrder(binding.targetCardIds, batch.revealed) || choice.kind!=="select_option" ||
          choice.visibility!=="hidden_info_barrier" || choice.minSelections!==1 || choice.maxSelections!==1 || choice.options.length!==1 ||
          choice.options[0]?.id!=="done" || choice.options[0]?.value!=="done")
        throw Error("scoped_exposure_review_binding_invalid");
    }
    return batch;
  }
  function reportScope(state:GameState,action:LegalAction,batch:BoundScopeBatch,receipt:ScopedExposureReceipt,reactionSourceId?:CardInstanceId) {
    reportExposure(state,action,batch.chronicle,batch.sourceDefinitionId,receipt.phase,undefined,undefined,receipt);
    if (reactionSourceId!==undefined) action.exposureChronicle!.scopeReactionSourceId=reactionSourceId;
    if (state.pendingChoice) {
      state.pendingChoice.scopedExposureOrigin={...batch.origin};
      state.pendingChoice.scopedExposureSelection={slots:batch.selected.map(t=>({...t})),...(batch.selectedFortId&&{fortId:batch.selectedFortId})};
      state.pendingChoice.exposureChronicle={...batch.chronicle};
    }
  }
  function advanceScopedExposure(state:GameState,action:LegalAction,batch:BoundScopeBatch,reaction?:ScopeExposureReaction,reactionSourceId?:CardInstanceId):void {
    if (state.pendingChoice || batch.current) throw Error("scoped_exposure_advance_invalid");
    while (batch.remaining.length) {
      const target=batch.remaining[0]!;
      const context=installedCorpCardServerContext(state,target.cardId);
      if (!context || context.server.id!==target.serverId || context.area!==target.area || context.index!==target.index)
        throw Error("scoped_exposure_slot_changed");
      batch.remaining.shift();
      const instance=state.cardInstances[target.cardId]!;
      if (instance.rezzed || instance.faceup || instance.publiclyKnownInstallation) {batch.processed.push("known");continue;}
      batch.current=target.cardId;
      exposeInstalledCorpCardForImplementation(state,action,batch.sourceCardId,batch.sourceDefinitionId,target.cardId,"any_installed");
      if (state.pendingChoice) {
        batch.stage="prevention";
        reportScope(state,action,batch,{kind:"exposure",phase:"scopePrevention",scope:batch.origin.profile,...(reaction&&{reaction})},reactionSourceId);
        return;
      }
    }
    const {revealed,sourceCardId,sourceDefinitionId}=batch;
    state.activeSide="runner";
    const targets=revealed.map(cardId=>{
      const slot=batch.selected.find(t=>t.cardId===cardId)!;
      return {definitionId:deps.definitionFor(state,cardId).id,serverId:slot.serverId as Exclude<ServerId,"new_remote">,area:slot.area,index:slot.index};
    });
    if (revealed.length) {
      batch.stage="review";
      state.pendingChoice={choiceId:`scoped_exposure_review_${state.stateVersion+1}`,side:"runner",
        source:bindChoiceSource("p3_36.expose_installed_cards_review",{targetCardIds:revealed,sourceCardId,sourceDefinitionId,stateVersion:state.stateVersion+1}),
        prompt:"Exponierte ICE ansehen",presentationKey:"review_card",kind:"select_option",
        options:[{id:"done",value:"done",label:"Ansehen beenden"}],minSelections:1,maxSelections:1,stateVersion:state.stateVersion+1,visibility:"hidden_info_barrier"};
    }
    action.payload={...action.payload,hiddenZoneBarrier:true,hiddenZoneAction:"scoped_fort_exposure",publicRevealKind:"expose",sourceDefinitionId,sourceCardId,
      scopedFortExposureResolved:true,revealedCount:revealed.length,...(revealed.length?{publicRevealDefinitionIds:targets.map(t=>t.definitionId).join(","),...installedCorpExposureBindings(state,revealed)}:{})};
    reportScope(state,action,batch,revealed.length?{kind:"exposure",phase:"scopeReview",scope:batch.origin.profile,targets,...(reaction&&{reaction})}:
      {kind:"exposure",phase:"scopeResolved",scope:batch.origin.profile,targets:[],...(reaction&&{reaction})},reactionSourceId);
    if (!revealed.length) delete state.pendingScopedExposure;
  }

  function openScopedExposure(state:GameState,action:LegalAction,sourceCardId:CardInstanceId,sourceDefinitionId:CardDefinitionId,profile:ScopedExposureProfile,min:number,max:number):BoundScopeBatch {
    const effect=scopedExposureProfile(printedCostOnPlayImplementation(deps.definitionFor(state,sourceCardId)));
    const paid=action.payload?.exposurePlayPaidCredits;
    if (state.pendingScopedExposure || effect?.scope!==profile || effect.min!==min || effect.max!==max ||
        state.cardInstances[sourceCardId]?.owner!=="runner" ||
        deps.definitionFor(state,sourceCardId).id!==sourceDefinitionId || action.type!=="play_event" || action.side!=="runner" ||
        action.source!==sourceCardId || action.payload?.cardId!==sourceCardId || action.expiresAtStateVersion!==state.stateVersion ||
        !Number.isSafeInteger(state.turnSerial) || typeof paid!=="number" || !Number.isSafeInteger(paid) || paid<0)
      throw Error("scoped_exposure_opening_invalid");
    const chronicle=createChronicleFlowCursor(state,CHRONICLE_START_SLOTS.expose);
    const origin:ScopedExposureOrigin={profile,sourceCardId,sourceDefinitionId,turnSerial:state.turnSerial!,actionId:action.actionId,originStateVersion:chronicle.originStateVersion,paidCredits:paid,...scopePlayGrant(action,sourceDefinitionId)};
    if (!sameScopedExposureOrigin(origin,origin) || !scopePlayedSourceMatches(state,origin)) throw Error("scoped_exposure_opening_invalid");
    const batch:BoundScopeBatch={sourceCardId,sourceDefinitionId,origin,
      chronicle,stage:"selection",candidates:scopeSlots(state,profile),forts:state.corp.servers.map(s=>s.id),selected:[],processed:[],remaining:[],revealed:[]};
    if (!scopeActionIdMatches(batch.origin,state)) throw Error("scoped_exposure_action_origin_invalid");
    state.pendingScopedExposure=batch;
    return batch;
  }

  function startExposeInstalledCorpCardsChoice(
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    min: number,
    max: number,
    scope?:
      | "any_installed"
      | "inside_data_fort"
      | "single_data_fort"
      | "all_ice_single_fort"
      | "one_card_each_of_distinct_forts",
  ): { publicPayload: Record<string, string | number | boolean> } {
    if (state.pendingChoice)
      throw new Error("Es ist bereits eine Choice offen.");
    if (scope === "one_card_each_of_distinct_forts") {
      if (
        min !== 0 ||
        max !== 5 ||
        !state.runnerTurnRunHistory?.current?.includes("archives") ||
        !Number.isSafeInteger(state.turnSerial)
      )
        throw Error("scoped_exposure_distinct_forts_prerequisite_invalid");
      const batch=openScopedExposure(state,legalAction,sourceCardId,sourceDefinitionId,scope,min,max);
      const targets=batch.candidates.map(slot=>({...slot,optionId:exposeInstalledCorpCardChoiceOptionId(state,slot.cardId)}));
      if (targets.length)
        state.pendingChoice = {
          choiceId: `scoped_exposure_choose_one_per_fort_${state.stateVersion + 1}`,
          source: "scoped_exposure.choose_one_per_fort",
          sourceCardInstanceId: sourceCardId,
          sourceCardDefinitionId: sourceDefinitionId,
          scopedExposureTargets: { turnSerial: state.turnSerial!, targets },
          side: "runner",
          kind: "select_cards",
          prompt: "Bis zu fünf Karten wählen: höchstens eine je Fort",
          options: targets.map((slot) => ({
            id: slot.optionId,
            value: slot.optionId,
            label: exposeInstalledCorpCardLabel(state, slot.cardId),
            metadata: { targetServerId: slot.serverId, optionKind: slot.area },
          })),
          minSelections: 0,
          maxSelections: Math.min(
            5,
            new Set(targets.map((slot) => slot.serverId)).size,
          ),
          visibility: "private_to_side",
          stateVersion: state.stateVersion + 1,
        };
      const payload = {
        hiddenZoneBarrier: true,
        hiddenZoneAction: "scoped_exposure_choose_distinct_forts",
        sourceCardId,
        sourceDefinitionId,
        ...(targets.length
          ? {}
          : { scopedFortExposureResolved: true, revealedCount: 0 }),
      };
      legalAction.payload = { ...legalAction.payload, ...payload };
      reportScope(state,legalAction,batch,targets.length?{kind:"exposure",phase:"scopeSelection",scope,paidCredits:batch.origin.paidCredits}:
        {kind:"exposure",phase:"scopeResolved",scope,targets:[],paidCredits:batch.origin.paidCredits});
      if (!targets.length) delete state.pendingScopedExposure;
      return { publicPayload: payload };
    }
    if (scope === "all_ice_single_fort") {
      const batch=openScopedExposure(state,legalAction,sourceCardId,sourceDefinitionId,scope,min,max);
      state.pendingChoice = {
        choiceId: `scoped_exposure_choose_ice_fort_${state.stateVersion + 1}`,
        source: "scoped_exposure.choose_ice_fort",
        sourceCardInstanceId: sourceCardId,
        sourceCardDefinitionId: sourceDefinitionId,
        side: "runner",
        kind: "select_option",
        prompt: "Ein Fort wählen und alle seine ICE exponieren",
        presentationKey: "expose_fort",
        options: state.corp.servers.map((server) => ({
          id: `fort_${server.id}`,
          value: server.id,
          label: server.label,
          metadata: { amount: server.ice.length, targetServerId: server.id },
        })),
        minSelections: 1,
        maxSelections: 1,
        stateVersion: state.stateVersion + 1,
        visibility: "private_to_side",
      };
      const payload={hiddenZoneBarrier:true,hiddenZoneAction:"scoped_exposure_choose_fort",sourceCardId,sourceDefinitionId};
      legalAction.payload={...legalAction.payload,...payload};
      reportScope(state,legalAction,batch,{kind:"exposure",phase:"scopeSelection",scope,paidCredits:batch.origin.paidCredits});
      return {publicPayload:payload};
    }
    if (scope === "single_data_fort") {
      const profile = chosenExposureProfile(printedCostOnPlayImplementation(deps.definitionFor(state, sourceCardId)));
      if (!profile || profile.scope !== scope || profile.min !== min || profile.max !== max ||
          deps.definitionFor(state, sourceCardId).id !== sourceDefinitionId ||
          legalAction.type !== "play_event" || legalAction.side !== "runner" ||
          legalAction.payload?.cardId !== sourceCardId)
        throw Error("chosen_exposure_opening_invalid");
      const chronicle = createChronicleFlowCursor(state, CHRONICLE_START_SLOTS.expose);
      const options = dataFortSelectionOptions(state);
      if (options.length <= 1)
        throw new Error("Es gibt keine installierte verdeckte Korp-Karte.");
      reportExposure(state, legalAction, chronicle, sourceDefinitionId, "fortSelection");
      state.pendingChoice = {
        exposureChronicle: chronicle,
        sourceCardInstanceId: sourceCardId,
        sourceCardDefinitionId: sourceDefinitionId,
        choiceId: `p3_36_expose_installed_cards_fort_select_${state.stateVersion + 1}`,
        side: "runner",
        source: bindChoiceSource("p3_36.expose_installed_cards_fort_select", {
          sourceCardId,
          sourceDefinitionId,
          min,
          max,
          stateVersion: state.stateVersion + 1,
        }),
        prompt: "Ein Data Fort zum Exposen wählen",
        presentationKey: "expose_fort",
        kind: "select_option",
        options,
        minSelections: 1,
        maxSelections: 1,
        stateVersion: state.stateVersion + 1,
        visibility: "hidden_info_barrier",
      };
      const payload = {
        hiddenZoneBarrier: true,
        hiddenZoneAction: "expose_installed_cards_fort_select",
        choiceVisibility: "runner_private",
        sourceDefinitionId,
      };
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        ...payload,
      };
      return { publicPayload: payload };
    }
    const targetScope =
      scope === "inside_data_fort" ? "inside_data_fort" : "any_installed";
    const options = exposeInstalledCorpCardsChoiceOptions(state, targetScope);
    if (options.length === 0)
      throw new Error("Es gibt keine installierte verdeckte Korp-Karte.");
    if (min === 1 && max === 1) {
      state.pendingChoice = {
        choiceId: `p3_36_expose_installed_card_${state.stateVersion + 1}`,
        side: "runner",
        source: bindChoiceSource("p3_36.expose_installed_card", {
          sourceCardId,
          sourceDefinitionId,
          scope: targetScope,
          stateVersion: state.stateVersion + 1,
        }),
        prompt: "Installierte Korp-Karte exposen",
        kind: "select_cards",
        options,
        minSelections: 1,
        maxSelections: 1,
        stateVersion: state.stateVersion + 1,
        visibility: "hidden_info_barrier",
      };
      const payload = {
        hiddenZoneBarrier: true,
        hiddenZoneAction: "expose_installed_card_choice",
        choiceVisibility: "runner_private",
        sourceDefinitionId,
      };
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        ...payload,
      };
      return { publicPayload: payload };
    }
    const candidate = targetScope === "any_installed" ? chosenExposureProfile(printedCostOnPlayImplementation(deps.definitionFor(state, sourceCardId))) : undefined;
    const profile = candidate?.scope !== "single_data_fort" ? candidate : undefined;
    const chronicle = profile ? createChronicleFlowCursor(state, CHRONICLE_START_SLOTS.expose) : undefined;
    if (profile) {
      if (profile.min !== min || profile.max !== max ||
          deps.definitionFor(state, sourceCardId).id !== sourceDefinitionId ||
          legalAction.type !== "play_event" || legalAction.side !== "runner" ||
          legalAction.payload?.cardId !== sourceCardId)
        throw Error("chosen_exposure_opening_invalid");
      reportExposure(state, legalAction, chronicle!, sourceDefinitionId, "selection");
    }
    state.pendingChoice = {
      ...(chronicle && { exposureChronicle: chronicle }),
      choiceId: `p3_36_expose_installed_cards_${state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource("p3_36.expose_installed_cards", {
        sourceCardId,
        sourceDefinitionId,
        stateVersion: state.stateVersion + 1,
      }),
      prompt: "Bis zu drei installierte Korp-Karten exposen",
      kind: "select_cards",
      options,
      minSelections: Math.min(min, options.length),
      maxSelections: Math.min(max, options.length),
      stateVersion: state.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };
    const payload = {
      hiddenZoneBarrier: true,
      hiddenZoneAction: "multi_expose_installed_corp_cards_choice",
      choiceVisibility: "runner_private",
      sourceDefinitionId,
    };
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      ...payload,
    };
    return { publicPayload: payload };
  }

  function resolveMultiExposeInstalledCorpCardsChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    if (
      !choice ||
      !isChoiceSourceOf(
        choice.source,
        "card_implementation.multi_expose_installed_corp_cards",
      )
    )
      throw new Error("Es ist keine Multi-Expose-Choice offen.");
    const selectedIds = selectedChoiceCardIds(choice, playerAction);
    const legalTargets = new Set(multiExposeInstalledCorpCardTargets(state));
    for (const cardId of selectedIds) {
      if (!legalTargets.has(cardId))
        throw new Error(
          "Diese Multi-Expose-Choice darf dieses Ziel nicht exposen.",
        );
    }
    const labels = selectedIds.map((cardId: CardInstanceId) =>
      multiExposeInstalledCorpCardOptionLabel(state, cardId),
    );
    const definitionIds = selectedIds.map(
      (cardId: CardInstanceId) => deps.definitionFor(state, cardId).id,
    );
    delete state.pendingChoice;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: "multi_expose_installed_corp_cards",
      publicRevealKind: "expose",
      revealedCount: selectedIds.length,
      publicRevealDefinitionIds: definitionIds.join(","),
      ...installedCorpExposureBindings(state, selectedIds),
      exposedServerLabels: labels.join(","),
    };
  }

  function resolveExposeInstalledCorpCardsChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    if (choice?.source === "scoped_exposure.choose_one_per_fort") {
      const batch=scopeChoice(state,legalAction,playerAction,"selection");
      const ids=deps.selectedChoiceIds(playerAction.selectedChoices),receipt=choice.scopedExposureTargets;
      const expected=batch.candidates.map(slot=>({...slot,optionId:exposeInstalledCorpCardChoiceOptionId(state,slot.cardId)}));
      if (batch.origin.profile!=="one_card_each_of_distinct_forts" || !receipt || receipt.turnSerial!==batch.origin.turnSerial ||
          !sameScopedExposureSlots(receipt.targets.map(({optionId:_id,...slot})=>slot),expected.map(({optionId:_id,...slot})=>slot)) || receipt.targets.some((t,i)=>t.optionId!==expected[i]?.optionId) ||
          choice.kind!=="select_cards" || choice.visibility!=="private_to_side" || choice.minSelections!==0 ||
          choice.maxSelections!==Math.min(5,new Set(expected.map(t=>t.serverId)).size) || choice.options.length!==expected.length ||
          choice.options.some((o,i)=>o.id!==expected[i]?.optionId || o.value!==o.id || o.metadata?.targetServerId!==expected[i]?.serverId || o.metadata?.optionKind!==expected[i]?.area) ||
          ids.length>choice.maxSelections || ids.length!==new Set(ids).size || ids.some(id=>!expected.some(t=>t.optionId===id)))
        throw Error("scoped_exposure_distinct_forts_selection_invalid");
      const remaining=ids.map(id=>{const {optionId:_optionId,...slot}=expected.find(t=>t.optionId===id)!;return slot;});
      if (new Set(remaining.map(t=>t.serverId)).size!==remaining.length) throw Error("scoped_exposure_distinct_forts_requires_one_per_fort");
      delete state.pendingChoice;
      batch.selected=remaining.map(t=>({...t}));batch.remaining=remaining.map(t=>({...t}));
      advanceScopedExposure(state,legalAction,batch);
      return;
    }
    if (choice?.source === "scoped_exposure.choose_ice_fort") {
      const batch=scopeChoice(state,legalAction,playerAction,"selection");
      const [picked,...rest]=deps.selectedChoiceIds(playerAction.selectedChoices);
      const option=choice.options.find(o=>o.id===picked);
      const server=state.corp.servers.find(s=>s.id===option?.metadata?.targetServerId && option?.value===s.id);
      if (batch.origin.profile!=="all_ice_single_fort" || !server || rest.length || choice.kind!=="select_option" ||
          choice.visibility!=="private_to_side" || choice.minSelections!==1 || choice.maxSelections!==1 || choice.options.length!==batch.forts.length ||
          choice.options.some((o,i)=>o.id!==`fort_${batch.forts[i]}` || o.value!==batch.forts[i] || o.metadata?.targetServerId!==batch.forts[i] ||
            o.metadata?.amount!==batch.candidates.filter(t=>t.serverId===batch.forts[i]).length))
        throw Error("scoped_exposure_fort_choice_invalid");
      const remaining=batch.candidates.filter(t=>t.serverId===server.id);
      delete state.pendingChoice;batch.selectedFortId=server.id;batch.selected=remaining.map(t=>({...t}));batch.remaining=remaining.map(t=>({...t}));
      advanceScopedExposure(state,legalAction,batch);
      return;
    }
    if (choice?.choiceId.startsWith("scoped_exposure_review_") || choice?.scopedExposureOrigin || choice?.scopedExposureSelection || state.pendingScopedExposure ||
        (choice && isChoiceSourceOf(choice.source,"p3_36.expose_installed_cards_review") && isScopeSource(state,readChoiceBindings(choice.source,"p3_36.expose_installed_cards_review")?.sourceCardId))) {
      const batch=scopeChoice(state,legalAction,playerAction,"review");
      const selected=deps.selectedChoiceIds(playerAction.selectedChoices);
      if (selected.length!==1 || selected[0]!=="done") throw Error("scoped_exposure_review_selection_invalid");
      delete state.pendingChoice;state.activeSide="runner";
      legalAction.payload={...legalAction.payload,hiddenZoneBarrier:true,hiddenZoneAction:"schematics_search_engine_expose_installed_cards_finish",effectSide:"runner",sourceCardId:batch.sourceCardId,sourceDefinitionId:batch.sourceDefinitionId};
      reportScope(state,legalAction,batch,{kind:"exposure",phase:"scopeClosed",scope:batch.origin.profile});
      delete state.pendingScopedExposure;
      return;
    }
    if (
      isChoiceSourceOf(choice?.source, "p3_36.expose_installed_cards_review")
    ) {
      const {
        targetCardIds = [],
        sourceCardId,
        sourceDefinitionId,
      } = readChoiceBindings(
        choice.source,
        "p3_36.expose_installed_cards_review",
      ) ?? {};
      if (targetCardIds.length === 0)
        throw new Error("Es sind keine angezeigten Korp-Karten vorhanden.");
      for (const targetCardId of targetCardIds) {
        if (!state.cardInstances[targetCardId])
          throw new Error(
            "Eine angezeigte Korp-Karte ist nicht mehr vorhanden.",
          );
      }
      if (!sourceCardId || !state.cardInstances[sourceCardId])
        throw new Error("Die Expose-Quelle ist nicht mehr installiert.");
      if (deps.definitionFor(state, sourceCardId).id !== sourceDefinitionId)
        throw new Error("Die Expose-Quelle passt nicht mehr zur Choice.");
      const selected = deps.selectedChoiceIds(playerAction.selectedChoices);
      if (selected.length !== 1 || selected[0] !== "done")
        throw new Error("Diese Expose-Ansicht kann nur beendet werden.");
      const nativeBreach = state.run?.breach;
      if (nativeBreach || choice.hqBreachExposure || choice.exposureChronicle) {
        const binding = readCompleteChoiceBindings(choice.source, "p3_36.expose_installed_cards_review");
        const origin = choice.hqBreachExposure;
        const cursor = choice.exposureChronicle;
        const currentTargets = unrezzedInstalledCorpCardIds(state);
        if (!binding || !origin || !cursor || !nativeBreach || !state.run ||
            (nativeBreach.pileServerId ?? nativeBreach.serverId) !== "hq" ||
            !matchesHqBreachExposureOrigin(origin,state.run) ||
            nativeBreach.breachId !== `${state.run.runId}.breach` || nativeBreach.completed ||
            state.run.phase !== "access" ||
            hqBreachExposureSource(state, cardId => deps.definitionFor(state, cardId)) !== sourceCardId ||
            state.cardInstances[sourceCardId!]?.owner !== "runner" ||
            binding.sourceDefinitionId !== sourceDefinitionId ||
            binding.stateVersion !== state.stateVersion || choice.stateVersion !== state.stateVersion ||
            choice.choiceId !== `p3_36_schematics_expose_installed_cards_review_${state.stateVersion}` ||
            choice.side !== "runner" || legalAction.side !== "runner" || legalAction.type !== "resolve_choice" ||
            choice.kind !== "select_option" || choice.visibility !== "hidden_info_barrier" ||
            choice.minSelections !== 1 || choice.maxSelections !== 1 || choice.options.length !== 1 ||
            choice.options[0]?.id !== "done" || choice.options[0]?.value !== "done" ||
            cursor.startId !== CHRONICLE_START_SLOTS.expose || cursor.step !== 0 ||
            cursor.originStateVersion !== state.stateVersion || cursor.lastReportedStateVersion !== state.stateVersion ||
            currentTargets.length !== targetCardIds.length ||
            currentTargets.some((target,i) => target !== targetCardIds[i]))
          throw Error("hq_breach_exposure_origin_invalid");
        reportExposure(state, legalAction, cursor, sourceDefinitionId!, "breachClosed", undefined, origin);
      }
      delete state.pendingChoice;
      state.activeSide = "runner";
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenZoneBarrier: true,
        hiddenZoneAction:
          "schematics_search_engine_expose_installed_cards_finish",
        effectSide: "runner",
        sourceCardId,
        sourceDefinitionId,
        ...(nativeBreach && (nativeBreach.pileServerId ?? nativeBreach.serverId) === "hq"
          ? {
              serverId: nativeBreach.serverId,
              ...(nativeBreach.pileServerId && {accessServerId:nativeBreach.pileServerId}),
              breachId: nativeBreach.breachId,
            }
          : {}),
      };
      return;
    }
    if (
      isChoiceSourceOf(choice?.source, "p3_36.expose_installed_card_review")
    ) {
      const { targetCardId, sourceCardId, sourceDefinitionId } =
        readChoiceBindings(
          choice.source,
          "p3_36.expose_installed_card_review",
        ) ?? {};
      if (!targetCardId || !state.cardInstances[targetCardId])
        throw new Error("Die angezeigte Korp-Karte ist nicht mehr vorhanden.");
      if (!sourceCardId || !state.cardInstances[sourceCardId])
        throw new Error("Die Expose-Quelle ist nicht mehr installiert.");
      if (deps.definitionFor(state, sourceCardId).id !== sourceDefinitionId)
        throw new Error("Die Expose-Quelle passt nicht mehr zur Choice.");
      const selected =
        deps.selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
      if (selected !== "done")
        throw new Error("Diese Expose-Ansicht kann nur beendet werden.");
      delete state.pendingChoice;
      state.activeSide = "runner";
      const context = installedCorpCardServerContext(state, targetCardId);
      if (!context) throw Error("expose_review_target_position_missing");
      if (!choice.exposureChronicle) throw Error("exposure_chronicle_missing");
      reportExposure(state, legalAction, choice.exposureChronicle, sourceDefinitionId!, "closed");
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenZoneBarrier: true,
        hiddenZoneAction: "expose_installed_card_finish",
        sourceCardId,
        sourceDefinitionId,
        publicRevealDefinitionId: deps.definitionFor(state, targetCardId).id,
        exposedServerId: context.server.id,
        exposedArea: context.area,
        exposedIndex: context.index,
      };
      return;
    }
    if (
      !choice ||
      (!isChoiceSourceOf(choice.source, "p3_36.expose_installed_card") &&
        !isChoiceSourceOf(
          choice.source,
          "p3_36.expose_installed_cards",
          "p3_36.expose_installed_cards_fort_select",
          "p3_36.expose_installed_cards_review",
        ))
    )
      throw new Error("Es ist keine Expose-Choice offen.");
    if (isChoiceSourceOf(choice.source, "p3_36.expose_installed_card")) {
      const { sourceCardId, sourceDefinitionId, scope } =
        readChoiceBindings(choice.source, "p3_36.expose_installed_card") ?? {};
      if (!sourceCardId || !state.cardInstances[sourceCardId])
        throw new Error("Die Expose-Quelle ist nicht mehr installiert.");
      if (deps.definitionFor(state, sourceCardId).id !== sourceDefinitionId)
        throw new Error("Die Expose-Quelle passt nicht mehr zur Choice.");
      const selectedIds = selectedChoiceCardIds(choice, playerAction);
      if (selectedIds.length !== 1)
        throw new Error(
          "Es muss genau eine installierte Korp-Karte gewählt werden.",
        );
      if (!scope)
        throw new Error("Die Expose-Quelle passt nicht mehr zur Choice.");
      const targetCardId = selectedIds[0];
      const legalTargets = new Set(
        exposeInstalledCorpCardTargets(state, scope),
      );
      if (!targetCardId || !legalTargets.has(targetCardId))
        throw new Error(
          "Diese installierte Korp-Karte darf nicht exposed werden.",
        );
      delete state.pendingChoice;
      exposeInstalledCorpCardForImplementation(
        state,
        legalAction,
        sourceCardId,
        sourceDefinitionId,
        targetCardId,
        scope,
      );
      return;
    }
    if (
      isChoiceSourceOf(
        choice.source,
        "p3_36.expose_installed_cards_fort_select",
      )
    ) {
      const binding = readCompleteChoiceBindings(choice.source, "p3_36.expose_installed_cards_fort_select");
      if (!binding) throw Error("chosen_exposure_origin_invalid");
      const { sourceCardId, sourceDefinitionId, min, max, stateVersion } = binding;
      const profile = chosenExposureProfile(printedCostOnPlayImplementation(deps.definitionFor(state, sourceCardId)));
      const cursor = choice.exposureChronicle;
      const currentOptions = dataFortSelectionOptions(state);
      const selectedIds = deps.selectedChoiceIds(playerAction.selectedChoices);
      const selected = selectedIds[0];
      if (!profile || profile.scope !== "single_data_fort" || profile.min !== min || profile.max !== max ||
          choice.sourceCardInstanceId !== sourceCardId || choice.sourceCardDefinitionId !== sourceDefinitionId ||
          state.cardInstances[sourceCardId]?.definitionId !== sourceDefinitionId || state.cardInstances[sourceCardId]?.zone.zone !== "heap" ||
          state.cardInstances[sourceCardId]?.owner !== "runner" || !cursor ||
          cursor.startId !== CHRONICLE_START_SLOTS.expose || cursor.step !== 0 ||
          cursor.originStateVersion !== state.stateVersion || cursor.lastReportedStateVersion !== state.stateVersion ||
          stateVersion !== state.stateVersion || choice.stateVersion !== state.stateVersion ||
          legalAction.side !== "runner" || legalAction.type !== "resolve_choice" || choice.side !== "runner" ||
          choice.kind !== "select_option" || choice.visibility !== "hidden_info_barrier" ||
          choice.minSelections !== 1 || choice.maxSelections !== 1 || currentOptions.length <= 1 ||
          choice.options.length !== currentOptions.length ||
          currentOptions.some((o, i) => choice.options[i]?.id !== o.id || choice.options[i]?.value !== o.value) ||
          selectedIds.length !== 1 || !currentOptions.some(o => o.id === selected))
        throw Error("chosen_exposure_origin_invalid");
      if (selected === "fort_none") {
        reportExposure(state, legalAction, cursor, sourceDefinitionId, "fortDeclined");
        delete state.pendingChoice;
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          hiddenZoneBarrier: true,
          hiddenZoneAction: "expose_installed_cards_single_fort",
          publicRevealKind: "expose",
          sourceDefinitionId,
          revealedCount: 0,
        };
        return;
      }
      const serverId = state.corp.servers.find(
        (server) => selected === `fort_${server.id}`,
      )?.id;
      if (!serverId)
        throw new Error("Dieses Data Fort kann nicht gewählt werden.");
      const options = dataFortExposeChoiceOptions(state, serverId);
      if (options.length === 0)
        throw new Error("Dieses Data Fort enthält keine legalen Expose-Ziele.");
      reportExposure(state, legalAction, cursor, sourceDefinitionId, "fortSelected");
      state.pendingChoice = {
        exposureChronicle: cursor,
        sourceCardInstanceId: choice.sourceCardInstanceId,
        sourceCardDefinitionId: choice.sourceCardDefinitionId,
        choiceId: `p3_36_expose_installed_cards_single_fort_${state.stateVersion + 1}`,
        side: "runner",
        source: bindChoiceSource(
          "p3_36.expose_installed_cards:single_data_fort",
          {
            serverId,
            sourceCardId,
            sourceDefinitionId,
            stateVersion: state.stateVersion + 1,
          },
        ),
        prompt: "Installierte Korp-Karten in diesem Fort exposen",
        kind: "select_cards",
        options,
        minSelections: Math.min(min, options.length),
        maxSelections: Math.min(max, options.length),
        stateVersion: state.stateVersion + 1,
        visibility: "hidden_info_barrier",
      };
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenZoneBarrier: true,
        hiddenZoneAction: "expose_installed_cards_single_fort_choice",
        choiceVisibility: "runner_private",
        sourceDefinitionId,
        serverId,
      };
      return;
    }
    const singleFort = readCompleteChoiceBindings(
      choice.source,
      "p3_36.expose_installed_cards:single_data_fort",
    );
    if (singleFort) {
      const { serverId, sourceCardId, sourceDefinitionId, stateVersion } = singleFort;
      if (!serverId) throw new Error("Das Data Fort der Expose-Choice fehlt.");
      if (!sourceCardId || !state.cardInstances[sourceCardId])
        throw new Error("Die Expose-Quelle ist nicht mehr installiert.");
      const sourceDefinition = deps.definitionFor(state, sourceCardId);
      if (sourceDefinition.id !== sourceDefinitionId)
        throw new Error("Die Expose-Quelle passt nicht mehr zur Choice.");
      const selectedIds = selectedChoiceCardIds(choice, playerAction);
      const legalTargets = new Set(installedCorpCardIdsInFort(state, serverId));
      const currentOptions = dataFortExposeChoiceOptions(state, serverId);
      const profile = chosenExposureProfile(printedCostOnPlayImplementation(sourceDefinition));
      const cursor = choice.exposureChronicle;
      if (!profile || profile.scope !== "single_data_fort" ||
          choice.sourceCardInstanceId !== sourceCardId || choice.sourceCardDefinitionId !== sourceDefinitionId ||
          state.cardInstances[sourceCardId]?.zone.zone !== "heap" ||
          state.cardInstances[sourceCardId]?.owner !== "runner" || !cursor ||
          cursor.startId !== CHRONICLE_START_SLOTS.expose || cursor.step !== 1 ||
          cursor.originStateVersion + 1 !== state.stateVersion || cursor.lastReportedStateVersion !== state.stateVersion ||
          stateVersion !== state.stateVersion || choice.stateVersion !== state.stateVersion ||
          legalAction.side !== "runner" || legalAction.type !== "resolve_choice" || choice.side !== "runner" ||
          choice.kind !== "select_cards" || choice.visibility !== "hidden_info_barrier" || legalTargets.size === 0 ||
          choice.minSelections !== Math.min(profile.min, legalTargets.size) || choice.maxSelections !== Math.min(profile.max, legalTargets.size) ||
          choice.options.length !== currentOptions.length || currentOptions.some((o, i) => choice.options[i]?.id !== o.id || choice.options[i]?.value !== o.value) ||
          selectedIds.length < choice.minSelections || selectedIds.length > choice.maxSelections || new Set(selectedIds).size !== selectedIds.length)
        throw Error("chosen_exposure_origin_invalid");
      for (const cardId of selectedIds) {
        if (!legalTargets.has(cardId))
          throw new Error(
            "Diese installierte Korp-Karte darf in diesem Fort nicht exposed werden.",
          );
      }
      const targets = selectedIds.map(cardId => {
        const context = installedCorpCardServerContext(state, cardId);
        if (!context || context.server.id !== serverId) throw Error("chosen_exposure_position_missing");
        return { definitionId: deps.definitionFor(state, cardId).id, serverId: context.server.id, area: context.area, index: context.index };
      });
      reportExposure(state, legalAction, cursor, sourceDefinitionId, "fortTargetsSelected", targets);
      const labels = selectedIds.map((cardId: CardInstanceId) =>
        exposeInstalledCorpCardLabel(state, cardId),
      );
      const definitions = selectedIds.map((cardId: CardInstanceId) =>
        deps.definitionFor(state, cardId),
      );
      delete state.pendingChoice;
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenZoneBarrier: true,
        hiddenZoneAction: "expose_installed_cards_single_fort",
        publicRevealKind: "expose",
        sourceDefinitionId,
        sourceTitle: sourceDefinition.title,
        serverId,
        revealedCount: selectedIds.length,
        exposedCardInstanceIds: selectedIds.join(","),
        ...installedCorpExposureBindings(state, selectedIds),
        publicRevealDefinitionIds: definitions
          .map((definition: CardDefinition) => definition.id)
          .join(","),
        publicRevealTitles: definitions
          .map((definition: CardDefinition) => definition.title)
          .join("||"),
        exposedServerLabels: labels.join(","),
      };
      return;
    }
    const { sourceCardId, sourceDefinitionId, stateVersion } =
      readChoiceBindings(choice.source, "p3_36.expose_installed_cards") ?? {};
    if (!sourceCardId || !state.cardInstances[sourceCardId])
      throw new Error("Die Expose-Quelle ist nicht mehr installiert.");
    const sourceDefinition = deps.definitionFor(state, sourceCardId);
    if (sourceDefinition.id !== sourceDefinitionId)
      throw new Error("Die Expose-Quelle passt nicht mehr zur Choice.");
    const selectedIds = selectedChoiceCardIds(choice, playerAction);
    const legalTargets = new Set(
      exposeInstalledCorpCardTargets(state, "any_installed"),
    );
    for (const cardId of selectedIds) {
      if (!legalTargets.has(cardId))
        throw new Error(
          "Diese installierte Korp-Karte darf nicht exposed werden.",
        );
    }
    const profile = chosenExposureProfile(printedCostOnPlayImplementation(sourceDefinition));
    const cursor = choice.exposureChronicle;
    if (profile || cursor) {
      if (!profile || profile.scope === "single_data_fort" || !cursor || cursor.startId !== CHRONICLE_START_SLOTS.expose ||
          cursor.step !== 0 || !Number.isSafeInteger(cursor.originStateVersion) || cursor.originStateVersion <= 0 ||
          cursor.originStateVersion !== state.stateVersion || cursor.lastReportedStateVersion !== state.stateVersion ||
          stateVersion !== state.stateVersion || choice.stateVersion !== state.stateVersion ||
          legalAction.side !== "runner" || legalAction.type !== "resolve_choice" ||
          choice.side !== "runner" || choice.kind !== "select_cards" || choice.visibility !== "hidden_info_barrier" ||
          choice.minSelections !== Math.min(profile.min, legalTargets.size) ||
          choice.maxSelections !== Math.min(profile.max, legalTargets.size) ||
          selectedIds.length < choice.minSelections || selectedIds.length > choice.maxSelections ||
          new Set(selectedIds).size !== selectedIds.length)
        throw Error("chosen_exposure_origin_invalid");
      const targets = selectedIds.map(cardId => {
        const context = installedCorpCardServerContext(state, cardId);
        if (!context) throw Error("chosen_exposure_position_missing");
        return { definitionId: deps.definitionFor(state, cardId).id, serverId: context.server.id, area: context.area, index: context.index };
      });
      reportExposure(state, legalAction, cursor, sourceDefinition.id, "selected", targets);
    }
    const labels = selectedIds.map((cardId: CardInstanceId) =>
      exposeInstalledCorpCardLabel(state, cardId),
    );
    const definitions = selectedIds.map((cardId: CardInstanceId) =>
      deps.definitionFor(state, cardId),
    );
    delete state.pendingChoice;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: "multi_expose_installed_corp_cards",
      publicRevealKind: "expose",
      sourceDefinitionId,
      sourceTitle: sourceDefinition.title,
      revealedCount: selectedIds.length,
      exposedCardInstanceIds: selectedIds.join(","),
      ...installedCorpExposureBindings(state, selectedIds),
      publicRevealDefinitionIds: definitions
        .map((definition: CardDefinition) => definition.id)
        .join(","),
      publicRevealTitles: definitions
        .map((definition: CardDefinition) => definition.title)
        .join("||"),
      exposedServerLabels: labels.join(","),
    };
  }

  function resolveExposePreventionChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    if (!choice || !isChoiceSourceOf(choice.source, "corp.expose_prevention"))
      throw new Error("Es ist keine Expose-Prevention-Choice offen.");
    const {
      targetCardId,
      sourceCardId: exposeSourceCardId,
      sourceDefinitionId: exposeSourceDefinitionId,
      scope,
    } = readChoiceBindings(choice.source, "corp.expose_prevention") ?? {};
    if (
      !targetCardId ||
      !exposeSourceCardId ||
      !scope ||
      exposeSourceDefinitionId === undefined ||
      state.cardInstances[exposeSourceCardId]?.definitionId !==
        exposeSourceDefinitionId
    )
      throw new Error(
        "Die Expose-Prevention-Quelle passt nicht mehr zur Choice.",
      );
    const batch=state.pendingScopedExposure || choice.scopedExposureOrigin || choice.scopedExposureSelection || isScopeSource(state,exposeSourceCardId) ? scopeChoice(state,legalAction,playerAction,"prevention") : undefined;
    const chronicle = batch?undefined:choice.exposureChronicle;
    if (!batch && !chronicle) throw Error("exposure_chronicle_missing");
    const selections=deps.selectedChoiceIds(playerAction.selectedChoices);
    if (batch && selections.length!==1) throw Error("scoped_exposure_prevention_selection_invalid");
    const selected=selections[0]??"";
    if (selected === "pass") {
      delete state.pendingChoice;
      const previousPayload = legalAction.payload ?? {};
      startExposeInstalledCorpCardReviewChoice(
        state,
        legalAction,
        exposeSourceCardId,
        exposeSourceDefinitionId,
        targetCardId,
        scope,
        chronicle,
      );
      legalAction.payload = {
        ...previousPayload,
        ...(legalAction.payload ?? {}),
        exposePreventionDecision: "pass",
      };
      if (batch) advanceScopedExposure(state,legalAction,batch,{decision:"pass"});
      return;
    }
    const option = choice.options.find(
      (candidate) => candidate.id === selected,
    );
    const sourceCardId =
      typeof option?.value === "string"
        ? (option.value as CardInstanceId)
        : undefined;
    if (!sourceCardId)
      throw new Error("Die Expose-Prevention-Auswahl ist ungueltig.");
    const source = state.cardInstances[sourceCardId];
    const utility = deps.corpUtilityImplementationForCard(state, sourceCardId);
    if (!source || utility?.kind !== "expose_prevention")
      throw new Error("Die Expose-Prevention-Quelle ist nicht mehr legal.");
    if (!source.rezzed) {
      if (utility.mayRezAtWindow !== true)
        throw new Error(
          "Die Expose-Prevention-Quelle darf in diesem Fenster nicht gerezzt werden.",
        );
      const quote = quoteCorpRootRezCost(state, sourceCardId);
      if (!quote.canPay)
        throw new Error("Die Korp kann die Sonder-Rez-Kosten nicht bezahlen.");
      const rezAction = buildLegalAction(
        state,
        "corp",
        "rez_card",
        `${deps.definitionFor(state, sourceCardId).title} im Expose-Fenster rezzen`,
        sourceCardId,
        costQuoteToLegalActionCosts(quote),
        {
          ...costQuotePublicPayload(quote),
          exposeAttemptSelfRez: true,
        },
      );
      executeRezCard(deps.rezCardHost(state), sourceCardId, true, rezAction, {
        runContinuation: "none",
      });
      if (state.pendingChoice !== choice)
        throw new Error(
          "Der Sonder-Rez-Lifecycle hat eine unerwartete Choice geoeffnet.",
        );
      delete state.pendingChoice;
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        ...rezAction.payload,
        exposePreventionDecision: "rez",
        exposurePreventionRezDefinitionId: source.definitionId,
        exposurePreventionRezPaidCredits: quote.finalCredits,
        sourceCardId,
        sourceDefinitionId: source.definitionId,
      };
      if (rezAction.resolvedEffects?.length)
        (legalAction.resolvedEffects ??= []).push(...rezAction.resolvedEffects);
      exposeInstalledCorpCardForImplementation(
        state,
        legalAction,
        exposeSourceCardId,
        exposeSourceDefinitionId,
        targetCardId,
        scope,
        chronicle,
      );
      if (batch) {
        const reaction={decision:"rez" as const,sourceDefinitionId:source.definitionId,paidCredits:quote.finalCredits};
        if (state.pendingChoice) reportScope(state,legalAction,batch,{kind:"exposure",phase:"scopePrevention",scope:batch.origin.profile,reaction},sourceCardId);
        else advanceScopedExposure(state,legalAction,batch,reaction,sourceCardId);
      }
      return;
    }
    const cost = utility.cost.kind === "credit" ? utility.cost.amount : 0;
    if (state.corp.credits < cost)
      throw new Error("Die Korp kann Expose Prevention nicht bezahlen.");
    deps.spendCredits(state, "corp", cost);
    if (chronicle) reportExposure(state, legalAction, chronicle, exposeSourceDefinitionId, "prevented");
    delete state.pendingChoice;
    state.activeSide = "runner";
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      exposePreventionDecision: "use",
      sourceCardId,
      sourceDefinitionId: source.definitionId,
      paidCredits: cost,
      corpCreditsAfter: state.corp.credits,
    };
    if (batch) {
      batch.processed.push("prevented");
      delete batch.current;
      advanceScopedExposure(state,legalAction,batch,{decision:"use",sourceDefinitionId:source.definitionId,paidCredits:cost},sourceCardId);
    }
  }

  function outermostIceExposures(
    state: GameState,
  ): Array<{ server: CorpServer; cardId: CardInstanceId }> {
    return state.corp.servers
      .filter((server) => server.ice.length > 0)
      .map((server) => ({
        server,
        cardId: server.ice[deps.outermostIceIndex(server)]!,
      }));
  }

  function exposeOutermostIceOfEachDataFort(
    state: GameState,
    legalAction: LegalAction,
    sourceCardId?: CardInstanceId,
    sourceDefinitionId?: CardDefinition["id"],
  ): { publicPayload: Record<string, string | number | boolean> } {
    const exposures = outermostIceExposures(state);
    if (exposures.length === 0)
      throw new Error(
        "Es liegt kein outermost ICE zum Exposen in einem Data Fort.",
      );
    const sourceDefinition = sourceDefinitionId
      ? deps.CARD_DEFINITIONS_BY_ID[sourceDefinitionId]
      : undefined;
    const payload = {
      hiddenZoneBarrier: true,
      hiddenZoneAction: "v1911_expose_outermost_ice_each_data_fort",
      publicRevealKind: "expose",
      ...(sourceCardId ? { sourceCardId } : {}),
      ...(sourceDefinitionId ? { sourceDefinitionId } : {}),
      ...(sourceDefinition ? { sourceTitle: sourceDefinition.title } : {}),
      revealedCount: exposures.length,
      publicRevealDefinitionIds: exposures
        .map(({ cardId }) => deps.definitionFor(state, cardId).id)
        .join(","),
      exposedServerIds: exposures.map(({ server }) => server.id).join(","),
      exposedPositionKeys: exposures
        .map(({ server }) => `ice:${deps.outermostIceIndex(server)}`)
        .join(","),
      exposedServerLabels: exposures
        .map(({ server }) => server.label)
        .join(","),
    };
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      ...payload,
    };
    return { publicPayload: payload };
  }

  return {
    addCounterToAllInstalledRunnerIcebreakers,
    chooseCorpAgendasForPointCost,
    corpAgendaPointTotal,
    corpZoneChoiceHandlerHost,
    exposeCorpCardInServer,
    exposeInstalledCorpCardForImplementation,
    exposeInstalledCorpCardLabel,
    exposeInstalledCorpCardTargets,
    exposeInstalledCorpCardsChoiceOptions,
    exposeOutermostIceOfEachDataFort,
    exposedCorpCardInServer,
    multiExposeInstalledCorpCardOptionLabel,
    multiExposeInstalledCorpCardTargets,
    installedCorpCardServerContext,
    installedRunnerIcebreakerIds,
    outermostIceExposures,
    resolveRunnerIcebreakerCounterEvent,
    resolveExposePreventionChoice,
    resolveExposeInstalledCorpCardsChoice,
    resolveMultiExposeInstalledCorpCardsChoice,
    shuffleCorpCardIntoRd,
    startExposeInstalledCorpCardsChoice,
    startMultiExposeInstalledCorpCardsChoice,
    trashCorpInstalledCardsInScoredSourceServer,
  };
}
