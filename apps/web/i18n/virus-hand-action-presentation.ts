import {
  isCardDefinitionId,
  isRemoteServerId,
  type ServerId,
} from "@netgrid/shared";
import type { LegalAction } from "../lib/presented-player-view";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../app/public-card-presentation";
import {
  actionPresentationNoun,
  actionPresentationText,
} from "./action-presentation";
import type { AppLocale } from "./locale";

export type CardActionModePresentation = { label: string; tooltip: string };

export function virusHandActionPresentation(
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
  serverLabel: (server: ServerId) => string,
): CardActionModePresentation | null {
  const payload = action.payload;
  if (action.type !== "play_operation" || payload?.virusHandMode === undefined)
    return null;
  const count = payload.virusHandPresentationDrawCount;
  if (
    action.side !== "corp" ||
    typeof count !== "number" ||
    !Number.isSafeInteger(count) ||
    count < 1
  )
    throw new Error("virus_hand_action_presentation_invalid_draw_count");
  const values = {
    count,
    cards: actionPresentationNoun(locale, "card", count),
  };
  if (payload.virusHandMode === "draw_bottom")
    return {
      label: actionPresentationText(locale, "actionVirusHandDraw", values),
      tooltip: actionPresentationText(
        locale,
        "actionVirusHandDrawDetails",
        values,
      ),
    };
  if (payload.virusHandMode !== "purge_location")
    throw new Error("virus_hand_action_presentation_invalid_mode");

  let target: string;
  let buttonTarget: string;
  if (payload.virusLocationKind === "corp") {
    target = actionPresentationText(locale, "actionVirusHandCorpTarget");
    buttonTarget = target;
  } else {
    const server = payload.virusHandPresentationTargetServerId;
    if (
      typeof server !== "string" ||
      (!["hq", "rd", "archives"].includes(server) && !isRemoteServerId(server))
    )
      throw new Error("virus_hand_action_presentation_invalid_server");
    const location = serverLabel(server as ServerId);
    if (payload.virusLocationKind === "server") {
      target = location;
      buttonTarget = target;
    } else if (payload.virusLocationKind === "ice") {
      const definitionId = payload.virusHandPresentationTargetCardDefinitionId;
      const title = payload.virusHandPresentationTargetCardTitle;
      const position = payload.virusHandPresentationTargetIcePosition;
      if (
        !isCardDefinitionId(definitionId) ||
        typeof title !== "string" ||
        !title.trim() ||
        typeof position !== "number" ||
        !Number.isSafeInteger(position) ||
        position < 1
      )
        throw new Error("virus_hand_action_presentation_invalid_ice");
      target = actionPresentationText(locale, "actionVirusHandIceTarget", {
        card: publicCardTitle(definitionId, presentations) ?? title,
        server: location,
        position,
      });
      buttonTarget = actionPresentationText(
        locale,
        "actionVirusHandIceTargetShort",
        {
          server: location,
          position,
        },
      );
    } else {
      throw new Error("virus_hand_action_presentation_invalid_location");
    }
  }
  return {
    label: actionPresentationText(locale, "actionVirusHandPurge", {
      target: buttonTarget,
    }),
    tooltip: actionPresentationText(locale, "actionVirusHandPurgeDetails", {
      ...values,
      target,
    }),
  };
}
