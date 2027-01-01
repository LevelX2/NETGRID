import { decisionDerivedValue } from "../../decision-derived-cache";
import { visibleInstalledRoot } from "../../visible-installed-root";
import { visibleBugPreventsRez } from "../../runtime/visible-bug-rez-lock";
import {
  type AiDecisionInput,
  type AiPlayerView,
  CARD_VIRUS_COUNTER_TYPES,
  PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES,
  type CounterDisplay,
  type PurgeableRunnerVirusCounterType,
  type VisibleCard,
  type VisibleEffectiveSubroutine,
} from "@netgrid/shared";
import {
  activeFortVirusCounterCount,
  quoteConvertibleCentralCounterAmount,
  runnerVirusCounterEffectThreshold,
} from "@netgrid/engine";
import {
  isVisibleHardEndRunSubroutine,
  isVisiblePayEndRunSubroutine,
  isVisibleTrashUnlessRunnerPaysSubroutine,
  visibleDirectDamageAmount,
} from "../../run-analysis/visible-subroutine-semantics";

type PurgeCounterGroup = {
  amount: number;
  activeAmount: number;
  serverId: string | undefined;
  runnerType?: PurgeableRunnerVirusCounterType;
  criticalIce?: boolean;
};

function summarize(groups: readonly PurgeCounterGroup[]) {
  let totalCounters = 0;
  let activeCounterTotal = 0;
  let recurringActionLoss = 0;
  let hqDiscardInformationCounters = 0;
  let criticalIceCount = 0;
  let runnerCounterGroups = 0;
  let affectsHq = false;
  let affectsRd = false;
  const activeRunnerCounterTypes: PurgeableRunnerVirusCounterType[] = [];
  for (const group of groups) {
    totalCounters += group.amount;
    if (group.runnerType) runnerCounterGroups++;
    if (group.activeAmount === 0) continue;
    activeCounterTotal += group.activeAmount;
    if (group.criticalIce) criticalIceCount++;
    affectsHq ||= group.serverId === "hq";
    affectsRd ||= group.serverId === "rd";
    if (group.runnerType) {
      activeRunnerCounterTypes.push(group.runnerType);
      if (group.runnerType === "cam")
        hqDiscardInformationCounters += group.activeAmount;
      if (group.runnerType === "pipe")
        recurringActionLoss += group.activeAmount;
    }
  }
  return {
    totalCounters,
    activeCounterTotal,
    recurringActionLoss,
    hqDiscardInformationCounters,
    criticalIceCount,
    runnerCounterGroups,
    affectsHq,
    affectsRd,
    activeRunnerCounterTypes,
  };
}

export const EMPTY_PURGE_COUNTERS = summarize([]);

const BOARD = Symbol("corp-purge-board");

export function corpPurgeBoard(input: AiDecisionInput) {
  return decisionDerivedValue(input, BOARD, () =>
    buildCorpPurgeBoardFacts(input.playerView),
  );
}

/** Scope facts for the same visible board, before any hypothetical purge. */
export function buildCorpPurgeBoardFacts(view: AiPlayerView) {
  const ordinaryFort: PurgeCounterGroup[] = [];
  const corp = visiblePoolCounters(
    view,
    view.own.identity.counterDisplays,
    undefined,
  );
  const runner = [...corp];
  const forts = new Map<string, ReturnType<typeof summarize>>();

  for (const server of view.servers) {
    const fort = visiblePoolCounters(view, server.counterDisplays, server.id);
    if (fort.length === 0) continue;
    forts.set(server.id, summarize(fort));
    for (const group of fort)
      (group.runnerType ? runner : ordinaryFort).push(group);
  }

  let ice: Map<string, PurgeCounterGroup> | undefined;
  function iceCounters() {
    if (ice) return ice;
    ice = new Map();
    for (const server of view.servers) {
      for (const card of server.ice) {
        const group = visibleCardCounters(view.stateVersion, card, server.id);
        if (group) ice.set(card.instanceId, group);
      }
    }
    return ice;
  }

  const iceScopes = new Map<string, ReturnType<typeof summarize>>();
  let full: ReturnType<typeof summarize> | undefined;
  return {
    get full() {
      if (full) return full;
      const groups = [...ordinaryFort, ...runner, ...iceCounters().values()];
      for (const server of view.servers) {
        for (const card of visibleInstalledRoot(server)) {
          const group = visibleCardCounters(view.stateVersion, card, server.id);
          if (group) groups.push(group);
        }
      }
      for (const card of view.opponent.rig ?? []) {
        const group = visibleCardCounters(view.stateVersion, card, undefined);
        if (group) groups.push(group);
      }
      full = summarize(groups);
      return full;
    },
    iceAt(cardId: string) {
      const current = iceScopes.get(cardId);
      if (current) return current;
      const group = iceCounters().get(cardId);
      if (!group) return EMPTY_PURGE_COUNTERS;
      const facts = summarize([group]);
      iceScopes.set(cardId, facts);
      return facts;
    },
    runnerPools: summarize(runner),
    corp: summarize(corp),
    forts,
  };
}

