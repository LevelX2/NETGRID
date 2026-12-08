import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import type { AiDecisionInput, VisibleCard, ZoneRef } from "@netgrid/shared";
import { visibleCorpIcePostRezRunQuote } from "../../../engine/src/game/view/visible-post-rez-run-quote";

/** Authored component board for conditional rez effects, not a reconstruction
 * of a historical game. Only known installed cards, scored modifiers and the
 * public run position are inputs. Hidden hands and deck order are inert declared
 * fillers. No quote for another active encounter or skipped layer is invented. */
export function bindCurrentConditionalRezModel(input: AiDecisionInput) {
  if (input.side !== "corp") throw Error("rez_model_requires_corp_view");
  const view = input.playerView;
  const corp = [
    ...view.servers.flatMap((s) => [...s.ice, ...s.root]),
    ...(view.own.scoreArea ?? []),
    ...(view.opponent.scoreArea ?? []),
  ].filter((c) => c.owner === "corp");
  const runner = [
    ...(view.opponent.rig ?? []),
    ...(view.own.scoreArea ?? []),
  ].filter((c) => c.owner === "runner");
  const deck = (
    side: "corp" | "runner",
    identity: number | undefined,
    cards: VisibleCard[],
  ) => {
    if (!identity || cards.some((c) => !c.known || !c.definitionId))
      throw Error("rez_model_known_inventory_required");
    const counts = new Map<number, number>();
    for (const card of cards)
      counts.set(card.definitionId!, (counts.get(card.definitionId!) ?? 0) + 1);
    const filler = side === "corp" ? 1 : 306;
    counts.set(filler, (counts.get(filler) ?? 0) + 8);
    return {
      id: `conditional-rez-${side}`,
      name: "Declared conditional rez model",
      side,
      identity,
      cards: [...counts].map(([id, quantity]) => ({ id, quantity })),
    };
  };
  const state = createGameAfterSetup({
    seed: "conditional-rez-component",
    corpDeck: deck("corp", view.own.identity?.definitionId, corp),
    runnerDeck: deck("runner", view.opponent.identity?.definitionId, runner),
  });
  const stock = Object.values(state.cardInstances).filter(
    (c) =>
      c.instanceId !== state.corp.identity &&
      c.instanceId !== state.runner.identity,
  );
  for (const c of stock) delete state.cardInstances[c.instanceId];
  state.corp.hq = [];
  state.corp.rd = [];
  state.corp.archives = [];
  state.corp.scoreArea = [];
  state.runner.grip = [];
  state.runner.stack = [];
  state.runner.heap = [];
  state.runner.scoreArea = [];
  state.runner.rig = { programs: [], hardware: [], resources: [] };
  const take = (card: VisibleCard, zone: ZoneRef) => {
    const index = stock.findIndex(
      (c) => c.owner === card.owner && c.definitionId === card.definitionId,
    );
    if (index < 0 || state.cardInstances[card.instanceId])
      throw Error("rez_model_copy_missing_or_duplicate");
    const original = stock.splice(index, 1)[0]!;
    state.cardInstances[card.instanceId] = {
      ...original,
      instanceId: card.instanceId,
      zone,
      rezzed: card.rezzed === true,
      faceup: card.rezzed === true || zone.zone === "scoreArea",
      counters: { ...card.counters },
      advancementCounters: card.advancementCounters ?? 0,
      ...(card.selectedSubtype
        ? { selectedSubtype: card.selectedSubtype }
        : {}),
    };
    return card.instanceId;
  };
  state.corp.servers = view.servers.map((s) => ({
    id: s.id,
    kind:
      s.id === "hq" || s.id === "rd" || s.id === "archives" ? s.id : "remote",
    label: s.label,
    ice: s.ice.map((c) =>
      take(c, { side: "corp", zone: "serverIce", serverId: s.id }),
    ),
    root: s.root.map((c) =>
      take(c, { side: "corp", zone: "serverRoot", serverId: s.id }),
    ),
  }));
  for (const c of view.own.scoreArea ?? [])
    state.corp.scoreArea.push(take(c, { side: "corp", zone: "scoreArea" }));
  for (const c of view.opponent.scoreArea ?? [])
    state.runner.scoreArea.push(take(c, { side: "runner", zone: "scoreArea" }));
  for (const c of view.opponent.rig ?? []) {
    const bucket =
      c.type === "program"
        ? "programs"
        : c.type === "hardware"
          ? "hardware"
          : c.type === "resource"
            ? "resources"
            : undefined;
    if (!bucket) throw Error("rez_model_runner_rig_type_required");
    state.runner.rig[bucket].push(take(c, { side: "runner", zone: "rig" }));
  }
  for (const [n, c] of stock.entries()) {
    const id = `rez-model-filler-${n}`;
    c.instanceId = id;
    c.rezzed = false;
    c.faceup = false;
    c.zone =
      c.owner === "corp"
        ? { side: "corp", zone: "rd" }
        : { side: "runner", zone: "stack" };
    state.cardInstances[id] = c;
    (c.owner === "corp" ? state.corp.rd : state.runner.stack).push(id);
  }
  state.corp.credits = view.own.credits;
  state.corp.clicks = view.own.clicks;
  state.runner.credits = view.opponent.credits;
  state.runner.clicks = view.opponent.clicks;
  state.runner.tags = view.opponent.tags ?? 0;
  state.stateVersion = view.stateVersion;
  state.phase = view.phase;
  state.timingPoint = view.timingPoint;
  state.activeSide = view.activeSide;
  if (view.run) {
    if (view.run.runId === undefined || !view.run.position)
      throw Error("rez_model_public_run_binding_required");
    state.run = {
      runId: view.run.runId,
      attackedServerId: view.run.attackedServerId,
      phase: view.run.phase,
      position: view.run.position,
      successful: false,
      ...(view.run.position.kind === "ice"
        ? {
            approachedIceId: state.corp.servers.find(
              (s) => s.id === view.run!.attackedServerId,
            )!.ice[view.run.position.iceIndex],
          }
        : {}),
      badPublicityCredits: view.run.badPublicityCredits ?? 0,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      ignoredSubroutineIndexes: [],
      accessCount: 1,
    };
  }
  const valid = validateGameState(state);
  if (!valid.ok)
    throw Error(`rez_model_invalid:${JSON.stringify(valid.errors)}`);
  for (const s of view.servers)
    for (const card of s.ice) {
      if (card.rezzed) continue;
      const quote = visibleCorpIcePostRezRunQuote(state, card.instanceId, card);
      if (!quote) throw Error("rez_model_quote_missing");
      card.effectivePostRezRunQuote = quote;
    }
  return state;
}
