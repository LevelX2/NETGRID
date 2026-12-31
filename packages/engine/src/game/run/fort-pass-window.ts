import { creditCostForAction } from "../payment/cost-quote";
import {
  bindChoiceSource,
  isChoiceSourceOf,
  readCompleteChoiceBindings,
} from "@netgrid/shared";
import { moveCard } from "../state/move-card";
import { removeFromAllZones } from "../state/zone-mutation";
import { fortIceSwapPrerequisites } from "./fort-ice-swap-prerequisites";
import type {
  CardInstance,
  CardInstanceId,
  CorpServer,
  GameState,
  LegalAction,
  PlayerAction,
  ServerId,
} from "@netgrid/shared";
import type { CardFortRunWindowImplementation } from "../../ability-engine/definition-types";
import { fortRunWindowImplementationForDefinition } from "../../mechanics/fort-run-window-implementation";
import { buildLegalAction } from "../turn/action-builders";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { visibleMobileIceMoveQuote } from "../view/visible-mobile-ice-move-quote";
import { selectedChoiceCardIds } from "./encounter-resolution";
import { afterPassingLastIceWindowContext } from "./windows/after-passing-last-ice-window";
import type { FortPassWindowHost } from "./windows/fort-pass-window-contracts";

export type { FortPassWindowHost } from "./windows/fort-pass-window-contracts";

type ActiveRun = NonNullable<GameState["run"]>;

export type FortPassWindowActionBuildResult = {
  legalActions: LegalAction[];
};

export type FortPassWindowExecutionResult = {
  handled: boolean;
  sourceCardId?: CardInstanceId;
  sourceDefinitionId?: number;
  serverId?: Exclude<ServerId, "new_remote"> | string;
  serverLabel?: string;
  windowPassed?: boolean;
  continueAfterWindow?: boolean;
  resolvedPayload?: NonNullable<LegalAction["payload"]> | undefined;
  stateChanged?: boolean;
};

export type RunIceRepositionWindowResult = FortPassWindowExecutionResult & {
  selectedIceId?: CardInstanceId;
  iceOrderChanged?: boolean;
};

export type RunIceSwapChoiceResult = FortPassWindowExecutionResult & {
  selectedIceId?: CardInstanceId;
  selectedHqIceId?: CardInstanceId;
  iceOrderChanged?: boolean;
  choiceStarted?: boolean;
  choiceResolved?: boolean;
};

export function buildCorpFortPassWindowActions(
  host: FortPassWindowHost,
): LegalAction[] {
  const context = afterPassingLastIceWindowContext(host.state);
  if (!context) return [];
  const { run, server, passedIceId } = context;
  const used = new Set(run.fortPassWindowUsedSourceIdsThisRun ?? []);
  const actions: LegalAction[] = [];
  for (const sourceCardId of server.root.slice().sort()) {
    if (used.has(sourceCardId)) continue;
    const sourceInstance = host.state.cardInstances[sourceCardId];
    if (!sourceInstance?.rezzed) continue;
    const implementation = fortRunWindowImplementationForCard(
      host,
      sourceCardId,
      "add_advancement_counters_after_passing_last_ice_on_this_fort",
    );
    if (!implementation) continue;
    const cost = Math.max(0, Math.floor(implementation.cost.amount));
    if (corpGeneralCreditAvailability(host.state) < cost) continue;
    const targets = installedCardTargetsInsideServer(host, server.id);
    for (const targetCardId of targets) {
      const sourceDefinition = host.cards.definitionFor(sourceCardId);
      const targetDefinition = host.cards.definitionFor(targetCardId);
      actions.push(
        buildLegalAction(
          host.state,
          "corp",
          "trigger_ability",
          `${sourceDefinition.title}: 2 Advancement-Counter auf ${targetDefinition.title}`,
          sourceCardId,
          cost > 0 ? [{ credits: cost }] : [],
          {
            cardId: sourceCardId,
            sourceDefinitionId: sourceDefinition.id,
            targetCardId,
            targetCardDefinitionId: targetDefinition.id,
            serverId: server.id,
            serverLabel: server.label,
            passedIceId,
            fortRunWindowAbility:
              "add_advancement_counters_after_passing_last_ice_on_this_fort",
            advancementCountersAdded: implementation.amount,
            addedCounterAmount: implementation.amount,
            creditCost: cost,
          },
        ),
      );
    }
  }
  return actions;
}

