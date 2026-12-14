import type { PublicGameEvent } from "@netgrid/shared";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../cards/public-card-presentation";
import type { ChronicleTranslate } from "./types";

function optionalRewardDrawPresentation(
  prefix: "firstDamage" | "runnerInstallation",
  payload: PublicGameEvent["publicPayload"],
  catalog: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
) {
  const part = (opened: boolean) => {
    const status = opened ? "opened" : payload[prefix + "DrawStatus"];
    const rawId =
      payload[
        opened
          ? prefix + "DrawOpenedSourceDefinitionId"
          : prefix + "DrawSourceDefinitionId"
      ];
    if (opened ? rawId === undefined : status === undefined) return;
    const id = cardDefinitionIdValue(rawId);
    const source = publicCardTitle(id, catalog);
    const amount =
      payload[opened ? prefix + "DrawOfferedAmount" : prefix + "DrawnCount"];
    if (
      !id ||
      !source ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      !["opened", "declined", "pending", "completed"].includes(String(status))
    )
      throw Error("chronicle_first_damage_draw_binding_invalid");
    const target =
      prefix === "runnerInstallation"
        ? publicCardTitle(
            cardDefinitionIdValue(payload.runnerInstallationTargetDefinitionId),
            catalog,
          )
        : undefined;
    if (prefix === "runnerInstallation" && !target)
      throw Error("chronicle_installation_draw_target_missing");
    return {
      id,
      source,
      text: t(`details.${prefix}Draw_${status}`, {
        source,
        amount,
        ...(target ? { target } : {}),
      }),
    };
  };
  return { result: part(false), opened: part(true) };
}

export function firstDamageDrawPresentation(
  payload: PublicGameEvent["publicPayload"],
  catalog: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
) {
  return optionalRewardDrawPresentation("firstDamage", payload, catalog, t);
}

export function runnerInstallationDrawPresentation(
  payload: PublicGameEvent["publicPayload"],
  catalog: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
) {
  return optionalRewardDrawPresentation(
    "runnerInstallation",
    payload,
    catalog,
    t,
  );
}
