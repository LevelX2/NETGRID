import { isInstalledCorpIce } from "../../mechanics/maintenance-state";
import { installedCorpPosition } from "../../mechanics/installed-corp-position";
import {
  publicCounterMutation,
} from "../../mechanics/public-counter-mutations";
import type {
  CardDefinitionId,
  CardInstanceId,
  CounterType,
  GameState,
  LegalAction,
  PurgeableRunnerVirusCounterBucket,
  PurgeableRunnerVirusCounterType,
  ResolvedGameEffect,
  RunId,
  ServerId,
} from "@netgrid/shared";
import type { CardVirusCounterImplementation } from "../../ability-engine/definition-types";
import {
  type ActiveRun,
  type RunEndAftermathResult,
  type RunEndCleanupHost,
} from "./run-end-cleanup-contracts";
import { successfulRunServerId } from "./run-server-identities";
import { successfulRunVirusTriggerMatches } from "@netgrid/cards/engine";
import { isRemoteServerId, bindChoiceSource, isRunId } from "@netgrid/shared";
import { recordUnsuccessfulRunnerTurnRun } from "../../mechanics/runner-turn-run-history";

export type RunnerVirusCounterPreventionSummary = {
  added: number;
  prevented: number;
  deferred: number;
  creditsPaid: number;
  preventionChargesSpent: number;
};

export function purgeableRunnerVirusCounterAmount(
  bucket: PurgeableRunnerVirusCounterBucket | undefined,
  counterType: PurgeableRunnerVirusCounterType,
): number {
  const amount = bucket?.[counterType] ?? 0;
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw new Error(
      `Purgeable Runner virus counter ${counterType} ist ungültig.`,
    );
  return amount;
}

export function setPurgeableRunnerVirusCounterAmount(
  bucket: PurgeableRunnerVirusCounterBucket,
  counterType: PurgeableRunnerVirusCounterType,
  amount: number,
): void {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw new Error(
      `Purgeable Runner virus counter ${counterType} ist ungültig.`,
    );
  const normalized = amount;
  if (normalized > 0) bucket[counterType] = normalized;
  else delete bucket[counterType];
}

export function compactPurgeableRunnerVirusCounters(state: GameState): void {
  const counters = state.purgeableRunnerVirusCounters;
  if (!counters) return;
  if (counters.corp && Object.keys(counters.corp).length === 0)
    delete counters.corp;
  if (counters.servers) {
    for (const [serverId, bucket] of Object.entries(counters.servers)) {
      if (!bucket || Object.keys(bucket).length === 0)
        delete counters.servers[serverId as Exclude<ServerId, "new_remote">];
    }
    if (Object.keys(counters.servers).length === 0) delete counters.servers;
  }
  if (counters.effects && Object.keys(counters.effects).length === 0)
    delete counters.effects;
  if (!counters.corp && !counters.servers && !counters.effects)
    delete state.purgeableRunnerVirusCounters;
}

export function addPurgeableRunnerVirusCounter(
  state: GameState,
  scope:
    | { kind: "corp" }
    | { kind: "server"; serverId: Exclude<ServerId, "new_remote"> },
  counterType: PurgeableRunnerVirusCounterType,
  amount: number,
): number {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw new Error("Purgeable Runner virus counter amount ist ungültig.");
  const normalized = amount;
  if (normalized <= 0) return 0;
  const counters = (state.purgeableRunnerVirusCounters ??= {});
  const bucket =
    scope.kind === "corp"
      ? (counters.corp ??= {})
      : ((counters.servers ??= {})[scope.serverId] ??= {});
  const next =
    purgeableRunnerVirusCounterAmount(bucket, counterType) + normalized;
  setPurgeableRunnerVirusCounterAmount(bucket, counterType, next);
  return normalized;
}

