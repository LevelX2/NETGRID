import { actionCreditCost } from "../../mechanics/action-cost";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerView,
  RunnerAccessAgendaImpactQuote,
} from "@netgrid/shared";
import { concealedReferenceProjection } from "./concealed-references";
import { isRemoteServerId } from "@netgrid/shared";
import {
  quotePublicServerAgendaStealCost,
  quoteStealCostForKnownAgenda,
  snapshotPersistentStealCostModifiersForSource,
} from "../../ability-engine/steal-cost-modifiers";
import { snapshotPersistentTrashCostModifiersForSource } from "../../ability-engine/trash-cost-lifecycle";
import { quoteTrashCostWithResolvedContributions } from "../../ability-engine/trash-cost-modifiers";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  installedCardSacrificeCost,
  installedCardSacrificeTargets,
} from "../../mechanics/installed-card-sacrifice";
import {
  normalRootAdvanceRewardForSource,
  quoteNormalAdvanceReward,
} from "../turn/normal-advance-rewards";
import {
  basicAdvanceQuote,
  beginCorpDevelopmentTurn,
} from "../../mechanics/corp-development";
import { cloneGameStateForAction } from "../apply-action-state";
import { visibleCorpCard } from "./card-view";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { quoteCorpRootRezCost } from "../payment/corp-rez-cost";
import { definitionFor } from "../state/card-server-lookup";
import { removeFromAllZones } from "../state/zone-mutation";
import { guaranteedNextCorpTurnFlexibleClicks } from "../turn/corp-future-action-budget";

type ScoreQuote = NonNullable<RunnerAccessAgendaImpactQuote["score"]>;
type Alternative = Extract<
  ScoreQuote,
  { status: "available" }
>["alternatives"][number];

/** Compares authorized current trash with keeping a visible installed source. */
export function quoteRunnerAccessAgendaImpact(
  state: GameState,
  view: PlayerView,
): RunnerAccessAgendaImpactQuote | undefined {
  const run = state.run;
  const breach = run?.breach;
  const sourceCardInstanceId = run?.accessedCardId;
  if (
    view.side !== "runner" ||
    state.timingPoint !== "access.resolve_card" ||
    !run ||
    !breach ||
    !sourceCardInstanceId
  )
    return;
  const server = state.corp.servers.find((s) => s.id === breach.serverId);
  if (server && !server.root.includes(sourceCardInstanceId)) return;
  const project = concealedReferenceProjection(state, view.side, view.servers);
  if (
    view.stateVersion !== state.stateVersion ||
    view.run?.runId !== run.runId ||
    view.run.accessedCard?.instanceId !== project(sourceCardInstanceId) ||
    !view.run.accessedCard.known
  )
    throw Error("runner_access_agenda_impact_view_binding_invalid");
  const visibleServer = view.servers.find(
    (entry) => entry.id === breach.serverId,
  );
  if (!server || !visibleServer || view.own.credits !== state.runner.credits)
    throw Error("runner_access_agenda_impact_resources_invalid");
  const knownRoot = new Set(
    server.root.filter(
      (id, i) =>
        visibleServer.root[i]?.known &&
        visibleServer.root[i]?.instanceId === project(id),
    ),
  );
  const knownScoreSources = [...knownRoot].filter(
    (id) =>
      normalRootAdvanceRewardForSource(state, id) !== undefined ||
      paidLocalAdvancement(state, id) !== undefined,
  );
  const scoreSource =
    isRemoteServerId(server.id) &&
    knownScoreSources.includes(sourceCardInstanceId);
  const publicStealCost = quotePublicServerAgendaStealCost(state, server.id);
  if (!scoreSource && publicStealCost === 0) return;
  const action = view.legalActions.find(
    (a) =>
      a.type === "trash_accessed_card" &&
      a.source === project(sourceCardInstanceId),
  );
  if (!action || !view.legalActions.some((a) => a.type === "decline_trash"))
    return;
  const price = currentTrashPrice(state, action);
  const after = projectRemoval(state, sourceCardInstanceId, server.id);
  const pending = breach.queue
    .slice(breach.currentIndex + 1)
    .filter((e) => e.status === "pending");
  const knownPrefix: CardInstanceId[] = [];
  for (const entry of pending) {
    if (!knownRoot.has(entry.cardInstanceId)) break;
    knownPrefix.push(entry.cardInstanceId);
  }
  const knownAgenda = knownPrefix.find(
    (id) => definitionFor(state, id).type === "agenda",
  );
  const steal = {
    futureRunCostReduction: Math.max(
      0,
      freshRunStealCost(state, server.id) - freshRunStealCost(after, server.id),
    ),
    currentRun: knownAgenda
      ? {
          target: "known_agenda" as const,
          before: quoteStealCostForKnownAgenda(
            state,
            server.id,
            knownAgenda,
            definitionFor(state, knownAgenda),
          ).totalCost,
          after: quoteStealCostForKnownAgenda(
            after,
            server.id,
            knownAgenda,
            definitionFor(state, knownAgenda),
          ).totalCost,
        }
      : knownPrefix.length < pending.length
        ? {
            target: "possible_agenda" as const,
            before: publicStealCost,
            after: quotePublicServerAgendaStealCost(after, server.id),
          }
        : null,
  };
  if (!scoreSource && steal.futureRunCostReduction === 0) return;
  const scope = {
    schemaVersion: "runner-access-agenda-impact-v1" as const,
    stateVersion: state.stateVersion,
    runId: run.runId,
    serverId: breach.serverId,
    trashActionId: action.actionId,
    sourceCardInstanceId: project(sourceCardInstanceId),
    steal,
  };
  if (!scoreSource) return scope;
  return {
    ...scope,
    score: project(
      scoreAlternatives(
        state,
        server.id,
        knownScoreSources,
        [
          sourceCardInstanceId,
          ...knownPrefix.filter((id) => knownScoreSources.includes(id)),
        ],
        price,
      ),
    ),
  };
}

