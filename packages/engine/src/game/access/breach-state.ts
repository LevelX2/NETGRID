import type { RandomPurpose } from "@netgrid/shared";
import type { RunId } from "@netgrid/shared";
import type {
  AccessProgress,
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  CorpServer,
  GameState,
  ServerId,
} from "@netgrid/shared";
import { quoteAccessCountModifiers } from "../../ability-engine/access-count-modifiers";
import { accessProgressForBreach } from "./access-progress";
import { remainingStoredAccessCount } from "./stored-access-limit";

type ActiveRun = NonNullable<GameState["run"]>;
type ActiveBreach = NonNullable<ActiveRun["breach"]>;
type AccessQueueZone = ActiveBreach["queue"][number]["zone"];

export type BreachStateHost = {
  state: GameState;
  cards: {
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    cardInstanceFor: (cardId: CardInstanceId) => CardInstance;
  };
  servers: {
    mustServer: (serverId: Exclude<ServerId, "new_remote">) => CorpServer;
  };
  rng: {
    nextRandom: (purpose: RandomPurpose) => number;
  };
};

export type AccessQueueEntryBuild = {
  cardInstanceId: CardInstanceId;
  zone: AccessQueueZone;
  serverId?: "hq" | "rd";
};

export type AccessCountPayload = Partial<AccessProgress> & {
  baseAccessCount: number;
  installedAccessBonus: number;
  effectiveAccessCount: number;
  highlighterCounterCount?: number;
  highlighterAccessBonus?: number;
  installedAccessBonusSourceDefinitionIds?: string;
};

export function buildBreachState(
  host: BreachStateHost,
  run: ActiveRun,
): ActiveBreach {
  const accessServerId = run.accessServerOverride ?? run.attackedServerId;
  const server = host.servers.mustServer(accessServerId);
  const accessCount = Math.max(1, run.accessCount ?? 1);
  const queue = accessQueueEntries(host, server, run, accessCount);
  return {
    breachId: `${run.runId}.breach`,
    serverId: server.id,
    ...(run.centralPileShunt ? { pileServerId: run.centralPileShunt.to } : {}),
    accessMode: queue.length > 1 ? "multi" : "single",
    queue: queue.map((entry, index) => ({
      entryId: `${run.runId}.breach.${index}`,
      cardInstanceId: entry.cardInstanceId,
      serverId: entry.serverId ?? server.id,
      zone: entry.zone,
      status: "pending",
      hiddenInfo: isBreachEntryHidden(host, entry.cardInstanceId),
    })),
    currentIndex: 0,
    completed: false,
    accessedSummaries: [],
  };
}

/** Invalidate a not-yet-executed access on a removed fort card. The
 * original entry ID, index and history remain stable for the whole breach. */
export function skipDepartedFortRootAccess(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
  cardId: CardInstanceId,
): void {
  const breach = state.run?.breach;
  if (!breach || breach.completed || breach.serverId !== serverId) return;
  for (const entry of breach.queue) {
    if (
      entry.zone === "remote_root" &&
      entry.serverId === serverId &&
      entry.cardInstanceId === cardId &&
      entry.status === "pending"
    )
      entry.status = "skipped";
  }
}

export function accessQueueEntries(
  host: BreachStateHost,
  server: CorpServer,
  run: ActiveRun,
  accessCount: number,
): AccessQueueEntryBuild[] {
  const limit = run.storedAccessLimits?.find((l) => l.serverId === server.id);
  let contents = 0;
  const root = limit
    ? server.root.filter((id) =>
        host.cards.definitionFor(id).type === "upgrade"
          ? id === limit.sourceCardInstanceId
          : ++contents <= limit.maximum,
      )
    : server.root;
  if (server.id === "rd" || server.id === "hq") {
    const pile = run.centralPileShunt?.to ?? server.id;
    const bonus = server.id === "hq" ? runnerHqAccessBonus(host) : 0;
    const count = remainingStoredAccessCount(run, pile, accessCount + bonus);
    const pileCards = pile === "rd"
      ? host.state.corp.rd.slice(0, count)
      : randomHqAccessQueue(host, run.runId, count);
    return [
      ...root
        .filter((cardInstanceId) => host.cards.definitionFor(cardInstanceId).type === "upgrade")
        .map((cardInstanceId) => ({ cardInstanceId, zone: "remote_root" as const })),
      ...pileCards.map((cardInstanceId) => ({
        cardInstanceId, zone: pile,
        ...(pile !== server.id ? { serverId: pile } : {}),
      })),
    ];
  }
  if (server.id === "archives")
    return host.state.corp.archives.map((cardInstanceId) => ({
      cardInstanceId,
      zone: "archives" as const,
    }));
  return root.map((cardInstanceId) => ({
    cardInstanceId,
    zone: "remote_root" as const,
  }));
}