export function applyRunnerVirusCounterPrevention(
  host: RunEndCleanupHost,
  amount: number,
  target: NonNullable<
    GameState["pendingVirusCounterPrevention"]
  >["targets"][number],
  legalAction?: LegalAction,
): RunnerVirusCounterPreventionSummary {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw new Error("Runner virus counter prevention amount ist ungültig.");
  const normalized = amount;
  let added = 0;
  let prevented = 0;
  let deferred = 0;
  let creditsPaid = 0;
  let preventionChargesSpent = 0;
  for (let index = 0; index < normalized; index += 1) {
    const prevention =
      host.counters.preventOneVirusCounterWithCounterPrevention(target);
    if (prevention.deferred) {
      deferred += 1;
      continue;
    }
    if (prevention.prevented) {
      prevented += 1;
      creditsPaid += prevention.creditsPaid;
      preventionChargesSpent += prevention.preventionChargesSpent;
      continue;
    }
    added += 1;
  }
  if (legalAction && prevented > 0) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      virusCounterAvoided:
        Number(legalAction.payload?.virusCounterAvoided ?? 0) + prevented,
      counterPreventionCreditsPaid:
        Number(legalAction.payload?.counterPreventionCreditsPaid ?? 0) +
        creditsPaid,
      runnerVirusCounterPreventionChargesSpent:
        Number(
          legalAction.payload?.runnerVirusCounterPreventionChargesSpent ?? 0,
        ) + preventionChargesSpent,
      corpRunnerVirusCounterPreventionChargesAfter:
        host.state.corpRunnerVirusCounterPreventionCharges ?? 0,
      corpCreditsAfter: host.state.corp.credits,
    };
  }
  return { added, prevented, deferred, creditsPaid, preventionChargesSpent };
}

export function addPurgeableRunnerVirusCounterWithPrevention(
  host: RunEndCleanupHost,
  scope:
    | { kind: "corp" }
    | { kind: "server"; serverId: Exclude<ServerId, "new_remote"> },
  counterType: PurgeableRunnerVirusCounterType,
  amount: number,
  legalAction?: LegalAction,
): RunnerVirusCounterPreventionSummary {
  const summary = applyRunnerVirusCounterPrevention(
    host,
    amount,
    scope.kind === "corp"
      ? { kind: "corp_pool", counterType }
      : { kind: "server_pool", serverId: scope.serverId, counterType },
    legalAction,
  );
  if (summary.added > 0) {
    addPurgeableRunnerVirusCounter(
      host.state,
      scope,
      counterType,
      summary.added,
    );
  }
  return summary;
}

export function socketCounterTypeForServer(
  serverId: Exclude<ServerId, "new_remote">,
):
  | Extract<
      PurgeableRunnerVirusCounterType,
      "socket_archives" | "socket_hq" | "socket_rd"
    >
  | undefined {
  if (serverId === "archives") return "socket_archives";
  if (serverId === "hq") return "socket_hq";
  if (serverId === "rd") return "socket_rd";
  return undefined;
}