/** Prices known scoring upgrades before a normal breach. This forecast uses
 * no concealed Agenda identity and records a price even above current cash. */
export function quoteRunnerScoringRemoteTrash(
  state: GameState,
  serverId: PlayerView["servers"][number]["id"],
  includeRunnerRootObservations: boolean,
): PlayerView["servers"][number]["runnerScoringRemoteTrashQuote"] {
  if (
    state.run ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    !isRemoteServerId(serverId)
  )
    return undefined;
  const server = state.corp.servers.find((s) => s.id === serverId);
  const knownRoot =
    server?.root.filter(
      (id) =>
        visibleCorpCard(
          state,
          id,
          "runner",
          "root",
          includeRunnerRootObservations,
        ).known,
    ) ?? [];
  const sources = knownRoot.filter(
    (id) => normalRootAdvanceRewardForSource(state, id) !== undefined,
  );
  if (!sources.length) return undefined;
  const score = scoreAlternatives(
    state,
    serverId,
    sources,
    sources,
    undefined,
    Infinity,
  );
  if (score.status !== "available") return undefined;
  return {
    stateVersion: state.stateVersion,
    serverId,
    alternatives: score.alternatives,
  };
}

function scoreAlternatives(
  state: GameState,
  serverId: RunnerAccessAgendaImpactQuote["serverId"],
  sources: CardInstanceId[],
  removals: CardInstanceId[],
  price: number | undefined,
  runnerCreditBudget = state.runner.credits,
): ScoreQuote {
  if (removals.length > 8 || sources.length > 12)
    return { status: "unavailable", reason: "search_bound" };

  const alternatives: Alternative[] = [];
  function visit(
    index: number,
    projected: GameState,
    removed: CardInstanceId[],
    cost: number,
  ) {
    const id = removals[index];
    if (!id) {
      alternatives.push({
        removedSourceIds: removed,
        runnerCreditCost: cost,
        maxAdvancement: scoreCapacity(
          projected,
          sources.filter((id) => !removed.includes(id)),
        ),
      });
      return;
    }
    visit(index + 1, projected, removed, cost);
    const definition = definitionFor(projected, id);
    if (definition.trashCost == null) return;
    const trashCost =
      index === 0 && price !== undefined
        ? price
        : quoteTrashCostWithResolvedContributions(
            projected,
            id,
            definition,
            definition.trashCost,
            [],
          ).totalCost;
    if (cost + trashCost > runnerCreditBudget) return;
    visit(
      index + 1,
      projectRemoval(projected, id, serverId),
      [...removed, id],
      cost + trashCost,
    );
  }
  visit(0, state, [], 0);
  return { status: "available", alternatives };
}

