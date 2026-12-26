import { requireStoredAccessTrashOffer } from "../run/stored-access-trash-run";
import { assertRunnerMayTrashAccessedCorpCards } from "../../ability-engine/runner-corp-trash-prohibition";
import { orderFortTrashProtectionSourceLast, runnerTrashBlockedInFort } from "../run/fort-trash-protection";
import { recordCorpProgramInstallMarkerOpportunity } from "../install/corp-program-install-marker";
import { applyRunnerScoreLicense } from "../install/runner-agenda-score-license";
import { applyAgendaSubtypeLicenseOnSteal } from "../install/runner-agenda-subtype-license";
import {
  requireCyberpunkBreachTrash,
  recordCyberpunkBreachTrash,
} from "./cyberpunk-breach";
import {
  installedAgendaStealDeclineSource,
  resolveAgendaAccessNoStealGain,
} from "./optional-agenda-steal";
import {
  bindChoiceSource,
  formatAccessProgramInstallRoute,
  isChoiceSourceOf,
  readChoiceBindings,
} from "@netgrid/shared";
import { startCorpAccessRecovery } from "../hidden-zone/corp-hand-archive";
import { delayedAgendaAccessReplacementEffect } from "./access-run-effects";
import type {
  CardDefinition,
  CardInstanceId,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import {
  availableRunnerAccessTrashCredits,
  currentAgendaAccessStealQuote,
  quoteUnscorableAgendaTrash,
  runnerCanPayCurrentAgendaSteal,
  effectiveAccessTrashCost,
  freeTrashAccessSourceForCurrentAccessCard,
} from "./access-actions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { hiddenRunnerResourceRevealPayload } from "../damage/damage-core";
import {
  closeRunnerCostPenaltySupportWindowForPayment,
  openRunnerCostPenaltySupportWindow,
} from "../payment/runner-payment-support";
import { selectedChoiceIds } from "../choices/choice-validation";
import {
  buildRunnerProgramInstallMemoryChoice,
  runnerInstalledProgramMemoryCost,
  resolveRunnerProgramInstallMemoryTrashSelection,
  runnerProgramInstallMemoryDeficit,
  parseRunnerProgramInstallMemoryContinuation,
} from "../install/runner-program-install-memory";
import {
  accessCurrentCard,
  completeCurrentBreachAccess,
} from "./access-breach-lifecycle";
import {
  mustRun,
  resolvedPayloadFor,
  type ActiveRun,
  type AccessExecutionResult,
  type AccessFlowHost,
} from "./access-flow-context";

export function handleAccessExecution(
  host: AccessFlowHost,
  legalAction: LegalAction,
): AccessExecutionResult {
  if (
    !host.state.run &&
    (legalAction.type === "access_card" ||
      legalAction.type === "steal_agenda" ||
      legalAction.type === "trash_accessed_card" ||
      legalAction.type === "decline_trash")
  ) {
    return { handled: false };
  }
  if (host.state.run?.accessedIceInstallation) {
    if (legalAction.type === "steal_agenda" || legalAction.type === "trash_accessed_card")
      throw Error("accessed_ice_installation_run_prohibits_accessed_card_steal_or_trash");
    if (legalAction.type === "decline_trash" && host.state.run.accessedCardId)
      return completeCurrentBreachAccess(host, "declined", legalAction);
  }
  switch (legalAction.type) {
    case "access_card":
      return accessCurrentCard(host, legalAction);
    case "steal_agenda": {
      if (
        legalAction.payload?.agendaAccessReplacement ===
        "install_as_runner_program"
      )
        return installAccessedAgendaAsRunnerProgram(
          host,
          host.state.run?.accessedCardId ?? "",
          legalAction,
        );
      const paidCredits = revalidateStealAgendaCost(host, legalAction);
      if (paidCredits > 0) {
        if (
          openRunnerCostPenaltySupportWindow(host.state, legalAction, {
            amount: paidCredits,
            availableWithoutSupport: host.state.runner.credits,
            context: "runner_steal_agenda",
          })
        )
          return { handled: true, stateChanged: true };
        closeRunnerCostPenaltySupportWindowForPayment(
          host.state,
          legalAction,
          paidCredits,
        );
      }
      host.payment.spendRunnerCredits(paidCredits);
      const result = stealAgenda(
        host,
        host.state.run?.accessedCardId ?? "",
        legalAction,
      );
      return { ...result, paidCredits };
    }
    case "trash_accessed_card":
      if (legalAction.payload?.hiddenResourceCurrentAccessTrash === true)
        return openMercenaryCurrentAccessTrashChoice(host, legalAction);
      return trashAccessedCard(
        host,
        host.state.run?.accessedCardId ?? "",
        legalAction,
      );
    case "decline_trash":
      return declineCurrentAccess(host, legalAction);
    default:
      return { handled: false };
  }
}

const MERCENARY_CURRENT_ACCESS_TRASH_CHOICE_PREFIX =
  "card_implementation.current_access_free_trash";

function mercenaryCurrentAccessEligibleCardIds(
  host: AccessFlowHost,
): CardInstanceId[] {
  const run = mustRun(host);
  const breach = run.breach;
  const candidates = breach
    ? breach.queue
        .filter(
          (entry, index) =>
            index <= breach.currentIndex &&
            (entry.status === "accessed" || entry.status === "declined"),
        )
        .map((entry) => entry.cardInstanceId)
    : run.accessedCardId
      ? [run.accessedCardId]
      : [];
  return [...new Set(candidates)].filter((cardId) => {
    const instance = host.state.cardInstances[cardId];
    return instance?.zone.side === "corp" && instance.zone.zone !== "archives" &&
      !(instance.zone.zone === "hq" && breach?.queue.some((entry) => entry.cardInstanceId === cardId && entry.zone === "remote_root")) &&
      !runnerTrashBlockedInFort(host.state, cardId);
  });
}

function openMercenaryCurrentAccessTrashChoice(
  host: AccessFlowHost,
  legalAction: LegalAction,
): AccessExecutionResult {
  assertRunnerMayTrashAccessedCorpCards(host.state);
  const run = mustRun(host);
  const sourceCardId = String(
    legalAction.payload?.hiddenResourceSourceCardId ?? "",
  ) as CardInstanceId;
  const sourceInstance = host.state.cardInstances[sourceCardId];
  if (
    !sourceInstance ||
    sourceInstance.controller !== "runner" ||
    !host.state.runner.rig.resources.includes(sourceCardId)
  )
    throw new Error("Die Mercenary-Subcontract-Quelle ist nicht installiert.");
  const sourceDefinition = host.cards.definitionFor(sourceCardId);
  const utility = cardImplementationForDefinitionId(
    sourceDefinition.id,
  )?.runnerUtilityLongtail;
  if (utility?.kind !== "hidden_resource_current_access_free_trash")
    throw new Error("Die Hidden-Resource-Faehigkeit passt nicht zur Quelle.");
  if (utility.cost.kind !== "credit_and_trash_source")
    throw new Error("Die Hidden-Resource-Kosten passen nicht zur Quelle.");
  const expectedCost = Math.max(0, Math.floor(utility.cost.amount));
  if ((legalAction.costs[0]?.credits ?? 0) !== expectedCost)
    throw new Error("Die Hidden-Resource-Kosten sind nicht mehr gueltig.");
  if (
    legalAction.payload?.accessTrashCostOverride !== 0 ||
    legalAction.payload?.freeAccessTrash !== true
  )
    throw new Error(
      "Der Hidden-Resource-Trash ist kein gueltiger kostenloser Trash.",
    );
  const eligibleCardIds = mercenaryCurrentAccessEligibleCardIds(host);
  if (eligibleCardIds.length === 0)
    throw new Error(
      "Es gibt keine aktuell zugreifbare Karte fuer diese Faehigkeit.",
    );
  if (
    expectedCost > 0 &&
    openRunnerCostPenaltySupportWindow(host.state, legalAction, {
      amount: expectedCost,
      availableWithoutSupport: host.state.runner.credits,
      context: "runner_access_trash",
    })
  )
    return { handled: true, stateChanged: true };
  if (host.state.runner.credits < expectedCost)
    throw new Error("Runner kann die Hidden-Resource-Kosten nicht bezahlen.");
  closeRunnerCostPenaltySupportWindowForPayment(
    host.state,
    legalAction,
    expectedCost,
  );
  host.payment.spendRunnerCredits(expectedCost);
  const revealPayload = hiddenRunnerResourceRevealPayload(
    host.state,
    sourceCardId,
  );
  host.zones.trashRunnerInstalledCardToHeap(sourceCardId);
  const choiceId = `current_access_free_trash_${host.state.stateVersion + 1}`;
  host.state.pendingChoice = {
    choiceId,
    side: "runner",
    source: bindChoiceSource(MERCENARY_CURRENT_ACCESS_TRASH_CHOICE_PREFIX, {
      runId: run.runId,
      sourceCardId,
      sourceDefinitionId: sourceDefinition.id,
    }),
    prompt: "Eine oder mehrere aktuell zugreifbare Karten trashen",
    kind: "select_cards",
    options: eligibleCardIds.map((cardId) => ({
      id: cardId,
      label: host.cards.definitionFor(cardId).title,
      cardId,
    })),
    minSelections: 1,
    maxSelections: eligibleCardIds.length,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  host.state.activeSide = "runner";
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...revealPayload,
    choiceId,
    sourceTrashed: true,
    trashedCardDefinitionId: sourceDefinition.id,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "proteus_hidden_current_access_free_trash_choice",
    currentAccessTrashCandidateCount: eligibleCardIds.length,
  };
  return {
    handled: true,
    stateChanged: true,
    ...resolvedPayloadFor(legalAction),
  };
}

export function resolveMercenaryCurrentAccessTrashChoice(
  host: AccessFlowHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  assertRunnerMayTrashAccessedCorpCards(host.state);
  const choice = host.state.pendingChoice;
  if (
    !isChoiceSourceOf(
      choice?.source,
      MERCENARY_CURRENT_ACCESS_TRASH_CHOICE_PREFIX,
    )
  )
    throw new Error("Die Current-Access-Trash-Choice ist nicht offen.");
  const { runId, sourceCardId, sourceDefinitionId } =
    readChoiceBindings(
      choice.source,
      MERCENARY_CURRENT_ACCESS_TRASH_CHOICE_PREFIX,
    ) ?? {};
  const run = mustRun(host);
  if (run.runId !== runId)
    throw new Error(
      "Die Current-Access-Trash-Choice gehoert zu einem anderen Run.",
    );
  const sourceInstance = sourceCardId
    ? host.state.cardInstances[sourceCardId]
    : undefined;
  if (
    !sourceInstance ||
    sourceInstance.definitionId !== sourceDefinitionId ||
    sourceInstance.zone.side !== "runner" ||
    sourceInstance.zone.zone !== "heap"
  )
    throw new Error("Die bezahlte Current-Access-Trash-Quelle ist ungueltig.");
  const selectedIds = selectedChoiceIds(playerAction.selectedChoices).map(
    (id) => id as CardInstanceId,
  );
  const eligibleIds = new Set(mercenaryCurrentAccessEligibleCardIds(host));
  if (selectedIds.some((cardId) => !eligibleIds.has(cardId)))
    throw new Error("Ein Current-Access-Trash-Ziel ist nicht mehr gueltig.");

  const currentCardId = run.accessedCardId;
  const priorSelectedIds = selectedIds.filter(
    (cardId) => cardId !== currentCardId,
  );
  if (run.breach && priorSelectedIds.length > 0) {
    const selectedSet = new Set(priorSelectedIds);
    run.breach = {
      ...run.breach,
      queue: run.breach.queue.map((entry) =>
        selectedSet.has(entry.cardInstanceId)
          ? { ...entry, status: "trashed" as const }
          : entry,
      ),
      accessedSummaries: run.breach.accessedSummaries.map((summary) => {
        const entry = run.breach?.queue.find(
          (candidate) => candidate.entryId === summary.entryId,
        );
        return entry && selectedSet.has(entry.cardInstanceId)
          ? { ...summary, status: "trashed" as const }
          : summary;
      }),
    };
  }

  const trashedDefinitionIds: number[] = [];
  const installedTrashedIds: string[] = [];
  for (const cardId of orderFortTrashProtectionSourceLast(host.state, selectedIds)) {
    const definition = host.cards.definitionFor(cardId);
    const instance = host.cards.cardInstanceFor(cardId);
    if (instance.zone.side === "corp" && instance.zone.zone === "serverRoot")
      installedTrashedIds.push(cardId);
    if (
      instance.zone.side === "corp" &&
      instance.zone.zone === "serverRoot" &&
      instance.zone.serverId === (run.breach?.serverId ?? run.attackedServerId)
    )
      host.steal.snapshotPersistentStealCostModifiersForSource(
        cardId,
        instance.zone.serverId,
        legalAction,
      );
    host.trash.trashCorpInstalledCardToArchives(cardId, legalAction);
    recordAccessTrashConsequences(host, cardId, definition);
    trashedDefinitionIds.push(definition.id);
  }
  delete host.state.pendingChoice;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "proteus_hidden_current_access_free_trash_resolved",
    currentAccessTrashCount: selectedIds.length,
    currentAccessTrashDefinitionIds: trashedDefinitionIds.join(","),
  };

  const completesCurrent =
    !!currentCardId && selectedIds.includes(currentCardId);
  if (completesCurrent)
    resolveAgendaAccessNoStealGain(
      host.state,
      host.cards.definitionFor(currentCardId),
      legalAction,
    );
  if (
    startCorpAccessRecovery(host.state, installedTrashedIds, completesCurrent)
  )
    return;
  if (completesCurrent) {
    completeCurrentBreachAccess(host, "trashed", legalAction);
    return;
  }
  host.state.activeSide = "runner";
}

