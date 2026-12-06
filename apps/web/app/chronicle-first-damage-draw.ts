import type { PublicGameEvent } from "@netgrid/shared";
import { cardDefinitionIdValue } from "./card-definition-id";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "./public-card-presentation";
import type { ChronicleTranslate } from "./chronicle";

export function firstDamageDrawPresentation(
  payload: PublicGameEvent["publicPayload"],
  catalog: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
) {
  const part = (opened: boolean) => {
    const status = opened ? "opened" : payload.firstDamageDrawStatus;
    const rawId =
      payload[
        opened
          ? "firstDamageDrawOpenedSourceDefinitionId"
          : "firstDamageDrawSourceDefinitionId"
      ];
    if (opened ? rawId === undefined : status === undefined) return;
    const id = cardDefinitionIdValue(rawId);
    const source = publicCardTitle(id, catalog);
    const amount =
      payload[
        opened ? "firstDamageDrawOfferedAmount" : "firstDamageDrawnCount"
      ];
    if (
      !id ||
      !source ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      !["opened", "declined", "pending", "completed"].includes(String(status))
    )
      throw Error("chronicle_first_damage_draw_binding_invalid");
    return {
      id,
      source,
      text: t(`details.firstDamageDraw_${status}`, { source, amount }),
    };
  };
  return { result: part(false), opened: part(true) };
}
