import { assertCorpCanCreateNewDataFort } from "../turn/corp-data-fort-lock";
import { hostedArchivesIce } from "../../mechanics/corp-archives-ice-host-state";
import { corpHqDiscardReveal, recordPublicCorpHqDiscard } from "../counters/faceup-corp-hq-discards";
import { returnProgramReserveOnSourceDeparture } from "../../mechanics/program-reserve-departure";
import {
  detachOrderedProgramHost,
  removeOrderedProgramFromHost,
} from "../../mechanics/ordered-program-host";
import { releaseRunnerProgramMemory } from "../../mechanics/runner-program-memory-state";
import { decksInHost, noteDeckHostDeparture } from "../../mechanics/runner-deck-host-state";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";
import { DECK_HOST_SWITCH_CHOICE } from "@netgrid/shared";
import {
  type CardInstanceId,
  type CorpServer,
  type GameState,
  type SpecialZoneState,
} from "@netgrid/shared";
import { mustInstance, runnerInstalledCardIds } from "./card-server-lookup";
import { nextCanonicalRemoteServerId } from "./remote-server-id";
import { requireRunnerTurnRunHistory } from "../../mechanics/runner-turn-run-history";
import { clearCardCounters } from "./turn-flags-counters";
import { removeNextApproachRezDiscountTarget } from "../../mechanics/next-approach-rez-discount";
import { removePreparedIceEncountersForCard } from "../../ability-engine/prepared-ice-encounters";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { forgetTurnDerezTarget } from "../../mechanics/turn-ice-derez-state";
import { noteRunnerInstallationDeparture } from "../install/runner-departure-journal";

/** Hand-card trash has no installed-card leave effects or installed prevention. */
export function trashRunnerGripCardToHeap(
  state: Pick<GameState, "runner" | "cardInstances">,
  cardId: CardInstanceId,
  remove: (cardId: CardInstanceId) => void,
): void {
  const card = state.cardInstances[cardId];
  if (
    !card ||
    card.owner !== "runner" ||
    card.controller !== "runner" ||
    card.zone.side !== "runner" ||
    card.zone.zone !== "grip" ||
    !state.runner.grip.includes(cardId)
  )
    throw Error("runner_grip_trash_source_invalid");
  remove(cardId);
  state.runner.heap.push(cardId);
  Object.assign(card, {
    faceup: true,
    rezzed: false,
    zone: { side: "runner", zone: "heap" },
  });
}

/** Ordinary hand discard, distinct from trash and installed leave effects. */
export function discardHandCard(
  state: GameState,
  side: "runner" | "corp",
  cardId: CardInstanceId,
): void {
  const card = state.cardInstances[cardId];
  const hand = side === "runner" ? state.runner.grip : state.corp.hq;
  if (
    !card ||
    card.owner !== side ||
    card.zone.side !== side ||
    card.zone.zone !== (side === "runner" ? "grip" : "hq") ||
    !hand.includes(cardId)
  )
    throw Error("hand_discard_card_not_in_hand");
  removeFromAllZones(state, cardId);
  if (side === "runner") {
    state.runner.heap.push(cardId);
    Object.assign(card, {
      faceup: true,
      rezzed: true,
      zone: { side, zone: "heap" },
    });
  } else {
    const reveal = corpHqDiscardReveal(state);
    state.corp.archives.push(cardId);
    Object.assign(card, {
      faceup: reveal !== undefined,
      rezzed: false,
      zone: { side, zone: "archives" },
    });
    if (reveal) recordPublicCorpHqDiscard(state, card, reveal);
  }
}

export function ensureSpecialZones(state: GameState): SpecialZoneState {
  state.specialZones ??= { setAside: [], removedFromGame: [] };
  state.specialZones.setAside ??= [];
  state.specialZones.removedFromGame ??= [];
  return state.specialZones;
}

/** A face-up zone move, without trash prevention or trash consequences. */
export function moveCorpCardToArchivesFaceup(
  state: GameState,
  cardId: CardInstanceId,
): void {
  const card = state.cardInstances[cardId];
  if (!card || card.owner !== "corp") throw Error("corp_archives_move_invalid");
  removeFromAllZones(state, cardId);
  state.corp.archives.unshift(cardId);
  card.faceup = true;
  card.rezzed = false;
  card.zone = { side: "corp", zone: "archives" };
}