export function revalidateStealAgendaCost(
  host: AccessFlowHost,
  legalAction: LegalAction,
): number {
  const run = mustRun(host);
  const accessedCardId = run.accessedCardId;
  if (!accessedCardId)
    throw new Error("Keine aktuell accessete Agenda zum Stehlen.");
  const definition = host.cards.definitionFor(accessedCardId);
  if (definition.type !== "agenda")
    throw new Error("Die aktuell accessete Karte ist keine Agenda.");
  const quote = currentAgendaAccessStealQuote(host.state, run, definition);
  const paidCredits = legalAction.costs[0]?.credits ?? 0;
  if (paidCredits !== quote.totalCost)
    throw new Error("Die Steal-Kosten sind nicht mehr gueltig.");
  if (!runnerCanPayCurrentAgendaSteal(host.state, paidCredits))
    throw new Error("Der Runner kann die Steal-Kosten nicht zahlen.");
  return paidCredits;
}

export function stealAgenda(
  host: AccessFlowHost,
  cardId: string,
  legalAction?: LegalAction,
): AccessExecutionResult {
  if (!cardId) throw new Error("Keine Agenda wird accessed.");
  const run = mustRun(host);
  attachAccessOriginPayload(legalAction, run);
  if (delayedAgendaAccessReplacementEffect(run)) {
    return delayAgendaAccessReplacementScore(
      host,
      cardId as CardInstanceId,
      legalAction,
    );
  }
  const flags = host.runner.ensureTurnFlags();
  flags.stoleAgendaThisTurn = true;
  flags.stolenAgendaAdvancementCountersThisTurn =
    Math.max(
      0,
      Math.floor(flags.stolenAgendaAdvancementCountersThisTurn ?? 0),
    ) +
    Math.max(
      0,
      Math.floor(
        host.cards.cardInstanceFor(cardId as CardInstanceId)
          .advancementCounters,
      ),
    );
  const definition = host.cards.definitionFor(cardId as CardInstanceId);
  if (host.cards.cardHasSubtype(definition, "research"))
    flags.stoleResearchAgendaThisTurn = true;
  if (host.cards.cardHasSubtype(definition, "gray_ops"))
    flags.stoleGrayOpsAgendaThisTurn = true;
  if (host.cards.cardHasSubtype(definition, "black_ops")) {
    flags.stoleBlackOpsAgendaThisTurn = true;
    if (host.state.run)
      host.state.run.liberatedBlackOpsAgendaCount =
        Math.max(
          0,
          Math.floor(host.state.run.liberatedBlackOpsAgendaCount ?? 0),
        ) + 1;
  }
  host.zones.removeFromAllZones(cardId as CardInstanceId);
  applyPendingAgendaPointBonusToStolenAgenda(
    host,
    cardId as CardInstanceId,
    legalAction,
  );
  applyAgendaSubtypeLicenseOnSteal(
    host.state,
    cardId as CardInstanceId,
    definition,
    legalAction,
  );
  const agendaPointValue = host.steal.agendaPointsForScoredCard(
    cardId as CardInstanceId,
  );
  const agendaDebt = Math.max(
    0,
    Math.floor(host.state.runnerAgendaPointsToForfeit ?? 0),
  );
  let paidDebt = 0;
  if (agendaDebt > 0) {
    paidDebt = Math.min(agendaDebt, agendaPointValue);
    host.state.runnerAgendaPointsToForfeit = agendaDebt - paidDebt;
    if (legalAction) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        v1919RunnerEventAbility: "future_agenda_point_forfeit",
        futureAgendaPointForfeitPaid: paidDebt,
        futureAgendaPointForfeitPending: host.state.runnerAgendaPointsToForfeit,
        spentAgendaCardId: cardId,
      };
    }
  }
  flags.stolenAgendaIdsThisTurn = [
    ...new Set([
      ...(flags.stolenAgendaIdsThisTurn ?? []),
      cardId as CardInstanceId,
    ]),
  ];
  host.state.runner.scoreArea.push(cardId as CardInstanceId);
  host.state.cardInstances[cardId] = {
    ...host.cards.cardInstanceFor(cardId as CardInstanceId),
    faceup: true,
    rezzed: true,
    ...(paidDebt > 0
      ? {
          agendaPointsSpent:
            Math.max(
              0,
              Math.floor(
                host.cards.cardInstanceFor(cardId as CardInstanceId)
                  .agendaPointsSpent ?? 0,
              ),
            ) + paidDebt,
        }
      : {}),
    zone: { side: "runner", zone: "scoreArea" },
  };
  applyRunnerScoreLicense(host.state, cardId as CardInstanceId, legalAction);
  if (host.state.run?.breach) {
    return {
      ...completeCurrentBreachAccess(host, "stolen", legalAction),
      stolenAgendaId: cardId as CardInstanceId,
      ...resolvedPayloadFor(legalAction),
    };
  }
  host.run.finishRun(true, legalAction);
  return {
    handled: true,
    stolenAgendaId: cardId as CardInstanceId,
    runFinished: true,
    accessFinished: true,
    ...resolvedPayloadFor(legalAction),
    stateChanged: true,
  };
}

