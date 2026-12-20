import {
  applyAction,
  createCorpTurnForecast,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, GameState, LegalAction } from "@netgrid/shared";
import { incomeOutcomes } from "./corp-draw-income-outcomes";
import { buildAiDecisionInputDto } from "../input-dto";
import { assertAiInputIsSideSafe } from "./side-safe-input";

// Privileged simulator boundary. Rebuild the ENTIRE hypothetical pile from
// reconciled own-deck counts. Never inspect a position, draw or reorder the
// live R&D. Synthetic identities and commands stay inside this experiment.
export function ordinaryDrawSamples(
  state: GameState,
  input: AiDecisionInput,
  actionId: string,
  population: ReadonlyMap<number, number>,
  scope: "ice" | "all" = "ice",
) {
  const view = input.playerView;
  const action = input.legalActions.filter((a) => a.actionId === actionId);
  if (
    input.side !== "corp" ||
    view.side !== "corp" ||
    input.matchId !== state.matchId ||
    view.stateVersion !== state.stateVersion ||
    view.timingPoint !== "corp_action.main" ||
    state.pendingChoice ||
    action.length !== 1 ||
    action[0]!.type !== "draw_card" ||
    action[0]!.source !== "basic_action" ||
    action[0]!.expiresAtStateVersion !== state.stateVersion
  )
    throw Error("corp_draw:binding");
  const cardInstances = Object.fromEntries(
    Object.entries(state.cardInstances).filter(
      ([, c]) => c.zone.side !== "corp" || c.zone.zone !== "rd",
    ),
  );
  const rd: string[] = [];
  const groups: {
    id: string;
    definitionId: number;
    copies: number;
    isIce: boolean;
  }[] = [];
  const size = view.own.stackOrRdCount;
  if (!Number.isSafeInteger(size) || size < 1 || state.corp.rd.length !== size)
    throw Error("corp_draw:population");
  for (const [definitionId, copies] of [...population].sort(
    ([a], [b]) => a - b,
  )) {
    if (copies === 0) continue;
    const def = planningCardFactsByDefinitionId(definitionId);
    if (
      !def ||
      !Number.isSafeInteger(copies) ||
      copies < 1 ||
      rd.length + copies > size
    )
      throw Error("corp_draw:population");
    for (let i = 0; i < copies; i++) {
      const id = "drawsample" + rd.length;
      if (cardInstances[id]) throw Error("corp_draw:instance");
      rd.push(id);
      cardInstances[id] = {
        instanceId: id,
        definitionId,
        owner: "corp",
        controller: "corp",
        zone: { side: "corp", zone: "rd" },
        faceup: false,
        rezzed: false,
        advancementCounters: 0,
        strengthModifier: 0,
      };
      if (i === 0 && (scope === "all" || def.type === "ice"))
        groups.push({ id, definitionId, copies, isIce: def.type === "ice" });
    }
  }
  if (rd.length !== size) throw Error("corp_draw:population");

  function sample(id: string) {
    const branch: GameState = {
      ...state,
      cardInstances,
      corp: { ...state.corp, rd: [id, ...rd.filter((x) => x !== id)] },
    };
    const draw = getLegalActions(branch, "corp").find(
      (a) => a.actionId === actionId,
    );
    if (
      !draw ||
      draw.type !== "draw_card" ||
      draw.source !== "basic_action" ||
      draw.expiresAtStateVersion !== state.stateVersion
    )
      throw Error("corp_draw:native_binding");
    const result = applyAction(branch, {
      matchId: branch.matchId,
      side: "corp",
      actionId: draw.actionId,
      clientKnownStateVersion: branch.stateVersion,
    });
    if (!result.ok) throw Error("corp_draw:rejected");
    const next = result.state;
    if (
      next.pendingChoice ||
      next.winner ||
      next.timingPoint !== "corp_action.main" ||
      next.activeSide !== "corp" ||
      next.randomCounter !== state.randomCounter ||
      next.corp.rd.length !== size - 1 ||
      next.corp.hq.length !== view.own.gripOrHq.length + 1 ||
      !next.corp.hq.includes(id) ||
      next.corp.credits !== view.own.credits ||
      next.corp.clicks !== view.own.clicks - 1
    )
      return null;
    const playerView = getPlayerView(next, "corp");
    if (
      playerView.own.maxHandSize !== view.own.maxHandSize ||
      playerView.own.agendaPoints !== view.own.agendaPoints ||
      playerView.own.installRezOnlyCredits
    )
      return null;
    const fresh = buildAiDecisionInputDto({
      side: "corp",
      playerView,
      legalActions: playerView.legalActions,
      eventTail: playerView.publicEvents,
      matchId: next.matchId,
      difficulty: input.difficulty,
      seed: input.seed,
      decisionId: input.decisionId + ":draw-case",
      actionNumber: input.actionNumber + 1,
      profileId: input.profileId,
    });
    if (!assertAiInputIsSideSafe(fresh)) throw Error("corp_draw:unsafe");
    return {
      input: fresh,
      forecast: createCorpTurnForecast(next),
      redraw: (operation: LegalAction, count: number) =>
        incomeOutcomes(next, operation, count),
    };
  }
  return groups.map(({ id, definitionId, copies, isIce }) => ({
    id,
    definitionId,
    copies,
    isIce,
    branch: sample(id),
  }));
}