export function applyV181SuccessfulRunCounterTriggers(
  host: RunEndCleanupHost,
  run: ActiveRun,
  legalAction?: LegalAction,
  timing: "run_end" | "run_success" = "run_end",
): void {
  const serverId = successfulRunServerId(run);
  const sourceIds = host.virus.installedRunnerVirusSourceIds(
    (implementation) =>
      implementation.addOnSuccessfulRun !== undefined &&
      (implementation.addOnSuccessfulRun.timing ?? "run_end") === timing &&
      successfulRunMatchesVirusTrigger(host, run, implementation),
  );
  const pattelSources = sourceIds.filter(
    (cardId) =>
      host.virus.virusCounterImplementationForCard(cardId)?.addOnSuccessfulRun
        ?.counterScope.kind === "chosen_fully_broken_ice",
  );
  if (pattelSources.length > 0) {
    const sourceBindings = pattelSources.map((sourceCardId) => {
      const amount =
        host.virus.virusCounterImplementationForCard(sourceCardId)
          ?.addOnSuccessfulRun?.amount;
      if (!Number.isSafeInteger(amount) || !amount || amount <= 0)
        throw new Error("Pattel's Virus hat einen ungültigen Counter-Betrag.");
      return { sourceCardId, amount };
    });
    // A fully-broken ID is historical: an ICE may have left play during the
    // run or access. Its installation-bound strength counter cannot be awarded
    // to the archived (or otherwise uninstalled) instance at run end.
    const targetIceIds = (run.fullyBrokenIceIds ?? []).filter((targetIceId) =>
      isInstalledCorpIce(host.state, targetIceId),
    );
    if (targetIceIds.length === 1) {
      const targetIceId = targetIceIds[0]!;
      const added = sourceBindings.reduce(
        (sum, source) =>
          sum +
          addBrokenIceVirusCounterWithPrevention(
            host, run.runId, source.sourceCardId, targetIceId, source.amount, legalAction,
          ),
        0,
      );
      if (legalAction) {
        const targetDefinitionId = publicBrokenIceDefinitionId(host.state, targetIceId);
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          abilityId: "broken_ice_virus_counter",
          brokenIceVirusCounterAdded: added,
          brokenIceVirusCounterAssignmentCount: sourceBindings.length,
          ...(targetDefinitionId === undefined ? {} : { targetCardDefinitionId: targetDefinitionId }),
          remainingCounters: host.counters.cardCounter(targetIceId, "pattel"),
        };
      }
    } else if (targetIceIds.length > 1) {
      startBrokenIceVirusCounterChoice(
        host,
        run.runId,
        targetIceIds,
        legalAction,
        "pattel",
        sourceBindings,
      );
    }
  }

  for (const cardId of sourceIds) {
    const implementation = host.virus.virusCounterImplementationForCard(cardId);
    const trigger = implementation?.addOnSuccessfulRun;
    if (
      !implementation ||
      !trigger ||
      trigger.counterScope.kind === "chosen_fully_broken_ice"
    )
      continue;
    const definition = host.cards.definitionFor(cardId);
    if (trigger.counterScope.kind === "shared_corp_pool") {
      const counterType =
        implementation.counterKind as PurgeableRunnerVirusCounterType;
      const counterSummary = addPurgeableRunnerVirusCounterWithPrevention(
        host,
        { kind: "corp" },
        counterType,
        trigger.amount,
        legalAction,
      );
      const added = counterSummary.added;
      if (legalAction) {
        const serverLabel = host.servers.publicServerLabel(serverId);
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          proteusRunnerVirusCounter: true,
          runId: run.runId,
          serverId,
          counterType,
          counterDelta: added,
          counterTotalAfter: purgeableRunnerVirusCounterAmount(
            host.state.purgeableRunnerVirusCounters?.corp,
            counterType,
          ),
          sourceCardDefinitionId: definition.id,
        };
        if (added > 0) {
          appendRunnerVirusCounterEffect(legalAction, {
            run,
            sourceCardId: cardId,
            sourceDefinitionId: definition.id,
            sourceTitle: definition.title,
            side: "corp",
            counterType,
            added,
            remainingCounters: purgeableRunnerVirusCounterAmount(
              host.state.purgeableRunnerVirusCounters?.corp,
              counterType,
            ),
            ...(serverLabel ? { serverLabel } : {}),
          });
        }
      }
      continue;
    }
    if (trigger.counterScope.kind === "attacked_central_server_pool") {
      const socketCounterType = socketCounterTypeForServer(serverId);
      if (!socketCounterType) continue;
      const counterSummary = addPurgeableRunnerVirusCounterWithPrevention(
        host,
        { kind: "server", serverId },
        socketCounterType,
        trigger.amount,
        legalAction,
      );
      const added = counterSummary.added;
      if (legalAction) {
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          proteusRunnerVirusCounter: true,
          runId: run.runId,
          serverId,
          counterType: socketCounterType,
          counterDelta: added,
          counterTotalAfter: purgeableRunnerVirusCounterAmount(
            host.state.purgeableRunnerVirusCounters?.servers?.[serverId],
            socketCounterType,
          ),
          sourceCardDefinitionId: definition.id,
        };
        const socketEffectInput: Parameters<
          typeof appendRunnerVirusCounterEffect
        >[1] = {
          run,
          sourceCardId: cardId,
          sourceDefinitionId: definition.id,
          sourceTitle: definition.title,
          side: "corp",
          counterType: socketCounterType,
          added,
          remainingCounters: purgeableRunnerVirusCounterAmount(
            host.state.purgeableRunnerVirusCounters?.servers?.[serverId],
            socketCounterType,
          ),
          serverId,
        };
        const socketServerLabel = host.servers.publicServerLabel(serverId);
        if (socketServerLabel)
          socketEffectInput.serverLabel = socketServerLabel;
        if (added > 0)
          appendRunnerVirusCounterEffect(legalAction, socketEffectInput);
      }
      continue;
    }
    if (trigger.counterScope.kind === "source_card") {
      const counterType = implementation.counterKind as CounterType;
      const before = host.counters.cardCounter(cardId, counterType);
      const added = host.counters.addVirusCounterWithCounterPrevention(
        cardId, counterType, trigger.amount, legalAction,
      );
      if (legalAction) {
        const after = host.counters.cardCounter(cardId, counterType);
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          virusCounterAdded: added,
          virusCounterType: implementation.counterKind,
          virusCounterLocation: "source",
          sourceDefinitionId: definition.id,
          virusCountersAfter: after,
        };
        if (added > 0) {
          const label = host.servers.publicServerLabel(serverId);
          (legalAction.resolvedEffects ??= []).push({
            effectId: `${run.runId}.${cardId}.successful_run.${counterType}`,
            kind: "counter_change",
            visibility: "public",
            reason: "runner_virus_successful_run",
            side: "runner",
            sourceDefinitionId: definition.id,
            sourceTitle: definition.title,
            cardDefinitionId: definition.id,
            cardTitle: definition.title,
            counterType,
            addedCounterAmount: added,
            remainingCounters: after,
            serverId,
            ...(label ? { serverLabel: label } : {}),
            counterMutation: publicCounterMutation({
              operation: "add", counterType, before, after,
              scope: { kind: "public_card", cardInstanceId: cardId, side: "runner" },
            }),
          });
        }
      }
      continue;
    }
    if (trigger.counterScope.kind !== "attacked_server")
      throw new Error("Unbekannter Virus-Counter-Scope.");
    if (implementation.counterKind !== "pox" && implementation.counterKind !== "fait")
      throw new Error("Unbekannter Fort-Virus-Counter.");
    const target: AttackedServerVirusCounterTarget = {
      kind: implementation.counterKind === "pox" ? "pox_server" : "fait_server",
      serverId,
      runId: run.runId,
      sourceCardInstanceId: cardId,
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
    };
    const current = implementation.counterKind === "pox"
      ? host.counters.poxCountersForServer(serverId)
      : fortVirusCounterRemaining(host.state, target);
    const counterSummary = applyRunnerVirusCounterPrevention(
      host, trigger.amount, target, legalAction,
    );
    if (target.kind === "pox_server") {
      host.state.poxCountersByServer = {
        ...(host.state.poxCountersByServer ?? {}),
        [serverId]: current + counterSummary.added,
      };
    } else {
      host.state.serverAgendaCostCountersByServer = {
        ...(host.state.serverAgendaCostCountersByServer ?? {}),
        [serverId]: current + counterSummary.added,
      };
    }
    if (legalAction)
      appendFortVirusCounterEffect(legalAction, target, current, counterSummary);
  }
}