export function buildHqIceSwapRunActions(
  host: FortPassWindowHost,
  run: ActiveRun,
  server: CorpServer,
): LegalAction[] {
  if (run.attackedServerId !== server.id) return [];
  const { hqIceIds, unrezzedIceTargets } = fortIceSwapPrerequisites(
    host.state,
    server,
    (id) => host.cards.definitionFor(id).type,
  );
  if (hqIceIds.length === 0) return [];
  const used = new Set(run.hqIceSwapUsedSourceIdsThisRun ?? []);
  if (unrezzedIceTargets.length === 0) return [];
  return server.root
    .slice()
    .sort()
    .filter((cardId) => !used.has(cardId))
    .filter((cardId) => {
      const instance = host.cards.cardInstanceFor(cardId);
      return instance.rezzed && isFortIceSwapSource(host, cardId);
    })
    .flatMap((sourceCardId) => {
      const definition = host.cards.definitionFor(sourceCardId);
      return unrezzedIceTargets.map(({ cardId: targetIceId, iceIndex }) =>
        buildLegalAction(
          host.state,
          "corp",
          "trigger_ability",
          `${definition.title}: ICE in ${server.label} austauschen`,
          sourceCardId,
          [],
          {
            cardId: sourceCardId,
            targetIceId,
            serverId: server.id,
            iceIndex,
            targetIceIndex: iceIndex,
            v1918UpgradeAbility: "hq_ice_swap",
            hiddenZoneBarrier: true,
            hiddenZoneAction: "hq_ice_swap_choice",
          },
        ),
      );
    });
}

export function buildStartRunIceRepositionActions(
  host: FortPassWindowHost,
  run: ActiveRun,
  server: CorpServer,
): LegalAction[] {
  if (host.state.timingPoint !== "run.approach_ice") return [];
  if (run.attackedServerId !== server.id) return [];
  if (run.startOfRunIceRepositionOpen !== true || run.phase !== "approach_ice")
    return [];
  if (run.position.kind === "ice") {
    if (run.position.iceIndex !== outermostIceIndex(server)) return [];
  } else if (server.ice.length !== 0 || run.position.serverId !== server.id)
    return [];
  const used = new Set(run.iceRepositionUsedSourceIdsThisRun ?? []);
  const available = corpGeneralCreditAvailability(host.state);
  const sameFortActions =
    server.ice.length < 2
      ? []
      : server.ice
          .map((sourceCardId, sourceIceIndex) => ({
            sourceCardId,
            sourceIceIndex,
          }))
          .filter(({ sourceCardId }) => !used.has(sourceCardId))
          .flatMap(({ sourceCardId, sourceIceIndex }) => {
            const implementation = fortRunWindowImplementationForCard(
              host,
              sourceCardId,
              "move_self_to_different_position_on_same_fort",
            );
            if (!implementation) return [];
            const cost = Math.max(0, Math.floor(implementation.cost.amount));
            if (available < cost) return [];
            const definition = host.cards.definitionFor(sourceCardId);
            return server.ice
              .map((_cardId, targetIceIndex) => targetIceIndex)
              .filter((targetIceIndex) => targetIceIndex !== sourceIceIndex)
              .map((targetIceIndex) =>
                buildLegalAction(
                  host.state,
                  "corp",
                  "trigger_ability",
                  `${definition.title}: ICE in ${server.label} an Position ${targetIceIndex + 1} bewegen`,
                  sourceCardId,
                  cost > 0 ? [{ credits: cost }] : [],
                  {
                    cardId: sourceCardId,
                    sourceDefinitionId: definition.id,
                    serverId: server.id,
                    serverLabel: server.label,
                    sourceIceIndex,
                    targetIceIndex,
                    creditCost: cost,
                    fortRunWindowAbility:
                      "move_self_to_different_position_on_same_fort",
                  },
                ),
              );
          });
  const otherFortActions = host.state.corp.servers.flatMap((sourceServer) =>
    sourceServer.ice
      .map((sourceCardId, sourceIceIndex) => ({ sourceCardId, sourceIceIndex }))
      .flatMap(({ sourceCardId, sourceIceIndex }) => {
        const implementation = fortRunWindowImplementationForCard(
          host,
          sourceCardId,
          "move_self_to_outermost_position_on_other_fort",
        );
        if (!implementation) return [];
        if (
          implementation.limit === "once_per_run_per_source" &&
          used.has(sourceCardId)
        )
          return [];
        const cost = Math.max(0, Math.floor(implementation.cost.amount));
        if (available < cost) return [];
        const definition = host.cards.definitionFor(sourceCardId);
        return host.state.corp.servers
          .filter((targetServer) => targetServer.id !== sourceServer.id)
          .map((targetServer) => {
            const action = buildLegalAction(
              host.state,
              "corp",
              "trigger_ability",
              `${definition.title}: ICE nach ${targetServer.label} bewegen`,
              sourceCardId,
              cost > 0 ? [{ credits: cost }] : [],
              {
                cardId: sourceCardId,
                sourceDefinitionId: definition.id,
                serverId: sourceServer.id,
                sourceServerId: sourceServer.id,
                sourceServerLabel: sourceServer.label,
                targetServerId: targetServer.id,
                targetServerLabel: targetServer.label,
                sourceIceIndex,
                targetIceIndex: targetServer.ice.length,
                creditCost: cost,
                fortRunWindowAbility:
                  "move_self_to_outermost_position_on_other_fort",
              },
            );
            const quote = visibleMobileIceMoveQuote(host.state, action);
            if (quote)
              action.payload = {
                ...action.payload,
                corpMobileIceMoveQuoteJson: quote,
              };
            return action;
          });
      }),
  );
  return [...sameFortActions, ...otherFortActions];
}