export function installAccessedAgendaAsRunnerProgram(
  host: AccessFlowHost,
  cardId: string,
  legalAction: LegalAction,
): AccessExecutionResult {
  if (!cardId) throw new Error("Keine Agenda wird accessed.");
  const sourceCardId = cardId as CardInstanceId;
  const run = mustRun(host);
  attachAccessOriginPayload(legalAction, run);
  const definition = host.cards.definitionFor(sourceCardId);
  const replacement = cardImplementationForDefinitionId(
    definition.id,
  )?.agendaAccessReplacement;
  if (
    definition.type !== "agenda" ||
    replacement?.kind !== "install_as_runner_program" ||
    !replacement.scoreAsAgendaAction ||
    !replacement.removeFromGameOnLeavePlay
  )
    throw new Error(
      "Diese Agenda kann nicht als Runner-Programm installiert werden.",
    );
  const memoryCost = Math.max(0, Math.floor(replacement.memoryCost));
  if (
    Number(legalAction.payload?.installedRunnerProgramMemoryCost) !== memoryCost
  )
    throw new Error("Die Installationskosten passen nicht mehr zur Agenda.");
  const memoryDeficit = runnerProgramInstallMemoryDeficit({
    memoryUsed: host.state.runner.memoryUsed,
    targetMemoryCost: memoryCost,
    memoryLimit: runnerMemoryLimit(host.state),
  });
  if (memoryDeficit > 0) {
    const trashableIds = host.state.runner.rig.programs.filter((cardId) =>
      host.cards.runnerProgramUsesMemory(cardId),
    );
    host.state.pendingChoice = buildRunnerProgramInstallMemoryChoice({
      stateVersion: host.state.stateVersion,
      kind: "access",
      targetCardId: sourceCardId,
      originalChoiceId: legalAction.actionId,
      originalChoiceSource: formatAccessProgramInstallRoute(sourceCardId, memoryCost),
      options: trashableIds.map((cardId) => ({
        id: `card_${cardId}`,
        label: host.cards.definitionFor(cardId).title,
        value: cardId,
      })),
    });
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      installDeferredForMemory: true,
      memoryToFree: memoryDeficit,
    };
    return { handled: true, stateChanged: true };
  }
  host.zones.removeFromAllZones(sourceCardId);
  // The new installation starts without counters of the one it leaves.
  const instance = host.cards.cardInstanceFor(sourceCardId);
  host.state.runner.rig.programs.push(sourceCardId);
  host.state.runner.memoryUsed += memoryCost;
  host.state.cardInstances[sourceCardId] = {
    ...instance,
    controller: "runner",
    faceup: true,
    rezzed: true,
    zone: { side: "runner", zone: "rig" },
    installedAsRunnerProgram: {
      memoryCost,
      scoreAsAgendaAction: true,
      removeFromGameOnLeavePlay: true,
      originalType: "agenda",
    },
  };
  recordCorpProgramInstallMarkerOpportunity(host.state, sourceCardId, definition.id);
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    agendaAccessReplacement: "install_as_runner_program",
    installedAsRunnerProgram: true,
    installedRunnerProgramMemoryCost: memoryCost,
    runnerMemoryUsedAfter: host.state.runner.memoryUsed,
    sourceDefinitionId: definition.id,
  };
  if (host.state.run?.breach) {
    return {
      ...completeCurrentBreachAccess(host, "stolen", legalAction),
      accessedCardId: sourceCardId,
      ...resolvedPayloadFor(legalAction),
    };
  }
  host.run.finishRun(true, legalAction);
  return {
    handled: true,
    accessedCardId: sourceCardId,
    runFinished: true,
    accessFinished: true,
    ...resolvedPayloadFor(legalAction),
    stateChanged: true,
  };
}