export type AttackedServerVirusCounterTarget = Extract<
  NonNullable<GameState["pendingVirusCounterPrevention"]>["targets"][number],
  { kind: "pox_server" | "fait_server" }
>;

export function isAttackedServerVirusCounterTarget(
  target: NonNullable<GameState["pendingVirusCounterPrevention"]>["targets"][number],
): target is AttackedServerVirusCounterTarget {
  return target.kind === "pox_server" || target.kind === "fait_server";
}

type CardVirusCounterTarget = Extract<NonNullable<GameState["pendingVirusCounterPrevention"]>["targets"][number], { kind: "card" }>;
export type BoundBrokenIceVirusCounterTarget = CardVirusCounterTarget & {
  successfulRunSource: NonNullable<CardVirusCounterTarget["successfulRunSource"]>;
};

export function isBoundBrokenIceVirusCounterTarget(target: NonNullable<GameState["pendingVirusCounterPrevention"]>["targets"][number]): target is BoundBrokenIceVirusCounterTarget {
  return target.kind === "card" && target.counterType === "pattel";
}

export function publicBrokenIceDefinitionId(state: GameState, targetIceId: CardInstanceId): CardDefinitionId | undefined {
  const ice = state.cardInstances[targetIceId];
  return ice && (ice.rezzed || ice.faceup) ? ice.definitionId : undefined;
}