export function resolveFortPassAdvancementWindow(
  host: FortPassWindowHost,
  legalAction: LegalAction,
): FortPassWindowExecutionResult {
  if (legalAction.side !== "corp")
    throw new Error("Nur die Korp darf dieses Fort-Pass-Fenster nutzen.");
  if (host.state.timingPoint !== "run.jack_out_window")
    throw new Error("Das Fort-Pass-Fenster ist nicht offen.");
  const run = mustRun(host.state);
  if (run.position.kind !== "server" || !run.lastPassedIceId)
    throw new Error(
      "Runner hat nicht gerade das letzte ICE dieses Forts passiert.",
    );
  const sourceCardId = String(
    legalAction.payload?.cardId ?? "",
  ) as CardInstanceId;
  const targetCardId = String(
    legalAction.payload?.targetCardId ?? "",
  ) as CardInstanceId;
  const serverId = String(legalAction.payload?.serverId ?? "");
  if (serverId !== run.position.serverId)
    throw new Error("Das Fort-Pass-Fenster gehoert zu einem anderen Fort.");
  if (String(legalAction.payload?.passedIceId ?? "") !== run.lastPassedIceId)
    throw new Error(
      "Das passierte ICE passt nicht mehr zum Fort-Pass-Fenster.",
    );
  const server = host.servers.mustServer(run.position.serverId);
  if (!server.root.includes(sourceCardId))
    throw new Error("Die Fort-Pass-Quelle liegt nicht in diesem Fort.");
  if (!server.root.includes(targetCardId))
    throw new Error("Das Advancement-Ziel liegt nicht in diesem Fort.");
  const source = host.cards.cardInstanceFor(sourceCardId);
  if (!source.rezzed) throw new Error("Die Fort-Pass-Quelle ist nicht rezzed.");
  const used = run.fortPassWindowUsedSourceIdsThisRun ?? [];
  if (used.includes(sourceCardId))
    throw new Error(
      "Diese Fort-Pass-Quelle wurde in diesem Run bereits genutzt.",
    );
  const implementation = fortRunWindowImplementationForCard(
    host,
    sourceCardId,
    "add_advancement_counters_after_passing_last_ice_on_this_fort",
  );
  if (!implementation)
    throw new Error("Die Fort-Pass-Quelle hat keine passende Ability.");
  if (!installedCardIsInsideServer(host, targetCardId, server.id))
    throw new Error("Das Fort-Pass-Ziel liegt nicht mehr in diesem Fort.");
  const cost = Math.max(0, Math.floor(implementation.cost.amount));
  if (creditCostForAction(legalAction) !== cost)
    throw new Error("Die Fort-Pass-Kosten passen nicht mehr.");
  host.payment.spendCorpCredits(cost);
  const amount = Math.max(0, Math.floor(implementation.amount));
  host.cards.cardInstanceFor(targetCardId).advancementCounters += amount;
  run.fortPassWindowUsedSourceIdsThisRun = [...used, sourceCardId];
  run.fortPassWindowPassedKeys = Array.from(
    new Set([
      ...(run.fortPassWindowPassedKeys ?? []),
      corpRunFortPassWindowKey(run),
    ]),
  ).sort();
  host.state.activeSide = "runner";
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    targetCardDefinitionId: host.cards.definitionFor(targetCardId).id,
    advancementCountersAdded: amount,
    addedCounterAmount: amount,
    advancementCountersAfter:
      host.cards.cardInstanceFor(targetCardId).advancementCounters,
    corpCreditsAfter: host.state.corp.credits,
  };
  return {
    handled: true,
    sourceCardId,
    sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    serverId: server.id,
    serverLabel: server.label,
    windowPassed: true,
    continueAfterWindow: true,
    resolvedPayload: legalAction.payload,
    stateChanged: true,
  };
}

