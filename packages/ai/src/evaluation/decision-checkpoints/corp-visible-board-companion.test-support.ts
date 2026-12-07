import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import {
  DEMO_DECKS,
  PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES,
  type CardInstanceId,
  type GameState,
  type VisibleCard,
  type ZoneRef,
} from "@netgrid/shared";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { runnerProgramUsesMemory } from "../../../../engine/src/game/state/runner-program-trash";
import { runnerInstalledProgramMemoryCost } from "../../../../engine/src/game/install/runner-program-install-memory";
import { CARD_DEFINITIONS_BY_ID } from "../../../../engine/src/card-definitions";
import { agendaPoints } from "../../../../engine/src/game/win-conditions";
import { scoredAgendaPointValue, spendCorpAgendaPoints } from "../../../../engine/src/game/state/corp-agenda-point-cost";

/** Authored current-rule companion for a captured Corp view, not a reconstruction
 * of its hidden opposing cards or its historical GameState. Only known cards
 * enter the public board; all actions and private future quotes are Engine-made. */
export function corpVisibleBoardCompanion(
  captured: AiDecisionInputWithDeckCapabilities,
  options: {
    missingVisibility?: "standard_installation";
    omitOpaqueRunnerInstallations?: true;
    modify?: (state: GameState) => void;
  } = {},
) {
  const { playerView: view, ownDeckSnapshot: deck } = captured;
  if (
    captured.side !== "corp" ||
    !deck ||
    !captured.matchId ||
    !view.own.identity.definitionId ||
    !view.opponent.identity.definitionId ||
    view.turnSerial === undefined ||
    view.traceRulesProfile === undefined ||
    view.timingPoint !== "corp_action.main" ||
    view.run ||
    view.pendingChoice
  )
    throw new Error(
      "Corp board companion requires a complete current main-action view.",
    );
  const opaque = (view.opponent.rig ?? []).filter((card) => !card.known);
  if (opaque.length && !options.omitOpaqueRunnerInstallations)
    throw new Error(
      "Corp board companion cannot infer a concealed Runner installation.",
    );
  const declaredRunnerCards = DEMO_DECKS.demo_runner_001.cards.map((card) => ({
    ...card,
  }));
  // Declare enough arbitrary hidden test cards before construction. Their
  // identities are neither recovered from the capture nor exposed to the AI.
  declaredRunnerCards[0]!.quantity +=
    view.opponent.handCount + view.opponent.deckCount;
  const state = createGameAfterSetup({
    matchId: captured.matchId,
    seed: "current-corp-visible-board-companion",
    agendaPointsToWin: view.agendaPointsToWin,
    traceRulesProfile: view.traceRulesProfile,
    corpDeck: {
      id: deck.deckSnapshotId,
      name: "Current Corp board companion",
      side: "corp",
      identity: view.own.identity.definitionId,
      cards: deck.cards.map(({ cardId, quantity }) => ({
        id: cardId,
        quantity,
      })),
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      identity: view.opponent.identity.definitionId,
      cards: declaredRunnerCards,
    },
  });
  state.stateVersion = view.stateVersion;
  state.turnSerial = view.turnSerial;
  state.activeSide = "corp";
  state.phase = "corp_action_phase";
  state.timingPoint = view.timingPoint;
  state.corp.credits = view.own.credits;
  state.corp.clicks = view.own.clicks;
  state.runner.credits = view.opponent.credits;
  state.runner.clicks = view.opponent.clicks;
  state.runner.tags = view.opponent.tags;
  state.runner.coreDamage = view.opponent.coreDamage ?? 0;
  if (view.own.corpEndTurnCreditObligation) {
    const obligation = view.own.corpEndTurnCreditObligation;
    if (obligation.expiresAtStateVersion !== view.stateVersion ||
        obligation.deadline !== "end_of_corp_turn" || obligation.consequence !== "lose_game")
      throw Error("Current obligation binding missing from the Corp control");
    state.activeObligationDebtCount = obligation.creditsDue;
  }
  // The actor's declared inventory supplies every physical Corp copy exactly
  // once. Captured instance IDs can differ from the new setup's IDs; retaining
  // both would invent extra R&D cards and change the score/draw horizon.
  for (const [id, card] of Object.entries(state.cardInstances))
    if (card.owner === "corp") delete state.cardInstances[id];
  const placed = new Set<CardInstanceId>();
  function place(card: VisibleCard, zone: ZoneRef) {
    if (!card.known || !card.definitionId || !card.owner || !card.controller)
      throw new Error(
        `Corp board companion requires a fully known card: ${card.instanceId}`,
      );
    if (placed.has(card.instanceId))
      throw new Error(`Duplicate companion placement: ${card.instanceId}`);
    placed.add(card.instanceId);
    const counters = { ...card.counters };
    for (const display of card.counterDisplays ?? [])
      if (display.counterType && !display.id.startsWith("runner_virus_") && display.id !== "bad_publicity")
        counters[display.counterType] = display.amount;
    state.cardInstances[card.instanceId] = {
      instanceId: card.instanceId,
      definitionId: card.definitionId,
      owner: card.owner,
      controller: card.controller,
      zone,
      faceup:
        typeof card.faceup === "boolean"
          ? card.faceup
          : declaredFaceup(card, zone),
      rezzed: card.rezzed === true,
      advancementCounters: card.advancementCounters ?? 0,
      strengthModifier: card.strengthModifier ?? 0,
      counters,
      ...(card.maintenance ? { maintenance: true as const } : {}),
      ...(card.tapped === undefined ? {} : { tapped: card.tapped }),
      ...(card.hostedOn ? { hostedOn: card.hostedOn } : {}),
      ...(card.selectedServerId
        ? { selectedServerId: card.selectedServerId }
        : {}),
      ...(card.selectedSubtype
        ? { selectedSubtype: card.selectedSubtype }
        : {}),
      ...(card.selectedTargetCardId ? { selectedCardId: card.selectedTargetCardId } : {}),
      ...(card.installedAsRunnerProgram
        ? {
            installedAsRunnerProgram: structuredClone(
              card.installedAsRunnerProgram,
            ),
          }
        : {}),
    };
    return card.instanceId;
  }
  function declaredFaceup(card: VisibleCard, zone: ZoneRef): boolean {
    if (options.missingVisibility !== "standard_installation")
      throw new Error(
        `Corp board companion requires explicit visibility for ${card.instanceId}`,
      );
    if (card.type === "identity") return true;
    if (zone.side === "special") return zone.visibility === "public";
    if (
      zone.zone === "rig" ||
      zone.zone === "scoreArea" ||
      zone.zone === "heap"
    )
      return true;
    if (zone.zone === "serverIce" || zone.zone === "serverRoot")
      return card.rezzed === true;
    return false;
  }
  const oldCorpIdentity = state.corp.identity,
    oldRunnerIdentity = state.runner.identity;
  if (oldCorpIdentity !== view.own.identity.instanceId)
    delete state.cardInstances[oldCorpIdentity];
  if (oldRunnerIdentity !== view.opponent.identity.instanceId)
    delete state.cardInstances[oldRunnerIdentity];
  state.corp.identity = place(view.own.identity, { side: "corp", zone: "hq" });
  state.runner.identity = place(view.opponent.identity, {
    side: "runner",
    zone: "grip",
  });
  // Identity and fort displays also contain public pools. They are not
  // physical counters on the identity card: placing them there silently
  // removes purge actions, action denial, mandatory draws and run credits.
  state.corp.badPublicity = view.own.identity.counterDisplays?.find(d => d.id === "bad_publicity")?.amount ?? 0;
  const virusBucket = (displays: VisibleCard["counterDisplays"], scope: string) =>
    Object.fromEntries(PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES.flatMap(type => {
      const display = displays?.find(d => d.id === `runner_virus_${scope}_${type}` && d.counterType === type);
      return display ? [[type, display.amount]] : [];
    }));
  state.purgeableRunnerVirusCounters = {
    corp: virusBucket(view.own.identity.counterDisplays, "corp"),
    servers: Object.fromEntries(view.servers.map(server => [server.id,
      virusBucket(server.counterDisplays, `server_${server.id}`),
    ])),
  };
  state.poxCountersByServer = Object.fromEntries(view.servers.map(s => [s.id,
    s.counterDisplays?.find(d => d.id === "pox")?.amount ?? 0,
  ]));
  state.serverAgendaCostCountersByServer = Object.fromEntries(view.servers.map(s => [s.id,
    s.counterDisplays?.find(d => d.id === "agenda_cost_virus")?.amount ?? 0,
  ]));
  state.spyCountersByServer = Object.fromEntries(view.servers.map(s => [s.id,
    s.counterDisplays?.find(d => d.id === "spy")?.amount ?? 0,
  ]));
  state.corp.hq = view.own.gripOrHq.map((card) =>
    place(card, { side: "corp", zone: "hq" }),
  );
  state.corp.archives = view.own.heapOrArchives.map((card) =>
    place(card, { side: "corp", zone: "archives" }),
  );
  state.corp.scoreArea = view.own.scoreArea.map((card) =>
    place(card, { side: "corp", zone: "scoreArea" }),
  );
  const archives = new Set(state.corp.archives);
  state.corp.servers = view.servers.map((server) => ({
    id: server.id,
    kind:
      server.id === "hq" || server.id === "rd" || server.id === "archives"
        ? server.id
        : "remote",
    label: server.id,
    ice: server.ice.map((card) =>
      place(card, { side: "corp", zone: "serverIce", serverId: server.id }),
    ),
    root: server.root
      .filter((card) => !archives.has(card.instanceId))
      .map((card) =>
        place(card, { side: "corp", zone: "serverRoot", serverId: server.id }),
      ),
  }));
  state.runner.scoreArea = view.opponent.scoreArea.map((card) =>
    place(card, { side: "runner", zone: "scoreArea" }),
  );
  // Author a declared current payment allocation matching the public score.
  // A PlayerView exposes the aggregate but not every past per-card spend;
  // this controlled board does not claim that allocation as historical fact.
  const scorePointAllocation: Array<{ side: "corp" | "runner"; cardId?: string; spent?: number; bonus?: number }> = [];
  const corpDelta = view.own.agendaPoints - agendaPoints(state, "corp");
  if (corpDelta > 0) {
    state.corpBonusAgendaPoints = corpDelta;
    scorePointAllocation.push({ side: "corp", bonus: corpDelta });
  } else if (corpDelta < 0) {
    spendCorpAgendaPoints(state, -corpDelta);
    for (const id of state.corp.scoreArea) {
      const spent = state.cardInstances[id]!.agendaPointsSpent;
      if (spent) scorePointAllocation.push({ side: "corp", cardId: id, spent });
    }
  }
  let runnerSpend = agendaPoints(state, "runner") - view.opponent.agendaPoints;
  if (runnerSpend < 0) throw Error("An explicit Runner bonus-point control is required");
  for (const id of state.runner.scoreArea.slice().sort()) {
    const spent = Math.min(runnerSpend, scoredAgendaPointValue(state, id));
    if (spent > 0) {
      state.cardInstances[id]!.agendaPointsSpent = spent;
      scorePointAllocation.push({ side: "runner", cardId: id, spent });
      runnerSpend -= spent;
    }
  }
  if (runnerSpend !== 0 || agendaPoints(state, "corp") !== view.own.agendaPoints ||
      agendaPoints(state, "runner") !== view.opponent.agendaPoints)
    throw Error("Declared score inventory does not support the public points");
  if (
    !view.opponent.discardCards ||
    view.opponent.discardCards.length !== view.opponent.discardCount
  )
    throw new Error(
      "Corp board companion requires the complete public Runner Heap.",
    );
  state.runner.heap = view.opponent.discardCards.map((card) =>
    place(card, { side: "runner", zone: "heap" }),
  );
  state.runner.rig = { programs: [], hardware: [], resources: [] };
  for (const card of view.opponent.rig ?? []) {
    if (!card.known) continue; // Only the explicit omission option admitted this model.
    if (
      card.controller !== "runner" ||
      (!card.installedAsRunnerProgram &&
        !["program", "hardware", "resource"].includes(card.type!))
    )
      throw new Error(`Unsupported public Runner role: ${card.instanceId}`);
    const id = place(card, { side: "runner", zone: "rig" });
    const zone =
      card.installedAsRunnerProgram || card.type === "program"
        ? "programs"
        : card.type === "hardware"
          ? "hardware"
          : "resources";
    state.runner.rig[zone].push(id);
  }
  if (view.specialZones) {
    if (view.specialZones.setAside.length !== view.specialZones.setAsideCount ||
        view.specialZones.removedFromGame.length !== view.specialZones.removedFromGameCount)
      throw new Error("Corp board companion requires explicit special-zone cards");
    state.specialZones = {
      setAside: view.specialZones.setAside.map((card) =>
        place(card, { side: "special", zone: "set_aside", visibility: "public" })),
      removedFromGame: view.specialZones.removedFromGame.map((card) =>
        place(card, { side: "special", zone: "removed_from_game", visibility: "public" })),
    };
  }
  state.corp.rd = [];
  const remaining = new Map(
    deck.cards.map(({ cardId, quantity }) => [cardId, quantity]),
  );
  for (const id of placed) {
    const card = state.cardInstances[id]!;
    if (card.owner !== "corp" || id === state.corp.identity) continue;
    const count = remaining.get(card.definitionId);
    if (count === undefined || count < 1)
      throw new Error(`Corp board exceeds its declared inventory: ${id}`);
    remaining.set(card.definitionId, count - 1);
  }
  for (const [definitionId, quantity] of remaining)
    for (let copy = 0; copy < quantity; copy++) {
      const id = `model-corp-rd-${definitionId}-${copy}`;
      if (state.cardInstances[id]) throw new Error("Companion ID collision");
      state.cardInstances[id] = {
        instanceId: id,
        definitionId,
        owner: "corp",
        controller: "corp",
        zone: { side: "corp", zone: "rd" },
        faceup: false,
        rezzed: false,
        advancementCounters: 0,
        strengthModifier: 0,
        counters: {},
      };
      state.corp.rd.push(id);
    }
  if (state.corp.rd.length !== view.own.stackOrRdCount)
    throw new Error("Corp board requires an explicit removed-card inventory");
  // Hidden identities belong to this authored test deck. Preserve the observed
  // public sizes and Heap exactly; never infer a captured hidden card or order.
  const hiddenRunner = Object.values(state.cardInstances).filter(
    (card) => card.owner === "runner" && !placed.has(card.instanceId),
  );
  const requiredHidden = view.opponent.handCount + view.opponent.deckCount;
  if (hiddenRunner.length < requiredHidden)
    throw new Error(
      "Corp board companion's declared Runner deck cannot supply its public hidden-zone sizes.",
    );
  state.runner.grip = hiddenRunner
    .slice(0, view.opponent.handCount)
    .map((card) => {
      card.zone = { side: "runner", zone: "grip" };
      card.faceup = false;
      card.rezzed = false;
      return card.instanceId;
    });
  state.runner.stack = hiddenRunner
    .slice(view.opponent.handCount, requiredHidden)
    .map((card) => {
      card.zone = { side: "runner", zone: "stack" };
      card.faceup = false;
      card.rezzed = false;
      return card.instanceId;
    });
  for (const card of hiddenRunner.slice(requiredHidden))
    delete state.cardInstances[card.instanceId];
  options.modify?.(state);
  state.runner.memoryUsed = state.runner.rig.programs.reduce(
    (sum, id) => sum + (runnerProgramUsesMemory(state, id)
      ? runnerInstalledProgramMemoryCost(state.cardInstances[id]!,
          CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!)
      : 0), 0,
  );
  // This is an authored starting board. Old public events provide decision
  // context, not a reconstruction of its current-turn installation history.
  state.runnerTurnRunHistory = { current: null, previous: [] };
  state.corpTurnFlags!.installedIceThisTurn = false;
  state.corpTurnFlags!.installedIceLastTurn = false;
  beginCorpDevelopmentTurn(state);
  const validation = validateGameState(state);
  if (!validation.ok) throw new Error(JSON.stringify(validation.errors));
  const input = buildAiDecisionInput(state, "corp", {
    ownDeckSnapshot: deck,
    difficulty: captured.difficulty,
    profileId: captured.profileId,
    decisionId: captured.decisionId,
    actionNumber: state.stateVersion,
    eventTail: structuredClone(captured.eventTail),
  });
  input.playerView.publicEvents = structuredClone(view.publicEvents);
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  return { state, input, scorePointAllocation };
}
