import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleContext, ChronicleTranslate } from "./types";

export function aubreyRunPairChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
  hasChoiceTitle: boolean,
) {
  const p = event.publicPayload;
  if (
    p.runnerEndRunPairReceipt === undefined &&
    p.runnerEndRunPairCompleted !== true
  )
    return;
  const source = publicCardTitle(
    cardDefinitionIdValue(p.runnerEndRunPairSourceDefinitionId),
    context.cardPresentationsById,
  );
  if (!source) throw Error("aubrey_chronicle_source_missing");
  const t = context.translate;
  let title: string | undefined;
  const outcomes: string[] = [];
  if (p.runnerEndRunPairReceipt === "paid") {
    const price = p.runnerEndRunPairPrice;
    if (typeof price !== "number") throw Error("aubrey_chronicle_price_missing");
    title = t("details.aubreyPaid", { source, price });
  }
  const ordinal = p.runnerEndRunPairOrdinal;
  const launch = p.runnerEndRunPairLaunchServerId;
  if (p.runnerEndRunPairStarted === true) {
    if ((ordinal !== 1 && ordinal !== 2) || typeof launch !== "string" ||
        p.runnerEndRunPairRunId !== event.stateVersionAfter || !p.serverId)
      throw Error("aubrey_chronicle_start_unbound");
    const key = launch !== p.serverId ? "aubreyRunDeclared" :
      launch === context.runGroupServerId ? "groupedAubreyRunStarted" : "aubreyRunStarted";
    title = t("details." + key, { source, ordinal, server: chronicleServerLabel(launch, t) });
  }
  if (p.runnerEndRunPairReceipt === "result") {
    const server = p.runnerEndRunPairResultServerId;
    const success = p.runnerEndRunPairRunSuccessful;
    if ((ordinal !== 1 && ordinal !== 2) || typeof success !== "boolean" ||
        typeof server !== "string")
      throw Error("aubrey_chronicle_result_unbound");
    // A start may finish before a second action. Keep its outcome after the
    // die and payments, without repeating the source, ordinal or target.
    if (p.runnerEndRunPairStarted && server === p.serverId) {
      outcomes.push(t(success ? "details.activatedRunCompleted" : "details.runFailed"));
    } else {
      const action = p.actionType ?? event.type;
      const access = action === "steal_agenda" || action === "trash_accessed_card";
      const namesFort =
        (server === p.serverId && (action === "jack_out" || (access && context.accessContext != null))) ||
        (hasChoiceTitle && p.startOfRunRedirectDecision === "pass" && server === p.originalServerId) ||
        (hasChoiceTitle && p.startOfRunRedirectDecision === "apply" && server === p.selectedServerId);
      const grouped = server === context.runGroupServerId || namesFort;
      const key = success
        ? grouped ? "groupedAubreySucceeded" : "aubreySucceeded"
        : grouped ? "groupedAubreyFailed" : "aubreyFailed";
      const result = t("details." + key, { source, ordinal, server: chronicleServerLabel(server, t) });
      if (action === "jack_out" || access || hasChoiceTitle)
        outcomes.push(result);
      else title = result;
    }
  }
  if (p.runnerEndRunPairCompleted === true) {
    const debt = p.runnerEndRunPairDebtAdded;
    const successes = p.runnerEndRunPairSuccessfulRuns;
    if (typeof debt !== "number" || typeof successes !== "number")
      throw Error("aubrey_chronicle_debt_missing");
    const summary = t(
      p.runnerEndRunPairBlocked === true ? "details.aubreyPairBlocked" : "details.aubreyPairDebt",
      { source, debt, successes },
    );
    if (title || outcomes.length) outcomes.push(summary);
    else title = summary;
  }
  if (!title && !outcomes.length) throw Error("aubrey_chronicle_receipt_invalid");
  return { title, outcomes };
}
