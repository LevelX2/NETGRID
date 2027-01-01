import { sameOrder } from "../../mechanics/same-order";
import type {
  CorpRunnerWindowRiskProjection,
  GameState,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { getLegalActions } from "../legal-actions";
import {
  applyProjectedAction,
  hiddenZonesUnchanged,
  projectCorpBoard,
  visibleCards,
  type CorpBoardView,
  type KnownCards,
} from "./corp-projection-support";
import { turnExitMayTriggerResponse } from "./corp-turn-completion-quote";

/** Only the location of one already known non-agenda may vary. Evaluate
 * every legal option via the native transition, including discard rewards.
 * The representative is for risk facts only and carries no future action. */
export function singleDiscardRiskWindow(
  state: GameState,
  actions: readonly LegalAction[],
  known: KnownCards,
  placement: boolean,
): CorpRunnerWindowRiskProjection {
  const pending = { complete: false, reason: "pending_resolution" } as const;
  const boundary = { complete: false, reason: "information_boundary" } as const;
  const end = actions.find(
    (a) => a.type === "end_turn" && a.source === "game_rule",
  );
  if (!end || turnExitMayTriggerResponse(state)) return pending;
  const close = applyProjectedAction(state, end);
  if (!close.ok) return pending;
  const discard = close.state;
  const choice = discard.pendingChoice;
  if (
    discard.timingPoint !== "corp_discard.select_cards" ||
    choice?.source !== "discard_phase" ||
    choice.side !== "corp" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.stateVersion !== discard.stateVersion ||
    !sameOrder(state.corp.hq, discard.corp.hq) ||
    choice.options.length !== state.corp.hq.length ||
    choice.options.some((option, i) => option.value !== state.corp.hq[i])
  )
    return pending;
  const resolve = getLegalActions(discard, "corp").find(
    (a) => a.type === "resolve_choice",
  );
  if (!resolve) return pending;
  if (!hiddenZonesUnchanged(state, discard)) return boundary;
  let representative: CorpBoardView | undefined;
  let signature: string | undefined;
  for (const option of choice.options) {
    const result = applyProjectedAction(discard, resolve, {
      choiceId: choice.choiceId,
      optionId: option.id,
    });
    if (!result.ok) return pending;
    const s = result.state;
    if (!hiddenZonesUnchanged(state, s)) return boundary;
    if (
      s.activeSide !== "runner" ||
      s.timingPoint !== "runner_action.main" ||
      s.pendingChoice ||
      s.pendingCorpCreditGainReplacement ||
      !sameOrder(
        s.corp.hq,
        state.corp.hq.filter((id) => id !== option.value),
      )
    )
      return pending;
    const { view } = projectCorpBoard(s, placement);
    if (
      visibleCards(view).some(
        (c) => c.known && known.get(c.instanceId) !== c.definitionId,
      )
    )
      return boundary;
    if (
      !view.own.heapOrArchives.some(
        (c) => c.instanceId === option.value && c.known && c.type !== "agenda",
      )
    )
      return pending;
    const retained = (c: VisibleCard) => c.instanceId !== option.value;
    const key = JSON.stringify({
      ...view,
      own: {
        ...view.own,
        gripOrHq: undefined,
        heapOrArchives: view.own.heapOrArchives.filter(retained),
      },
      servers: view.servers.map((server) =>
        server.id === "archives"
          ? { ...server, root: server.root.filter(retained) }
          : server,
      ),
    });
    if (signature !== undefined && key !== signature) return pending;
    representative ??= view;
    signature = key;
  }
  if (!representative) return pending;
  return {
    complete: true,
    additionalActions: 2,
    projectedView: representative,
    equivalentNonAgendaDiscards: [...state.corp.hq],
  };
}
