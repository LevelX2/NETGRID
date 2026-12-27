import type {
  PublicGameEvent,
  PublicResolvedGameEffect,
} from "@netgrid/shared";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import { germanChronicleTranslate } from "./german-chronicle";
import { computerSourceForActor, semanticChronicleSubject } from "./wording";
import type {
  ChronicleItem,
  ChronicleTranslate,
  ChronicleViewer,
} from "./types";

/** The Runner is affected by the ICE. Only the Corp's choice can spend
 * credits. An automatic redirect is not a payment or a decision. */
export function deflectionItem(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  viewer: ChronicleViewer,
  catalog?: PublicCardPresentationsById,
  t: ChronicleTranslate = germanChronicleTranslate,
  groupServerId?: string | null,
): ChronicleItem {
  const p = event.publicPayload;
  const source =
    publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
  if (
    effect.visibility !== "public" ||
    !source ||
    effect.subroutineIndex === undefined ||
    p.classicDeflector !== true ||
    (p.sourceDefinitionId !== undefined &&
      p.sourceDefinitionId !== effect.sourceDefinitionId)
  )
    throw Error("chronicle_deflection_source_unbound");
  const number = effect.subroutineIndex + 1;
  const choice = (p.actionType ?? event.type) === "resolve_choice";
  const opening = p.deflectorChoiceOpened === true;
  const target = p.deflectedRun === true ? p.selectedServerId : p.serverId;
  const grouped = groupServerId != null && target === groupServerId;
  const server =
    typeof target === "string" ? chronicleServerLabel(target, t) : undefined;
  const base: Omit<ChronicleItem, "title"> = {
    id: `${event.eventId}:effect:${effect.effectId}`,
    category: "run",
    importance: "important",
    visibility: "public",
    cardTitle: source,
    cardDetailLines: [],
    ...(effect.sourceDefinitionId !== undefined
      ? { cardDefinitionId: effect.sourceDefinitionId }
      : {}),
    groupLabel: server ? t("group.run", { server }) : t("category.run"),
    chips: [t("effect.automatic")],
  };
  // Compact entries hide descriptions. Only a visible group can supply the fort.
  const atCurrentFort = (title: string) =>
    server && !grouped ? `${base.groupLabel} · ${title}` : title;
  if (opening || p.deflectorBlocked === "insufficientCredits") {
    const paid = p.deflectorCost;
    if (paid === undefined || !Number.isSafeInteger(paid) || paid < 0)
      throw Error("chronicle_deflection_cost_unbound");
    return {
      ...base,
      title: atCurrentFort(
        t(
          !opening
            ? "details.redirectInsufficient"
            : paid === 0
              ? "details.redirectFreeChoice"
              : "details.redirectChoice",
          { source, number, paid },
        ),
      ),
      ...(opening ? { actor: "corp", chips: [t("side.corp")] } : {}),
    };
  }
  if (p.deflectorBlocked === "noTarget") {
    return {
      ...base,
      title: atCurrentFort(
        t(
          p.deflectorAutoBroken === true
            ? "details.redirectAutoBroken"
            : "details.redirectNoTarget",
          { source, number },
        ),
      ),
    };
  }
  const paid = effect.paidCredits ?? p.paidCredits;
  if (
    typeof p.deflectedRun !== "boolean" ||
    (choice && p.actor !== "corp") ||
    typeof paid !== "number" ||
    !Number.isSafeInteger(paid) ||
    paid < 0 ||
    (paid > 0 && (!choice || !p.deflectedRun)) ||
    (effect.paidCredits !== undefined &&
      p.paidCredits !== undefined &&
      effect.paidCredits !== p.paidCredits)
  )
    throw Error("chronicle_deflection_decision_unbound");
  const subject = semanticChronicleSubject(
    "corp",
    viewer,
    computerSourceForActor(p, "corp"),
    t,
  );
  if (choice) {
    base.actor = "corp";
    base.chips = [t("side.corp")];
  }
  if (!p.deflectedRun) {
    if (!choice) throw Error("chronicle_deflection_outcome_unbound");
    return {
      ...base,
      title: atCurrentFort(
        t("details.redirectRefused", { source, number, subject }),
      ),
    };
  }
  if (!server || typeof p.redirectedToRezzedIce !== "boolean")
    throw Error("chronicle_deflection_target_unbound");
  const key = choice
    ? grouped
      ? "details.groupedRedirectDecision"
      : "details.redirectDecision"
    : grouped
      ? "details.groupedAutoRedirect"
      : "details.redirected";
  return {
    ...base,
    title: t(key, { source, number, server, subject, paid }),
    description: t(
      p.redirectedToRezzedIce
        ? "details.redirectRezzed"
        : "details.redirectPassed",
    ),
  };
}