export function resolveStartRunIceRepositionWindow(
  host: FortPassWindowHost,
  legalAction: LegalAction,
): RunIceRepositionWindowResult {
  if (legalAction.side !== "corp")
    throw new Error("Nur die Korp darf ICE am Run-Start bewegen.");
  if (host.state.timingPoint !== "run.approach_ice")
    throw new Error("Das ICE-Bewegungsfenster ist nicht offen.");
  const run = mustRun(host.state);
  if (run.startOfRunIceRepositionOpen !== true || run.phase !== "approach_ice")
    throw new Error("Runner ist nicht am Run-Start eines ICE-Forts.");
  if (
    legalAction.payload?.fortRunWindowAbility ===
    "move_self_to_outermost_position_on_other_fort"
  )
    return resolveStartRunOtherFortIceMove(host, legalAction, run);
  if (run.position.kind !== "ice")
    throw new Error("Die Bewegung innerhalb eines Forts benötigt ICE.");
  const serverId = String(legalAction.payload?.serverId ?? "") as Exclude<
    ServerId,
    "new_remote"
  >;
  if (serverId !== run.attackedServerId)
    throw new Error("Die ICE-Bewegung gehoert zu einem anderen Run.");
  const server = host.servers.mustServer(serverId);
  if (run.position.iceIndex !== outermostIceIndex(server))
    throw new Error("ICE-Bewegung ist nur am Start des Runs legal.");
  const sourceCardId = String(
    legalAction.payload?.cardId ?? "",
  ) as CardInstanceId;
  const sourceIceIndex = Number(legalAction.payload?.sourceIceIndex ?? -1);
  const targetIceIndex = Number(legalAction.payload?.targetIceIndex ?? -1);
  if (
    !Number.isInteger(sourceIceIndex) ||
    sourceIceIndex < 0 ||
    server.ice[sourceIceIndex] !== sourceCardId
  )
    throw new Error("Die ICE-Quellposition ist nicht mehr legal.");
  if (
    !Number.isInteger(targetIceIndex) ||
    targetIceIndex < 0 ||
    targetIceIndex >= server.ice.length ||
    targetIceIndex === sourceIceIndex
  )
    throw new Error("Die ICE-Zielposition ist nicht legal.");
  const implementation = fortRunWindowImplementationForCard(
    host,
    sourceCardId,
    "move_self_to_different_position_on_same_fort",
  );
  if (!implementation)
    throw new Error("Die ICE-Quelle hat keine passende Bewegungsfaehigkeit.");
  if (
    implementation.limit === "once_per_run_per_source" &&
    run.iceRepositionUsedSourceIdsThisRun?.includes(sourceCardId)
  )
    throw new Error(
      "Diese ICE-Bewegungsquelle wurde in diesem Run bereits genutzt.",
    );
  const cost = Math.max(0, Math.floor(implementation.cost.amount));
  if (creditCostForAction(legalAction) !== cost)
    throw new Error("Die ICE-Bewegungskosten passen nicht mehr.");
  host.payment.spendCorpCredits(cost);
  const sourceInstance = host.cards.cardInstanceFor(sourceCardId);
  const wasRevealed = sourceInstance.faceup || sourceInstance.rezzed;
  const [movedIceId] = server.ice.splice(sourceIceIndex, 1);
  if (movedIceId !== sourceCardId)
    throw new Error("Die ICE-Quellposition ist nicht mehr stabil.");
  server.ice.splice(targetIceIndex, 0, sourceCardId);
  if (!sourceInstance.rezzed && implementation.revealIfUnrezzed) {
    host.state.cardInstances[sourceCardId] = {
      ...sourceInstance,
      faceup: true,
    };
  }
  const previousApproachedIceId = run.approachedIceId;
  const newApproachIndex = outermostIceIndex(server);
  const approachedIceId = mustArrayValue(
    server.ice,
    newApproachIndex,
    "Server hat kein ICE.",
  );
  run.position = {
    kind: "ice",
    serverId: server.id,
    iceIndex: newApproachIndex,
  };
  run.approachedIceId = approachedIceId;
  delete run.encounteredIceId;
  if (implementation.limit === "once_per_run_per_source")
    run.iceRepositionUsedSourceIdsThisRun = [
      ...(run.iceRepositionUsedSourceIdsThisRun ?? []),
      sourceCardId,
    ].sort();
  host.state.activeSide = "corp";
  host.state.timingPoint = "run.approach_ice";
  refreshRepositionedApproachPriority(host, run, previousApproachedIceId);
  const revealPayload =
    !wasRevealed && implementation.revealIfUnrezzed
      ? {
          publicRevealDefinitionId: host.cards.definitionFor(sourceCardId).id,
        }
      : {};
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    serverLabel: server.label,
    movedIceCount: 1,
    sourceIceIndex,
    targetIceIndex,
    newApproachIceIndex: newApproachIndex,
    newApproachIceRevealed:
      host.cards.publicInstalledCorpCardIdentityKnown(approachedIceId),
    revealedSource: !wasRevealed && implementation.revealIfUnrezzed,
    ...revealPayload,
    corpCreditsAfter: host.state.corp.credits,
  };
  return {
    handled: true,
    sourceCardId,
    sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    serverId: server.id,
    serverLabel: server.label,
    selectedIceId: approachedIceId,
    iceOrderChanged: true,
    resolvedPayload: legalAction.payload,
    stateChanged: true,
  };
}

