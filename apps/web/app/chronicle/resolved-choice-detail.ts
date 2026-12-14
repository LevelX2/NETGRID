import type { PublicEventPayload } from "@netgrid/shared";
import { publicCardTitle } from "../public-card-presentation";
import { cardDefinitionIdsFromCsv } from "../card-definition-id";
import type { ChronicleDetail } from "../chronicle-detail-presentation";
import type { ChronicleContext } from "./types";
import type { ChoiceEvent } from "./resolved-choices";

export function resolvedChoiceDetail(
  summary: NonNullable<ChoiceEvent["choiceSummary"]>,
  p: PublicEventPayload,
  context: Omit<ChronicleContext, "side">,
  subject: string,
): ChronicleDetail | undefined {
  if (summary.kind === "overload" || summary.kind === "inspection") return;
  const t = context.translate!;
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
  if (summary.kind === "search") {
    if (summary.zone === "heap") {
      parts.push(t("details.heapReturned", { target: title(summary.target) }));
    } else if (summary.target !== undefined) {
      parts.push(
        t("details.searchRevealed", { target: title(summary.target) }),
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
          parts.push(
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
      if (p.creditGainReplacement?.opened)
        parts.push(
          t("details.discardAllocation", {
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
    category: "card",
    visibility: "public",
    cardDefinitionId: sourceId,
    cardTitle: source,
    chips: [source],
  };
}