/** Both direct and chosen installed-ICE assignments use the same real prevention
 * and counter mutation owner. The public target and origin are captured before
 * that owner can queue any one of the assigned units. */
export function addBrokenIceVirusCounterWithPrevention(
  host: RunEndCleanupHost, runId: RunId, sourceCardId: CardInstanceId,
  targetIceId: CardInstanceId, amount: number, legalAction?: LegalAction,
): number {
  if (!isRunId(runId))
    throw Error("installed_ice_virus_counter_run_binding_invalid");
  const scope = installedCorpPosition(host.state, targetIceId);
  const sourceCard = host.state.cardInstances[sourceCardId];
  if (scope?.kind !== "installed_corp_card" || scope.area !== "ice" ||
      !sourceCard || sourceCard.controller !== "runner" || !sourceCard.faceup)
    throw Error("Die Broken-ICE-Virus-Counter-Auswahl ist ungueltig.");
  const source = host.cards.definitionFor(sourceCardId);
  const targetDefinitionId = publicBrokenIceDefinitionId(host.state, targetIceId);
  const target: BoundBrokenIceVirusCounterTarget = {
    kind: "card", cardId: targetIceId, counterType: "pattel",
    successfulRunSource: {
      runId, sourceCardInstanceId: sourceCardId, sourceDefinitionId: source.id,
      sourceTitle: source.title, targetScope: scope,
      ...(targetDefinitionId === undefined ? {} : { targetDefinitionId }),
    },
  };
  const before = host.counters.cardCounter(targetIceId, "pattel");
  const summary = applyRunnerVirusCounterPrevention(host, amount, target, legalAction);
  if (summary.added > 0) host.counters.addCardCounter(targetIceId, "pattel", summary.added);
  if (legalAction) appendFortVirusCounterEffect(legalAction, target, before, summary);
  return summary.added;
}

export function fortVirusCounterRemaining(
  state: GameState, target: AttackedServerVirusCounterTarget,
): number {
  return Math.max(0, Math.floor((target.kind === "pox_server"
    ? state.poxCountersByServer?.[target.serverId]
    : state.serverAgendaCostCountersByServer?.[target.serverId]) ?? 0));
}

/** A pending unit is not an avoided counter. Only the mutation/decision owner
 * can publish the amount added, the amount prevented, and their actual costs. */
