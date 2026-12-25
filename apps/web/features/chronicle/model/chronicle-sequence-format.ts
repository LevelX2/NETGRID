import {
  readPublicChronicleSequence,
  type PublicGameEvent,
} from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import type { ChronicleContext, ChronicleTranslate } from "./types";

export function formatChronicleSequence(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
) {
  const raw = event.publicPayload.chronicleSequence;
  if (raw === undefined) return;
  const mode = context.sequencePresentation;
  if (mode === "replaced_step") return;
  const part = readPublicChronicleSequence(raw);
  if (!part || mode === "invalid")
    return {
      text: context.translate("details.chronicleSequenceInvalid"),
      replacesAction: false,
    };
  const { translate } = context;
  const source = publicCardTitle(part.source, context.cardPresentationsById);
  if (!source)
    return {
      text: translate("details.chronicleSequenceInvalid"),
      replacesAction: false,
    };
  const incomplete =
    mode === "incomplete" || (!mode && part.step > 0 && part.status !== "open");
  let text: string;
  if (part.family === "revealed_search_install") {
    const data = part.data;
    const revealed = data.revealed.map((id) =>
      publicCardTitle(id, context.cardPresentationsById),
    );
    if (revealed.some((title) => title === undefined))
      return {
        text: translate("details.chronicleSequenceInvalid"),
        replacesAction: false,
      };
    const target =
      data.installed &&
      publicCardTitle(data.installed.target, context.cardPresentationsById);
    if (data.installed && !target)
      return {
        text: translate("details.chronicleSequenceInvalid"),
        replacesAction: false,
      };
    text = translate(`details.chronicleSearchInstall_${data.phase}`, {
      source,
      cards: revealed.join(", "),
      ...(target && data.installed
        ? { target, installCredits: data.installed.credits }
        : {}),
    });
    const ownPayment = data.payment
      ? data.payment.poolCredits + data.payment.hostedCredits
      : undefined;
    const paid =
      incomplete || mode === "fragment"
        ? ownPayment
        : (context.sequenceOpeningCredits ?? ownPayment);
    if (typeof paid === "number" && paid > 0)
      text = translate("details.chronicleSearchInstallWithPayment", {
        text,
        credits: paid,
      });
    const count = event.publicPayload.trashedCount;
    if (data.phase === "installed" && typeof count === "number" && count > 0) {
      // The exact memory-replacement receipt remains an independent outcome.
      const ids = String(
        event.publicPayload.trashedCardDefinitionIds ?? "",
      ).split(",");
      const names = ids.map((id) =>
        publicCardTitle(Number(id), context.cardPresentationsById),
      );
      if (names.length !== count || names.some((name) => name === undefined))
        return {
          text: translate("details.chronicleSequenceInvalid"),
          replacesAction: false,
        };
      text +=
        " " +
        translate("details.muTrashed", { cards: names.join(", "), count });
    }
  } else if (part.status === "aborted" || part.status === "declined")
    text = translate(
      part.status === "aborted"
        ? "details.chronicleSequenceAborted"
        : "details.chronicleSequenceDeclined",
      { source },
    );
  else {
    const data = part.data;
    const discard = publicCardTitle(
      data.paidCard,
      context.cardPresentationsById,
    );
    if (!discard)
      return {
        text: translate("details.chronicleSequenceInvalid"),
        replacesAction: false,
      };
    switch (data.phase) {
      case "choose":
        text = translate("details.paidHqReviewChoose", {
          source,
          discard,
          price: data.printedPrice,
          count: data.count,
        });
        break;
      case "shown":
        text = translate("details.paidHqReviewShown", {
          source,
          count: data.count,
        });
        break;
      case "empty":
        text = translate("details.paidHqReviewEmpty", {
          source,
          discard,
          price: data.printedPrice,
        });
        break;
      case "done":
        text = translate("details.paidHqReviewDone", {
          source,
          discard,
          price: data.printedPrice,
          count: data.count,
        });
        break;
    }
  }
  if (incomplete)
    text += " " + translate("details.chronicleSequenceIncomplete", { source });
  return { text, replacesAction: part.replacesAction };
}