function visiblePoolCounters(
  view: AiPlayerView,
  displays: readonly CounterDisplay[] | undefined,
  serverId: string | undefined,
): PurgeCounterGroup[] {
  return (displays ?? []).flatMap((display): PurgeCounterGroup[] => {
    const { amount } = display;
    if (
      display.displayKind !== "virus" ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    )
      return [];
    if (serverId !== undefined && display.counterType === "virus")
      return [
        { amount, activeAmount: activeFortVirusCounterCount(amount), serverId },
      ];

    const runnerType = PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES.find(
      (kind) => kind === display.counterType,
    );
    if (!runnerType) return [];
    const convertible = quoteConvertibleCentralCounterAmount(
      runnerType,
      serverId,
      view.servers,
      view.opponent.rig,
    );
    const activeAmount =
      convertible ??
      (amount >= runnerVirusCounterEffectThreshold(runnerType) ? amount : 0);
    return [{ amount, activeAmount, serverId, runnerType }];
  });
}

function visibleCardCounters(
  stateVersion: number,
  card: VisibleCard,
  serverId: string | undefined,
): PurgeCounterGroup | undefined {
  if (card.known === false) return undefined;
  const counters = card.counters;
  if (!counters) return undefined;
  const bugLock = card.type === "ice" && visibleBugPreventsRez(card);
  const amount = CARD_VIRUS_COUNTER_TYPES.reduce(
    (total, type) => total + Math.max(0, Math.floor(counters[type] ?? 0)),
    0,
  );
  if (!Number.isFinite(amount) || amount <= 0) return undefined;
  return {
    amount,
    activeAmount:
      amount - (counters.bug ?? 0) + (bugLock ? (counters.bug ?? 0) : 0),
    serverId,
    criticalIce:
      card.type === "ice" &&
      (bugLock || hasQuotedIceHazard(stateVersion, card, serverId)),
  };
}

function hasQuotedIceHazard(
  stateVersion: number,
  ice: VisibleCard,
  serverId: string | undefined,
): boolean {
  const postRez = ice.effectivePostRezRunQuote;
  const quote =
    ice.rezzed === true
      ? ice.effectiveRunQuote
      : postRez?.complete === true &&
          postRez.cardId === ice.instanceId &&
          postRez.targetServerId === serverId &&
          postRez.projectedServerId === serverId &&
          postRez.expiresAtStateVersion === stateVersion
        ? postRez.effectiveRunQuote
        : undefined;
  return (
    quote?.iceInstanceId === ice.instanceId &&
    quote.iceDefinitionId === ice.definitionId &&
    quote.subroutines.some(isMaterialSubroutine)
  );
}

function isMaterialSubroutine(subroutine: VisibleEffectiveSubroutine): boolean {
  return (
    isVisibleHardEndRunSubroutine(subroutine) ||
    isVisiblePayEndRunSubroutine(subroutine) ||
    visibleDirectDamageAmount(subroutine) > 0 ||
    subroutine.type === "random_damage" ||
    subroutine.modes?.some((mode) => isMaterialSubroutine(mode.subroutine)) ===
      true ||
    subroutine.type === "give_runner_tag" ||
    subroutine.type === "trash_installed_program" ||
    isVisibleTrashUnlessRunnerPaysSubroutine(subroutine) ||
    subroutine.unbrokenRunEffect?.causesDamageOrProgramTrash === true ||
    (subroutine.traceSuccessEffect !== undefined &&
      subroutine.traceSuccessEffect.type !== "none" &&
      subroutine.traceSuccessEffect.type !== "add_counter")
  );
}
