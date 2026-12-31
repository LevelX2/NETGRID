import { startAccessedIceInstallation } from "./accessed-ice-installation";
import { grantRunCrewOccurrencePayout } from "../run/crew-occurrence-payout";
import {
  bindChoiceSource,
  CHRONICLE_START_SLOTS,
  type CardDefinition,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type ServerId,
} from "@netgrid/shared";
import { canFreeTrashCurrentAccessCard } from "./access-actions";
import { accessQueueZone, type AccessQueueZone } from "./access-queue-zone";
import { accessCountPayloadForBreach } from "./breach-state";
import { accessProgressForBreach } from "./access-progress";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { credits } from "../state/economy-mutation";
import { createChronicleFlowCursor, reportExposure } from "../../mechanics/chronicle-flow-cursor";
import { installedCorpCardServerContext, installedCorpExposureBindings } from "../mechanics/installed-corp-exposure";
import {
  accessFlowBreachStateHost,
  isBreachEntryHidden,
  mustRun,
  publicAccessOrigin,
  recordArchivesAutoAccess,
  revealAccessedCard,
  type BreachEntryStatus,
  type AccessExecutionResult,
  type AccessFlowHost,
} from "./access-flow-context";

import { cleanupCurrentAccessProtection } from "../state/maintenance-state";
import { recordStoredAccess } from "./stored-access-limit";

export function accessCurrentCard(
  host: AccessFlowHost,
  legalAction: LegalAction,
): AccessExecutionResult {
  const run = mustRun(host);
  if (run.breach) {
    const breach = run.breach;
    const entry = breach.queue[breach.currentIndex];
    if (!entry || entry.status !== "pending") {
      host.run.finishRun(true, legalAction);
      return { handled: true, runFinished: true, accessFinished: true };
    }
    const cardId = entry.cardInstanceId;
    recordStoredAccess(run, entry.zone);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      accessedCardId: cardId,
      serverId: entry.serverId,
      breachId: breach.breachId,
      accessIndex: breach.currentIndex,
      accessOrigin: publicAccessOrigin(entry.serverId, entry.zone),
      ...accessCountPayloadForBreach(accessFlowBreachStateHost(host), breach),
    };
    markV1915InstalledRevealAccess(host, entry, legalAction);
    const updatedQueue = breach.queue.map((candidate, index) =>
      index === breach.currentIndex
        ? { ...candidate, status: "accessed" as const }
        : candidate,
    );
    host.state.run = {
      ...run,
      accessedCardId: cardId,
      breach: {
        ...breach,
        queue: updatedQueue,
      },
    };
    revealAccessedCard(host, cardId);
    applyCrewAmbushAccessPayout(host, cardId, legalAction);
    resolveAmbushOnAccessFoundation(host, cardId, legalAction);
    host.effects.executeAccessEffects(cardId, legalAction);
    if (host.state.winner)
      return {
        handled: true,
        accessedCardId: cardId,
        serverId: entry.serverId,
        runFinished: true,
        accessFinished: true,
        resolvedPayload: legalAction.payload,
        stateChanged: true,
      };
    const definition = host.cards.definitionFor(cardId);
    applyPrearrangedDropAgendaAccess(host, definition, legalAction);
    applyPromisesPromisesAgendaAccess(host, cardId, definition, legalAction);
    const freeTrashAccess = canFreeTrashCurrentAccessCard(
      host.accessActions,
      run,
      definition,
    );
    if (
      definition.type !== "agenda" &&
      definition.type !== "asset" &&
      definition.type !== "upgrade" &&
      !freeTrashAccess &&
      !holdsEmptyWindows(host.state, "runner")
    ) {
      const completeResult = completeCurrentBreachAccess(
        host,
        "accessed",
        legalAction,
      );
      return {
        ...completeResult,
        accessedCardId: cardId,
        serverId: entry.serverId,
        resolvedPayload: legalAction.payload,
        stateChanged: true,
      };
    }
    return {
      handled: true,
      accessedCardId: cardId,
      serverId: entry.serverId,
      resolvedPayload: legalAction.payload,
      stateChanged: true,
    };
  }
  const server = host.servers.mustServer(run.attackedServerId);
  let cardId: CardInstanceId | undefined;
  if (server.id === "rd") cardId = host.state.corp.rd[0];
  else if (server.id === "hq") cardId = host.servers.randomHqAccess();
  else if (server.id === "archives") cardId = host.state.corp.archives[0];
  else cardId = server.root[0];
  if (!cardId) {
    host.run.finishRun(true, legalAction);
    return { handled: true, runFinished: true, accessFinished: true };
  }
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    accessedCardId: cardId,
    serverId: server.id,
    accessOrigin: publicAccessOrigin(server.id, accessQueueZone(server.id)),
  };
  markV1915InstalledRevealAccess(
    host,
    {
      hiddenInfo: isBreachEntryHidden(host, cardId),
      zone: accessQueueZone(server.id),
    },
    legalAction,
  );
  host.state.run = { ...run, accessedCardId: cardId };
  revealAccessedCard(host, cardId);
  applyCrewAmbushAccessPayout(host, cardId, legalAction);
  resolveAmbushOnAccessFoundation(host, cardId, legalAction);
  host.effects.executeAccessEffects(cardId, legalAction);
  if (host.state.winner)
    return {
      handled: true,
      accessedCardId: cardId,
      serverId: server.id,
      runFinished: true,
      accessFinished: true,
      resolvedPayload: legalAction.payload,
      stateChanged: true,
    };
  applyHqAccessExposeInstalledCorpCards(host, server.id, legalAction);
  const definition = host.cards.definitionFor(cardId);
  applyPrearrangedDropAgendaAccess(host, definition, legalAction);
  applyPromisesPromisesAgendaAccess(host, cardId, definition, legalAction);
  const freeTrashAccess = canFreeTrashCurrentAccessCard(
    host.accessActions,
    run,
    definition,
  );
  if (
    definition.type !== "agenda" &&
    definition.type !== "asset" &&
    definition.type !== "upgrade" &&
    !freeTrashAccess &&
    !holdsEmptyWindows(host.state, "runner")
  ) {
    host.run.finishRun(true, legalAction);
    return {
      handled: true,
      accessedCardId: cardId,
      serverId: server.id,
      runFinished: true,
      accessFinished: true,
      resolvedPayload: legalAction.payload,
      stateChanged: true,
    };
  }
  return {
    handled: true,
    accessedCardId: cardId,
    serverId: server.id,
    resolvedPayload: legalAction.payload,
    stateChanged: true,
  };
}

