import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleContext, ChronicleTranslate } from "./types";

export function counterSabotageChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
): string | undefined {
  const p = event.publicPayload;
  const step = p.counterSabotageStep;
  if (typeof step !== "string") return;
  const t = context.translate;
  const source = publicCardTitle(
    cardDefinitionIdValue(p.sourceDefinitionId),
    context.cardPresentationsById,
  );
  const amount = p.counterSabotageAmount;
  const cost = p.counterSabotageCreditsPaid;
  if (
    !source ||
    typeof amount !== "number" ||
    typeof cost !== "number" ||
    typeof p.serverId !== "string"
  )
    throw Error("counter_sabotage_chronicle_receipt_invalid");
  const server = chronicleServerLabel(p.serverId, t);
  const position = (operation: "add" | "remove") => {
    const scope = p.counterMutations?.find(
      (m) => m.operation === operation,
    )?.scope;
    if (scope?.kind !== "installed_corp_card")
      throw Error("counter_sabotage_chronicle_scope_missing");
    const slot = Number(scope.positionKey.split(":")[1]) + 1;
    return t(
      scope.area === "ice"
        ? "details.counterSabotageIceSlot"
        : "details.counterSabotageRootSlot",
      {
        server: chronicleServerLabel(scope.serverId, t),
        slot,
      },
    );
  };
  switch (step) {
    case "open":
      return t("details.counterSabotageOpened", { source, server });
    case "ice":
      return t("details.counterSabotageIceOpened", { source });
    case "destination":
      return t("details.counterSabotageDestinationOpened", { source, amount });
    case "fallback":
      return t("details.counterSabotageFallbackOpened", {
        source,
        amount,
        cost: 2 * amount,
      });
    case "pass":
      return t("details.counterSabotagePassed", { source, server });
    case "ice_removed": {
      const ice = publicCardTitle(
        cardDefinitionIdValue(p.counterSabotageIceDefinitionId),
        context.cardPresentationsById,
      );
      return t("details.counterSabotageIceRemoved", {
        source,
        amount,
        cost,
        target: ice ? `${ice} · ${position("remove")}` : position("remove"),
      });
    }
    case "moved":
      return t("details.counterSabotageMoved", {
        source,
        amount,
        from: position("remove"),
        to: position("add"),
      });
    case "advancement_removed":
      return t("details.counterSabotageAdvancementRemoved", {
        source,
        amount,
        cost,
        from: position("remove"),
      });
    default:
      throw Error("counter_sabotage_chronicle_unknown_step");
  }
}
