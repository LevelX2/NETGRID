import { isCorpRootZone } from "../../mechanics/corp-root-zone";
import { reportFreeMaintenance } from "../../mechanics/chronicle-flow-cursor";
import { resolvedDrawCardsEffect } from "../../ability-engine/effect-families/draw-effects";
import { orderBatchDepartureDamage } from "../install/runner-departure-journal";
import { noteTrashedProgramForReserve } from "../install/trashed-program-reserve";
import { currentExecution } from "../../mechanics/execution-stack";
import {
  bindChoiceSource,
  isChoiceSourceOf,
  readChoiceBindings,
} from "@netgrid/shared";
import { skipDepartedFortRootAccess } from "../access/breach-state";
import { noteFortTrashDamage } from "../run/fort-trash-damage";
import { settleArchiveServiceForTrash } from "../state/archive-service";
import { discardHandCard, trashRunnerGripCardToHeap } from "../state/zone-mutation";
import { assertRunnerMayTrashCorpCards } from "../../ability-engine/runner-corp-trash-prohibition";
import {
  armedFortProtectionTrash,
  resolveFortProtectionAfterRunnerTrash,
  runnerTrashBlockedInFort,
} from "../run/fort-trash-protection";
import {
  activeResourceControlIds,
  resolveResourceControlDiscard,
  resolveResourceControlForDraw,
} from "../corp/resource-control-draw";
import {
  recordRunnerHardwareTrashReplacement,
  runnerHardwareTrashReplacement,
} from "../install/runner-hardware-trash-replacement";
import {
  recordRunnerCorpTrashProhibition,
  runnerCorpTrashProhibition,
} from "../install/runner-corp-trash-prohibition";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { runnerDrawTaxCost } from "../../mechanics/runner-draw-tax";
import {
  queueDamageControlIceTrash,
  queueDamageControlPublicity,
} from "../corp/damage-control-reactions";
import { awardActualRunnerCorpTrash } from "../economy/runner-corp-trash-reward";
import {
  trashRunnerInstalledProgram,
  runnerProgramUsesMemory,
  runnerInstalledProgramMemoryCost,
} from "../state/runner-program-trash";
import { recordCorpRootDeparture } from "../install/corp-root-departure";
import { recordRunnerLicenseCorpTrash } from "../install/runner-license-trash";
import type { RandomHqDiscardContext, Side } from "@netgrid/shared";
import { snapshotPersistentTrashCostModifiersForSource } from "../../ability-engine/trash-cost-lifecycle";
import type {
  CardDefinitionId,
  CardInstanceId,
  ChoiceRequest,
  CorpServer,
  DrawTaxDecision,
  GameState,
  LegalAction,
  PlayerAction,
  RunnerDrawSummary,
  RuntimeDeps,
  ServerId,
} from "./runtime-shared";
import type { CardLeavePlayCleanupImplementation } from "../../ability-engine/definition-types";
import { moveCard } from "../state/move-card";
import {
  microtechHostedProgramIds,
  trashMicrotechBackedProgram,
} from "../state/microtech-backup";

