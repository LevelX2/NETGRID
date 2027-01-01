import { isCorpRootZone } from "../../../mechanics/corp-root-zone";
import { cardImplementationForDefinitionId } from "../../../card-implementations/registry";
import type {
  CardInstance,
  CardInstanceId,
  LegalAction,
  ServerId,
} from "@netgrid/shared";
import type { ScoredAgendaFlowHost } from "./scored-agenda-flow-host";
import { applySequencePayloadPatch } from "./scored-agenda-sequence-types";

export function resolveScoredFortIceStrengthBonusOnScore(
  host: ScoredAgendaFlowHost,
  cardId: CardInstanceId,
  instanceBefore: CardInstance,
  legalAction: LegalAction,
): void {
  const selectedServerId =
    typeof legalAction.payload?.selectedServerId === "string"
      ? String(legalAction.payload.selectedServerId)
      : isCorpRootZone(instanceBefore.zone)
        ? instanceBefore.zone.serverId
        : undefined;
  if (!selectedServerId || selectedServerId === "new_remote")
    throw new Error("Scored fort ICE strength bonus requires a valid server.");
  host.zones.mustServer(selectedServerId as Exclude<ServerId, "new_remote">);
  host.state.cardInstances[cardId] = {
    ...host.cards.mustInstance(cardId),
    selectedServerId: selectedServerId as Exclude<ServerId, "new_remote">,
  };
  const scored = cardImplementationForDefinitionId(
    host.cards.mustInstance(cardId).definitionId,
  )?.scoredAgenda;
  applySequencePayloadPatch(legalAction, {
    scoredFortIceStrengthBonusActive:
      scored?.kind === "choose_fort_ice_strength_bonus" &&
      scored.timing !== "paid_corp_end_of_turn_next_runner_turn",
    selectedServerId,
    scoredFortIceStrengthBonusServerId: selectedServerId,
  });
}