export function appendFortVirusCounterEffect(
  legalAction: LegalAction,
  target: AttackedServerVirusCounterTarget | BoundBrokenIceVirusCounterTarget,
  before: number,
  summary: RunnerVirusCounterPreventionSummary,
): void {
  const source = target.kind === "card" ? target.successfulRunSource : target;
  const counterType = target.kind === "card" ? target.counterType : target.kind === "pox_server" ? "pox" : "fait";
  const scope = target.kind === "card" ? target.successfulRunSource.targetScope : { kind: "server" as const, serverId: target.serverId };
  const remaining = before + summary.added;
  const effects = (legalAction.resolvedEffects ??= []);
  effects.push({
    effectId: `${source.runId}.${source.sourceCardInstanceId}.${target.kind === "card" ? "ice_virus" : "fort_virus"}.${effects.length}`,
    kind: "counter_change",
    visibility: "public",
    reason: "runner_virus_successful_run",
    side: "runner",
    sourceCardInstanceId: source.sourceCardInstanceId,
    sourceDefinitionId: source.sourceDefinitionId,
    sourceTitle: source.sourceTitle,
    runId: source.runId,
    serverId: scope.serverId,
    ...(target.kind === "card" && target.successfulRunSource.targetDefinitionId !== undefined ? {targetCardDefinitionId: target.successfulRunSource.targetDefinitionId} : {}),
    counterType,
    addedCounterAmount: summary.added,
    remainingCounters: remaining,
    fortVirusCounter: {
      pending: summary.deferred,
      prevented: summary.prevented,
      creditsPaid: summary.creditsPaid,
      chargesSpent: summary.preventionChargesSpent,
      ...(target.kind === "card" ? {targetScope: target.successfulRunSource.targetScope} : {}),
    },
    ...(summary.added > 0 ? {
      counterMutation: publicCounterMutation({
        operation: "add", counterType, before, after: remaining,
        scope,
      }),
    } : {}),
  });
}

export function appendRunnerVirusCounterEffect(
  legalAction: LegalAction,
  input: {
    run: ActiveRun;
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    sourceTitle: string;
    side: "corp" | "runner";
    counterType: CounterType;
    added: number;
    remainingCounters: number;
    reason?: "runner_virus_successful_run";
    serverId?: Exclude<ServerId, "new_remote">;
    serverLabel?: string;
  },
): void {
  if (input.added <= 0) return;
  const effect: ResolvedGameEffect = {
    effectId: `${input.run.runId}.${input.sourceCardId}.successful_run.${input.counterType}`,
    kind: "counter_change",
    visibility: "public",
    side: input.side,
    amount: input.remainingCounters,
    counterType: input.counterType,
    addedCounterAmount: input.added,
    remainingCounters: input.remainingCounters,
    reason: input.reason ?? "runner_virus_successful_run",
    sourceDefinitionId: input.sourceDefinitionId,
    sourceTitle: input.sourceTitle,
    ...(input.serverId ? { serverId: input.serverId } : {}),
    ...(input.serverLabel ? { serverLabel: input.serverLabel } : {}),
  };
  legalAction.resolvedEffects = [
    ...(legalAction.resolvedEffects ?? []),
    effect,
  ];
}

export function successfulRunMatchesVirusTrigger(
  _host: RunEndCleanupHost,
  run: ActiveRun,
  implementation: CardVirusCounterImplementation,
): boolean {
  const serverId = successfulRunServerId(run);
  return successfulRunVirusTriggerMatches(implementation.addOnSuccessfulRun, {
    targetKind: isRemoteServerId(serverId)
      ? "remote"
      : (serverId as "hq" | "rd" | "archives"),
    hasPassedIce: run.hasPassedIce === true,
  });
}