export function hostOperationOnScoredAgenda(
  state: GameState,
  cardId: CardInstanceId,
  agendaId: CardInstanceId,
): void {
  removeFromAllZones(state, cardId);
  ensureSpecialZones(state).setAside.push(cardId);
  state.cardInstances[cardId] = {
    ...mustInstance(state.cardInstances, cardId),
    zone: {
      side: "special",
      zone: "set_aside",
      visibility: "side_private",
      visibilitySide: "corp",
    },
    faceup: false,
    rezzed: false,
    scoredAgendaHostedOperation: true,
  };
  setHostedOn(state, cardId, agendaId);
}

export function retireScoredAgendaHostedOperations(
  state: GameState,
  agendaId: CardInstanceId,
): void {
  if (!state.corp.scoreArea.includes(agendaId)) return;
  for (const id of state.specialZones?.setAside.slice() ?? []) {
    const card = state.cardInstances[id];
    if (card?.scoredAgendaHostedOperation && card.hostedOn === agendaId)
      moveCorpCardToArchivesFaceup(state, id);
  }
}

export function removeFromAllZones(state: GameState, cardId: string): void {
  const instanceBeforeMove = mustInstance(state.cardInstances, cardId);
  delete instanceBeforeMove.temporaryProgramInstallOriginVersion;
  delete instanceBeforeMove.temporaryProgramReturnAnchor;
  if (instanceBeforeMove.corpHostedArchivesIce) {
    delete instanceBeforeMove.corpHostedArchivesIce;
    delete instanceBeforeMove.hostedOn;
  }
  if (instanceBeforeMove.zone.side === "corp" && instanceBeforeMove.zone.zone === "serverIce")
    for (const child of hostedArchivesIce(state, cardId))
      moveCorpCardToArchivesFaceup(state, child);

  if (instanceBeforeMove.scoredAgendaHostedOperation) {
    delete instanceBeforeMove.scoredAgendaHostedOperation;
    delete instanceBeforeMove.hostedOn;
  }
  retireScoredAgendaHostedOperations(state, cardId);
  for (const id of detachOrderedProgramHost(state, cardId)) {
    if (state.runner.rig.programs.includes(id)) releaseRunnerProgramMemory(state, id);
    removeFromAllZones(state, id);
    const child = mustInstance(state.cardInstances, id);
    delete child.hostedOn;
    delete child.inactiveOrderedProgramHost;
    state.runner.heap.push(id);
    child.zone = { side: "runner", zone: "heap" };
    child.faceup = true;
    child.rezzed = true;
    clearCardCounters(state, id);
  }
  removeOrderedProgramFromHost(state, cardId);
  if (
    instanceBeforeMove.hostedOn &&
    cardImplementationForDefinitionId(
      state.cardInstances[instanceBeforeMove.hostedOn]?.definitionId ?? -1,
    )?.runnerDeckHost
  )
    delete instanceBeforeMove.hostedOn;
  if (
    state.runner.rig.hardware.includes(cardId) &&
    cardImplementationForDefinitionId(instanceBeforeMove.definitionId)
      ?.runnerDeckHost
  ) {
    const { active, parked } = decksInHost(state, cardId);
    if (state.pendingRunnerDeckHostSwitch?.hostId === cardId) {
      delete state.pendingRunnerDeckHostSwitch;
      if (state.pendingChoice?.source === DECK_HOST_SWITCH_CHOICE)
        delete state.pendingChoice;
    }
    for (const id of active)
      trashRunnerInstalledCardToHeap(state, id, undefined, "system");
    for (const id of parked) {
      const deck = state.cardInstances[id]!;
      removeFromAllZones(state, id);
      deck.faceup = true;
      deck.rezzed = false;
      deck.zone = { side: "runner", zone: "heap" };
      state.runner.heap.push(id);
    }
    noteDeckHostDeparture(state, cardId, [...active, ...parked]);
  }
  if (state.run?.rezLockedIceId === cardId) delete state.run.rezLockedIceId;
  noteRunnerInstallationDeparture(state, cardId);
  // A later installation of the same physical card has no return obligation.
  if (state.temporaryProgramInstallReturns?.length)
    state.temporaryProgramInstallReturns = state.temporaryProgramInstallReturns.filter(
      (entry) => entry.cardId !== cardId,
    );
  forgetTurnDerezTarget(state, cardId);
  if (
    state.temporaryRunnerConnectionReturns?.some(
      (entry) => entry.cardId === cardId,
    )
  ) {
    state.temporaryRunnerConnectionReturns =
      state.temporaryRunnerConnectionReturns.filter(
        (entry) => entry.cardId !== cardId,
      );
    if (!state.temporaryRunnerConnectionReturns.length)
      delete state.temporaryRunnerConnectionReturns;
  }
  removeNextApproachRezDiscountTarget(state, cardId);
  removePreparedIceEncountersForCard(state, cardId);
  if (instanceBeforeMove.iceReserve) delete instanceBeforeMove.iceReserve;
  if (instanceBeforeMove.publiclyKnownInstallation)
    delete instanceBeforeMove.publiclyKnownInstallation;
  for (const [id, reserved] of Object.entries(state.cardInstances)) {
    if (reserved.iceReserve?.sourceCardId !== cardId) continue;
    moveCorpCardToArchivesFaceup(state, id);
  }
  // Moving the reserved card consumes its binding. Leaving the source returns
  // only still-bound cards, without invoking installed-card trash effects.
  if (instanceBeforeMove.programReserve)
    delete instanceBeforeMove.programReserve;
  returnProgramReserveOnSourceDeparture(state, cardId);
  const wasInstalledCard =
    runnerInstalledCardIds(state).includes(cardId) ||
    state.corp.servers.some(
      (server) => server.ice.includes(cardId) || server.root.includes(cardId),
    );
  state.corp.hq = state.corp.hq.filter((id) => id !== cardId);
  state.corp.rd = state.corp.rd.filter((id) => id !== cardId);
  state.corp.archives = state.corp.archives.filter((id) => id !== cardId);
  state.corp.scoreArea = state.corp.scoreArea.filter((id) => id !== cardId);
  for (const server of state.corp.servers) {
    server.ice = server.ice.filter((id) => id !== cardId);
    server.root = server.root.filter((id) => id !== cardId);
  }
  state.runner.grip = state.runner.grip.filter((id) => id !== cardId);
  state.runner.stack = state.runner.stack.filter((id) => id !== cardId);
  state.runner.heap = state.runner.heap.filter((id) => id !== cardId);
  state.runner.scoreArea = state.runner.scoreArea.filter((id) => id !== cardId);
  state.runner.rig.programs = state.runner.rig.programs.filter(
    (id) => id !== cardId,
  );
  state.runner.rig.hardware = state.runner.rig.hardware.filter(
    (id) => id !== cardId,
  );
  state.runner.rig.resources = state.runner.rig.resources.filter(
    (id) => id !== cardId,
  );
  const specialZones = ensureSpecialZones(state);
  specialZones.setAside = specialZones.setAside.filter((id) => id !== cardId);
  specialZones.removedFromGame = specialZones.removedFromGame.filter(
    (id) => id !== cardId,
  );
  if (
    state.run?.encounterInstalledCardSnapshot?.sourceCardInstanceId === cardId
  )
    delete state.run.encounterInstalledCardSnapshot;
  // A rolled subtype survives a pass, but not a zone change, including
  // departure from a temporary HQ encounter that was never installed.
  if (instanceBeforeMove.encounterRolledIceSubtype !== undefined)
    delete instanceBeforeMove.encounterRolledIceSubtype;
  if (wasInstalledCard) {
    // A delayed score follows one uninterrupted installation, even on a return to the same fort.
    if (state.delayedAccessEffects?.length && instanceBeforeMove.zone.zone === "serverRoot") {
      state.delayedAccessEffects = state.delayedAccessEffects.filter(
        (entry) => entry.agendaId !== cardId,
      );
      if (!state.delayedAccessEffects.length) delete state.delayedAccessEffects;
    }
    if (state.run?.damagePreventionRunEndBreakerPenalties) {
      delete state.run.damagePreventionRunEndBreakerPenalties[
        cardId as CardInstanceId
      ];
      if (!Object.keys(state.run.damagePreventionRunEndBreakerPenalties).length)
        delete state.run.damagePreventionRunEndBreakerPenalties;
    }
    if (state.run?.usedIcebreakerIdsThisEncounter)
      state.run.usedIcebreakerIdsThisEncounter =
        state.run.usedIcebreakerIdsThisEncounter.filter((id) => id !== cardId);
    if (state.strengthCounterTransfer)
      state.strengthCounterTransfer.usedBreakerIds =
        state.strengthCounterTransfer.usedBreakerIds.filter(
          (id) => id !== cardId,
        );
    state.corpDevelopment.continuouslyInstalledCardIds =
      state.corpDevelopment.continuouslyInstalledCardIds.filter(
        (id) => id !== cardId,
      );
    delete instanceBeforeMove.installedAtTurnSerial;
    delete instanceBeforeMove.publicInstallation;
    delete instanceBeforeMove.runnerCentralRunCreditBanks;
    delete instanceBeforeMove.installedIceSubtypeConversions;
    if (
      cardImplementationForDefinitionId(instanceBeforeMove.definitionId)
        ?.icebreakerSubtypeChange?.fromRezzedIce?.resetOnLeave
    )
      delete instanceBeforeMove.selectedSubtype;
    delete instanceBeforeMove.hostedCreditsReserved;
    delete instanceBeforeMove.hostedCreditsSpentSinceRefresh;
    delete instanceBeforeMove.spentQualityCountersAwaitingRefresh;
    clearCardCounters(state, cardId);
    if (state.run?.pendingBreakerHostedCredits) {
      state.run.pendingBreakerHostedCredits =
        state.run.pendingBreakerHostedCredits.filter(
          (record) => record.sourceCardId !== cardId,
        );
      if (!state.run.pendingBreakerHostedCredits.length)
        delete state.run.pendingBreakerHostedCredits;
    }
    if (state.run?.nextApproachBypasses) {
      state.run.nextApproachBypasses = state.run.nextApproachBypasses.filter(
        (receipt) => receipt.targetIceId !== cardId,
      );
      if (!state.run.nextApproachBypasses.length)
        delete state.run.nextApproachBypasses;
    }
    // Installation-bound effects cannot follow this object through a leave/reinstall.
    // Source-bound uses and aftermath on OTHER targets intentionally survive.
    if (state.run?.encounterEndIceCounters) {
      state.run.encounterEndIceCounters =
        state.run.encounterEndIceCounters.filter(
          (record) => record.targetIceId !== cardId,
        );
      if (state.run.encounterEndIceCounters.length === 0)
        delete state.run.encounterEndIceCounters;
    }
    if (state.run?.runIceStrengthBonuses) {
      state.run.runIceStrengthBonuses = state.run.runIceStrengthBonuses.filter(
        (record) => record.targetIceId !== cardId,
      );
      if (!state.run.runIceStrengthBonuses.length)
        delete state.run.runIceStrengthBonuses;
    }
    if (state.run?.encounterIceStrengthBonuses) {
      state.run.encounterIceStrengthBonuses =
        state.run.encounterIceStrengthBonuses.filter(
          (record) => record.targetIceId !== cardId,
        );
      if (state.run.encounterIceStrengthBonuses.length === 0)
        delete state.run.encounterIceStrengthBonuses;
    }
  }
  if (wasInstalledCard && state.actionEconomy?.grants) {
    let revokedCorpActions = 0;
    let revokedRunnerActions = 0;
    for (const grant of state.actionEconomy.grants) {
      if (
        grant.sourceCardInstanceId !== cardId ||
        grant.restriction !== "any_action" ||
        grant.remaining <= 0
      )
        continue;
      if (grant.side === "corp") revokedCorpActions += grant.remaining;
      else revokedRunnerActions += grant.remaining;
      grant.remaining = 0;
    }
    state.corp.clicks = Math.max(0, state.corp.clicks - revokedCorpActions);
    state.runner.clicks = Math.max(
      0,
      state.runner.clicks - revokedRunnerActions,
    );
  }
  if (
    wasInstalledCard &&
    instanceBeforeMove.owner === "corp" &&
    instanceBeforeMove.rezzed === true &&
    cardImplementationForDefinitionId(instanceBeforeMove.definitionId)
      ?.uniqueDirectLongtail?.kind === "rezzed_leave_action_gain_asset"
  ) {
    state.winner = "runner";
    state.gameEndReason = "nevinyrral_left_play";
    state.phase = "game_over";
    state.timingPoint = "game.checkpoint";
    state.activeSide = "runner";
  }
}