function resolveStartRunOtherFortIceMove(
  host: FortPassWindowHost,
  legalAction: LegalAction,
  run: ActiveRun,
): RunIceRepositionWindowResult {
  const attackedServer = host.servers.mustServer(run.attackedServerId);
  if (
    run.startOfRunIceRepositionOpen !== true ||
    run.position.serverId !== attackedServer.id ||
    (run.position.kind === "ice"
      ? run.position.iceIndex !== outermostIceIndex(attackedServer)
      : attackedServer.ice.length !== 0)
  )
    throw new Error("ICE-Bewegung ist nur am Start des Runs legal.");
  const sourceServerId = String(
    legalAction.payload?.sourceServerId ?? "",
  ) as Exclude<ServerId, "new_remote">;
  const targetServerId = String(
    legalAction.payload?.targetServerId ?? "",
  ) as Exclude<ServerId, "new_remote">;
  if (!sourceServerId || !targetServerId || sourceServerId === targetServerId)
    throw new Error("Die ICE-Bewegungsserver sind nicht legal.");
  const sourceServer = host.servers.mustServer(sourceServerId);
  const targetServer = host.servers.mustServer(targetServerId);
  const sourceCardId = String(
    legalAction.payload?.cardId ?? "",
  ) as CardInstanceId;
  const sourceIceIndex = Number(legalAction.payload?.sourceIceIndex ?? -1);
  if (
    !Number.isInteger(sourceIceIndex) ||
    sourceIceIndex < 0 ||
    sourceServer.ice[sourceIceIndex] !== sourceCardId
  )
    throw new Error("Die ICE-Quellposition ist nicht mehr legal.");
  const implementation = fortRunWindowImplementationForCard(
    host,
    sourceCardId,
    "move_self_to_outermost_position_on_other_fort",
  );
  if (!implementation)
    throw new Error("Die ICE-Quelle hat keine passende Bewegungsfaehigkeit.");
  if (
    implementation.limit === "once_per_run_per_source" &&
    run.iceRepositionUsedSourceIdsThisRun?.includes(sourceCardId)
  )
    throw new Error(
      "Diese ICE-Bewegungsquelle wurde in diesem Run bereits genutzt.",
    );
  const cost = Math.max(0, Math.floor(implementation.cost.amount));
  if (creditCostForAction(legalAction) !== cost)
    throw new Error("Die ICE-Bewegungskosten passen nicht mehr.");
  host.payment.spendCorpCredits(cost);
  const sourceInstance = host.cards.cardInstanceFor(sourceCardId);
  const wasRevealed = sourceInstance.faceup || sourceInstance.rezzed;
  const [movedIceId] = sourceServer.ice.splice(sourceIceIndex, 1);
  if (movedIceId !== sourceCardId)
    throw new Error("Die ICE-Quellposition ist nicht mehr stabil.");
  targetServer.ice.push(sourceCardId);
  const targetIceIndex = targetServer.ice.length - 1;
  host.state.cardInstances[sourceCardId] = {
    ...sourceInstance,
    ...(implementation.revealIfUnrezzed && !sourceInstance.rezzed
      ? { faceup: true }
      : {}),
    zone: { side: "corp", zone: "serverIce", serverId: targetServer.id },
  };
  const previousApproachedIceId = run.approachedIceId;
  host.state.activeSide = "corp";
  refreshRunApproachAfterOtherFortIceMove(
    host,
    run,
    sourceCardId,
    sourceServer,
    targetServer,
  );
  refreshRepositionedApproachPriority(host, run, previousApproachedIceId);
  if (implementation.limit === "once_per_run_per_source")
    run.iceRepositionUsedSourceIdsThisRun = [
      ...(run.iceRepositionUsedSourceIdsThisRun ?? []),
      sourceCardId,
    ].sort();
  const revealPayload =
    !wasRevealed && implementation.revealIfUnrezzed
      ? {
          publicRevealDefinitionId: host.cards.definitionFor(sourceCardId).id,
        }
      : {};
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    serverLabel: targetServer.label,
    sourceServerId,
    sourceServerLabel: sourceServer.label,
    targetServerId,
    targetServerLabel: targetServer.label,
    movedIceCount: 1,
    sourceIceIndex,
    targetIceIndex,
    revealedSource: !wasRevealed && implementation.revealIfUnrezzed,
    ...revealPayload,
    corpCreditsAfter: host.state.corp.credits,
  };
  return {
    handled: true,
    sourceCardId,
    sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    serverId: targetServer.id,
    serverLabel: targetServer.label,
    selectedIceId: sourceCardId,
    iceOrderChanged: true,
    resolvedPayload: legalAction.payload,
    stateChanged: true,
  };
}