export function accessCountPayloadForBreach(
  host: BreachStateHost,
  breach: ActiveBreach,
): AccessCountPayload {
  const installedAccessBonus =
    installedAccessBonusForServer(host, breach.serverId) +
    (breach.serverId === "hq" ? runnerHqAccessBonus(host) : 0);
  const highlighterCounterCount =
    breach.serverId === "rd"
      ? Math.max(
          0,
          Math.floor(
            host.state.purgeableRunnerVirusCounters?.corp?.highlighter ?? 0,
          ),
        )
      : 0;
  const highlighterAccessBonus = Math.max(0, highlighterCounterCount - 1);
  const installedAccessBonusSourceDefinitionIds = [
    ...installedAccessBonusSourceDefinitionIdsForServer(host, breach.serverId),
    ...(breach.serverId === "hq"
      ? quoteAccessCountModifiers(host.state, "hq").sourceDefinitionIds
      : []),
  ].sort();
  const effectiveAccessCount = breach.queue.filter(
    (entry) => entry.zone !== "remote_root" || entry.status !== "skipped",
  ).length;
  return {
    ...accessProgressForBreach(breach, true),
    baseAccessCount: Math.max(1, effectiveAccessCount - installedAccessBonus),
    installedAccessBonus,
    effectiveAccessCount,
    ...(highlighterCounterCount > 0 ? { highlighterCounterCount } : {}),
    ...(highlighterAccessBonus > 0 ? { highlighterAccessBonus } : {}),
    ...(installedAccessBonusSourceDefinitionIds.length > 0
      ? {
          installedAccessBonusSourceDefinitionIds:
            installedAccessBonusSourceDefinitionIds.join(","),
        }
      : {}),
  };
}

export function installedAccessBonusForServer(
  host: BreachStateHost,
  serverId: Exclude<ServerId, "new_remote">,
): number {
  return serverId === "rd" ? runnerRdAccessBonusForState(host.state) : 0;
}

export function runnerRdAccessBonusForState(state: GameState): number {
  const installedBonus = quoteAccessCountModifiers(state, "rd").amount;
  const highlighterCounters = Math.max(
    0,
    Math.floor(state.purgeableRunnerVirusCounters?.corp?.highlighter ?? 0),
  );
  return installedBonus + Math.max(0, highlighterCounters - 1);
}

export function installedAccessBonusSourceDefinitionIdsForServer(
  host: BreachStateHost,
  serverId: Exclude<ServerId, "new_remote">,
): CardDefinitionId[] {
  if (serverId !== "rd") return [];
  return quoteAccessCountModifiers(host.state, "rd").sourceDefinitionIds;
}

export function runnerHqAccessBonus(host: BreachStateHost): number {
  return runnerHqAccessBonusForState(host.state);
}

/** Current publicly derivable bonus at ordinary HQ breach. */
export function runnerHqAccessBonusForState(
  state: BreachStateHost["state"],
): number {
  const viennaCounters = Math.max(
    0,
    Math.floor(state.purgeableRunnerVirusCounters?.corp?.vienna ?? 0),
  );
  return quoteAccessCountModifiers(state, "hq").amount + viennaCounters;
}

function isBreachEntryHidden(
  host: BreachStateHost,
  cardId: CardInstanceId,
): boolean {
  const instance = host.cards.cardInstanceFor(cardId);
  if (host.state.corp.archives.includes(cardId)) return !instance.faceup;
  return !instance.rezzed && !instance.faceup;
}

function randomHqAccessQueue(
  host: BreachStateHost,
  runId: RunId,
  accessCount: number,
): CardInstanceId[] {
  const available = host.state.corp.hq.slice();
  const selected: CardInstanceId[] = [];
  const limit = Math.min(accessCount, available.length);
  for (let index = 0; index < limit; index += 1) {
    const value = host.rng.nextRandom([10, runId, index]);
    const selectedIndex = Math.floor(value * available.length);
    const cardId = available[selectedIndex];
    if (!cardId) throw new Error("HQ access selection missing.");
    available.splice(selectedIndex, 1);
    selected.push(cardId);
  }
  return selected;
}