export function resolveAccessProgramInstallMemoryChoice(
  host: AccessFlowHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): AccessExecutionResult {
  const choice = host.state.pendingChoice;
  const memory = parseRunnerProgramInstallMemoryContinuation(choice?.source);
  if (!choice || memory?.kind !== "access")
    throw new Error("Es ist keine Access-MU-Installationschoice offen.");
  const continuationTarget = memory.targetCardId;
  const targetDefinition = host.cards.definitionFor(continuationTarget);
  const replacement = cardImplementationForDefinitionId(
    targetDefinition.id,
  )?.agendaAccessReplacement;
  if (replacement?.kind !== "install_as_runner_program")
    throw new Error("Die Access-MU-Installationsquelle ist nicht mehr legal.");
  const selectedOptionIds = selectedChoiceIds(playerAction.selectedChoices);
  const selection = resolveRunnerProgramInstallMemoryTrashSelection({
    choice,
    selectedOptionIds,
    installedProgramIds: host.state.runner.rig.programs,
    memoryUsed: host.state.runner.memoryUsed,
    targetMemoryCost: replacement.memoryCost,
    memoryLimit: runnerMemoryLimit(host.state),
    memoryCostFor: (cardId) =>
      runnerInstalledProgramMemoryCost(
        host.cards.cardInstanceFor(cardId),
        host.cards.definitionFor(cardId),
      ),
    usesMemory: (cardId) => host.cards.runnerProgramUsesMemory(cardId),
  });
  const trashedDefinitionIds = selection.trashCardIds.map(
    (cardId) => host.cards.definitionFor(cardId).id,
  );
  for (const cardId of selection.trashCardIds)
    host.zones.trashRunnerInstalledCardToHeap(cardId);
  delete host.state.pendingChoice;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    cardId: selection.continuation.targetCardId,
    agendaAccessReplacement: "install_as_runner_program",
    installedRunnerProgramMemoryCost: replacement.memoryCost,
  };
  const result = installAccessedAgendaAsRunnerProgram(
    host,
    selection.continuation.targetCardId,
    legalAction,
  );
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    installDeferredForMemory: true,
    memoryFreed: selection.freedMemory,
    trashedCardDefinitionIds: trashedDefinitionIds.join(","),
  };
  return result;
}