function projectRemoval(
  state: GameState,
  id: CardInstanceId,
  serverId: RunnerAccessAgendaImpactQuote["serverId"],
) {
  const after = cloneGameStateForAction(state);
  snapshotPersistentStealCostModifiersForSource(after, id, serverId);
  snapshotPersistentTrashCostModifiersForSource(after, id);
  removeFromAllZones(after, id);
  after.corp.archives.push(id);
  after.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
  return after;
}

function freshRunStealCost(
  state: GameState,
  serverId: RunnerAccessAgendaImpactQuote["serverId"],
) {
  const { run: _run, ...board } = state;
  return quotePublicServerAgendaStealCost(board, serverId);
}

function currentTrashPrice(state: GameState, action: LegalAction): number {
  const price = actionCreditCost(action);
  if (
    action.side !== "runner" ||
    action.timingPoint !== state.timingPoint ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.costs.some((cost) =>
      Object.keys(cost).some((key) => key !== "credits"),
    ) ||
    !Number.isSafeInteger(price) ||
    price < 0
  )
    throw Error("runner_access_agenda_impact_trash_price_invalid");
  return price;
}

function scoreCapacity(state: GameState, sources: CardInstanceId[]): number {
  const actionsAfterInstall = guaranteedNextCorpTurnFlexibleClicks(state) - 1;
  if (actionsAfterInstall < 0) return 0;
  const forecast: GameState = {
    ...state,
    activeSide: "corp",
    phase: "corp_action_phase",
    timingPoint: "corp_action.main",
  };
  delete forecast.run;
  beginCorpDevelopmentTurn(forecast);
  const credits = corpGeneralCreditAvailability(forecast);
  const support = sources.flatMap((id) => {
    const reward = normalRootAdvanceRewardForSource(forecast, id);
    const paid = paidLocalAdvancement(forecast, id);
    const rez = forecast.cardInstances[id]!.rezzed
      ? undefined
      : quoteCorpRootRezCost(forecast, id);
    if (
      rez &&
      (!rez.canPay ||
        rez.publicPayload.agendaPointCost ||
        rez.costs.some((c) => Object.keys(c).some((k) => k !== "credits")))
    )
      return [];
    return [{ reward, paid, needsRez: !!rez, rezCost: rez?.finalCredits ?? 0 }];
  });
  // All supported paid placements can follow ordinary developments. Each
  // placement consumes a distinct installed card other than the new agenda.
  const availableSacrifices = support.reduce(
    (total, source) => Math.max(total, source.paid?.availableSacrifices ?? 0),
    0,
  );
  let basicCredits = 0;
  let capacity = 0;
  for (let n = 0; n <= actionsAfterInstall; n++) {
    if (n > 0) basicCredits += basicAdvanceQuote(forecast, n - 1).credits;
    if (basicCredits > credits) break;
    capacity = Math.max(
      capacity,
      n +
        fundedAdvanceBonus(
          support,
          availableSacrifices,
          credits - basicCredits,
          n > 0,
        ),
    );
  }
  return capacity;
}

type AdvanceSupport = {
  reward: ReturnType<typeof normalRootAdvanceRewardForSource>;
  paid: ReturnType<typeof paidLocalAdvancement>;
  rezCost: number;
  needsRez: boolean;
};

