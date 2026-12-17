import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleContext, ChronicleTranslate } from "./types";

export function aubreyRunPairChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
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
  const lines: string[] = [];
  if (
    p.runnerEndRunPairReceipt === "paid" &&
    typeof p.runnerEndRunPairPrice === "number"
  )
    lines.push(
      t("details.aubreyPaid", { source, price: p.runnerEndRunPairPrice }),
    );
  const ordinal = p.runnerEndRunPairOrdinal;
  if (
    p.runnerEndRunPairStarted === true &&
    typeof ordinal === "number" &&
    typeof p.runnerEndRunPairLaunchServerId === "string"
  )
    lines.push(
      t("details.aubreyRunStarted", {
        source,
        ordinal,
        server: chronicleServerLabel(p.runnerEndRunPairLaunchServerId, t),
      }),
    );
  if (
    p.runnerEndRunPairReceipt === "result" &&
    typeof ordinal === "number" &&
    typeof p.runnerEndRunPairRunSuccessful === "boolean" &&
    typeof p.runnerEndRunPairResultServerId === "string"
  )
    lines.push(
      t(
        p.runnerEndRunPairRunSuccessful
          ? "details.aubreySucceeded"
          : "details.aubreyFailed",
        {
          source,
          ordinal,
          server: chronicleServerLabel(p.runnerEndRunPairResultServerId, t),
        },
      ),
    );
  const debt = p.runnerEndRunPairDebtAdded;
  const successes = p.runnerEndRunPairSuccessfulRuns;
  if (
    p.runnerEndRunPairCompleted === true &&
    typeof debt === "number" &&
    typeof successes === "number"
  )
    lines.push(
      t(
        p.runnerEndRunPairBlocked === true
          ? "details.aubreyPairBlocked"
          : "details.aubreyPairDebt",
        { source, debt, successes },
      ),
    );
  if (!lines.length) throw Error("aubrey_chronicle_receipt_invalid");
  return lines.join(" ");
}
