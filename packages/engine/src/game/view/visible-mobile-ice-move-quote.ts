import { actionCreditCost } from "../../mechanics/action-cost";
import type {
  CorpMobileIceMoveQuote,
  GameState,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { agendaPoints, visibleCorpCard } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";
import { projectFixedDefenseIceRez } from "./visible-post-rez-run-quote";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendCorpRunTemporaryCreditsForCurrentRunCost } from "../payment/corp-run-credit-payment";

/** Exact relocation and, where necessary, fixed affordable follow-up rez.
 * Unprojected lifecycle work or another unrezzed path layer stays unquoted. */
export function visibleMobileIceMoveQuote(
  state: GameState,
  action: LegalAction,
): string | undefined {
  const sourceId = action.source;
  const origin = state.corp.servers.find((s) => s.ice.includes(sourceId));
  const target = state.corp.servers.find(
    (s) => s.id === action.payload?.targetServerId,
  );
  const source = state.cardInstances[sourceId];
  if (
    !origin ||
    !target ||
    !source ||
    origin.id === target.id ||
    action.payload?.fortRunWindowAbility !==
      "move_self_to_outermost_position_on_other_fort"
  )
    return undefined;
  const credits = actionCreditCost(action);
  const corpGeneralCreditsBeforeMove = corpGeneralCreditAvailability(state);
  if (!state.run || corpGeneralCreditsBeforeMove < credits) return undefined;
  const path = (current: GameState): VisibleCard[] | undefined => {
    const fort = current.corp.servers.find((s) => s.id === target.id)!;
    const cards: (VisibleCard | undefined)[] = fort.ice.map((id) => {
      if (!current.cardInstances[id]?.rezzed) return undefined;
      const card = visibleCorpCard(current, id, "corp", "ice");
      const quote = card
        ? visibleEffectiveIceRunQuote(current, id, card)
        : undefined;
      return card && quote ? { ...card, effectiveRunQuote: quote } : undefined;
    });
    return cards.every((c): c is VisibleCard => c !== undefined)
      ? cards
      : undefined;
  };
  const before = path(state);
  if (!before) return undefined;
  const projected = cloneGameStateForAction(state);
  projected.corp.servers.find((s) => s.id === origin.id)!.ice =
    origin.ice.filter((id) => id !== sourceId);
  projected.corp.servers.find((s) => s.id === target.id)!.ice.push(sourceId);
  projected.cardInstances[sourceId]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: target.id,
  };
  spendCorpRunTemporaryCreditsForCurrentRunCost(projected, credits);
  const corpCreditsAfterMove = projected.corp.credits;
  if (projected.run?.attackedServerId === target.id) {
    projected.run.position = {
      kind: "ice",
      serverId: target.id,
      iceIndex: target.ice.length,
    };
    projected.run.approachedIceId = sourceId;
    delete projected.run.encounteredIceId;
  }
  let defenseState = projected;
  let rezCredits = 0,
    mandatoryAgendaPoints = 0;
  if (!source.rezzed) {
    const rez = projectFixedDefenseIceRez(projected, sourceId);
    if (!rez.complete) return undefined;
    rezCredits = rez.credits;
    mandatoryAgendaPoints = rez.points;
    defenseState = rez.state;
  }
  const after = path(defenseState);
  if (!after) return undefined;
  return JSON.stringify({
    schemaVersion: "corp-mobile-ice-move-v2",
    stateVersion: state.stateVersion,
    actionId: action.actionId,
    sourceIceInstanceId: sourceId,
    sourceServerId: origin.id,
    targetServerId: target.id,
    corpGeneralCreditsBeforeMove,
    corpCreditsAfterMove,
    continuation: {
      requiresRez: !source.rezzed,
      rezCredits,
      mandatoryAgendaPoints,
      corpCreditsAfterDefense: defenseState.corp.credits,
      corpGeneralCreditsAfterDefense:
        corpGeneralCreditAvailability(defenseState),
      corpAgendaPointsAfterDefense: agendaPoints(defenseState, "corp"),
    },
    beforeIce: before,
    afterIce: after,
  } satisfies CorpMobileIceMoveQuote);
}