/** Re-evaluate the ordinary pre-rez decision only for a newly approached
 * physical ICE. A move elsewhere or behind an unchanged outer layer cannot
 * reopen its window. Source use and instance-specific declines remain bound
 * by the canonical encounter-entry predicate. */
function refreshRepositionedApproachPriority(
  host: FortPassWindowHost,
  run: ActiveRun,
  previousApproachedIceId: CardInstanceId | undefined,
): void {
  if (
    run.phase === "approach_ice" &&
    run.approachedIceId &&
    run.approachedIceId !== previousApproachedIceId &&
    host.rules.approachIceExposeCanBeOfferedForCurrentIce()
  )
    host.state.activeSide = "runner";
}

function refreshRunApproachAfterOtherFortIceMove(
  host: FortPassWindowHost,
  run: ActiveRun,
  movedIceId: CardInstanceId,
  sourceServer: CorpServer,
  targetServer: CorpServer,
): void {
  if (targetServer.id === run.attackedServerId) {
    const newApproachIndex = outermostIceIndex(targetServer);
    run.position = {
      kind: "ice",
      serverId: targetServer.id,
      iceIndex: newApproachIndex,
    };
    run.approachedIceId = movedIceId;
    delete run.encounteredIceId;
    host.state.timingPoint = "run.approach_ice";
    return;
  }
  if (sourceServer.id !== run.attackedServerId) return;
  if (sourceServer.ice.length === 0) {
    run.phase = "movement";
    run.position = { kind: "server", serverId: sourceServer.id };
    delete run.approachedIceId;
    delete run.encounteredIceId;
    host.state.timingPoint = "run.jack_out_window";
    host.state.activeSide = "runner";
    return;
  }
  const newApproachIndex = outermostIceIndex(sourceServer);
  run.position = {
    kind: "ice",
    serverId: sourceServer.id,
    iceIndex: newApproachIndex,
  };
  run.approachedIceId = mustArrayValue(
    sourceServer.ice,
    newApproachIndex,
    "Server hat kein ICE.",
  );
  delete run.encounteredIceId;
  host.state.timingPoint = "run.approach_ice";
}