export function applyPendingAgendaPointBonusToStolenAgenda(
  host: AccessFlowHost,
  cardId: CardInstanceId,
  legalAction?: LegalAction,
): void {
  const bonus = host.state.run?.nextAgendaAccessAgendaPointBonus;
  if (!bonus || bonus.cardId !== cardId) return;
  const instance = host.cards.cardInstanceFor(cardId);
  const existing = Math.max(0, Math.floor(instance.counters?.agenda ?? 0));
  host.state.cardInstances[cardId] = {
    ...instance,
    counters: {
      ...(instance.counters ?? {}),
      agenda: existing + bonus.amount,
    },
  };
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      nextAgendaAccessAgendaPointBonusAmount: bonus.amount,
      sourceDefinitionIds: bonus.sourceDefinitionIds.join(","),
      sourceTitles: bonus.sourceTitles.join(","),
      delayedEffectInstanceIds: bonus.sourceEffectInstanceIds.join(","),
    };
  }
}

export function delayAgendaAccessReplacementScore(
  host: AccessFlowHost,
  cardId: CardInstanceId,
  legalAction?: LegalAction,
): AccessExecutionResult {
  const run = mustRun(host);
  const replacementEffect = delayedAgendaAccessReplacementEffect(run);
  if (!replacementEffect)
    throw new Error("Es ist kein verzögerter Agenda-Access-Effekt aktiv.");
  const definition = host.cards.definitionFor(cardId);
  if (definition.type !== "agenda")
    throw new Error(
      "Der verzögerte Access-Effekt kann nur Agenda-Scoring verzögern.",
    );
  const serverId = run.breach?.serverId ?? run.attackedServerId;
  const zone = host.cards.cardInstanceFor(cardId).zone;
  if (
    zone.side !== "corp" ||
    zone.zone !== "serverRoot" ||
    zone.serverId !== serverId
  ) {
    throw new Error("Die verzögerte Agenda liegt nicht im betroffenen Remote.");
  }
  if (replacementEffect.serverId !== serverId)
    throw new Error("Der verzögerte Access-Effekt passt nicht zu diesem Fort.");
  const existing = host.state.delayedAccessEffects ?? [];
  if (!existing.some((entry) => entry.agendaId === cardId)) {
    host.state.delayedAccessEffects = [
      ...existing,
      {
        kind: "delayed_agenda_access_replacement",
        agendaId: cardId,
        serverId,
        sourceCardInstanceId: replacementEffect.sourceCardInstanceId,
        sourceDefinitionId: replacementEffect.sourceDefinitionId,
        resolveAt: "runner_start_turn",
      },
    ];
  }
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      agendaAccessReplacement: "delay_score_until_runner_next_turn_start",
      delayedAgendaAccessScoreScheduled: true,
      delayedAgendaAccessSourceDefinitionId:
        replacementEffect.sourceDefinitionId,
    };
  }
  if (host.state.run?.breach) {
    return completeCurrentBreachAccess(host, "declined", legalAction);
  }
  host.run.finishRun(true, legalAction);
  return {
    handled: true,
    accessFinished: true,
    runFinished: true,
    stateChanged: true,
  };
}

