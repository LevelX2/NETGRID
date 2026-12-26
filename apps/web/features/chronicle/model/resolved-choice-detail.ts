import { INVESTMENT_FIRM_ID } from "./card-ids";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { cardDefinitionIdsFromCsv } from "../../cards/card-definition-id";
import type { ChronicleDetail } from "./detail-types";
import type { EventDetailContext } from "./event-detail-context";

export function resolvedChoiceDetail({
  event,
  p,
  context,
  subject,
  t,
}: EventDetailContext): ChronicleDetail | undefined {
  const summary = event.choiceSummary;
  if (
    !summary ||
    summary.kind === "privateLook" ||
    summary.kind === "overload" ||
    summary.kind === "inspection" ||
    summary.kind === "normalAdvance"
  )
    return;
  const title = (id: unknown) => {
    const name =
      typeof id === "number"
        ? publicCardTitle(id, context.cardPresentationsById)
        : undefined;
    if (!name) throw Error("chronicle_choice_card_unbound");
    return name;
  };
  const sourceId =
    summary.kind === "search"
      ? summary.source
      : summary.kind === "tags"
        ? p.tagRemovalSourceDefinitionId
        : p.sourceDefinitionId;
  if (typeof sourceId !== "number")
    throw Error("chronicle_choice_source_missing");
  const source = title(sourceId);
  const parts: string[] = [];
  let reportedInstallCost: number | undefined;
  if (summary.kind === "search") {
    if (summary.zone === "heap") {
      parts.push(t("details.heapReturned", { target: title(summary.target) }));
    } else if (summary.target !== undefined) {
      parts.push(
        t("details.searchRevealed", {
          target: summary.targets
            ? summary.targets.map(title).join(", ")
            : title(summary.target),
        }),
      );
    } else {
      parts.push(t("details.searchPrivate", { count: summary.count }));
    }
    if (summary.shuffled) parts.push(t("details.searchShuffled"));
    if (p.drawInstallFromSearch) {
      const count = p.trashedCount;
      if (typeof count === "number" && count > 0) {
        const targets = cardDefinitionIdsFromCsv(p.trashedCardDefinitionIds);
        if (targets.length !== count)
          throw Error("chronicle_draw_install_memory_result_missing");
        parts.push(
          t("details.muTrashed", {
            cards: targets.map(title).join(", "),
            count,
          }),
        );
      }
      switch (p.drawInstallStatus) {
        case "installed":
          if (typeof p.drawInstallCredits !== "number")
            throw Error("chronicle_search_install_price_missing");
          reportedInstallCost = p.drawInstallCredits;
          parts.push(
            (summary.targets
              ? title(p.drawInstallTargetDefinitionId) + " "
              : "") +
              t("details.searchInstalled", { credits: p.drawInstallCredits }),
          );
          break;
        case "offered":
          parts.push(t("details.searchOffered"));
          break;
        case "declined":
          parts.push(t("details.searchKept"));
          break;
        case "unavailable":
          parts.push(t("details.searchUnavailable"));
          break;
        case "installing":
          parts.push(t("details.searchInstalling"));
          break;
        default:
          throw Error("chronicle_search_install_status_missing");
      }
    }
  } else if (summary.kind === "recovery") {
    const cost = p.accessRecoveryCreditsPaid;
    if (typeof cost !== "number")
      throw Error("chronicle_access_recovery_result_unbound");
    return {
      title: t(
        p.accessRecoveryUsed
          ? "details.recoveredAfterTrash"
          : "details.passedAfterTrash",
        {
          source,
          target: title(p.accessRecoveryTargetDefinitionId),
          trashCost: summary.trashCost,
          cost,
        },
      ),
      category: "run",
      visibility: "public",
      cardDefinitionId: sourceId,
      cardTitle: source,
      chips: [source],
    };
  } else {
    parts.push(t("details.compactDraw", { amount: summary.drawn }));
    if (summary.kind === "discard") {
      parts.push(
        t(
          p.actor === "corp" ? "details.discardedHq" : "details.discardedGrip",
          { count: summary.count },
        ),
      );
      if (summary.gain > 0)
        parts.push(t("details.compactGain", { amount: summary.gain }));
      if (p.creditGainReplacement?.opened && !event.settledCreditGain)
        parts.push(
          t("details.discardAllocation", {
            target: title(INVESTMENT_FIRM_ID),
            amount: p.creditGainReplacement.opened.requestedCredits,
          }),
        );
    } else {
      if (
        typeof p.removedTags !== "number" ||
        typeof p.runnerTagsAfter !== "number"
      )
        throw Error("chronicle_on_play_tag_result_missing");
      parts.push(
        t("details.removalResult", {
          amount: p.removedTags,
          remaining: p.runnerTagsAfter,
        }),
      );
    }
  }
  const outcomes = parts.join(" · ");
  const heading =
    summary.kind === "tags" || (summary.kind === "search" && summary.played)
      ? t("details.choicePlayed", {
          subject,
          source,
          outcomes,
          cost: summary.playCost ?? 0,
        })
      : summary.kind === "search" && summary.trashed
        ? t("details.choiceTrashed", { subject, source, outcomes })
        : t("details.abilityWithOutcomes", { subject, source, outcomes });
  return {
    title: heading,
    ...(reportedInstallCost !== undefined ? { reportedInstallCost } : {}),
    category: "card",
    visibility: "public",
    cardDefinitionId: sourceId,
    cardTitle: source,
    chips: [source],
  };
}
