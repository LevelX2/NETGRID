import { isRemoteServerId } from "@netgrid/shared";
import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../../../engine/src/card-definitions";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { runnerInstalledProgramMemoryCost } from "../../../../engine/src/game/install/runner-program-install-memory";
import { runnerProgramUsesMemory } from "../../../../engine/src/game/state/runner-program-trash";
import {
  maxHandSize,
  runnerMemoryLimit,
} from "../../../../engine/src/ability-engine/effective-values";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

/** Current native component position, explicitly not a historical hidden-state
 * reconstruction. Own inventory is complete; unknown installed Corp cards are
 * inactive neutral fixtures. Other hidden cards and ordering are test filling.
 * Copy every known active public card before deriving install/search costs. */
export function currentRunnerMainComponent(
  input: AiDecisionInputWithDeckCapabilities,
) {
  const view = input.playerView,
    deck = input.ownDeckSnapshot;
  if (
    !deck ||
    input.side !== "runner" ||
    view.run ||
    view.pendingChoice ||
    !view.own.identity.definitionId ||
    !view.opponent.identity.definitionId
  )
    throw Error("Search component requires a current Runner main position");
  const publicCorp = [
    ...view.opponent.scoreArea,
    ...view.own.scoreArea,
    ...view.servers.flatMap((s) => [...s.ice, ...s.root]),
  ];
  const corpDefinitions = new Set(
    publicCorp.flatMap((c) =>
      c.known &&
      c.definitionId &&
      CARD_DEFINITIONS_BY_ID[c.definitionId]?.side === "corp"
        ? [c.definitionId]
        : [],
    ),
  );
  const runnerDeck: DeckDefinition = {
    id: deck.deckSnapshotId,
    name: "Declared search component",
    side: "runner",
    identity: view.own.identity.definitionId,
    cards: deck.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
  };
  const state = createGameAfterSetup({
    seed: "declared-search-component",
    matchId: input.matchId!,
    runnerDeck,
    corpDeck: {
      id: "declared-search-component-corp",
      name: "Declared public cost sources",
      side: "corp",
      identity: view.opponent.identity.definitionId,
      cards: [...new Set([22, 521, 589, ...corpDefinitions])].map((id) => ({
        id,
        quantity: 8,
      })),
    },
  });
  state.stateVersion = view.stateVersion;
  state.turnSerial = view.turnSerial!;
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  state.runnerTurnRunHistory = { current: [], previous: [] };
  const ownIds = Object.values(state.cardInstances)
    .filter(
      (c) => c.owner === "runner" && c.instanceId !== state.runner.identity,
    )
    .map((c) => c.instanceId);
  state.runner.grip = [];
  state.runner.rig = { programs: [], hardware: [], resources: [] };
  state.runner.heap = [];
  state.runner.scoreArea = [];
  state.runner.stack = ownIds;
  for (const id of ownIds)
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "stack" },
      faceup: false,
      rezzed: false,
    });
  const used = new Set<string>();
  type Zone = GameState["cardInstances"][string]["zone"];
  const place = (
    card: VisibleCard,
    zone: Zone,
    destination: () => string[],
    unknownDefinition?: number,
  ) => {
    const id = card.known
      ? card.instanceId
      : Object.values(state.cardInstances).find(
          (c) =>
            c.definitionId === unknownDefinition && !used.has(c.instanceId),
        )?.instanceId;
    if (
      !id ||
      used.has(id) ||
      !state.cardInstances[id] ||
      (card.known &&
        state.cardInstances[id]!.definitionId !== card.definitionId)
    )
      throw Error(
        "Component physical card binding unavailable: " + card.instanceId,
      );
    used.add(id);
    removeFromAllZones(state, id);
    destination().push(id);
    Object.assign(state.cardInstances[id]!, {
      zone,
      controller: zone.side,
      advancementCounters: card.known ? (card.advancementCounters ?? 0) : 0,
      faceup: card.known && card.faceup === true,
      rezzed: card.known && card.rezzed === true,
      ...(card.known && card.counters
        ? { counters: structuredClone(card.counters) }
        : {}),
      ...(card.known && card.maintenance !== undefined
        ? { maintenance: card.maintenance }
        : {}),
    });
  };
  for (const c of view.own.gripOrHq)
    place(c, { side: "runner", zone: "grip" }, () => state.runner.grip);
  for (const c of view.own.rig ?? []) {
    if (!c.known || !c.type) throw Error("Installed own card must be known");
    const destination =
      c.type === "program"
        ? () => state.runner.rig.programs
        : c.type === "hardware"
          ? () => state.runner.rig.hardware
          : c.type === "resource"
            ? () => state.runner.rig.resources
            : undefined;
    if (!destination) throw Error("Unsupported installed own type");
    place(c, { side: "runner", zone: "rig" }, destination);
  }
  for (const c of view.own.heapOrArchives)
    place(c, { side: "runner", zone: "heap" }, () => state.runner.heap);
  for (const c of view.own.scoreArea)
    place(
      c,
      { side: "runner", zone: "scoreArea" },
      () => state.runner.scoreArea,
    );
  // Own cards outside play remain part of the complete deck accounting.
  for (const [cards, zone, destination] of [
    [
      view.specialZones?.setAside ?? [],
      "set_aside",
      () => state.specialZones!.setAside,
    ],
    [
      view.specialZones?.removedFromGame ?? [],
      "removed_from_game",
      () => state.specialZones!.removedFromGame,
    ],
  ] as const)
    for (const card of cards) {
      if (card.owner !== "runner") continue;
      if (!card.known || !card.controller)
        throw Error("Own special-zone card must be known");
      place(card, { side: "special", zone, visibility: "public" }, destination);
      state.cardInstances[card.instanceId]!.controller = card.controller;
    }
  state.corp.scoreArea = [];
  for (const c of view.opponent.scoreArea)
    place(c, { side: "corp", zone: "scoreArea" }, () => state.corp.scoreArea);
  state.corp.servers = view.servers.map((s) => ({
    id: s.id,
    kind: isRemoteServerId(s.id) ? "remote" : s.id,
    label: s.label,
    root: [],
    ice: [],
  }));
  for (const server of view.servers) {
    const target = state.corp.servers.find((s) => s.id === server.id)!;
    for (const c of server.ice)
      place(
        c,
        { side: "corp", zone: "serverIce", serverId: server.id },
        () => target.ice,
        589,
      );
    for (const c of server.root)
      place(
        c,
        { side: "corp", zone: "serverRoot", serverId: server.id },
        () => target.root,
        521,
      );
  }
  state.runner.credits = view.own.credits;
  state.runner.clicks = view.own.clicks;
  state.runner.tags = view.own.tags;
  if (view.own.coreDamage === undefined)
    throw Error("Current Runner core damage is required");
  state.runner.coreDamage = view.own.coreDamage;
  state.corp.credits = view.opponent.credits;
  state.runner.memoryUsed = state.runner.rig.programs.reduce(
    (n, id) =>
      n +
      (runnerProgramUsesMemory(state, id)
        ? runnerInstalledProgramMemoryCost(
            state.cardInstances[id]!,
            CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!,
          )
        : 0),
    0,
  );
  if (
    state.runner.stack.length !== view.own.stackOrRdCount ||
    state.runner.memoryUsed !== view.own.memoryUsed ||
    runnerMemoryLimit(state) !== view.own.memoryLimit ||
    maxHandSize(state, "runner") !== view.own.maxHandSize
  )
    throw Error(
      JSON.stringify({
        code: "component_capacity_mismatch",
        actual: {
          stack: state.runner.stack.length,
          memoryUsed: state.runner.memoryUsed,
          memoryLimit: runnerMemoryLimit(state),
          handLimit: maxHandSize(state, "runner"),
        },
        expected: {
          stack: view.own.stackOrRdCount,
          memoryUsed: view.own.memoryUsed,
          memoryLimit: view.own.memoryLimit,
          handLimit: view.own.maxHandSize,
        },
      }),
    );
  const valid = validateGameState(state);
  if (!valid.ok) throw Error(JSON.stringify(valid.errors));
  return state;
}

