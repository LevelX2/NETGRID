import type { CardDefinitionId, PublicEventPayload } from "@netgrid/shared";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { EventDetailContext } from "./event-detail-context";
import type { ChronicleDetail } from "./detail-types";
import { encounterAndSubroutineDetail } from "./event-details/encounters";
import type { ChronicleTranslate } from "./types";

export function runStartMoveWindow(
  p: PublicEventPayload,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
  subject: string,
  grouped: boolean,
) {
  const movement = p.runStartIceMovement;
  const sources = movement?.sources?.filter(source => source.kind === "move");
  if (!movement || !sources?.length)
    throw Error("chronicle_fort_ice_move_window_missing");
  const destination = chronicleServerLabel(movement.serverId, t);
  const offered = p.runStartIceMoveDecision === "offered";
  const key = offered
    ? grouped ? "groupedFortIceMoveOffered" : "fortIceMoveOffered"
    : grouped ? "groupedFortIceMoveDeclined" : "fortIceMoveDeclined";
  const titles = sources.map(({ sourceDefinitionId, creditCost }) => {
    const source = name(sourceDefinitionId);
    if (!source) throw Error("chronicle_fort_ice_move_source_missing");
    return t("details." + key, { subject, source, destination, amount: creditCost });
  });
  return { title: titles.join(" "), destination, sourceId: sources.length === 1 ? sources[0]!.sourceDefinitionId : undefined };
}

// The new outermost ICE may trigger before a second action is recorded.
// Its own definition can therefore be the event's primary source.
function immediateEncounter(facts: EventDetailContext): string | undefined {
  const { p, name, t } = facts;
  const roll = p.encounterStrengthRoll;
  if (roll) {
    const source = name(roll.sourceDefinitionId);
    if (!source || roll.runId !== p.runStartIceMovement?.runId)
      throw Error("chronicle_movement_encounter_roll_unbound");
    return roll.outcome.kind === "strength"
      ? t("details.iceRollStrength", { source, roll: roll.roll, amount: roll.outcome.amount })
      : t("details.iceRollPassed", { source, roll: roll.roll });
  }
  if (p.encounterAugmentationOpened || p.encounterInstalledCardValue !== undefined ||
      p.encounterAgendaSubroutineCount !== undefined)
    return encounterAndSubroutineDetail(facts)?.title;
}

export function paidRunStartMove(facts: EventDetailContext): ChronicleDetail {
  const { p, t, n, d, name, say } = facts;
  const movement = p.runStartIceMovement;
  const payment = movement?.payment;
  const source = payment && name(payment.sourceDefinitionId);
  const ice = name(d("targetDefinitionId"));
  const from = n("sourceIceIndex");
  const to = n("targetIceIndex");
  if (!movement || !payment || !source || !ice || from === undefined || to === undefined ||
      n("movedIceCount") !== 1)
    throw Error("chronicle_fort_ice_move_binding_missing");
  const destination = chronicleServerLabel(movement.serverId, t);
  const grouped = facts.context.runGroupServerId === movement.serverId;
  const detail = say(grouped ? "groupedFortIceMoved" : "fortIceMoved", {
    source, ice, origin: chronicleServerLabel(payment.originServerId, t), destination,
    firstPosition: from + 1, secondPosition: to + 1, amount: payment.creditCost,
  }, undefined, "run");
  const encounter = immediateEncounter(facts);
  return {
    ...detail,
    title: encounter ? detail.title + " " + encounter : detail.title,
    groupLabel: t("group.run", { server: destination }),
    replaceCardContext: true,
    cardDefinitionId: payment.sourceDefinitionId,
    cardTitle: source,
    chips: [],
  };
}
