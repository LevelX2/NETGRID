import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import type { ChronicleContext } from "./types";
function amount(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw Error("strength_counter_chronicle_amount_missing");
  return value;
}
export function strengthCounterTransferDetail(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side">,
) {
  const p = event.publicPayload,
    stage = p.strengthCounterTransferStage;
  if (stage === undefined && p.strengthCounterSelfTrashed !== true) return;
  const t = context.translate!;
  const title = (id: unknown) => {
    if (typeof id !== "number")
      throw Error("strength_counter_chronicle_definition_missing");
    const name = publicCardTitle(id, context.cardPresentationsById);
    if (!name) throw Error("strength_counter_chronicle_title_missing");
    return name;
  };
  const parts: string[] = [];
  if (stage !== undefined) {
    const keys = {
      opened: "strengthTransferOpened",
      no_target: "strengthTransferNoTarget",
      target: "strengthTransferTarget",
      accept: "strengthTransferAccepted",
      pay: "strengthTransferPaid",
      forgo: "strengthTransferForgone",
    } as const;
    if (
      typeof stage !== "string" ||
      !(stage in keys) ||
      !["puzzle", "acid", "leech"].includes(String(p.strengthCounterType))
    )
      throw Error("strength_counter_chronicle_stage_invalid");
    const count = amount(p.strengthCounterAmount);
    const removal = stage === "opened" || stage === "no_target";
    const removed = removal ? amount(p.strengthCounterRemoved) : undefined;
    parts.push(
      t(`details.${keys[stage as keyof typeof keys]}`, {
        source: title(p.strengthCounterSourceDefinitionId),
        target:
          stage === "opened" || stage === "no_target"
            ? ""
            : title(p.strengthCounterTargetDefinitionId),
        count,
        ...(removed === undefined
          ? {}
          : {
              removed,
              removedCounter: t(
                `details.counter_${String(p.strengthCounterType)}`,
                { amount: removed },
              ),
            }),
        ...(stage === "pay" ? { price: amount(p.paidCredits) } : {}),
        counter: t(`details.counter_${String(p.strengthCounterType)}`, {
          amount: count,
        }),
      }),
    );
  }
  if (p.strengthCounterSelfTrashed === true)
    parts.push(
      t("details.strengthTransferSelfTrash", {
        source: title(p.strengthCounterTrashDefinitionId),
      }),
    );
  return {
    title: parts.join(" "),
    category: "run" as const,
    visibility: "public" as const,
    importance: "important" as const,
  };
}