export function currentSearchPreparationCompanion(
  input: AiDecisionInputWithDeckCapabilities,
  action: LegalAction,
) {
  const state = currentRunnerMainComponent(input);
  const current = getLegalActions(state, "runner").find(
    (a) => a.actionId === action.actionId,
  );
  if (
    !current ||
    current.source !== action.source ||
    current.expiresAtStateVersion !== action.expiresAtStateVersion ||
    current.abilityRef?.sourceAbilityId !==
      action.abilityRef?.sourceAbilityId ||
    !current.runnerProgramSearchPreparationQuote
  )
    throw Error("Current component search action binding unavailable");
  return {
    quote: current.runnerProgramSearchPreparationQuote,
    modelStateHash: hashState(state),
    assumptions: [
      "complete_own_deck_minus_known_outside_stack",
      "known_public_active_cost_sources_preserved",
      "unknown_installed_corp_cards_inactive_neutral",
      "other_hidden_cards_and_orders_are_declared_test_filling",
      "component_cost_quote_not_historical_game_state",
    ],
  };
}

/** Explicit current test-component quotes, never a productive compatibility path.
 * Transfer requires exact action identity, source, capability, version and cost.
 * Existing quotes (including deliberately invalid negative controls) stay intact. */
export function bindCurrentRunnerMainComponentQuotes(
  input: AiDecisionInputWithDeckCapabilities,
) {
  const state = currentRunnerMainComponent(input);
  const current = getLegalActions(state, "runner");
  const fields = [
    "runnerPostPassDerezQuote",
    "runnerActivatedDrawQuote",
    "runnerInstallDiscountQuote",
    "runnerProgramSearchPreparationQuote",
    "runnerDrawTaxQuote",
    "runnerNormalMaintenancePreparationQuote",
  ] as const;
  for (const action of input.legalActions) {
    const offer = current.find(
      (a) =>
        a.actionId === action.actionId &&
        a.type === action.type &&
        a.source === action.source &&
        a.abilityRef?.sourceAbilityId === action.abilityRef?.sourceAbilityId &&
        a.expiresAtStateVersion === action.expiresAtStateVersion &&
        JSON.stringify(a.costs) === JSON.stringify(action.costs),
    );
    if (!offer) continue;
    for (const field of fields)
      if (action[field] === undefined && offer[field] !== undefined)
        Object.assign(action, { [field]: structuredClone(offer[field]) });
  }
  input.playerView.legalActions = input.legalActions;
}