export function createLifecycleRuntime(
  deps: RuntimeDeps,
): import("./lifecycle-runtime-port").LifecycleRuntimePort {
  function discardRandomCorpHqCards(
    state: GameState,
    maxCount: number,
    purposePrefix: RandomHqDiscardContext,
  ): CardInstanceId[] {
    const available = state.corp.hq.slice();
    const discarded: CardInstanceId[] = [];
    const limit = Math.min(Math.max(0, Math.floor(maxCount)), available.length);
    for (let index = 0; index < limit; index += 1) {
      const value = deps.nextRandom(state, [...purposePrefix, index]);
      const selectedIndex = Math.floor(value * available.length);
      const cardId = deps.mustArrayValue(
        available,
        selectedIndex,
        "HQ discard selection missing.",
      );
      available.splice(selectedIndex, 1);
      discardHandCard(state, "corp", cardId);
      discarded.push(cardId);
    }
    return discarded;
  }

  function trashRunnerInstalledCardToHeap(
    state: GameState,
    cardId: CardInstanceId,
    legalAction?: LegalAction,
    trashController?: Side | "system",
  ): void {
    const actor = trashController ?? legalAction?.side ?? state.activeSide;
    const shield = runnerCorpTrashProhibition(state, cardId, actor);
    if (shield) {
      recordRunnerCorpTrashProhibition(state, legalAction, shield, cardId);
      return;
    }
    const definition = deps.definitionFor(state, cardId);
    const sourceInstance = deps.mustInstance(state.cardInstances, cardId);
    if (
      definition.type === "program" ||
      (state.runner.rig.programs.includes(cardId) &&
        sourceInstance.installedAsRunnerProgram)
    ) {
      trashRunnerInstalledProgram(state, cardId, actor);
      return;
    }
    if (definition.type !== "hardware" && definition.type !== "resource")
      return;
    const rig =
      definition.type === "hardware"
        ? state.runner.rig.hardware
        : state.runner.rig.resources;
    if (!rig.includes(cardId)) return;
    const replacement = runnerHardwareTrashReplacement(state, cardId);
    deps.executeCardImplementationLifecycleEffects(
      deps.cardImplementationRuntimeDeps,
      state,
      legalAction,
      definition,
      cardId,
      "on_leave_play",
    );
    const microtechBackedIds = microtechHostedProgramIds(state, cardId);
    // An ordered host departs as a whole; no parked program is promoted
    // transiently while its common host is being trashed.
    for (const hostedId of sourceInstance.orderedHostedProgramIds?.length
      ? []
      : deps.hostedCardsOn(state, cardId)) {
      const hostedDefinition = deps.definitionFor(state, hostedId);
      if (microtechBackedIds.includes(hostedId))
        trashMicrotechBackedProgram(state, hostedId);
      else if (hostedDefinition.type === "program")
        trashRunnerInstalledProgram(state, hostedId);
    }
    const trashed = moveCard(
      state,
      cardId,
      { side: "runner", zone: replacement ? "grip" : "heap" },
      { faceup: true, rezzed: true },
    );
    if (
      definition.type === "hardware" &&
      !deps.hasCardImplementationMemoryUnitModifier(definition) &&
      (definition.memoryLimitBonus ?? 0) > 0
    )
      state.runner.memoryLimit = Math.max(
        0,
        state.runner.memoryLimit - (definition.memoryLimitBonus ?? 0),
      );
    if (!replacement) settleArchiveServiceForTrash(state, trashed, actor);
    if (replacement)
      recordRunnerHardwareTrashReplacement(
        state,
        legalAction,
        replacement,
        cardId,
        sourceInstance.faceup === true,
      );
    else if (definition.type === "hardware")
      recordRunnerHardwareCollateralAfterTrash(state, cardId, definition.id);
    if (definition.type === "resource")
      recordRunnerLicenseCorpTrash(
        state,
        cardId,
        trashController ?? legalAction?.side ?? state.activeSide,
      );
  }

  function recordRunnerHardwareCollateralAfterTrash(
    state: GameState,
    sourceId: CardInstanceId,
    sourceDefinitionId: CardDefinitionId,
  ): void {
    const rule =
      cardImplementationForDefinitionId(
        sourceDefinitionId,
      )?.runnerHardwareCollateralOnTrash;
    if (rule?.kind === "trash_decks_and_non_cybernetic_hardware")
      (state.pendingRunnerHardwareTrashCollateral ??= []).push({
        sourceId,
        sourceDefinitionId,
      });
  }

  function trashRunnerInstalledCardsToHeapBatch(
    state: GameState,
    cardIds: readonly CardInstanceId[],
    legalAction?: LegalAction,
    trashController?: Side | "system",
  ): void {
    const uniqueIds = [...new Set(cardIds)];
    if (uniqueIds.length !== cardIds.length)
      throw new Error("Ein Batch-Trash darf eine Karte nur einmal enthalten.");
    const actor = trashController ?? legalAction?.side ?? state.activeSide;
    const allowed = uniqueIds.filter((cardId) => {
      const shield = runnerCorpTrashProhibition(state, cardId, actor);
      if (!shield) return true;
      recordRunnerCorpTrashProhibition(state, legalAction, shield, cardId);
      return false;
    });
    const snapshots = allowed.map((cardId) => {
      const definition = deps.definitionFor(state, cardId);
      const instance = deps.mustInstance(state.cardInstances, cardId);
      const program = definition.type === "program" || !!instance.installedAsRunnerProgram;
      if (
        definition.type !== "hardware" &&
        definition.type !== "resource" &&
        !program
      )
        throw new Error(
          "Der geordnete Batch-Trash unterstützt nur Hardware, Ressourcen und Programme.",
        );
      const rig =
        definition.type === "hardware"
          ? state.runner.rig.hardware
          : definition.type === "resource"
            ? state.runner.rig.resources
            : state.runner.rig.programs;
      if (!rig.includes(cardId))
        throw new Error("Ein Batch-Trash-Ziel ist nicht mehr installiert.");
      return {
        cardId,
        definition,
        instance,
        replacement: runnerHardwareTrashReplacement(state, cardId),
        hostedIds: deps.hostedCardsOn(state, cardId),
        microtechBackedIds: microtechHostedProgramIds(state, cardId),
        programMemoryCost:
          program &&
          runnerProgramUsesMemory(state, cardId)
            ? runnerInstalledProgramMemoryCost(state, cardId)
            : 0,
      };
    });

    // The selected cards leave play as one batch before any leave-play,
    // hosted-card, memory, or other consequential processing begins.
    // Clear ordered hosts in the simultaneous zone-move stage first. A
    // separately targeted active child is then already removed as collateral.
    const resources = state.runner.rig.resources.slice();
    const previousCount = state.pendingRunnerOwnDepartureDamage?.length ?? 0;
    const hostFirst = snapshots
      .slice()
      .sort(
        (a, b) =>
          Number(!!b.instance.orderedHostedProgramIds?.length) -
          Number(!!a.instance.orderedHostedProgramIds?.length),
      );
    const orderedHostCollateral = new Set<CardInstanceId>();
    for (const snapshot of hostFirst) {
      if (orderedHostCollateral.has(snapshot.cardId)) continue;
      const siblingPrograms = snapshot.instance.orderedHostedProgramIds?.length
        ? state.runner.rig.programs.slice()
        : undefined;
      // A host selected earlier in the same batch can already have
      // returned this physical Deck. Its departure owns that receipt.
      const directReturn = snapshot.replacement &&
        state.runner.rig.hardware.includes(snapshot.cardId) ? snapshot.replacement : undefined;
      const trashed = moveCard(
        state,
        snapshot.cardId,
        snapshot.instance.installedAsRunnerProgram?.removeFromGameOnLeavePlay
          ? { side: "special", zone: "removed_from_game", visibility: "public" }
          : { side: "runner", zone: snapshot.replacement ? "grip" : "heap" },
        { faceup: true, rezzed: true },
      );
      for (const id of siblingPrograms ?? [])
        if (id !== snapshot.cardId && state.runner.heap.includes(id))
          orderedHostCollateral.add(id);
      if (trashed.zone.zone === "heap")
        settleArchiveServiceForTrash(state, trashed, actor);
      if (directReturn)
        recordRunnerHardwareTrashReplacement(
          state,
          legalAction,
          directReturn,
          snapshot.cardId,
          snapshot.instance.faceup === true,
        );
    }

    orderBatchDepartureDamage(state, previousCount, resources);
    for (const snapshot of snapshots) {
      if (snapshot.definition.type === "program" && !orderedHostCollateral.has(snapshot.cardId))
        noteTrashedProgramForReserve(state, snapshot.cardId);
      // A simultaneous payment is the Runner's own consequence, just like
      // the damage. Neither player's heap order decides which happens first.
      const simultaneousPayment =
        (state.pendingRunnerOwnDepartureDamage?.length ?? 0) > previousCount &&
        !snapshot.instance.maintenance &&
        cardImplementationForDefinitionId(snapshot.definition.id)?.lifecycle
          ?.on_leave_play?.some(effect => effect.kind === "pay_credits_or_lose_game");
      if (simultaneousPayment) {
        const payments = (state.pendingRunnerDeparturePayments ??= { sources: [] });
        payments.sources.push({
          sourceCardId: snapshot.cardId,
          sourceDefinitionId: snapshot.definition.id,
        });
      } else {
        deps.executeCardImplementationLifecycleEffects(
          deps.cardImplementationRuntimeDeps,
          state,
          legalAction,
          snapshot.definition,
          snapshot.cardId,
          "on_leave_play",
        );
      }
      for (const hostedId of snapshot.hostedIds) {
        const hostedDefinition = deps.definitionFor(state, hostedId);
        if (snapshot.microtechBackedIds.includes(hostedId))
          trashMicrotechBackedProgram(state, hostedId);
        else if (hostedDefinition.type === "program")
          trashRunnerInstalledProgram(state, hostedId);
      }
      if (
        snapshot.definition.type === "hardware" &&
        !deps.hasCardImplementationMemoryUnitModifier(snapshot.definition) &&
        (snapshot.definition.memoryLimitBonus ?? 0) > 0
      )
        state.runner.memoryLimit = Math.max(
          0,
          state.runner.memoryLimit -
            (snapshot.definition.memoryLimitBonus ?? 0),
        );
      if (
        snapshot.programMemoryCost > 0 &&
        !orderedHostCollateral.has(snapshot.cardId)
      )
        state.runner.memoryUsed = Math.max(
          0,
          state.runner.memoryUsed - snapshot.programMemoryCost,
        );
    }
    for (const snapshot of snapshots)
      if (snapshot.definition.type === "resource")
        recordRunnerLicenseCorpTrash(
          state,
          snapshot.cardId,
          trashController ?? legalAction?.side ?? state.activeSide,
        );
    for (const snapshot of snapshots)
      if (snapshot.definition.type === "hardware" && !snapshot.replacement)
        recordRunnerHardwareCollateralAfterTrash(
          state,
          snapshot.cardId,
          snapshot.definition.id,
        );
  }

  function returnRunnerInstalledCardToGrip(
    state: GameState,
    cardId: CardInstanceId,
  ): void {
    moveRunnerInstalledCardToDestination(state, cardId, "grip");
  }

  function removeRunnerInstalledCardFromGame(
    state: GameState,
    cardId: CardInstanceId,
    legalAction?: LegalAction,
  ): void {
    if (!deps.runnerInstalledCardIds(state).includes(cardId))
      throw new Error("Die zu entfernende Quelle ist nicht mehr installiert.");
    const definition = deps.definitionFor(state, cardId);
    deps.executeCardImplementationLifecycleEffects(
      deps.cardImplementationRuntimeDeps,
      state,
      legalAction,
      definition,
      cardId,
      "on_leave_play",
    );
    if (!state.cardInstances[cardId]?.orderedHostedProgramIds?.length)
      for (const hostedId of deps.hostedCardsOn(state, cardId))
        trashRunnerInstalledCardToHeap(state, hostedId, legalAction, "system");
    moveRunnerInstalledCardToDestination(state, cardId, "removed_from_game");
  }

  function moveRunnerInstalledCardToDestination(
    state: GameState,
    cardId: CardInstanceId,
    destination: "grip" | "removed_from_game",
  ): void {
    const definition = deps.definitionFor(state, cardId);
    if (!deps.runnerInstalledCardIds(state).includes(cardId)) return;
    const sourceInstance = deps.mustInstance(state.cardInstances, cardId);
    const memoryCost = runnerInstalledProgramMemoryCost(state, cardId);
    if (runnerProgramUsesMemory(state, cardId)) {
      state.runner.memoryUsed = Math.max(
        0,
        state.runner.memoryUsed - memoryCost,
      );
    }
    if (
      definition.type === "hardware" &&
      !deps.hasCardImplementationMemoryUnitModifier(definition) &&
      (definition.memoryLimitBonus ?? 0) > 0
    )
      state.runner.memoryLimit = Math.max(
        0,
        state.runner.memoryLimit - (definition.memoryLimitBonus ?? 0),
      );
    if (
      destination === "removed_from_game" ||
      (state.runner.rig.programs.includes(cardId) &&
        sourceInstance.installedAsRunnerProgram?.removeFromGameOnLeavePlay)
    ) {
      moveCard(
        state,
        cardId,
        { side: "special", zone: "removed_from_game", visibility: "public" },
        { faceup: true, rezzed: true },
      );
      return;
    }
    moveCard(
      state,
      cardId,
      { side: "runner", zone: "grip" },
      { faceup: true, rezzed: true },
    );
  }

  function returnRunnerInstalledProgramsToGrip(
    state: GameState,
    cardIds: readonly CardInstanceId[],
  ) {
    const returnedDefinitionIds: CardDefinitionId[] = [];
    const trashedDefinitionIds: CardDefinitionId[] = [];
    const returns: {cardId:CardInstanceId;definitionId:CardDefinitionId;trashedDefinitionIds:CardDefinitionId[]}[]=[];
    for (const cardId of cardIds) {
      if (!state.runner.rig.programs.includes(cardId)) continue;
      const definition = deps.definitionFor(state, cardId);
      if (definition.type !== "program") continue;
      // Daemon guests leave before their host. This is a rule consequence,
      // independent of which side initiated the return.
      const guestStart=trashedDefinitionIds.length;
      for (const guest of deps.hostedCardsOn(state, cardId))
        trashRunnerInstalledProgram(state, guest, "system", trashedDefinitionIds);
      returnRunnerInstalledCardToGrip(state, cardId);
      returnedDefinitionIds.push(definition.id);
      if(state.runner.grip.includes(cardId))returns.push({cardId,definitionId:definition.id,trashedDefinitionIds:trashedDefinitionIds.slice(guestStart)});
    }
    return { returnedDefinitionIds, trashedDefinitionIds, returns };
  }

  function returnRunnerInstalledProgramsToGripForAccess(
    state: GameState,
    cardIds: readonly CardInstanceId[],
  ): { publicPayload: Record<string, string | number | boolean> } {
    const { returnedDefinitionIds, trashedDefinitionIds } =
      returnRunnerInstalledProgramsToGrip(state, cardIds);
    return {
      publicPayload: {
        returnedProgramCount: returnedDefinitionIds.length,
        returnedProgramDefinitionIds: returnedDefinitionIds.join(","),
        daemonHostedTrashCount: trashedDefinitionIds.length,
        runnerGripAfter: state.runner.grip.length,
      },
    };
  }

  function trashCorpInstalledCardToArchives(
    state: GameState,
    cardId: CardInstanceId,
    legalAction?: LegalAction,
    visibility?: "preserve" | "overwrite",
    attribution: "direct" | "rule" | "corp_rule" = "direct",
  ): void {
    const wasInArchives = state.corp.archives.includes(cardId);
    const archiveServiceActor = attribution === "corp_rule" ? "corp" :
      attribution === "rule" ? "system" : legalAction?.side ?? state.activeSide;
    const actualRunnerTrash =
      attribution === "direct" &&
      visibility !== "overwrite" &&
      legalAction?.side === "runner" &&
      !state.corp.archives.includes(cardId);
    if (actualRunnerTrash) assertRunnerMayTrashCorpCards(state);
    if (actualRunnerTrash && runnerTrashBlockedInFort(state, cardId))
      throw Error("runner_trash_blocked_in_fort");
    const fortProtection = actualRunnerTrash
      ? armedFortProtectionTrash(state, cardId)
      : undefined;
    if (
      actualRunnerTrash &&
      legalAction &&
      queueDamageControlIceTrash(state, cardId, legalAction, visibility)
    )
      return;
    snapshotPersistentTrashCostModifiersForSource(state, cardId, legalAction);
    for (const hostedId of deps.hostedCardsOn(state, cardId)) {
      const hostedInstance = deps.mustInstance(state.cardInstances, hostedId);
      if (hostedInstance.owner === "corp")
        trashCorpInstalledCardToArchives(
          state,
          hostedId,
          legalAction,
          visibility === "overwrite" ? "preserve" : visibility,
          "rule",
        );
    }
    const instance = deps.mustInstance(state.cardInstances, cardId);
    const definition = deps.definitionFor(state, cardId);
    const sourceServerId =
      isCorpRootZone(instance.zone)
        ? instance.zone.serverId
        : undefined;
    const trashFort = instance.zone.side === "corp" &&
      (instance.zone.zone === "serverRoot" || instance.zone.zone === "serverIce")
      ? instance.zone.serverId : undefined;
    const leavesFortCapacityModifier = deps
      .leavePlayCleanupImplementationsForCard(state, cardId)
      .some(
        (cleanup: CardLeavePlayCleanupImplementation) =>
          cleanup.kind === "trash_agenda_or_node_if_fort_over_capacity" &&
          cleanup.target === "agenda_or_node_inside_same_fort",
      );
    if (
      legalAction &&
      sourceServerId &&
      (visibility === "overwrite" || actualRunnerTrash)
    ) {
      recordCorpRootDeparture(
        state,
        cardId,
        visibility === "overwrite" ? "overwrite" : "runner_trash",
      );
    }
    const faceup = visibility ? instance.faceup : true;
    const trashed = moveCard(
      state,
      cardId,
      { side: "corp", zone: "archives" },
      { faceup, rezzed: faceup },
    );
    if (!wasInArchives)
      settleArchiveServiceForTrash(state, trashed, archiveServiceActor);
    if (actualRunnerTrash && legalAction) {
      if (trashFort) noteFortTrashDamage(state, cardId, trashFort);
      if (fortProtection)
        resolveFortProtectionAfterRunnerTrash(
          state,
          fortProtection,
          legalAction,
        );
      awardActualRunnerCorpTrash(state, cardId, definition, legalAction);
      queueDamageControlPublicity(state, cardId);
    }
    if (sourceServerId && leavesFortCapacityModifier) {
      cleanupCorpRootAgendaOrNodeCapacityAfterLeavePlay(
        state,
        sourceServerId,
        definition.id,
        legalAction,
      );
    }
    if (state.gameEndReason === "nevinyrral_left_play" && legalAction) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        gameEndReason: "nevinyrral_left_play",
        sourceDefinitionId: definition.id,
      };
    }
  }

  function cleanupCorpRootAgendaOrNodeCapacityAfterLeavePlay(
    state: GameState,
    serverId: Exclude<ServerId, "new_remote">,
    sourceDefinitionId: CardDefinitionId,
    legalAction?: LegalAction,
  ): void {
    const server = state.corp.servers.find(
      (candidate) => candidate.id === serverId,
    );
    if (!server) return;
    const capacity = deps.corpRootAgendaOrNodeCapacityInServer(state, server);
    const mainIds = deps.corpRootMainCardIdsInServer(state, server);
    if (mainIds.length <= capacity) return;
    if (mainIds.length === 1) {
      trashFortCapacityCleanupTarget(
        state,
        server,
        capacity,
        mainIds.length,
        sourceDefinitionId,
        mainIds[0]!,
        legalAction,
      );
      return;
    }
    if (!legalAction)
      throw new Error(
        "Mehrdeutiger Fort-Kapazitaets-Cleanup braucht eine ausloesende LegalAction.",
      );
    if (state.pendingChoice)
      throw new Error(
        "Fort-Kapazitaets-Cleanup kann keine zweite Choice oeffnen.",
      );
    const choiceStateVersion = state.stateVersion + 1;
    state.pendingChoice = {
      choiceId: `corp_fort_capacity_cleanup_${server.id}_${choiceStateVersion}`,
      side: "corp",
      source: "card_implementation.fort_capacity_cleanup",
      sourceCardDefinitionId: sourceDefinitionId,
      continuation: {
        family: "corp_fort_capacity_cleanup",
        originActionId: legalAction.actionId,
        sourceCardDefinitionId: sourceDefinitionId,
        serverId: server.id,
        candidateCardInstanceIds: mainIds.slice(),
        createdAtStateVersion: choiceStateVersion,
      },
      prompt: `Welche Agenda oder welchen Node in ${server.label} trashen?`,
      kind: "select_cards",
      options: mainIds.map((cardId, index) => ({
        id: `fort_capacity_cleanup_${index + 1}`,
        label: deps.definitionFor(state, cardId).title,
        publicLabel: "Installierte Agenda oder Node",
        value: cardId,
      })),
      minSelections: 1,
      maxSelections: 1,
      stateVersion: choiceStateVersion,
      visibility: "hidden_info_barrier",
    };
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      namatokiCleanupChoiceOpened: true,
      fortCapacityAfter: capacity,
      fortAgendaNodeCountBeforeCleanup: mainIds.length,
    };
  }

  function trashFortCapacityCleanupTarget(
    state: GameState,
    server: CorpServer,
    capacity: number,
    mainCardCount: number,
    sourceDefinitionId: CardDefinitionId,
    targetId: CardInstanceId,
    legalAction?: LegalAction,
  ): void {
    const targetDefinition = deps.definitionFor(state, targetId);
    if (legalAction) {
      const effectIndex = legalAction.resolvedEffects?.length ?? 0;
      legalAction.resolvedEffects = [
        ...(legalAction.resolvedEffects ?? []),
        {
          effectId: `corp.fort_capacity_cleanup.${server.id}.${effectIndex}`,
          kind: "trash_card",
          visibility: "public",
          side: "corp",
          reason: "fort_capacity_exceeded",
          serverId: server.id,
          serverLabel: server.label,
          sourceDefinitionId,
          sourceTitle: deps.publicCardTitle(sourceDefinitionId),
          cardDefinitionId: targetDefinition.id,
          cardTitle: targetDefinition.title,
        },
      ];
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        namatokiCleanupTrash: true,
        namatokiCleanupTrashedCardDefinitionId: targetDefinition.id,
        fortCapacityAfter: capacity,
        fortAgendaNodeCountBeforeCleanup: mainCardCount,
      };
    }
    trashCorpInstalledCardToArchives(
      state,
      targetId,
      legalAction,
      undefined,
      "corp_rule",
    );
    skipDepartedFortRootAccess(state, server.id, targetId);
  }

  function resolveFortCapacityCleanupChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    const continuation = choice?.continuation;
    if (
      !choice ||
      choice.source !== "card_implementation.fort_capacity_cleanup" ||
      choice.side !== "corp" ||
      continuation?.family !== "corp_fort_capacity_cleanup" ||
      continuation.createdAtStateVersion !== choice.stateVersion ||
      continuation.originActionId.length === 0 ||
      choice.sourceCardDefinitionId !== continuation.sourceCardDefinitionId
    )
      throw new Error("Es ist keine gueltige Fort-Kapazitaets-Choice offen.");
    const server = state.corp.servers.find(
      (candidate) => candidate.id === continuation.serverId,
    );
    if (!server) throw new Error("Das gebundene Fort existiert nicht mehr.");
    const capacity = deps.corpRootAgendaOrNodeCapacityInServer(state, server);
    const currentMainIds = deps.corpRootMainCardIdsInServer(state, server);
    if (currentMainIds.length <= capacity)
      throw new Error("Das gebundene Fort ist nicht mehr ueber Kapazitaet.");
    if (
      currentMainIds.length !== continuation.candidateCardInstanceIds.length ||
      currentMainIds.some(
        (cardId, index) =>
          cardId !== continuation.candidateCardInstanceIds[index],
      )
    )
      throw new Error("Die gebundene Fort-Kapazitaetsauswahl ist veraltet.");
    const selectedOptionId =
      deps.selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
    const selectedOption = choice.options.find(
      (option) => option.id === selectedOptionId,
    );
    const targetId = String(selectedOption?.value ?? "") as CardInstanceId;
    if (!continuation.candidateCardInstanceIds.includes(targetId))
      throw new Error("Die gewaehlte Karte gehoert nicht zur Cleanup-Auswahl.");
    delete state.pendingChoice;
    trashFortCapacityCleanupTarget(
      state,
      server,
      capacity,
      currentMainIds.length,
      continuation.sourceCardDefinitionId,
      targetId,
      legalAction,
    );
  }

  function drawRunnerCardIntoGrip(
    state: GameState,
    drawTaxDecision: DrawTaxDecision,
  ): CardInstanceId | undefined {
    if (state.runner.stack.length && drawTaxDecision !== "none" && deps.drawTaxSourceIds(state).length)
      throw new Error(
        "City Surveillance muss ueber die suspendierbare Ziehsequenz aufgeloest werden.",
      );
    const cardId = state.runner.stack.shift();
    if (!cardId) return undefined;
    state.runner.grip.push(cardId);
    state.cardInstances[cardId] = {
      ...deps.mustInstance(state.cardInstances, cardId),
      zone: { side: "runner", zone: "grip" },
    };
    return cardId;
  }

  function drawRunnerCard(
    state: GameState,
    drawTaxDecision: DrawTaxDecision = "auto",
  ): RunnerDrawSummary {
    return {
      drawnCount: drawRunnerCardIntoGrip(state, drawTaxDecision) ? 1 : 0,
      drawTaxSourceCount: 0,
    };
  }

  function openRunnerDrawTaxChoice(state: GameState): void {
    const sequence = state.runnerDrawSequence;
    if (!sequence) throw new Error("Es ist keine Runner-Ziehsequenz aktiv.");
    if (state.pendingChoice)
      throw new Error("Es ist bereits eine Choice offen.");
    const sourceCardId =
      sequence.currentDrawTaxSourceIds[sequence.currentDrawTaxSourceIndex];
    if (!sourceCardId) throw new Error("Die Quelle der Ziehsteuer fehlt.");
    const cost = runnerDrawTaxCost(state, sourceCardId);
    const definition = deps.definitionFor(state, sourceCardId);
    const sourceTitle = definition.title;
    const options = [
      ...(state.runner.credits >= cost
        ? [
            {
              id: "pay_credit",
              label: `${cost} ${cost === 1 ? "Credit" : "Credits"} zahlen`,
              value: "pay_credit",
              metadata: { creditCost: cost },
            },
          ]
        : []),
      {
        id: "take_tag",
        label: "1 Tag nehmen",
        value: "take_tag",
        metadata: { creditCost: cost },
      },
    ];
    state.pendingChoice = {
      choiceId: `runner_draw_draw_tax_${sequence.sequenceId}_${sequence.currentDrawTaxSourceIndex}_${state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource("runner_draw.draw_tax", {
        sequenceId: sequence.sequenceId,
        sourceCardId,
        sourceIndex: sequence.currentDrawTaxSourceIndex,
      }),
      sourceCardDefinitionId: definition.id,
      prompt: `${sourceTitle}: ${cost} ${cost === 1 ? "Credit" : "Credits"} zahlen oder 1 Tag nehmen?`,
      presentationKey: "runner_draw_tax",
      kind: "select_option",
      options,
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "public",
    };
  }

  function affordableUnrezzedDrawTaxSourceIds(
    state: GameState,
  ): CardInstanceId[] {
    return state.corp.servers
      .flatMap((server) => server.root)
      .filter((cardId) => {
        const instance = deps.mustInstance(state.cardInstances, cardId);
        return (
          instance.rezzed !== true &&
          deps.isDrawTaxSourceDefinition(state, cardId) &&
          state.corp.credits >= deps.rezCostForCard(state, cardId)
        );
      });
  }

  function openRunnerDrawTaxRezChoice(
    state: GameState,
    sourceCardIds: readonly CardInstanceId[],
  ): void {
    const sequence = state.runnerDrawSequence;
    if (!sequence) throw new Error("Es ist keine Runner-Ziehsequenz aktiv.");
    if (state.pendingChoice)
      throw new Error("Es ist bereits eine Choice offen.");
    state.pendingChoice = {
      choiceId: `runner_draw_draw_tax_rez_${sequence.sequenceId}_${state.stateVersion + 1}`,
      side: "corp",
      source: bindChoiceSource("runner_draw.draw_tax_rez", {
        sequenceId: sequence.sequenceId,
      }),
      prompt: "City Surveillance unmittelbar vor dem Ziehen rezzen?",
      presentationKey: "runner_draw_tax_rez",
      kind: "select_option",
      options: [
        ...sourceCardIds.map((cardId) => ({
          id: `rez_${cardId}`,
          label: `City Surveillance für ${deps.rezCostForCard(state, cardId)} Credit rezzen`,
          publicLabel: "Installierte Karte rezzen",
          value: cardId,
          metadata: { creditCost: deps.rezCostForCard(state, cardId) },
        })),
        { id: "pass", label: "Passen", value: "pass" },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };
  }

  function continueRunnerDrawSequence(state: GameState): RunnerDrawSummary {
    const summary: RunnerDrawSummary = { drawnCount: 0, drawTaxSourceCount: 0 };
    const sequence = state.runnerDrawSequence;
    if (!sequence) return summary;

    while (true) {
      if (
        sequence.currentDrawTaxSourceIndex <
        sequence.currentDrawTaxSourceIds.length
      ) {
        openRunnerDrawTaxChoice(state);
        return summary;
      }

      if (resolveResourceControlForDraw(state, sequence)) return summary;

      if (sequence.remainingDrawCount <= 0 || state.runner.stack.length <= 0) {
        const crashSourceId = sequence.crashEverettSourceCardId;
        const drawnCardIds = sequence.drawnCardIds.filter((id) =>
          state.runner.grip.includes(id),
        );
        const originActionId = sequence.originActionId;
        // The sequence has ended even when a final draw disposition still waits.
        const drawing = currentExecution(state);
        if (drawing?.kind === "first_damage_draw" && drawing.drawSequenceId === sequence.sequenceId) {
          const expected = state.pendingFirstDamageRewards?.drawing;
          if (!expected || expected.drawSequenceId !== sequence.sequenceId)
            throw Error("first_damage_draw_sequence_unbound");
          delete expected.drawSequenceId;
          delete drawing.drawSequenceId;
        }
        delete state.runnerDrawSequence;
        if (crashSourceId && drawnCardIds.length > 0) {
          startCrashEverettDrawChoice(
            state,
            crashSourceId,
            drawnCardIds,
            originActionId,
          );
          summary.replacement = {
            sourceCardId: crashSourceId,
            extraDrawn: sequence.remainingDrawCount === 0 ? 1 : 0,
          };
        }
        return summary;
      }

      if (!sequence.preDrawRezWindowPassed) {
        const rezSourceIds = affordableUnrezzedDrawTaxSourceIds(state);
        if (rezSourceIds.length > 0) {
          openRunnerDrawTaxRezChoice(state, rezSourceIds);
          return summary;
        }
        sequence.preDrawRezWindowPassed = true;
      }

      const cardId = drawRunnerCardIntoGrip(state, "none");
      if (!cardId) {
        sequence.remainingDrawCount = 0;
        continue;
      }
      sequence.remainingDrawCount -= 1;
      sequence.drawnCardIds.push(cardId);
      const licenseDraw = state.pendingRunnerLicenseCorpTrash?.[0];
      if (licenseDraw?.drawSequenceId === sequence.sequenceId)
        licenseDraw.drawnCount = sequence.drawnCardIds.length;
      const drawInstall = state.pendingRunnerDrawInstall;
      if (
        drawInstall?.stage === "drawing" &&
        drawInstall.drawSequenceId === sequence.sequenceId
      )
        drawInstall.drawnCount = sequence.drawnCardIds.length;
      const damageDraw = currentExecution(state);
      if (damageDraw?.kind === "first_damage_draw" && damageDraw.drawSequenceId === sequence.sequenceId) {
        const expected = state.pendingFirstDamageRewards?.drawing;
        if (!expected || expected.drawSequenceId !== sequence.sequenceId)
          throw Error("first_damage_draw_sequence_unbound");
        damageDraw.drawnCount = expected.drawnCount = sequence.drawnCardIds.length;
      }
      const installationDraw = state.pendingRunnerInstallationRewards?.drawing;
      if (installationDraw?.drawSequenceId === sequence.sequenceId)
        installationDraw.drawnCount = sequence.drawnCardIds.length;
      const maintenanceDraw = state.pendingNormalMaintenanceRewards?.drawing;
      if (maintenanceDraw?.drawSequenceId === sequence.sequenceId)
        maintenanceDraw.drawnCount = sequence.drawnCardIds.length;
      const avoidanceDraw = state.tagAvoidanceDrawFrames?.at(-1)?.drawing;
      if (avoidanceDraw?.drawSequenceId === sequence.sequenceId)
        avoidanceDraw.drawnCount = sequence.drawnCardIds.length;
      summary.drawnCount += 1;
      const resourceControl = activeResourceControlIds(state);
      if (resourceControl.length)
        sequence.resourceControlSources = resourceControl;
      sequence.currentDrawTaxSourceIds = deps.drawTaxSourceIds(state);
      sequence.currentDrawTaxSourceIndex = 0;
      sequence.preDrawRezWindowPassed = false;
      sequence.drawTaxSourceCount = Math.max(
        sequence.drawTaxSourceCount,
        sequence.currentDrawTaxSourceIds.length,
      );
      summary.drawTaxSourceCount = Math.max(
        summary.drawTaxSourceCount,
        sequence.currentDrawTaxSourceIds.length,
      );
    }
  }

  function activeCrashEverettSourceId(
    state: GameState,
  ): CardInstanceId | undefined {
    return state.runner.rig.resources
      .filter(
        (cardId) =>
          deps.remainingReplacementLongtailKindForCard(state, cardId) ===
          "hidden_draw_keep_or_top_replacement",
      )
      .sort()[0];
  }

  function startCrashEverettDrawChoice(
    state: GameState,
    sourceCardId: CardInstanceId,
    drawnCardIds: readonly CardInstanceId[],
    originActionId = "",
  ): void {
    if (drawnCardIds.length === 0) return;
    if (state.pendingChoice)
      throw new Error("Es ist bereits eine Choice offen.");
    const options = drawnCardIds.flatMap((cardId) => {
      const title = deps.definitionFor(state, cardId).title;
      return [
        {
          id: `trash_${cardId}`,
          label: `${title} trashen`,
          publicLabel: "Gezogene Karte trashen",
          value: `${cardId}:trash`,
          metadata: { cardTitle: title, optionKind: "trash" },
        },
        {
          id: `top_${cardId}`,
          label: `${title} oben auf den Stack legen`,
          publicLabel: "Gezogene Karte oben auf den Stack legen",
          value: `${cardId}:top`,
          metadata: { cardTitle: title, optionKind: "top_of_stack" },
        },
      ];
    });
    state.pendingChoice = {
      choiceId: `p3_61_crash_draw_${state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource("p3_61.crash_draw", {
        sourceCardId,
        drawnCardIds,
        stateVersion: state.stateVersion + 1,
      }),
      sourceCardInstanceId: sourceCardId,
      sourceCardDefinitionId: deps.definitionFor(state, sourceCardId).id,
      continuation: {
        family: "runner_hidden_draw_keep_or_top_replacement",
        originActionId,
        sourceCardInstanceId: sourceCardId,
        sourceCardDefinitionId: deps.definitionFor(state, sourceCardId).id,
        drawnCardInstanceIds: [...drawnCardIds],
        createdAtStateVersion: state.stateVersion + 1,
      },
      prompt: "Crash Everett: gezogene Karte waehlen",
      presentationKey: "crash_draw",
      kind: "select_option",
      options,
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };
  }

  function drawRunnerCards(
    state: GameState,
    amount: number,
    drawTaxDecision: DrawTaxDecision = "auto",
  ): RunnerDrawSummary {
    if (state.runnerDrawSequence)
      throw new Error("Es ist bereits eine Runner-Ziehsequenz aktiv.");
    const crashSourceId =
      amount > 0 ? activeCrashEverettSourceId(state) : undefined;
    const drawAmount = amount + (crashSourceId ? 1 : 0);
    if (
      drawAmount > 0 &&
      (deps.drawTaxSourceIds(state).length > 0 ||
        affordableUnrezzedDrawTaxSourceIds(state).length > 0 ||
        activeResourceControlIds(state).length > 0)
    ) {
      state.runnerDrawSequence = {
        sequenceId: state.stateVersion + 1,
        originActionId: "",
        remainingDrawCount: drawAmount,
        drawnCardIds: [],
        currentDrawTaxSourceIds: [],
        currentDrawTaxSourceIndex: 0,
        preDrawRezWindowPassed: false,
        drawTaxSourceCount: 0,
        drawTaxCreditsPaid: 0,
        drawTaxTagsAdded: 0,
        ...(crashSourceId ? { crashEverettSourceCardId: crashSourceId } : {}),
      };
      return continueRunnerDrawSequence(state);
    }
    const drawn: CardInstanceId[] = [];
    for (let index = 0; index < drawAmount; index += 1) {
      const cardId = drawRunnerCardIntoGrip(state, drawTaxDecision);
      if (!cardId) break;
      drawn.push(cardId);
    }
    const summary: RunnerDrawSummary = { drawnCount: drawn.length, drawTaxSourceCount: 0 };
    if (crashSourceId && drawn.length) {
      startCrashEverettDrawChoice(state, crashSourceId, drawn);
      summary.replacement = { sourceCardId: crashSourceId, extraDrawn: drawn.length === drawAmount ? 1 : 0 };
    }
    return summary;
  }

  function resolveRunnerDrawSequenceChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    const sequence = state.runnerDrawSequence;
    if (!choice || !sequence)
      throw new Error("Es ist keine Ziehsteuer-Auswahl offen.");
    if (
      isChoiceSourceOf(choice.source, "runner_draw.resource_control_discard")
    ) {
      resolveResourceControlDiscard(state, legalAction, playerAction, sequence);
      return publishDrawRemainder(state, legalAction);
    }
    if (isChoiceSourceOf(choice.source, "runner_draw.draw_tax_rez")) {
      resolveRunnerDrawTaxRezChoice(state, legalAction, playerAction, choice);
      return;
    }
    if (!isChoiceSourceOf(choice.source, "runner_draw.draw_tax"))
      throw new Error("Es ist keine Ziehsteuer-Auswahl offen.");
    if (choice.side !== "runner" || legalAction.side !== "runner")
      throw new Error("Nur der Runner darf die Ziehsteuer auflösen.");
    const { sequenceId, sourceCardId, sourceIndex } =
      readChoiceBindings(choice.source, "runner_draw.draw_tax") ?? {};
    if (sequenceId !== sequence.sequenceId)
      throw new Error("Die Runner-Ziehsequenz ist veraltet.");
    const expectedSourceId =
      sequence.currentDrawTaxSourceIds[sequence.currentDrawTaxSourceIndex];
    if (
      !sourceCardId ||
      expectedSourceId !== sourceCardId ||
      sourceIndex !== sequence.currentDrawTaxSourceIndex
    )
      throw new Error("Die Quelle der Ziehsteuer ist veraltet.");
    const selected = deps.selectedChoiceIds(playerAction.selectedChoices)[0];
    if (!choice.options.some((option) => option.id === selected))
      throw new Error("Die Auswahl zur Ziehsteuer ist ungültig.");

    let creditsPaid = 0;
    let tagsAdded = 0;
    if (selected === "pay_credit") {
      creditsPaid = runnerDrawTaxCost(state, sourceCardId);
      if (state.runner.credits < creditsPaid)
        throw new Error("Die Ziehsteuer kann nicht bezahlt werden.");
      deps.spendCredits(state, "runner", creditsPaid);
      sequence.drawTaxCreditsPaid += creditsPaid;
    } else if (selected === "take_tag") {
      // The draw sequence owns the continuation because the Add-Tag window can
      // span several runner choices before the draw may continue.
    } else {
      throw new Error("Die Ziehsteuer braucht Zahlung oder Tag.");
    }

    const sourceCount = sequence.currentDrawTaxSourceIds.length;
    sequence.currentDrawTaxSourceIndex += 1;
    delete state.pendingChoice;
    if (selected === "take_tag") {
      const runnerTagsBefore = state.runner.tags;
      state.pendingAddTagContinuation = {
        kind: "runner_draw_tax",
        sequenceId: sequence.sequenceId,
        sourceCardId: sourceCardId as CardInstanceId,
        sourceIndex: Number(sourceIndex),
        runnerTagsBefore,
      };
      const tax = state.pendingAddTagContinuation;
      const suspended = deps.addRunnerTagsWithPrevention(
        state,
        legalAction,
        1,
        deps.definitionFor(state, sourceCardId as CardInstanceId).id,
      );
      if (tax.receiptPublished) {
        if (!suspended && !state.winner) {
          delete state.pendingAddTagContinuation;
          publishDrawRemainder(state, legalAction);
        }
        return;
      }
      if (suspended) {
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          sourceDefinitionId: deps.definitionFor(
            state,
            sourceCardId as CardInstanceId,
          ).id,
          drawTaxDecision: "tag",
          drawTaxSourceCount: sourceCount,
          drawTaxCreditsPaid: 0,
          drawTaxTagsAdded: 0,
          drawTaxTags: 0,
          runnerCreditsAfter: state.runner.credits,
          runnerTagsAfter: state.runner.tags,
        };
        return;
      }
      delete state.pendingAddTagContinuation;
      tagsAdded = Math.max(0, state.runner.tags - runnerTagsBefore);
      sequence.drawTaxTagsAdded += tagsAdded;
    }
    publishDrawRemainder(state, legalAction);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      sourceDefinitionId: deps.definitionFor(state, sourceCardId).id,
      drawTaxDecision: selected === "pay_credit" ? "pay" : "tag",
      drawTaxSourceCount: sourceCount,
      drawTaxCreditsPaid: creditsPaid,
      drawTaxTagsAdded: tagsAdded,
      drawTaxTags: tagsAdded,
      runnerCreditsAfter: state.runner.credits,
      runnerTagsAfter: state.runner.tags,
    };
  }

  function resumeResourceControlAfterCreditReplacement(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    const sequence = state.runnerDrawSequence;
    if (
      !sequence?.resourceControlAwaitingCreditReplacement ||
      state.pendingChoice ||
      state.eventModificationWindow ||
      state.pendingCorpCreditGainReplacement
    )
      return;
    delete sequence.resourceControlAwaitingCreditReplacement;
    publishDrawRemainder(state, legalAction);
  }

  function publishDrawRemainder(state: GameState, action: LegalAction): void {
    const source = state.runnerDrawSequence?.publicDrawSource;
    const summary = continueRunnerDrawSequence(state);
    action.payload = { ...action.payload, ...deps.runnerDrawSummaryPublicPayload(state, summary) };
    if (source === undefined || summary.drawnCount === 0) return;
    const effects = (action.resolvedEffects ??= []);
    const pending = state.pendingRunnerOnPlay;
    if (pending?.freeMaintenanceChronicle && source === pending.sourceDefinitionId)
      reportFreeMaintenance(state, action, pending.freeMaintenanceChronicle, pending.sourceDefinitionId, "pending", [effects.length]);
    effects.push(resolvedDrawCardsEffect({
      effectId: `runner_draw.${state.stateVersion + 1}.${effects.length}`,
      side: "runner",
      amount: summary.drawnCount,
      reason: source === "basic_action" ? "basic_draw" : "runner_draw_continuation",
      ...(source !== "basic_action" && { sourceDefinitionId: source }),
    }));
  }

  function resumeRunnerDrawSequenceAfterTagPrevention(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    const continuation = state.pendingAddTagContinuation;
    const sequence = state.runnerDrawSequence;
    if (!continuation || continuation.kind !== "runner_draw_tax" || !sequence)
      throw new Error("Es ist keine Runner-Zieh-Tag-Fortsetzung offen.");
    if (
      sequence.sequenceId !== continuation.sequenceId ||
      sequence.currentDrawTaxSourceIndex !== continuation.sourceIndex + 1 ||
      sequence.currentDrawTaxSourceIds[continuation.sourceIndex] !==
        continuation.sourceCardId
    )
      throw new Error("Die Runner-Zieh-Tag-Fortsetzung ist veraltet.");
    delete state.pendingAddTagContinuation;
    if (continuation.receiptPublished) return publishDrawRemainder(state, legalAction);
    const tagsAdded = Math.max(
      0,
      state.runner.tags - continuation.runnerTagsBefore,
    );
    sequence.drawTaxTagsAdded += tagsAdded;
    publishDrawRemainder(state, legalAction);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      // Applying prevention already names the paid source. The tax is its public cause.
      ...(legalAction.payload?.eventModificationDecision !== "apply" && {
        sourceDefinitionId: deps.definitionFor(state, continuation.sourceCardId).id,
      }),
      drawTaxDecision: "tag",
      drawTaxSourceCount: sequence.currentDrawTaxSourceIds.length,
      drawTaxCreditsPaid: 0,
      drawTaxTagsAdded: tagsAdded,
      drawTaxTags: tagsAdded,
      runnerCreditsAfter: state.runner.credits,
      runnerTagsAfter: state.runner.tags,
    };
  }


  function resolveRunnerDrawTaxRezChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
    choice: ChoiceRequest,
  ): void {
    const sequence = state.runnerDrawSequence;
    if (!sequence) throw new Error("Es ist keine Runner-Ziehsequenz aktiv.");
    if (choice.side !== "corp" || legalAction.side !== "corp")
      throw new Error("Nur die Korp darf City Surveillance rezzen.");
    if (
      readChoiceBindings(choice.source, "runner_draw.draw_tax_rez")
        ?.sequenceId !== sequence.sequenceId
    )
      throw new Error("Die Runner-Ziehsequenz ist veraltet.");
    const selected = deps.selectedChoiceIds(playerAction.selectedChoices)[0];
    if (!choice.options.some((option) => option.id === selected))
      throw new Error("Die City-Surveillance-Rez-Auswahl ist ungueltig.");
    delete state.pendingChoice;
    if (selected === "pass") {
      sequence.preDrawRezWindowPassed = true;
      return publishDrawRemainder(state, legalAction);
    }

    const sourceCardId = selected?.startsWith("rez_")
      ? (selected.slice("rez_".length) as CardInstanceId)
      : undefined;
    if (!sourceCardId)
      throw new Error("Die City-Surveillance-Rez-Auswahl ist ungueltig.");
    if (!affordableUnrezzedDrawTaxSourceIds(state).includes(sourceCardId))
      throw new Error("City Surveillance kann nicht mehr gerezzt werden.");
    const instance = deps.mustInstance(state.cardInstances, sourceCardId);
    const definition = deps.definitionFor(state, sourceCardId);
    const rezCost = deps.rezCostForCard(state, sourceCardId);
    deps.spendCredits(state, "corp", rezCost);
    state.cardInstances[sourceCardId] = {
      ...instance,
      faceup: true,
      rezzed: true,
    };
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      sourceDefinitionId: definition.id,
      rezCostPaid: rezCost,
      corpCreditsAfter: state.corp.credits,
    };
    const effects = (legalAction.resolvedEffects ??= []);
    effects.push({
      effectId: `choice_rez.${state.stateVersion + 1}.${effects.length}`,
      kind: "rez_card", visibility: "public", side: "corp", reason: "choice",
      paidCredits: rezCost,
      sourceDefinitionId: definition.id, cardDefinitionId: definition.id,
      sourceTitle: definition.title, cardTitle: definition.title,
    });
    deps.executeCardImplementationLifecycleEffects(
      deps.cardImplementationRuntimeDeps,
      state,
      legalAction,
      definition,
      sourceCardId,
      "on_rez",
    );
    publishDrawRemainder(state, legalAction);
  }

  function resolveCrashEverettDrawChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    if (!choice || !isChoiceSourceOf(choice.source, "p3_61.crash_draw"))
      throw new Error("Es ist keine Crash-Everett-Choice offen.");
    if (choice.side !== "runner" || legalAction.side !== "runner")
      throw new Error("Nur der Runner darf Crash Everett nutzen.");
    const { sourceCardId, drawnCardIds = [] } =
      readChoiceBindings(choice.source, "p3_61.crash_draw") ?? {};
    if (
      !sourceCardId ||
      !state.runner.rig.resources.includes(sourceCardId) ||
      deps.remainingReplacementLongtailKindForCard(state, sourceCardId) !==
        "hidden_draw_keep_or_top_replacement"
    )
      throw new Error("Crash Everett ist nicht mehr installiert.");
    const selected =
      deps.selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
    const option = choice.options.find(
      (candidate) => candidate.id === selected,
    );
    const [cardId = "", disposition = ""] = String(option?.value ?? "").split(
      ":",
    );
    const legalDrawnCardIds = new Set<string>(drawnCardIds);
    if (!legalDrawnCardIds.has(cardId))
      throw new Error(
        "Die gewaehlte Karte wurde nicht in diesem Draw gezogen.",
      );
    if (!state.runner.grip.includes(cardId as CardInstanceId))
      throw new Error("Die gewaehlte Karte ist nicht mehr auf der Hand.");
    const sourceDefinition = deps.definitionFor(state, sourceCardId as CardInstanceId);
    const trashEffectId = legalAction.resolvedEffects?.length ?? 0;
    if (disposition === "trash") {
      trashRunnerGripCardToHeap(state, cardId as CardInstanceId, id => deps.removeFromAllZones(state, id));
      (legalAction.resolvedEffects ??= []).push({
        effectId: `runner.draw_replacement_trash.${trashEffectId}`,
        kind: "trash_card", side: "runner", visibility: "public",
        reason: "runner_draw_replacement",
        sourceDefinitionId: sourceDefinition.id,
        cardDefinitionId: deps.definitionFor(state, cardId as CardInstanceId).id,
      });
    } else if (disposition === "top") {
      deps.removeFromAllZones(state, cardId as CardInstanceId);
      state.runner.stack.unshift(cardId as CardInstanceId);
      state.cardInstances[cardId] = {
        ...deps.mustInstance(state.cardInstances, cardId as CardInstanceId),
        faceup: false,
        rezzed: false,
        zone: { side: "runner", zone: "stack" },
      };
    } else {
      throw new Error("Crash Everett braucht Trash oder Stack-Top.");
    }
    delete state.pendingChoice;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      choiceVisibility: "hidden_info_barrier",
      drawReplacementSourceDefinitionId: sourceDefinition.id,
      drawReplacementSourceTitle: sourceDefinition.title,
      sourceDefinitionId: sourceDefinition.id,
      crashEverettDisposition: disposition,
      ...(disposition === "trash"
        ? {
            trashedCount: 1,
            destinationZone: "heap",
            drawReplacementTrashEffectId: trashEffectId,
          }
        : { returnedToStackTop: true, destinationZone: "stack" }),
    };
  }

  return {
    discardRandomCorpHqCards,
    trashRunnerInstalledProgram,
    runnerProgramUsesMemory,
    trashRunnerInstalledCardToHeap,
    trashRunnerInstalledCardsToHeapBatch,
    returnRunnerInstalledCardToGrip,
    removeRunnerInstalledCardFromGame,
    returnRunnerInstalledProgramsToGrip,
    returnRunnerInstalledProgramsToGripForAccess,
    trashCorpInstalledCardToArchives,
    cleanupCorpRootAgendaOrNodeCapacityAfterLeavePlay,
    resolveFortCapacityCleanupChoice,
    drawRunnerCard,
    activeCrashEverettSourceId,
    startCrashEverettDrawChoice,
    drawRunnerCards,
    resolveCrashEverettDrawChoice,
    resolveRunnerDrawSequenceChoice,
    resumeResourceControlAfterCreditReplacement,
    resumeRunnerDrawSequenceAfterTagPrevention,
  };
}