export function trashAccessedCard(
  host: AccessFlowHost,
  cardId: string,
  legalAction?: LegalAction,
): AccessExecutionResult {
  const run = mustRun(host);
  assertRunnerMayTrashAccessedCorpCards(host.state);
  const targetCardId = cardId as CardInstanceId;
  const stored = legalAction?.payload?.storedAccessTrashOfferSourceDefinitionId !== undefined
    ? requireStoredAccessTrashOffer(host.state,legalAction,targetCardId) : undefined;
  const cyberpunk =
    legalAction?.payload?.cyberpunkBreachTrashSource !== undefined
      ? requireCyberpunkBreachTrash(host.state, legalAction, targetCardId)
      : undefined;
  if (!cardId || run.accessedCardId !== targetCardId)
    throw new Error("Diese Karte wird aktuell nicht accessed.");
  if (runnerTrashBlockedInFort(host.state, targetCardId)) throw Error("runner_trash_blocked_in_fort");
  const agendaProgramTrash =
    legalAction?.payload?.agendaTrashProgramId !== undefined;
  if (agendaProgramTrash) {
    const current = quoteUnscorableAgendaTrash(host.accessActions);
    if (
      !current ||
      legalAction?.source !== targetCardId ||
      legalAction.payload?.agendaTrashProgramId !== current.sourceId ||
      legalAction.payload.agendaTrashProgramDefinitionId !==
        current.sourceDefinitionId ||
      legalAction.payload.agendaTrashProgramCapabilityId !==
        current.capabilityId ||
      legalAction.payload.agendaTrashProgramReason !== current.reason ||
      legalAction.payload.accessTrashCostOverride !== 0 ||
      legalAction.costs.length !== 0
    )
      throw Error("unscorable_agenda_trash_offer_changed");
  }
  attachAccessOriginPayload(legalAction, run);
  const definition = host.cards.definitionFor(cardId as CardInstanceId);
  const rawOverride = legalAction?.payload?.accessTrashCostOverride;
  const overrideCost =
    typeof rawOverride === "number"
      ? Math.max(0, Math.floor(rawOverride))
      : undefined;
  const effectiveCost = effectiveAccessTrashCost(
    host.accessActions,
    cardId as CardInstanceId,
  );
  const trashCost = overrideCost ?? effectiveCost.totalCost;
  const sourceZone = host.cards.cardInstanceFor(cardId as CardInstanceId).zone;
  if (sourceZone.side === "corp" && sourceZone.zone === "archives") {
    throw new Error(
      "Karten in Archives können beim Zugriff nicht getrasht werden.",
    );
  }
  const availableWithoutSupport = availableRunnerAccessTrashCredits(
    host.accessActions,
    cardId as CardInstanceId,
  );
  if (
    trashCost > 0 &&
    legalAction &&
    openRunnerCostPenaltySupportWindow(host.state, legalAction, {
      amount: trashCost,
      availableWithoutSupport,
      context: "runner_access_trash",
    })
  )
    return { handled: true, stateChanged: true };
  if (legalAction) {
    closeRunnerCostPenaltySupportWindowForPayment(
      host.state,
      legalAction,
      trashCost,
    );
  }
  const trashPayment = host.payment.spendRunnerAccessTrashCredits(
    trashCost,
    cardId as CardInstanceId,
  );
  if (legalAction && overrideCost === undefined) {
    const upgradeTrashRecurringCreditsSpent =
      definition.type === "upgrade" ? trashPayment.recurringSpent : 0;
    const poltergeistSpent =
      definition.type === "asset" ? trashPayment.recurringSpent : 0;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      accessTrashBaseCost: effectiveCost.baseCost,
      accessTrashCostModifier: effectiveCost.modifier,
      accessTrashTotalCost: trashCost,
      ...(effectiveCost.sourceDefinitionIds.length > 0
        ? {
            accessTrashCostSourceDefinitionIds:
              effectiveCost.sourceDefinitionIds.join(","),
            accessTrashCostSourceTitles: effectiveCost.sourceTitles.join(","),
          }
        : {}),
      ...(upgradeTrashRecurringCreditsSpent > 0
        ? {
            v1922RunnerProgramAbility: "upgrade_trash_recurring_credit",
            upgradeTrashRecurringCreditsSpent:
              upgradeTrashRecurringCreditsSpent,
            runnerCreditsSpent: trashPayment.runnerCreditsSpent,
          }
        : {}),
      ...(poltergeistSpent > 0
        ? {
            v1922RunnerProgramAbility:
              "poltergeist_node_trash_recurring_credit",
            poltergeistRecurringCreditsSpent: poltergeistSpent,
            runnerCreditsSpent: trashPayment.runnerCreditsSpent,
          }
        : {}),
    };
  }
  if (
    run &&
    sourceZone.side === "corp" &&
    sourceZone.zone === "serverRoot" &&
    sourceZone.serverId === (run.breach?.serverId ?? run.attackedServerId)
  ) {
    host.steal.snapshotPersistentStealCostModifiersForSource(
      cardId as CardInstanceId,
      sourceZone.serverId,
      legalAction,
    );
  }
  host.trash.trashCorpInstalledCardToArchives(
    cardId as CardInstanceId,
    legalAction,
  );
  if (
    agendaProgramTrash &&
    legalAction &&
    host.state.corp.archives.includes(targetCardId)
  )
    legalAction.payload = {
      ...legalAction.payload,
      agendaTrashProgramResolved: true,
    };
  recordAccessTrashConsequences(host, cardId as CardInstanceId, definition);
  resolveAgendaAccessNoStealGain(host.state, definition, legalAction);
  if (cyberpunk && legalAction) {
    if (!host.state.corp.archives.includes(targetCardId))
      throw Error("cyberpunk_breach_trash_missing");
    recordCyberpunkBreachTrash(
      host.state,
      legalAction,
      cyberpunk,
      definition.id,
    );
  } else if (stored && legalAction) {
    if (!host.state.corp.archives.includes(targetCardId)) throw Error("stored_access_trash_was_not_executed");
    stored.grant.used=true;
    legalAction.payload={...legalAction.payload,storedAccessTrashStage:"trashed",
      storedAccessTrashSourceDefinitionId:stored.grant.sourceDefinitionId,
      storedAccessTrashTargetDefinitionId:stored.definitionId,storedAccessTrashServerId:stored.grant.serverId};
  } else if (!agendaProgramTrash)
    consumeAccessTrashCounters(host, definition, legalAction);
  if (
    legalAction?.side === "runner" &&
    sourceZone.side === "corp" &&
    sourceZone.zone === "serverRoot" &&
    startCorpAccessRecovery(host.state, [targetCardId], true)
  )
    return { handled: true, stateChanged: true, trashedCardId: targetCardId };
  if (host.state.run?.breach) {
    return {
      ...completeCurrentBreachAccess(host, "trashed", legalAction),
      trashedCardId: cardId as CardInstanceId,
      ...resolvedPayloadFor(legalAction),
    };
  }
  host.run.finishRun(true, legalAction);
  return {
    handled: true,
    trashedCardId: cardId as CardInstanceId,
    accessFinished: true,
    runFinished: true,
    ...resolvedPayloadFor(legalAction),
    stateChanged: true,
  };
}