export function hostedCardsOn(
  state: GameState,
  hostId: CardInstanceId,
): CardInstanceId[] {
  return Object.entries(state.cardInstances)
    .filter(([, instance]) => instance.hostedOn === hostId)
    .map(([cardId]) => cardId)
    .sort();
}

export function setHostedOn(
  state: GameState,
  cardId: CardInstanceId,
  hostId: CardInstanceId,
): void {
  if (cardId === hostId)
    throw new Error("Eine Karte kann nicht auf sich selbst gehostet werden.");
  if (!state.cardInstances[hostId]) throw new Error("Host-Karte fehlt.");
  const seen = new Set<CardInstanceId>([cardId]);
  let current: CardInstanceId | undefined = hostId;
  while (current !== undefined) {
    if (seen.has(current)) throw new Error("Hosting-Zyklus ist nicht erlaubt.");
    seen.add(current);
    current = mustInstance(state.cardInstances, current).hostedOn;
  }
  state.cardInstances[cardId] = {
    ...mustInstance(state.cardInstances, cardId),
    hostedOn: hostId,
  };
}

export function hasHostingCycle(
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  const seen = new Set<CardInstanceId>([cardId]);
  let current = state.cardInstances[cardId]?.hostedOn;
  while (current) {
    if (seen.has(current)) return true;
    seen.add(current);
    current = state.cardInstances[current]?.hostedOn;
  }
  return false;
}