function applyCrewAmbushAccessPayout(
  host: AccessFlowHost,
  cardId: CardInstanceId,
  action?: LegalAction,
): void {
  if (!host.state.run?.crewOccurrencePayout) return;
  if (host.cards.cardHasSubtype(host.cards.definitionFor(cardId), "ambush"))
    grantRunCrewOccurrencePayout(host.state, "ambush_access", action);
}

export function applyPrearrangedDropAgendaAccess(
  host: AccessFlowHost,
  definition: CardDefinition,
  legalAction: LegalAction,
): void {
  if (definition.type !== "agenda") return;
  const effects = consumeRunnerDelayedAgendaAccessEffects(
    host.state,
    cardIdForAccess(host),
    "next_agenda_access_credit_gain",
  );
  if (effects.length === 0) return;
  const amount = effects.reduce((sum, effect) => sum + effect.amount, 0);
  const gain = credits(host.state, "runner", amount, {
    kind: "access_effect",
    reason: "next_agenda_access_credit_gain",
  });
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    nextAgendaAccessCreditGainResolved: true,
    delayedEffectInstanceIds: effects
      .map((effect) => effect.effectInstanceId)
      .join(","),
    sourceDefinitionIds: effects
      .map((effect) => effect.sourceDefinitionId)
      .join(","),
    gainedCredits:
      Number(legalAction.payload?.gainedCredits ?? 0) + gain.creditedAmount,
    runnerCreditsAfter: gain.creditsAfter,
  };
}

export function applyPromisesPromisesAgendaAccess(
  host: AccessFlowHost,
  cardId: CardInstanceId,
  definition: CardDefinition,
  legalAction: LegalAction,
): void {
  if (definition.type !== "agenda") return;
  const effects = consumeRunnerDelayedAgendaAccessEffects(
    host.state,
    cardId,
    "next_agenda_access_agenda_point",
  );
  if (effects.length === 0) return;
  const amount = effects.reduce((sum, effect) => sum + effect.amount, 0);
  host.state.run = {
    ...mustRun(host),
    nextAgendaAccessAgendaPointBonus: {
      sourceEffectInstanceIds: effects.map((effect) => effect.effectInstanceId),
      sourceDefinitionIds: effects.map((effect) => effect.sourceDefinitionId),
      sourceTitles: effects.map((effect) => effect.sourceTitle),
      amount,
      cardId,
    },
  };
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    nextAgendaAccessAgendaPointConsumed: true,
    delayedEffectInstanceIds: effects
      .map((effect) => effect.effectInstanceId)
      .join(","),
    agendaPointBonusPending: amount,
  };
}

