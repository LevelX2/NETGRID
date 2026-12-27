import type { PublicGameEvent } from "@netgrid/shared";
import {
  cardDefinitionIdValue,
  cardDefinitionIdsFromCsv,
} from "../../cards/card-definition-id";
import { publicCardTitle } from "../../cards/public-card-presentation";
import type { ChronicleContext, ChronicleItem } from "./types";

export function isAccessInstalledTrashPayload(
  p: Record<string, unknown>,
): boolean {
  return (
    p.selfDestructTrashedCount !== undefined ||
    p.hiddenZoneAction === "v1919_access_ambush_trash_installed" ||
    p.hiddenZoneAction === "v1919_access_ambush_no_target"
  );
}

export function hasAccessInstalledTrashResult(
  p: Record<string, unknown>,
): boolean {
  return isAccessInstalledTrashPayload(p) &&
    (p.trashedCount !== undefined || p.selfDestructTrashedCount !== undefined);
}

/** Use the native public result, including choice completions without resolvedEffects. */
export function accessInstalledTrashDetail(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side">,
  server: string,
): Partial<ChronicleItem> | undefined {
  const p = event.publicPayload;
  if (!isAccessInstalledTrashPayload(p)) return undefined;
  const ripMarked = p.accessTrashRequiresRipCounter === true;
  const opened = p.runnerInstalledMultiTrashChoiceOpened === true;
  if (!opened && !hasAccessInstalledTrashResult(p)) return undefined;
  const t = context.translate!;
  const sourceId =
    cardDefinitionIdValue(p.ambushDefinitionId) ??
    cardDefinitionIdValue(p.accessEffectSourceDefinitionId);
  const source = publicCardTitle(sourceId, context.cardPresentationsById);
  if (!sourceId || !source)
    throw Error("chronicle_access_trash_source_unbound");
  const result: Partial<ChronicleItem> = {
    cardDefinitionId: sourceId,
    cardTitle: source,
    category: "run",
    visibility: "public",
    groupLabel: t("group.run", { server }),
    chips: [source],
  };
  // This access reports only the number of *other* Corp cards archived.
  // No target identity is part of the public result.
  const archived = p.selfDestructTrashedCount;
  if (archived !== undefined) {
    if (typeof archived !== "number" || !Number.isSafeInteger(archived) || archived < 0)
      throw Error("chronicle_access_archive_count_invalid");
    return {
      ...result,
      importance: "important",
      title: t("details.accessCorpCardsArchived", { source, count: archived }),
    };
  }
  if (opened) {
    const count = p.runnerInstalledMultiTrashMinimumTargets;
    if (
      typeof count !== "number" ||
      !Number.isSafeInteger(count) ||
      count < 1 ||
      count !== p.runnerInstalledMultiTrashMaximumTargets
    )
      throw Error("chronicle_access_trash_choice_count_invalid");
    return {
      ...result,
      title: [
        ...(typeof p.ambushPaidCost === "number"
          ? [t("details.accessTrashPayment", { amount: p.ambushPaidCost })]
          : []),
        t(
          ripMarked
            ? p.runnerInstalledMultiTrashChooser === "runner"
              ? "details.accessRipProgramTrashRunnerOpened"
              : "details.accessRipProgramTrashOpened"
            : p.runnerInstalledMultiTrashChooser === "runner"
              ? "details.accessTrashRunnerOpened"
              : "details.accessTrashOpened",
          { source, count },
        ),
      ].join(" "),
    };
  }
  const count = p.trashedCount;
  if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0)
    throw Error("chronicle_access_trash_count_invalid");
  const ids =
    p.trashedCardDefinitionIds !== undefined
      ? cardDefinitionIdsFromCsv(p.trashedCardDefinitionIds)
      : count === 1 && cardDefinitionIdValue(p.trashedCardDefinitionId)
        ? [cardDefinitionIdValue(p.trashedCardDefinitionId)!]
        : [];
  if (ids.length !== count)
    throw Error("chronicle_access_trash_targets_incomplete");
  const cards = ids.map((id) => {
    const title = publicCardTitle(id, context.cardPresentationsById);
    if (!title) throw Error("chronicle_access_trash_target_title_missing");
    return title;
  });
  const counters = p.advancementCounterCount;
  if (
    counters !== undefined &&
    (typeof counters !== "number" ||
      !Number.isSafeInteger(counters) ||
      counters < 0)
  )
    throw Error("chronicle_access_trash_counters_invalid");
  const counterText =
    counters === undefined
      ? ""
      : t("details.accessTrashCounters", { count: counters as number });
  if (count === 0)
    return {
      ...result,
      title: ripMarked
        ? t("details.accessRipProgramTrashNone", { source })
        : t("details.accessTrashNone", { source, counters: counterText }),
    };
  const type = p.trashedCardType;
  if (type !== "program" && type !== "hardware" && type !== "daemon")
    throw Error("chronicle_access_trash_target_type_invalid");
  return {
    ...result,
    importance: "important",
    title: t("details.accessTrashResolved", {
      source,
      counters: counterText,
      cards: cards.join(", "),
      targets: ripMarked
        ? t("details.accessRipProgramTrashTargets", { count })
        : t(`details.accessTrashTargets_${type}`, { count }),
    }),
  };
}
