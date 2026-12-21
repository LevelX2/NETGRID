import type { PublicGameEvent } from "@netgrid/shared";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { numberValue } from "./payload";
import type { ChronicleContext, ChronicleTranslate } from "./types";

export function runnerTrashRewardChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
): string | undefined {
  const p = event.publicPayload;
  if (p.runnerTrashRewardCreditsGained === undefined) return;
  const credits = numberValue(p.runnerTrashRewardCreditsGained);
  const count = numberValue(p.runnerTrashRewardTrashCount);
  const triggers = numberValue(p.runnerTrashRewardTriggerCount);
  const remaining = numberValue(p.runnerTrashRewardCreditsAfter);
  const rawSources = p.runnerTrashRewardSourceDefinitionIds;
  const sources =
    typeof rawSources === "string"
      ? rawSources
          .split(",")
          .map((id) =>
            publicCardTitle(
              cardDefinitionIdValue(Number(id)),
              context.cardPresentationsById,
            ),
          )
      : [];
  if (
    !sources.length ||
    sources.some((s) => !s) ||
    credits === undefined ||
    count === undefined ||
    triggers === undefined ||
    remaining === undefined ||
    credits < 1 ||
    count < 1 ||
    triggers < count ||
    remaining < 0
  )
    throw Error("runner_trash_reward_chronicle_unbound");
  return context.translate("details.runnerTrashReward", {
    source: sources.join(", "),
    credits,
    count,
    triggers,
    remaining,
  });
}