function recordAccessTrashConsequences(
  host: AccessFlowHost,
  _cardId: CardInstanceId,
  definition: CardDefinition,
): void {
  const run = host.state.run;
  if (
    definition.type === "asset" &&
    host.cards.cardHasSubtype(definition, "node")
  )
    host.runner.ensureTurnFlags().trashedNodeThisTurn = true;
  if (host.cards.cardHasSubtype(definition, "advertisement")) {
    host.runner.ensureTurnFlags().trashedAdvertisementThisTurn = true;
    if (run)
      run.trashedAdvertisementCount =
        Math.max(0, Math.floor(run.trashedAdvertisementCount ?? 0)) + 1;
  }
  if (host.cards.cardHasSubtype(definition, "black_ops") && run)
    run.trashedBlackOpsCount =
      Math.max(0, Math.floor(run.trashedBlackOpsCount ?? 0)) + 1;
  if (host.cards.cardHasSubtype(definition, "transactions"))
    host.runner.ensureTurnFlags().trashedTransactionsThisTurn = true;
}

export function attachAccessOriginPayload(
  legalAction: LegalAction | undefined,
  run: ActiveRun,
): void {
  if (!legalAction) return;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    serverId:
      run.breach?.serverId ?? run.accessServerOverride ?? run.attackedServerId,
  };
}