function consumeRunnerDelayedAgendaAccessEffects(
  state: GameState,
  cardId: CardInstanceId,
  kind: "next_agenda_access_credit_gain" | "next_agenda_access_agenda_point",
): NonNullable<GameState["runnerDelayedEffectInstances"]> {
  const effects = state.runnerDelayedEffectInstances ?? [];
  const matches = effects.filter(
    (effect) =>
      !effect.consumed &&
      effect.kind === kind &&
      effect.trigger === "next_agenda_access" &&
      effect.expires === "runner_turn_end",
  );
  if (matches.length === 0) return [];
  const matchIds = new Set(matches.map((effect) => effect.effectInstanceId));
  state.runnerDelayedEffectInstances = effects.map((effect) =>
    matchIds.has(effect.effectInstanceId)
      ? { ...effect, consumed: true, consumedByCardId: cardId }
      : effect,
  );
  return matches;
}

function cardIdForAccess(host: AccessFlowHost): CardInstanceId {
  const cardId = host.state.run?.accessedCardId;
  if (!cardId) throw new Error("agenda_access_card_id_missing");
  return cardId;
}

export function applyHqAccessExposeInstalledCorpCards(
  host: AccessFlowHost,
  serverId: Exclude<ServerId, "new_remote">,
  legalAction: LegalAction,
): void {
  if (serverId !== "hq") return;
  const sourceCardId = hqBreachExposureSource(host.state, host.cards.definitionFor);
  if (!sourceCardId) return;

  const exposedCardIds = unrezzedInstalledCorpCardIds(host.state);
  if (exposedCardIds.length === 0) return;

  const existingExposedCardIds =
    typeof legalAction.payload?.exposedCardInstanceIds === "string" &&
    legalAction.payload.exposedCardInstanceIds.length > 0
      ? legalAction.payload.exposedCardInstanceIds.split(",")
      : [];
  const observationCardIds = [
    ...new Set([...existingExposedCardIds, ...exposedCardIds]),
  ];
  const exposedDefinitions = observationCardIds.map((cardId) =>
    host.cards.definitionFor(cardId),
  );
  const sourceDefinition = host.cards.definitionFor(sourceCardId);
  const openedReviewChoice = !host.state.pendingChoice;
  const run = host.state.run;
  const breach = run?.breach;
  // Only an actual HQ breach belongs to this Chronicle scope; the old direct
  // access path remains unchanged.
  const chronicle = breach && run && (breach.pileServerId ?? breach.serverId) === "hq"
    ? createChronicleFlowCursor(host.state, CHRONICLE_START_SLOTS.expose) : undefined;
  const binding = chronicle && run && breach ? {
    runId: run.runId, breachId: breach.breachId, serverId:breach.serverId,
    ...(breach.pileServerId !== undefined && {pileServerId:breach.pileServerId}),
  } : undefined;
  if (chronicle && binding) {
    const tuples = (ids: CardInstanceId[]) => ids.map(cardId => {
      const slot = installedCorpCardServerContext(host.state, cardId);
      if (!slot) throw Error("hq_breach_exposure_position_missing");
      return {definitionId: host.cards.definitionFor(cardId).id, serverId:slot.server.id, area:slot.area, index:slot.index};
    });
    reportExposure(host.state, legalAction, chronicle, sourceDefinition.id,
      openedReviewChoice ? "breachReview" : "breachObserved", tuples(exposedCardIds),
      { ...binding, observations: tuples(observationCardIds) });
  }
  if (openedReviewChoice) {
    host.state.pendingChoice = {
      ...(chronicle && binding ? {exposureChronicle: chronicle, hqBreachExposure: binding} : {}),
      choiceId: `p3_36_schematics_expose_installed_cards_review_${host.state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource("p3_36.expose_installed_cards_review", {
        targetCardIds: exposedCardIds,
        sourceCardId,
        sourceDefinitionId: sourceDefinition.id,
        stateVersion: host.state.stateVersion + 1,
      }),
      prompt: "Installierte Korp-Karten ansehen",
      presentationKey: "review_installed_corp_cards",
      kind: "select_option",
      options: [{ id: "done", label: "Ansehen beenden", value: "done" }],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: host.state.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };
    host.state.activeSide = "runner";
  }
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    runnerUtilityAbility: "hq_access_expose_all_installed_corp_cards",
    effectSide: "runner",
    hiddenZoneBarrier: true,
    hiddenZoneAction: openedReviewChoice
      ? "schematics_search_engine_expose_installed_cards_review"
      : "schematics_search_engine_expose_installed_cards",
    publicRevealKind: "expose",
    sourceDefinitionId: sourceDefinition.id,
    sourceTitle: sourceDefinition.title,
    revealedCount: observationCardIds.length,
    publicRevealDefinitionIds: exposedDefinitions
      .map((definition) => definition.id)
      .join(","),
    publicRevealTitles: exposedDefinitions
      .map((definition) => definition.title)
      .join("||"),
    exposedServerLabels: observationCardIds
      .map((cardId) => installedCorpCardLabel(host, cardId))
      .join(","),
    exposedCardInstanceIds: observationCardIds.join(","),
    ...installedCorpExposureBindings(host.state, observationCardIds),
  };
}

export function splitPublicRevealTitles(value: string): string[] {
  return value.includes("||") ? value.split("||") : value.split(",");
}

/** Same deterministic capability owner at entry and close. */
export function hqBreachExposureSource(
  state: GameState, definitionFor: (cardId: CardInstanceId) => CardDefinition,
): CardInstanceId | undefined {
  return state.runner.rig.programs.slice().sort().find(cardId =>
    cardImplementationForDefinitionId(definitionFor(cardId).id)?.runnerUtilityLongtail?.kind ===
      "hq_access_expose_all_installed_corp_cards");
}

export function unrezzedInstalledCorpCardIds(state: GameState): CardInstanceId[] {
  return state.corp.servers.flatMap(server => [...server.root, ...server.ice])
    .filter(cardId => state.cardInstances[cardId] && !state.cardInstances[cardId]!.rezzed);
}

export function installedCorpCardLabel(
  host: AccessFlowHost,
  cardId: CardInstanceId,
): string {
  const zone = host.cards.cardInstanceFor(cardId).zone;
  if (zone.side !== "corp") return "installed";
  if (zone.zone === "serverRoot") {
    const server = host.servers.mustServer(zone.serverId);
    return `${server.label ?? server.id} root`;
  }
  if (zone.zone === "serverIce") {
    const server = host.servers.mustServer(zone.serverId);
    const index = server.ice.indexOf(cardId);
    return `${server.label ?? server.id} ICE ${index + 1}`;
  }
  return "installed";
}

/** A delayed Corp cleanup can remove the pending card already at the cursor. */
export function resumeBreachAfterFortCleanup(
  host: AccessFlowHost,
  legalAction: LegalAction,
): void {
  const { state } = host;
  const run = state.run;
  const breach = run?.breach;
  if (
    !run ||
    !breach ||
    breach.completed ||
    run.accessedCardId ||
    state.pendingChoice ||
    state.eventModificationWindow ||
    state.winner ||
    state.timingPoint !== "access.resolve_card" ||
    breach.queue[breach.currentIndex]?.status !== "skipped"
  )
    return;
  const next = breach.queue.findIndex(
    (entry, index) => index > breach.currentIndex && entry.status === "pending",
  );
  if (next !== -1) {
    breach.currentIndex = next;
    return;
  }
  breach.completed = true;
  finishCompletedBreach(host, run, legalAction);
}

function finishCompletedBreach(
  host: AccessFlowHost,
  run: ReturnType<typeof mustRun>,
  legalAction?: LegalAction,
): boolean {
  if (
    startAccessedIceInstallation(host.state) ||
    host.run.startPostAccessInstalledProgramChoice(run, legalAction)
  )
    return false;
  host.run.finishRun(true, legalAction);
  return true;
}

export function completeCurrentBreachAccess(
  host: AccessFlowHost,
  status: BreachEntryStatus,
  legalAction?: LegalAction,
): AccessExecutionResult {
  const run = mustRun(host);
  const breach = run.breach;
  if (!breach) {
    host.run.finishRun(true, legalAction);
    return { handled: true, runFinished: true, accessFinished: true };
  }
  const current = breach.queue[breach.currentIndex];
  if (!current) {
    host.run.finishRun(true, legalAction);
    return { handled: true, runFinished: true, accessFinished: true };
  }
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      serverId: current.serverId,
      breachId: breach.breachId,
      accessIndex: breach.currentIndex,
      accessOrigin: publicAccessOrigin(current.serverId, current.zone),
      ...accessProgressForBreach(breach),
    };
  }
  const finalStatus: BreachEntryStatus =
    status === "pending" ? "accessed" : status;
  const queue = breach.queue.map((entry, index) =>
    index === breach.currentIndex ? { ...entry, status: finalStatus } : entry,
  );
  const nextIndex = queue.findIndex(
    (entry, index) => index > breach.currentIndex && entry.status === "pending",
  );
  const accessedSummaries = [
    ...breach.accessedSummaries,
    {
      entryId: current.entryId,
      status: finalStatus,
      cardDefinitionId: host.cards.definitionFor(current.cardInstanceId).id,
    },
  ];
  cleanupCurrentAccessProtection(host.state);
  const { accessedCardId: _accessedCardId, ...runWithoutAccessedCard } = run;
  void _accessedCardId;
  if (nextIndex === -1) {
    const completedRun = {
      ...runWithoutAccessedCard,
      breach: {
        ...breach,
        queue,
        completed: true,
        accessedSummaries,
      },
    };
    host.state.run = completedRun;
    const runFinished = finishCompletedBreach(host, completedRun, legalAction);
    return {
      handled: true,
      ...(runFinished ? { runFinished: true } : {}),
      accessFinished: true,
      breachQueueAdvanced: true,
      stateChanged: true,
    };
  }
  host.state.run = {
    ...runWithoutAccessedCard,
    breach: {
      ...breach,
      queue,
      currentIndex: nextIndex,
      accessedSummaries,
    },
  };
  advanceArchivesBreachPastNonDecisionCards(host, legalAction);
  if (!host.state.run)
    return {
      handled: true,
      runFinished: true,
      accessFinished: true,
      breachQueueAdvanced: true,
      stateChanged: true,
    };
  host.state.timingPoint = "access.resolve_card";
  host.state.activeSide = "runner";
  return {
    handled: true,
    breachQueueAdvanced: true,
    stateChanged: true,
  };
}

export function advanceArchivesBreachPastNonDecisionCards(
  host: AccessFlowHost,
  legalAction?: LegalAction,
): void {
  const run = host.state.run;
  const breach = run?.breach;
  if (
    !run ||
    !breach ||
    breach.serverId !== "archives" ||
    breach.completed ||
    holdsEmptyWindows(host.state, "runner")
  )
    return;

  let queue = breach.queue.slice();
  let currentIndex = breach.currentIndex;
  let accessedSummaries = breach.accessedSummaries.slice();
  let autoAccessedCount = 0;

  while (true) {
    const current = queue[currentIndex];
    if (!current || current.status !== "pending") break;
    if (
      host.effects.archivesAccessRequiresDecisionOrEffect(
        current.cardInstanceId,
      )
    )
      break;

    queue = queue.map((entry, index) =>
      index === currentIndex
        ? { ...entry, status: "accessed" as const }
        : entry,
    );
    accessedSummaries = [
      ...accessedSummaries,
      {
        entryId: current.entryId,
        status: "accessed" as const,
        cardDefinitionId: host.cards.definitionFor(current.cardInstanceId).id,
      },
    ];
    autoAccessedCount += 1;
    applyCrewAmbushAccessPayout(host, current.cardInstanceId, legalAction);

    const nextIndex = queue.findIndex(
      (entry, index) => index > currentIndex && entry.status === "pending",
    );
    if (nextIndex === -1) {
      host.state.run = {
        ...run,
        breach: {
          ...breach,
          queue,
          completed: true,
          accessedSummaries,
        },
      };
      recordArchivesAutoAccess(legalAction, autoAccessedCount);
      host.run.finishRun(true, legalAction);
      return;
    }
    currentIndex = nextIndex;
  }

  if (autoAccessedCount === 0) return;
  host.state.run = {
    ...run,
    breach: {
      ...breach,
      queue,
      currentIndex,
      accessedSummaries,
    },
  };
  recordArchivesAutoAccess(legalAction, autoAccessedCount);
}

export function markV1915InstalledRevealAccess(
  host: AccessFlowHost,
  entry: { hiddenInfo: boolean; zone: AccessQueueZone },
  legalAction: LegalAction,
): void {
  if (!entry.hiddenInfo || !["rd", "hq", "archives"].includes(entry.zone))
    return;
  const helperCount = host.access.installedRevealHelperCount();
  if (helperCount === 0) return;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "v1915_installed_access_reveal",
    revealHelperCount: helperCount,
  };
}

export function resolveAmbushOnAccessFoundation(
  host: AccessFlowHost,
  cardId: CardInstanceId,
  legalAction: LegalAction,
): void {
  const harness = host.state.ambushHarness;
  if (!harness?.enabled) return;
  const definition = host.cards.definitionFor(cardId);
  const triggered =
    !harness.triggerDefinitionId ||
    harness.triggerDefinitionId === definition.id;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "ambush_on_access_foundation",
    ambushFoundationChecked: true,
    ambushFoundationTriggered: triggered,
    ...(triggered ? { ambushFoundationDefinitionId: definition.id } : {}),
  };
}
import { holdsEmptyWindows } from "../window-hold";