export function startHqIceSwapChoice(
  host: FortPassWindowHost,
  legalAction: LegalAction,
): RunIceSwapChoiceResult {
  if (legalAction.side !== "corp")
    throw new Error("Nur die Korp darf HQ Ice Swap nutzen.");
  const run = mustRun(host.state);
  if (
    host.state.timingPoint !== "run.approach_ice" &&
    host.state.timingPoint !== "run.jack_out_window" &&
    host.state.timingPoint !== "run.movement_rez_window"
  )
    throw new Error("HQ Ice Swap ist nur waehrend eines Runs legal.");
  const sourceCardId = String(
    legalAction.payload?.cardId ?? "",
  ) as CardInstanceId;
  const serverId = String(legalAction.payload?.serverId ?? "") as Exclude<
    ServerId,
    "new_remote"
  >;
  const targetIceId = String(
    legalAction.payload?.targetIceId ?? "",
  ) as CardInstanceId;
  const iceIndex = Number(legalAction.payload?.targetIceIndex ?? -1);
  const legacyIceIndex = Number(legalAction.payload?.iceIndex ?? -1);
  if (serverId !== run.attackedServerId)
    throw new Error("HQ Ice Swap ist nicht an diesen Run gebunden.");
  const server = host.servers.mustServer(serverId);
  if (!server.root.includes(sourceCardId))
    throw new Error("HQ Ice Swap ist nicht im angegriffenen Remote.");
  const sourceInstance = host.cards.cardInstanceFor(sourceCardId);
  if (!sourceInstance.rezzed || !isFortIceSwapSource(host, sourceCardId))
    throw new Error("HQ Ice Swap ist nicht rezzed installiert.");
  if (run.hqIceSwapUsedSourceIdsThisRun?.includes(sourceCardId))
    throw new Error("HQ Ice Swap wurde in diesem Run bereits genutzt.");
  if (
    !Number.isInteger(iceIndex) ||
    iceIndex < 0 ||
    legacyIceIndex !== iceIndex ||
    server.ice[iceIndex] !== targetIceId
  )
    throw new Error("Das HQ-Ice-Swap-ICE-Ziel ist ungueltig.");
  const targetInstance = host.cards.cardInstanceFor(targetIceId);
  if (targetInstance.rezzed)
    throw new Error("HQ Ice Swap darf nur unrezzed ICE austauschen.");
  const { hqIceIds } = fortIceSwapPrerequisites(
    host.state,
    server,
    (id) => host.cards.definitionFor(id).type,
  );
  if (hqIceIds.length === 0)
    throw new Error("In HQ liegt kein ICE fuer HQ Ice Swap.");
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  host.state.pendingChoice = {
    choiceId: `hq_ice_swap_${host.state.stateVersion + 1}`,
    side: "corp",
    source: bindChoiceSource("card_implementation.hq_ice_swap", {
      sourceCardId,
      serverId: server.id,
      targetIceId,
      iceIndex,
      runId: run.runId,
    }),
    prompt: "HQ Ice Swap: ICE aus HQ wählen.",
    kind: "select_cards",
    options: hqIceIds.map((cardId) => ({
      id: `card_${cardId}`,
      label: host.cards.definitionFor(cardId).title,
      publicLabel: "HQ-ICE",
      value: cardId,
    })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "hq_ice_swap_choice",
    choiceVisibility: "hidden_info_barrier",
    selectedCount: 1,
    serverLabel: server.label,
    oncePerRunConsumed: false,
  };
  return {
    handled: true,
    sourceCardId,
    sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    serverId: server.id,
    serverLabel: server.label,
    selectedIceId: targetIceId,
    choiceStarted: true,
    resolvedPayload: legalAction.payload,
    stateChanged: true,
  };
}

export function resolveHqIceSwapChoice(
  host: FortPassWindowHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): RunIceSwapChoiceResult {
  const choice = host.state.pendingChoice;
  if (
    !choice ||
    !isChoiceSourceOf(choice.source, "card_implementation.hq_ice_swap")
  )
    throw new Error("Es ist keine HQ-Ice-Swap-Choice offen.");
  const bindings = readCompleteChoiceBindings(
    choice.source,
    "card_implementation.hq_ice_swap",
  );
  if (!bindings) throw new Error("Die HQ-Ice-Swap-Choice ist ungueltig.");
  const { sourceCardId, serverId, targetIceId, iceIndex, runId } = bindings;
  const run = mustRun(host.state);
  if (run.runId !== runId || run.attackedServerId !== serverId)
    throw new Error("Die HQ-Ice-Swap-Choice gehoert nicht zu diesem Run.");
  const server = host.servers.mustServer(serverId);
  if (!server.root.includes(sourceCardId))
    throw new Error("HQ Ice Swap ist nicht mehr im angegriffenen Remote.");
  if (
    !isFortIceSwapSource(host, sourceCardId) ||
    !host.cards.cardInstanceFor(sourceCardId).rezzed
  )
    throw new Error("HQ Ice Swap ist nicht mehr rezzed installiert.");
  if (run.hqIceSwapUsedSourceIdsThisRun?.includes(sourceCardId))
    throw new Error("HQ Ice Swap wurde in diesem Run bereits genutzt.");
  if (
    !Number.isInteger(iceIndex) ||
    iceIndex < 0 ||
    server.ice[iceIndex] !== targetIceId
  )
    throw new Error("Das HQ-Ice-Swap-ICE-Ziel ist nicht mehr legal.");
  const targetInstance = host.cards.cardInstanceFor(targetIceId);
  if (targetInstance.rezzed)
    throw new Error("HQ Ice Swap darf nur unrezzed ICE austauschen.");
  const hqIceId = selectedChoiceCardIds(choice, playerAction)[0];
  if (!hqIceId || !host.state.corp.hq.includes(hqIceId))
    throw new Error("Das HQ-Ice-Swap-HQ-ICE ist nicht mehr in HQ.");
  if (host.cards.definitionFor(hqIceId).type !== "ice")
    throw new Error("HQ Ice Swap darf nur ICE aus HQ waehlen.");
  const hqIndex = host.state.corp.hq.indexOf(hqIceId);
  moveCard(
    host.state,
    targetIceId,
    { side: "corp", zone: "hq" },
    { faceup: false, rezzed: false, index: hqIndex },
  );
  removeFromAllZones(host.state, hqIceId);
  server.ice.splice(iceIndex, 0, hqIceId);
  host.state.cardInstances[hqIceId] = {
    ...host.cards.cardInstanceFor(hqIceId),
    faceup: false,
    rezzed: false,
    zone: { side: "corp", zone: "serverIce", serverId },
  };
  if (
    run.position.kind === "ice" &&
    run.position.serverId === serverId &&
    run.position.iceIndex === iceIndex &&
    run.approachedIceId === targetIceId
  )
    run.approachedIceId = hqIceId;
  run.hqIceSwapUsedSourceIdsThisRun = [
    ...(run.hqIceSwapUsedSourceIdsThisRun ?? []),
    sourceCardId,
  ];
  delete host.state.pendingChoice;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "hq_ice_swap_swap",
    sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    serverLabel: server.label,
    iceIndex,
    swappedIceCount: 1,
    oncePerRunConsumed: true,
  };
  return {
    handled: true,
    sourceCardId,
    sourceDefinitionId: host.cards.definitionFor(sourceCardId).id,
    serverId: server.id,
    serverLabel: server.label,
    selectedIceId: targetIceId,
    selectedHqIceId: hqIceId,
    choiceResolved: true,
    iceOrderChanged: true,
    resolvedPayload: legalAction.payload,
    stateChanged: true,
  };
}