export function consumeAccessTrashCounters(
  host: AccessFlowHost,
  definition: CardDefinition,
  legalAction?: LegalAction,
): void {
  const run = host.state.run;
  if (!run || !legalAction?.payload?.freeAccessTrash) return;
  const source = freeTrashAccessSourceForCurrentAccessCard(
    host.accessActions,
    run,
    definition,
  );
  if (
    source.counterType !== "garbage" ||
    source.counterRemoval?.timing !== "run_end_if_used" ||
    !source.sourceDefinitionId
  )
    return;
  const removeAtRunEnd = source.counterRemoval.amount;
  const existingUses = run.virusAccessTrashCounterUses ?? [];
  if (!existingUses.some((entry) => entry.counterType === source.counterType))
    run.virusAccessTrashCounterUses = [
      ...existingUses,
      {
        counterType: source.counterType,
        removeAtRunEnd,
        sourceDefinitionId: source.sourceDefinitionId,
      },
    ];
  const currentAmount = Math.max(
    0,
    Math.floor(
      host.state.purgeableRunnerVirusCounters?.corp?.[source.counterType] ?? 0,
    ),
  );
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    proteusRunnerVirusFreeTrashCounterType: source.counterType,
    garbageCountersSpent: 0,
    garbageCountersAfter: currentAmount,
    garbageCountersRemoveAtRunEnd: removeAtRunEnd,
  };
}

export function declineCurrentAccess(
  host: AccessFlowHost,
  legalAction?: LegalAction,
): AccessExecutionResult {
  const run = host.state.run;
  const cardId = run?.accessedCardId;
  if (run && cardId) {
    const definition = host.cards.definitionFor(cardId);
    const voluntaryDeclineSource =
      legalAction?.payload?.agendaVoluntaryDeclineSourceDefinitionId;
    if (
      voluntaryDeclineSource !== undefined &&
      (definition.type !== "agenda" ||
        voluntaryDeclineSource !==
          installedAgendaStealDeclineSource(host.state) ||
        !runnerCanPayCurrentAgendaSteal(
          host.state,
          currentAgendaAccessStealQuote(host.state, run, definition).totalCost,
        ))
    )
      throw Error("agenda_voluntary_decline_quote_changed");
    resolveAgendaAccessNoStealGain(host.state, definition, legalAction);
    const replacement = cardImplementationForDefinitionId(
      definition.id,
    )?.agendaAccessReplacement;
    const instance = host.cards.cardInstanceFor(cardId);
    const serverId =
      run.breach?.serverId ?? run.accessServerOverride ?? run.attackedServerId;
    if (
      replacement?.onDecline?.kind ===
        "score_if_still_installed_in_same_fort_at_runner_start" &&
      instance.zone.side === "corp" &&
      instance.zone.zone === "serverRoot" &&
      instance.zone.serverId === serverId
    ) {
      const delayed = host.state.delayedAccessEffects ?? [];
      if (!delayed.some((entry) => entry.agendaId === cardId)) {
        host.state.delayedAccessEffects = [
          ...delayed,
          {
            kind: "delayed_agenda_access_replacement",
            agendaId: cardId,
            serverId,
            sourceCardInstanceId: cardId,
            sourceDefinitionId: definition.id,
            resolveAt: "runner_start_turn",
          },
        ];
      }
      if (legalAction) {
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          agendaAccessReplacement: "declined_install_as_runner_program",
          delayedAgendaAccessScoreScheduled: true,
          sourceDefinitionId: definition.id,
          serverId,
        };
      }
    }
  }
  if (host.state.run?.breach) {
    return completeCurrentBreachAccess(host, "declined", legalAction);
  }
  host.run.finishRun(true, legalAction);
  return { handled: true, accessFinished: true, runFinished: true };
}
