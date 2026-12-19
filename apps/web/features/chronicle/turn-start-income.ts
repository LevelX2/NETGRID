import {
  isCardDefinitionId,
  type PublicGameEvent,
  type PublicResolvedGameEffect,
} from "@netgrid/shared";
import type { ChronicleItem, ChronicleTranslate } from "./chronicle";
import { chronicleServerLabel } from "./model/chronicle-public-location";

type IncomeEntry = {
  event: PublicGameEvent;
  item: ChronicleItem;
  groupKind: string;
  turnGroupLabel: string | null;
};

type Income = PublicResolvedGameEffect & {
  amount: number;
  sourceDefinitionId: number;
  sourceCardInstanceId: string;
};

function income(entry: IncomeEntry): Income | undefined {
  const effect = entry.event.publicPayload.resolvedEffects?.find(
    (effect) =>
      entry.item.id === `${entry.event.eventId}:effect:${effect.effectId}`,
  );
  if (
    !effect ||
    entry.item.visibility !== "public" ||
    (effect.kind !== "gain_credits" && effect.kind !== "take_hosted_credits") ||
    effect.visibility !== "public" ||
    !["start_of_turn", "installed_economy_start_of_corp_turn"].includes(
      effect.reason ?? "",
    ) ||
    typeof effect.amount !== "number" ||
    !Number.isFinite(effect.amount) ||
    effect.amount <= 0 ||
    !isCardDefinitionId(effect.sourceDefinitionId) ||
    typeof effect.sourceCardInstanceId !== "string" ||
    !effect.sourceCardInstanceId ||
    !entry.item.cardTitle ||
    entry.item.cardDefinitionId !== effect.sourceDefinitionId ||
    (effect.side !== "corp" && effect.side !== "runner") ||
    entry.groupKind !== effect.side ||
    entry.item.actor !== effect.side
  )
    return undefined;
  return {
    ...effect,
    amount: effect.amount,
    sourceDefinitionId: effect.sourceDefinitionId,
    sourceCardInstanceId: effect.sourceCardInstanceId,
  };
}

/** Groups only adjacent, fully public income from distinct copies of the same source. */
export function compactTurnStartIncomeEntries<T extends IncomeEntry>(
  entries: readonly T[],
  translate: ChronicleTranslate,
): Array<T & { incomeDetails?: T[] }> {
  const compact: Array<T & { incomeDetails?: T[] }> = [];
  let batch: Array<{ entry: T; effect: Income }> = [];
  const flush = () => {
    if (batch.length < 2) compact.push(...batch.map(({ entry }) => entry));
    else {
      const first = batch[0]!;
      const amount = batch.reduce((sum, item) => sum + item.effect.amount, 0);
      const locations = batch.map(
        ({ effect }) => effect.serverLabel ?? effect.serverId,
      );
      const description = locations.every(
        (location) => typeof location === "string",
      )
        ? batch
            .map(({ effect }, index) =>
              translate("details.turnStartIncomeLocation", {
                source: chronicleServerLabel(locations[index]!, translate),
                amount: effect.amount,
              }),
            )
            .join(" · ")
        : batch.every(({ effect }) => effect.amount === first.effect.amount)
          ? translate("details.turnStartIncomeEach", {
              amount: first.effect.amount,
            })
          : undefined;
      const { description: originalDescription, ...firstItem } =
        first.entry.item;
      compact.push({
        ...first.entry,
        item: {
          ...firstItem,
          id: `${first.entry.item.id}:income-summary`,
          title: translate("details.turnStartIncomeSummary", {
            source: first.entry.item.cardTitle!,
            count: batch.length,
            amount,
          }),
          ...(description ? { description } : {}),
          chips: [],
        },
        incomeDetails: batch.map(({ entry }) => entry),
      });
    }
    batch = [];
  };
  for (const entry of entries) {
    const effect = income(entry);
    if (!effect) {
      flush();
      compact.push(entry);
      continue;
    }
    const previous = batch.at(-1);
    if (previous) {
      const previousEvent = previous.entry.event;
      const consecutive =
        entry.event.eventId === previousEvent.eventId ||
        (entry.event.eventId === previousEvent.eventId + 1 &&
          entry.event.stateVersionBefore === previousEvent.stateVersionAfter &&
          entry.event.publicPayload.turnStartOrderResolved?.side ===
            effect.side);
      if (
        !consecutive ||
        entry.event.turnSerial !== previousEvent.turnSerial ||
        entry.groupKind !== previous.entry.groupKind ||
        entry.turnGroupLabel !== previous.entry.turnGroupLabel ||
        effect.side !== previous.effect.side ||
        effect.kind !== previous.effect.kind ||
        effect.sourceDefinitionId !== previous.effect.sourceDefinitionId ||
        effect.reason !== previous.effect.reason ||
        batch.some(
          (member) =>
            member.effect.sourceCardInstanceId === effect.sourceCardInstanceId,
        )
      )
        flush();
    }
    batch.push({ entry, effect });
  }
  flush();
  return compact;
}
