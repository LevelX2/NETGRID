import type {
  GameState,
  LegalAction,
  PublicEventPayload,
  ServerId,
} from "@netgrid/shared";
import { publicInstallationOf } from "../state/public-installation";

export function publicInstalledPositionContext(
  previousState: GameState,
  state: GameState,
  legalAction: LegalAction,
): Pick<
  PublicEventPayload,
  "serverId" | "installPlacement" | "installedPositionKey"
> {
  const candidateIds = [
    legalAction.payload?.cardId,
    legalAction.payload?.accessedCardId,
    legalAction.payload?.targetCardId,
    legalAction.payload?.targetIceId,
    legalAction.payload?.selectedCardId,
    legalAction.payload?.exposedCardId,
    legalAction.payload?.rezzedCardId,
    legalAction.payload?.trashedCardId,
    legalAction.payload?.scoredAgendaId,
    legalAction.payload?.agendaId,
    legalAction.source,
  ].filter((value): value is string => typeof value === "string");
  for (const cardId of candidateIds) {
    const current = installedCorpCardLocation(state, cardId);
    const location =
      current ?? installedCorpCardLocation(previousState, cardId);
    if (!location) continue;
    return {
      serverId: location.serverId,
      installPlacement: location.installPlacement,
      installedPositionKey: publicInstallationOf(
        current ? state : previousState,
        cardId,
      ),
    };
  }
  return {};
}

function installedCorpCardLocation(
  state: GameState,
  cardId: string,
):
  | {
      serverId: Exclude<ServerId, "new_remote">;
      installPlacement: "ice" | "root";
    }
  | undefined {
  const instance = state.cardInstances[cardId];
  if (!instance || instance.zone.side !== "corp") return undefined;
  if (instance.zone.zone === "serverIce") {
    return { serverId: instance.zone.serverId, installPlacement: "ice" };
  }
  if (instance.zone.zone === "serverRoot") {
    return { serverId: instance.zone.serverId, installPlacement: "root" };
  }
  return undefined;
}