function fundedAdvanceBonus(
  support: AdvanceSupport[],
  capacity: number,
  credits: number,
  firstAdvance: boolean,
): number {
  let states = [{ cost: 0, sacrifices: 0, markers: 0 }];
  // Price each definition separately on this projected board. Hidden cards
  // are absent. A rez solely for a later paid ability can follow the Advance.
  const groups = new Map<number | undefined, AdvanceSupport[]>();
  for (const source of support) {
    const key = source.reward?.sourceDefinitionId;
    const group = groups.get(key);
    if (group) group.push(source);
    else groups.set(key, [source]);
  }
  for (const group of groups.values()) {
    const active = group.filter((s) => !s.needsRez).length;
    let pending = states.map((s) => ({ ...s, bonuses: 0, rezzes: 0 }));
    for (const { reward, paid, needsRez, rezCost } of group) {
      const next = new Map<string, (typeof pending)[number]>();
      for (const state of pending) {
        for (
          let n = 0;
          n <=
          Math.min(capacity - state.sacrifices, paid?.availableSacrifices ?? 0);
          n++
        ) {
          const choices =
            firstAdvance && reward ? [undefined, reward] : [undefined];
          for (const first of choices) {
            const cost =
              state.cost +
              n * (paid?.creditCost ?? 0) +
              (n || first ? rezCost : 0);
            if (cost > credits) continue;
            const sacrifices = state.sacrifices + n;
            const markers =
              state.markers + n * (paid?.amount ?? 0) + (first?.amount ?? 0);
            const bonuses = state.bonuses + (first ? 1 : 0);
            const rezzes = state.rezzes + (first && needsRez ? 1 : 0);
            const key = `${cost}:${sacrifices}:${bonuses}:${rezzes}`;
            if (markers >= (next.get(key)?.markers ?? 0))
              next.set(key, { cost, sacrifices, markers, bonuses, rezzes });
          }
        }
      }
      pending = [...next.values()];
    }
    // A further rez changes the price of every chosen copy. Settle the
    // group together before comparing equally funded alternatives.
    const priced = new Map<string, (typeof states)[number]>();
    const reward = group[0]!.reward;
    for (const { cost, sacrifices, markers, bonuses, rezzes } of pending) {
      const total =
        cost +
        (reward && bonuses
          ? bonuses *
            quoteNormalAdvanceReward(reward, active + rezzes).creditCost
          : 0);
      if (total > credits) continue;
      const key = `${total}:${sacrifices}`;
      if (markers >= (priced.get(key)?.markers ?? 0))
        priced.set(key, { cost: total, sacrifices, markers });
    }
    states = [...priced.values()];
  }
  return states.reduce((max, state) => Math.max(max, state.markers), 0);
}

/** Only an unconditional paid local placement with fully bound sacrifice costs. */
function paidLocalAdvancement(state: GameState, id: CardInstanceId) {
  const source = state.cardInstances[id]!;
  if (source.controller !== "corp" || source.maintenance) return;
  const abilities =
    cardImplementationForDefinitionId(source.definitionId)?.abilities ?? [];
  const placements = abilities.flatMap((ability) => {
    if (
      ability.kind !== "activated" ||
      ability.timing !== "corp_paid" ||
      ability.condition ||
      ability.limit ||
      ability.effects.length !== 1
    )
      return [];
    const effect = ability.effects[0];
    if (
      effect?.kind !== "distribute_advancement_counters" ||
      effect.target !== "installed_advanceable_cards" ||
      effect.distribution !== "single_target" ||
      !effect.sameServerAsSource ||
      !installedCardSacrificeCost(ability) ||
      ability.costs.some(
        (c) => c.kind !== "trash_installed_card" && c.kind !== "credit",
      )
    )
      return [];
    return [
      {
        amount: effect.amount,
        creditCost: ability.costs.reduce(
          (sum, c) => sum + (c.kind === "credit" ? c.amount : 0),
          0,
        ),
      },
    ];
  });
  if (placements.length !== 1) return;
  const availableSacrifices = installedCardSacrificeTargets(state, id).length;
  return { ...placements[0]!, availableSacrifices };
}