function installedCardTargetsInsideServer(
  host: FortPassWindowHost,
  serverId: Exclude<ServerId, "new_remote">,
): CardInstanceId[] {
  return host.servers.mustServer(serverId).root.slice().sort();
}

function installedCardIsInsideServer(
  host: FortPassWindowHost,
  cardId: CardInstanceId,
  serverId: Exclude<ServerId, "new_remote">,
): boolean {
  const instance = host.state.cardInstances[cardId];
  return Boolean(
    instance &&
    instance.controller === "corp" &&
    instance.zone.side === "corp" &&
    instance.zone.zone === "serverRoot" &&
    instance.zone.serverId === serverId &&
    host.servers.mustServer(serverId).root.includes(cardId),
  );
}

function fortRunWindowImplementationForCard<
  K extends CardFortRunWindowImplementation["kind"],
>(
  host: FortPassWindowHost,
  cardId: CardInstanceId,
  kind: K,
): Extract<CardFortRunWindowImplementation, { kind: K }> | undefined {
  return fortRunWindowImplementationForDefinition(host.cards.definitionFor(cardId).id, kind);
}

function isFortIceSwapSource(
  host: FortPassWindowHost,
  cardId: CardInstanceId,
): boolean {
  return Boolean(
    fortRunWindowImplementationForCard(
      host,
      cardId,
      "swap_unrezzed_fort_ice_with_hq_ice",
    ),
  );
}

function corpRunFortPassWindowKey(run: ActiveRun): string {
  const position =
    run.position.kind === "ice"
      ? `ice:${run.position.serverId}:${run.position.iceIndex}`
      : `server:${run.position.serverId}`;
  return `fort-pass:${run.runId}:${position}`;
}

function outermostIceIndex(server: CorpServer): number {
  return server.ice.length - 1;
}

function mustArrayValue<T>(values: T[], index: number, message: string): T {
  const value = values[index];
  if (value === undefined) throw new Error(message);
  return value;
}

function mustRun(state: GameState): ActiveRun {
  if (!state.run) throw new Error("Es läuft kein Run.");
  return state.run;
}
