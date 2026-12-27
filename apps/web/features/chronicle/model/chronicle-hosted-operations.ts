import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import type { ChronicleContext, ChronicleTranslate } from "./types";

export type HostedOperationPlay = { card: string; host: string; actions: number; credits: number };

export function hostedOperationChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext,"side"> & { translate: ChronicleTranslate },
): { title?: string; play?: HostedOperationPlay; cleanup: string[] } {
  const p = event.publicPayload;
  const t = context.translate;
  const name = (id:unknown) => publicCardTitle(cardDefinitionIdValue(id),context.cardPresentationsById);
  let title: string | undefined;
  let play: HostedOperationPlay | undefined;
  const cleanup: string[] = [];
  if (typeof p.scoredAgendaHostedOperationStage === "string") {
    const host = name(p.scoredAgendaHostedOperationHostDefinitionId);
    if (!host) throw Error("scored_agenda_host_operations_chronicle_agenda_unbound");
    if (p.scoredAgendaHostedOperationStage === "offered" && typeof p.scoredAgendaHostedOperationMaximum === "number") {
      title=t("details.scoreHostOperationsOffered",{host,maximum:p.scoredAgendaHostedOperationMaximum});
    } else if (p.scoredAgendaHostedOperationStage === "declined") {
      title=t("details.scoreHostOperationsDeclined",{host});
    } else if (p.scoredAgendaHostedOperationStage === "stored" &&
      typeof p.scoredAgendaHostedOperationDefinitionIds === "string") {
      const cards = p.scoredAgendaHostedOperationDefinitionIds.split(",").map(id=>name(Number(id)));
      if (cards.some(card=>!card)) throw Error("scored_agenda_host_operations_chronicle_cards_unbound");
      title=t("details.scoreHostOperationsStored",{host,cards:cards.join(", ")});
    }
  }
  if (p.corpOperationOrigin === "scored_agenda_hosted") {
    const host = name(p.corpOperationHostDefinitionId);
    const card = name(p.cardDefinitionId ?? p.paidBreakerCountertraceSourceDefinitionId);
    const credits = p.corpOperationHostPlayCredits, actions = p.corpOperationHostPlayActions;
    if (!host || !card || typeof credits!=="number" || typeof actions!=="number")
      throw Error("scored_agenda_host_operations_chronicle_play_unbound");
    const played = { host, card, credits, actions };
    if (p.paidBreakerCountertracePlayed === true) cleanup.push(t("details.scoreHostOperationsPlayed", played));
    else play = played;
  }
  if (Array.isArray(p.retiredAgendaHostedOperations)) {
    const byHost=new Map<string,string[]>();
    for (const row of p.retiredAgendaHostedOperations) {
      const host=name(row.agendaDefinitionId), operation=name(row.operationDefinitionId);
      if (!host || !operation) throw Error("scored_agenda_host_operations_chronicle_retired_unbound");
      byHost.set(host,[...(byHost.get(host) ?? []),operation]);
    }
    for (const [host,cards] of byHost)
      cleanup.push(t("details.scoreHostOperationsRetired",{host,cards:cards.join(", ")}));
  }
  return { ...(title && { title }), ...(play && { play }), cleanup };
}
