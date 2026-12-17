import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  CardDefinitionId,
  GameState,
  LegalAction,
} from "@netgrid/shared";

export type CorpOperationOrigin =
  | { kind: "hq" }
  | {
      kind: "scored_agenda_hosted";
      agendaId: CardInstanceId;
      agendaDefinitionId: CardDefinitionId;
    };

export function scoredAgendaOperationHost(
  state: Pick<GameState, "corp" | "cardInstances">,
  agendaId: CardInstanceId,
) {
  const agenda = state.cardInstances[agendaId];
  if (
    !agenda ||
    agenda.owner !== "corp" ||
    agenda.controller !== "corp" ||
    !agenda.faceup ||
    agenda.zone.side !== "corp" ||
    agenda.zone.zone !== "scoreArea" ||
    !state.corp.scoreArea.includes(agendaId)
  )
    return;
  const card = engineCardByDefinitionId(agenda.definitionId);
  const rule = card?.engine.scoredAgenda;
  if (
    card?.cardType !== "agenda" ||
    rule?.kind !== "score_host_operations_per_excess_advancement"
  )
    return;
  if (
    !Number.isSafeInteger(rule.perExcessAdvancementCounters) ||
    rule.perExcessAdvancementCounters <= 0 ||
    rule.sourceZones.join(",") !== "hq,archives" ||
    !rule.revealWhenHosted ||
    !rule.playAsStoredInHq ||
    rule.visibility !== "hidden_info_barrier"
  )
    throw Error("scored_agenda_operation_host_contract_invalid");
  return { agenda, rule };
}

export function scoredAgendaHostedOperationOrigin(
  state: GameState,
  cardId: CardInstanceId,
): Extract<CorpOperationOrigin, { kind: "scored_agenda_hosted" }> | undefined {
  const card = state.cardInstances[cardId];
  const zone = card?.zone;
  if (
    !card ||
    card.owner !== "corp" ||
    card.controller !== "corp" ||
    card.scoredAgendaHostedOperation !== true ||
    !card.hostedOn ||
    card.faceup ||
    card.rezzed ||
    zone?.side !== "special" ||
    zone.zone !== "set_aside" ||
    zone.returnZone ||
    zone.visibility !== "side_private" ||
    zone.visibilitySide !== "corp" ||
    !state.specialZones?.setAside.includes(cardId) ||
    engineCardByDefinitionId(card.definitionId)?.cardType !== "operation"
  )
    return;
  const agenda = scoredAgendaOperationHost(state, card.hostedOn);
  return (
    agenda && {
      kind: "scored_agenda_hosted",
      agendaId: card.hostedOn,
      agendaDefinitionId: agenda.agenda.definitionId,
    }
  );
}

export function corpOperationOrigin(
  state: GameState,
  cardId: CardInstanceId,
): CorpOperationOrigin | undefined {
  const card = state.cardInstances[cardId];
  if (
    card?.zone.side === "corp" &&
    card.zone.zone === "hq" &&
    card.owner === "corp" &&
    card.controller === "corp" &&
    state.corp.hq.includes(cardId) &&
    engineCardByDefinitionId(card.definitionId)?.cardType === "operation"
  )
    return { kind: "hq" };
  return scoredAgendaHostedOperationOrigin(state, cardId);
}

export function scoredAgendaHostedOperationIds(
  state: GameState,
): CardInstanceId[] {
  return (state.specialZones?.setAside ?? []).filter((id) =>
    scoredAgendaHostedOperationOrigin(state, id),
  );
}

export function corpOperationOriginPayload(
  state: GameState,
  cardId: CardInstanceId,
) {
  const origin = scoredAgendaHostedOperationOrigin(state, cardId);
  return origin
    ? {
        corpOperationOrigin: origin.kind,
        corpOperationHostId: origin.agendaId,
        corpOperationHostDefinitionId: origin.agendaDefinitionId,
      }
    : {};
}

export function assertCorpOperationPlayOrigin(
  state: GameState,
  action: LegalAction,
  cardId: CardInstanceId,
) {
  const origin = corpOperationOrigin(state, cardId);
  const p = action.payload;
  if (
    !origin ||
    action.side !== "corp" ||
    action.type !== "play_operation" ||
    action.source !== cardId ||
    action.expiresAtStateVersion !== state.stateVersion ||
    (origin.kind === "hq"
      ? p?.corpOperationOrigin !== undefined ||
        p?.corpOperationHostId !== undefined ||
        p?.corpOperationHostDefinitionId !== undefined
      : p?.corpOperationOrigin !== origin.kind ||
        p.corpOperationHostId !== origin.agendaId ||
        p.corpOperationHostDefinitionId !== origin.agendaDefinitionId)
  )
    throw Error("corp_operation_origin_unbound");
  return origin;
}