export function uninstallCorpInstalledCardToHq(
  state: GameState,
  cardId: CardInstanceId,
): void {
  mustInstance(state.cardInstances, cardId);
  removeFromAllZones(state, cardId);
  const instance = mustInstance(state.cardInstances, cardId);
  delete instance.maintenance;
  state.corp.hq.unshift(cardId);
  state.cardInstances[cardId] = {
    ...instance,
    faceup: false,
    rezzed: false,
    zone: { side: "corp", zone: "hq" },
  };
}

export function createRemote(state: GameState): CorpServer {
  assertCorpCanCreateNewDataFort(state);
  const id = nextCanonicalRemoteServerId(state.corp.servers);
  if (!id)
    throw new Error(
      "Neue Remote-ID kann aus nichtkanonischem Serverzustand nicht abgeleitet werden.",
    );
  const nextId = Number(id.slice(1));
  const server: CorpServer = {
    id,
    kind: "remote",
    label: `Remote ${nextId}`,
    ice: [],
    root: [],
  };
  state.corp.servers.push(server);
  return server;
}

export function cleanupEmptyRemotes(state: GameState): void {
  const previousServerIds = new Set(
    state.corp.servers.map((server) => server.id),
  );
  state.corp.servers = state.corp.servers.filter(
    (server) =>
      server.kind !== "remote" ||
      server.ice.length > 0 ||
      server.root.length > 0 ||
      state.run?.attackedServerId === server.id ||
      state.runnerRunDestinationLock?.serverId === server.id ||
      (state.corpUpgradeExchange?.stage === "install" &&
        state.corpUpgradeExchange.serverId === server.id),
  );
  const remainingServerIds = new Set(
    state.corp.servers.map((server) => server.id),
  );
  const collapsedServerIds = [...previousServerIds].filter(
    (serverId) => !remainingServerIds.has(serverId),
  );
  if (collapsedServerIds.length > 0) {
    const collapsed = new Set(collapsedServerIds);
    // These counters belong to the lifetime of the fort, not its reusable ID.
    for (const key of [
      "poxCountersByServer",
      "serverAgendaCostCountersByServer",
      "spyCountersByServer",
    ] as const) {
      const counters = state[key];
      if (!counters) continue;
      const next = { ...counters };
      for (const serverId of collapsedServerIds) delete next[serverId];
      state[key] = next;
    }
    const virusPools = state.purgeableRunnerVirusCounters;
    if (virusPools?.servers)
      for (const serverId of collapsedServerIds)
        delete virusPools.servers[serverId];
    if (virusPools?.effects)
      for (const [effectId, effect] of Object.entries(virusPools.effects))
        if (effect.serverId !== undefined && collapsed.has(effect.serverId))
          delete virusPools.effects[effectId];
    if (state.turnServerRunRestrictions)
      state.turnServerRunRestrictions = state.turnServerRunRestrictions.filter(
        (entry) => remainingServerIds.has(entry.serverId),
      );
    if (state.unsuccessfulRunnerTurnRuns)
      state.unsuccessfulRunnerTurnRuns.serverIds =
        state.unsuccessfulRunnerTurnRuns.serverIds.filter((id) =>
          remainingServerIds.has(id),
        );
    const history = requireRunnerTurnRunHistory(state);
    for (const key of ["current", "previous"] as const) {
      if (history[key] !== null)
        history[key] = history[key].filter((id) => remainingServerIds.has(id));
    }
  }
  if (state.corpTurnFlags?.fortActivityServerIdsSinceCorpTurnStart) {
    state.corpTurnFlags.fortActivityServerIdsSinceCorpTurnStart =
      state.corpTurnFlags.fortActivityServerIdsSinceCorpTurnStart.filter(
        (serverId) => remainingServerIds.has(serverId),
      );
  }
}