export function startBrokenIceVirusCounterChoice(
  host: RunEndCleanupHost,
  runId: RunId,
  targetIceIds: CardInstanceId[],
  legalAction?: LegalAction,
  counterType: Extract<CounterType, "pattel"> = "pattel",
  sources: Array<{ sourceCardId: CardInstanceId; amount: number }> = [],
): void {
  if (!isRunId(runId))
    throw Error("installed_ice_virus_counter_run_binding_invalid");
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  const validSources = sources
    .filter(
      (source) =>
        host.state.cardInstances[source.sourceCardId] &&
        Number.isSafeInteger(source.amount) &&
        source.amount > 0,
    )
    .sort((left, right) => left.sourceCardId.localeCompare(right.sourceCardId));
  const validTargets = targetIceIds
    .filter((cardId) => host.state.cardInstances[cardId])
    .sort();
  if (validSources.length === 0 || validTargets.length === 0) return;
  const options = validSources.flatMap((source) =>
    validTargets.map((cardId) => {
      const position = installedCorpPosition(host.state, cardId);
      const server = position?.kind === "installed_corp_card" ? host.servers.mustServer(position.serverId) : undefined;
      const index = server?.ice.indexOf(cardId) ?? -1;
      const location = server && index >= 0 ? `${host.servers.publicServerLabel(server.id) ?? server.id}, ICE ${index + 1}` : "Gebrochenes ICE";
      const title = publicBrokenIceDefinitionId(host.state, cardId) === undefined ? location : `${host.cards.definitionFor(cardId).title} · ${location}`;
      return {
        id: `source_${source.sourceCardId}_target_${cardId}`,
        label: `${title} (${source.sourceCardId})`,
        publicLabel: "Gebrochenes ICE",
        value: cardId,
        metadata: {
          sourceCardInstanceId: source.sourceCardId,
          targetCardInstanceId: cardId,
        },
      };
    }),
  );
  host.state.pendingBrokenIceVirusCounterChoice = {
    runId,
    counterType,
    sources: validSources,
    targetIceIds: validTargets,
  };
  host.state.pendingChoice = {
    choiceId: `broken_ice_virus_counter_${host.state.stateVersion + 1}`,
    side: "runner",
    source: bindChoiceSource("broken_ice.virus_counter", {
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: "Für jede Pattel's-Virus-Quelle ein gebrochenes ICE wählen.",
    presentationKey: "generic_select_option",
    kind: "select_option",
    options,
    minSelections: validSources.length,
    maxSelections: validSources.length,
    stateVersion: host.state.stateVersion + 1,
    visibility: "public",
  };
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      abilityId: "broken_ice_virus_counter_choice",
      brokenIceVirusCounterCandidateCount: options.length,
      brokenIceVirusCounterAmount: validSources.reduce(
        (sum, source) => sum + source.amount,
        0,
      ),
      brokenIceVirusCounterChoiceOpened: true,
      choiceVisibility: "public",
    };
  }
}

export function captureUnsuccessfulRunCreditRewards(
  host: RunEndCleanupHost,
  run: GameState["run"],
  successful: boolean,
): void {
  if (!run || successful) return;
  const first = recordUnsuccessfulRunnerTurnRun(
    host.state,
    run.attackedServerId,
  );
  const server = host.state.corp.servers.find(
    (s) => s.id === run.attackedServerId,
  );
  if (!server) throw Error("unsuccessful_run_fort_missing");
  const rewards = server.root
    .slice()
    .sort()
    .flatMap((sourceCardId) => {
      const source = host.cards.cardInstanceFor(sourceCardId);
      if (!source.rezzed || source.maintenance) return [];
      const profile =
        host.aftermath.unsuccessfulRunCreditProfileForCard(sourceCardId);
      if (
        !profile ||
        (profile.limit === "first_per_fort_per_runner_turn" && !first)
      )
        return [];
      if (!Number.isSafeInteger(profile.amount) || profile.amount <= 0)
        throw Error("unsuccessful_run_credit_amount_invalid");
      const definition = host.cards.definitionFor(sourceCardId);
      return [
        {
          sourceCardId,
          sourceDefinitionId: definition.id,
          sourceTitle: definition.title,
          amount: profile.amount,
          runId: run.runId,
          serverId: run.attackedServerId,
          ...(host.servers.publicServerLabel(run.attackedServerId)
            ? {
                serverLabel: host.servers.publicServerLabel(
                  run.attackedServerId,
                )!,
              }
            : {}),
        },
      ];
    });
  if (rewards.length) {
    const pending = (host.state.pendingRunEndCreditRewards ??= {
      remaining: [],
    });
    pending.remaining.push(...rewards);
  }
}
