import {
  createGameAfterSetup,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  DeckDefinition,
  VisibleCard,
  ZoneRef,
} from "@netgrid/shared";
import { buildAiDecisionInputDto } from "../input-dto";

/** Authored current resource-prefix countermodel, never a recovered checkpoint.
 * The visible hand/rig and active public modifiers are explicit starting facts.
 * Its declared stack contains inert event copies: only its size may enter the
 * quote. Tactical hidden cards, previous usage and trash receipts are not inferred.
 * Only offers whose actual source, capability and costs agree are transferred.
 */
export function currentRunnerResourceModel<T extends AiDecisionInput>(
  captured: T,
) {
  const input = structuredClone(captured),
    view = input.playerView;
  if (input.side !== "runner")
    return { ...input, ...buildAiDecisionInputDto(input) };
  const ownRig = view.own.rig;
  if (!ownRig) throw Error("resource_model_own_rig_required");
  const required = input.legalActions.filter((a) => {
    if (
      !["play_event", "activated_card_ability"].includes(a.type) ||
      a.runnerDrawTaxQuote
    )
      return false;
    const card = [...view.own.gripOrHq, ...ownRig].find(
      (c) => c.instanceId === a.source,
    );
    const ability =
      card?.definitionId &&
      planningCardByDefinitionId(card.definitionId)?.engine.abilities?.find(
        (b) => b.capabilityKey === a.payload?.cardImplementationAbilityKey,
      );
    return (
      ability &&
      ability.effects.some((e) => e.kind === "draw_cards") &&
      ability.effects.some(
        (e) =>
          [
            "gain_credits",
            "lose_credits",
            "gain_credits_for_runner_trash_history",
          ].includes(e.kind) ||
          (e.kind === "remove_tags" &&
            e.mode === "up_to_amount" &&
            ability.effects.indexOf(e) > 0),
      )
    );
  });
  if (!required.length) return { ...input, ...buildAiDecisionInputDto(input) };
  if (
    input.side !== "runner" ||
    view.timingPoint !== "runner_action.main" ||
    view.run
  )
    throw Error("resource_model_requires_runner_main");
  const own = [...view.own.gripOrHq, ...ownRig];
  const publicCards = view.servers
    .flatMap((s) => [...s.ice, ...s.root])
    .filter((c) => c.rezzed === true);
  const deck = (
    side: "corp" | "runner",
    identity: number | undefined,
    cards: VisibleCard[],
    stack: number,
  ): DeckDefinition => {
    if (!identity || !Number.isSafeInteger(stack) || stack < 0)
      throw Error("resource_model_inventory_missing");
    const counts = new Map<number, number>();
    for (const c of cards) {
      if (
        !c.known ||
        !c.definitionId ||
        c.owner !== side ||
        c.controller !== side
      )
        throw Error("resource_model_requires_owned_known_source");
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
    }
    if (stack)
      counts.set(
        side === "runner" ? 306 : 1,
        (counts.get(side === "runner" ? 306 : 1) ?? 0) + stack,
      );
    return {
      id: `resource-prefix-${side}`,
      name: "Declared resource prefix",
      side,
      identity,
      cards: [...counts].map(([id, quantity]) => ({ id, quantity })),
    };
  };
  const state = createGameAfterSetup({
    matchId: `${input.matchId}:resource-prefix`,
    seed: "resource-prefix",
    runnerDeck: deck(
      "runner",
      view.own.identity.definitionId,
      own,
      view.own.stackOrRdCount,
    ),
    corpDeck: deck("corp", view.opponent.identity.definitionId, publicCards, 8),
  });
  // Setup IDs are private to the authored model and must never overwrite a
  // captured source that happens to have the same textual identifier.
  const key = (id: string) => `resource-native-${id}`;
  state.cardInstances = Object.fromEntries(
    Object.values(state.cardInstances).map((c) => [
      key(c.instanceId),
      { ...c, instanceId: key(c.instanceId) },
    ]),
  );
  for (const side of ["corp", "runner"] as const)
    state[side].identity = key(state[side].identity);
  state.corp.hq = state.corp.hq.map(key);
  state.corp.rd = state.corp.rd.map(key);
  const inventory = Object.values(state.cardInstances);
  const stock = inventory.filter(
    (c) => c.owner === "runner" && c.instanceId !== state.runner.identity,
  );
  const undeclared = [...stock];
  const place = (card: VisibleCard, zone: ZoneRef) => {
    const index = undeclared.findIndex(
      (c) => c.definitionId === card.definitionId,
    );
    if (index < 0) throw Error("resource_model_copy_missing");
    const old = undeclared.splice(index, 1)[0]!;
    state.cardInstances[card.instanceId] = {
      ...old,
      instanceId: card.instanceId,
      zone,
      faceup: zone.zone === "rig",
      rezzed: zone.zone === "rig",
      counters: { ...card.counters },
      advancementCounters: card.advancementCounters ?? 0,
      strengthModifier: card.strengthModifier ?? 0,
      ...(card.maintenance ? { maintenance: true as const } : {}),
      ...(card.selectedSubtype
        ? { selectedSubtype: card.selectedSubtype }
        : {}),
      ...(card.hostedOn ? { hostedOn: card.hostedOn } : {}),
      ...(card.installedAsRunnerProgram
        ? {
            installedAsRunnerProgram: structuredClone(
              card.installedAsRunnerProgram,
            ),
          }
        : {}),
    };
    return card.instanceId;
  };
  // Re-key after deleting the setup inventory, so source IDs cannot collide with
  // a still-unplaced generated copy of another declared card.
  for (const c of stock) delete state.cardInstances[c.instanceId];
  state.runner.grip = view.own.gripOrHq.map((c) =>
    place(c, { side: "runner", zone: "grip" }),
  );
  state.runner.rig = { programs: [], hardware: [], resources: [] };
  for (const c of ownRig) {
    const bucket =
      c.type === "program" || c.installedAsRunnerProgram
        ? "programs"
        : c.type === "hardware"
          ? "hardware"
          : c.type === "resource"
            ? "resources"
            : undefined;
    if (!bucket) throw Error("resource_model_rig_type_unsupported");
    state.runner.rig[bucket].push(place(c, { side: "runner", zone: "rig" }));
  }
  state.runner.stack = undeclared.map((c, n) => {
    const id = `resource-stack-${n}`;
    state.cardInstances[id] = {
      ...c,
      instanceId: id,
      zone: { side: "runner", zone: "stack" },
      faceup: false,
      rezzed: false,
    };
    return id;
  });
  state.runner.heap = [];
  if (
    ![
      view.own.tags,
      view.own.coreDamage,
      view.own.memoryUsed,
      view.own.memoryLimit,
    ].every((n) => Number.isSafeInteger(n) && Number(n) >= 0)
  )
    throw Error("resource_model_public_runner_resources_missing");
  state.runner.credits = view.own.credits;
  state.runner.clicks = view.own.clicks;
  state.runner.tags = view.own.tags!;
  state.runner.coreDamage = view.own.coreDamage!;
  state.runner.memoryUsed = view.own.memoryUsed!;
  state.runner.memoryLimit = view.own.memoryLimit!;
  state.corp.credits = view.opponent.credits;
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  state.activeSide = "runner";
  state.runnerTurnRunHistory = { current: [], previous: null };
  state.stateVersion = view.stateVersion;
  for (const s of view.servers) {
    const installed = [...s.ice, ...s.root].filter((c) => c.rezzed === true);
    if (!installed.length) continue;
    let server = state.corp.servers.find((x) => x.id === s.id);
    if (!server) {
      server = {
        id: s.id,
        kind: "remote",
        label: "Resource prefix",
        ice: [],
        root: [],
      };
      state.corp.servers.push(server);
    }
    for (const card of installed) {
      const source = inventory.find(
        (c) =>
          c.owner === "corp" &&
          c.definitionId === card.definitionId &&
          !state.corp.servers.some((x) =>
            [...x.root, ...x.ice].includes(c.instanceId),
          ),
      );
      if (!source) throw Error("resource_model_modifier_missing");
      state.corp.hq = state.corp.hq.filter((id) => id !== source.instanceId);
      state.corp.rd = state.corp.rd.filter((id) => id !== source.instanceId);
      const bucket = s.ice.some((c) => c.instanceId === card.instanceId)
        ? "ice"
        : "root";
      source.zone = {
        side: "corp",
        zone: bucket === "ice" ? "serverIce" : "serverRoot",
        serverId: s.id,
      };
      source.rezzed = true;
      source.faceup = true;
      source.counters = { ...card.counters };
      server[bucket].push(source.instanceId);
    }
  }
  const validation = validateGameState(state);
  if (!validation.ok)
    throw Error(`resource_model_invalid:${JSON.stringify(validation.errors)}`);
  const native = getLegalActions(state, "runner");
  input.legalActions = input.legalActions.map((action) => {
    if (!required.includes(action)) return action;
    const card = own.find((c) => c.instanceId === action.source);
    const ability =
      card?.definitionId &&
      planningCardByDefinitionId(card.definitionId)?.engine.abilities?.find(
        (a) =>
          a.capabilityKey === action.payload?.cardImplementationAbilityKey &&
          a.kind ===
            (action.type === "activated_card_ability"
              ? "activated"
              : action.type === "play_event"
                ? "on_play"
                : "invalid"),
      );
    if (
      !ability ||
      !ability.effects.some((e) => e.kind === "draw_cards") ||
      !ability.effects.some(
        (e) =>
          [
            "gain_credits",
            "lose_credits",
            "gain_credits_for_runner_trash_history",
          ].includes(e.kind) ||
          (e.kind === "remove_tags" &&
            e.mode === "up_to_amount" &&
            ability.effects.indexOf(e) > 0),
      )
    )
      return action;
    if (
      ability.effects.some(
        (e) => e.kind === "gain_credits_for_runner_trash_history",
      )
    )
      throw Error("resource_model_trash_receipts_required");
    const offers = native.filter(
      (a) =>
        a.type === action.type &&
        a.source === action.source &&
        a.payload?.cardImplementationAbilityKey === ability.capabilityKey,
    );
    if (
      offers.length !== 1 ||
      JSON.stringify(offers[0]!.costs) !== JSON.stringify(action.costs)
    )
      throw Error(
        `resource_model_offer_not_equivalent:${JSON.stringify({ definition: card!.definitionId, capturedCosts: action.costs, native: offers.map((a) => ({ type: a.type, costs: a.costs })), key: ability.capabilityKey, source: action.source })}`,
      );
    if (!offers[0]!.runnerDrawTaxQuote)
      throw Error("resource_model_native_quote_missing");
    return offers[0]!;
  });
  input.playerView.legalActions = input.legalActions;
  return { ...input, ...buildAiDecisionInputDto(input) };
}
