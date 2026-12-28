import type { Side } from "@netgrid/shared";
import type {
  ChronicleTranslate,
  ChronicleItem,
  ChronicleViewer,
} from "./types";
import { semanticChronicleSubject } from "./wording";
import {
  numberValue,
  payloadBooleanValue,
  payloadNumberValue,
} from "./payload";
import { tagGainAmountFromPublicPayload } from "./damage-and-tags";

export function semanticTraceChoicePresentation(
  payload: Record<string, unknown>,
  side: ChronicleViewer,
  actor: Side | undefined,
  isAi: boolean,
  translate: ChronicleTranslate,
): { title: string; description?: string; chips: string[] } | undefined {
  if (
    (payload.traceRulesProfile === "classic_blind" ||
      payload.traceRulesProfile === "classic_blind_corp_ties") &&
    payload.traceBidsRevealed === false
  ) {
    // The blind source selection is only a redacted choice. Its amounts
    // and sources remain private until the Runner reveals both bids.
    if (
      payload.traceStep === "corp_bid" &&
      payload.choiceKind === "select_option"
    )
      return {
        title: translate("trace.corpHiddenChoice"),
        chips: [translate("trace.label")],
      };
    const subject = semanticChronicleSubject(actor, side, isAi, translate);
    return {
      title: translate(
        actor === side ? "trace.blindBidYou" : "trace.blindBidOther",
        { subject },
      ),
      chips: [translate("trace.label"), translate("trace.blindBidChip")],
    };
  }
  if (payload.traceStep === "corp_bid") {
    const corpBid = numberValue(payload.corpBid);
    if (corpBid === undefined) throw Error("chronicle_corp_bid_missing");
    if (payload.corpTracePaymentChoiceOpened === true)
      return {
        title: translate("trace.corpPending", { amount: corpBid }),
        chips: [translate("trace.label")],
      };
    const traceValue = numberValue(payload.traceValue);
    const runnerLink = numberValue(payload.runnerLink);
    const subject = semanticChronicleSubject(actor, side, isAi, translate);
    return {
      title: translate(actor === side ? "trace.bidYou" : "trace.bidOther", {
        subject,
        amount: corpBid,
      }),
      ...(traceValue !== undefined
        ? {
            description: translate(
              runnerLink !== undefined
                ? "trace.bidStatusWithLink"
                : "trace.bidStatus",
              {
                traceValue,
                ...(runnerLink !== undefined ? { runnerLink } : {}),
              },
            ),
          }
        : {}),
      chips: [
        translate("trace.label"),
        translate("trace.corpBidChip", { amount: corpBid }),
        ...(traceValue !== undefined
          ? [translate("trace.valueChip", { value: traceValue })]
          : []),
        ...(runnerLink !== undefined
          ? [translate("trace.linkChip", { value: runnerLink })]
          : []),
      ],
    };
  }

  let postBidProgress: string | undefined;
  if (payload.traceStep === "post_bid_link" &&
      (payload.postBidTraceLinkDelta !== undefined || payload.postBidTraceLinkBonus !== undefined ||
       typeof payload.traceSuccessful === "boolean")) {
    const link = numberValue(payload.runnerLink), strength = numberValue(payload.runnerStrength);
    const bonus = numberValue(payload.postBidTraceLinkBonus);
    if (link === undefined || strength === undefined || bonus === undefined)
      throw Error("chronicle_post_bid_link_progress_missing");
    postBidProgress = translate("trace.postBidProgress", { link, strength, bonus });
    if (payload.postBidTraceLinkChoiceOpened === true)
      postBidProgress += " " + translate("trace.postBidChoiceOpened");
    if (typeof payload.traceSuccessful !== "boolean")
      return { title: translate("trace.postBidUpdated"), description: postBidProgress,
        chips: [translate("trace.label")] };
  }
  if (
    (payload.traceStep !== "runner_bid" &&
      payload.traceStep !== "post_bid_link") ||
    typeof payload.traceSuccessful !== "boolean"
  )
    return undefined;
  const corpBid = numberValue(payload.corpBid) ?? 0;
  const runnerBid = numberValue(payload.runnerBid) ?? 0;
  const traceValue = numberValue(payload.traceValue);
  const runnerStrength = numberValue(payload.runnerStrength);
  const tagsAdded = tagGainAmountFromPublicPayload(payload);
  const successful = payload.traceSuccessful === true;
  const runEnded =
    payload.runnerRunEnded === true || payload.fangRunEnded === true;
  const runLockCreditCost = numberValue(payload.runnerRunLockCreditCost);
  const corpLabel =
    side === "corp" ? translate("actor.you") : translate("side.corp");
  const runnerLabel =
    side === "runner" ? translate("actor.you") : translate("side.runner");
  const outcome = translate(
    successful ? "trace.successful" : "trace.unsuccessful",
  );
  const tagOutcome =
    tagsAdded > 0
      ? translate(side === "runner" ? "trace.tagsYou" : "trace.tagsRunner", {
          amount: tagsAdded,
        })
      : undefined;
  const bidDescription = translate("trace.payments", {
    corp: corpLabel,
    corpBid,
    runner: runnerLabel,
    runnerBid,
  });
  return {
    title: translate(tagOutcome ? "trace.resolvedWithTags" : "trace.resolved", {
      traceValue: traceValue ?? translate("trace.strengthUnknown"),
      runnerStrength: runnerStrength ?? translate("trace.strengthUnknown"),
      outcome,
      ...(tagOutcome ? { tagOutcome } : {}),
    }),
    ...(traceValue !== undefined && runnerStrength !== undefined
      ? {
          description: `${bidDescription} ${translate("trace.resolvedStatus", {
            traceValue,
            runnerStrength,
          })}${postBidProgress ? " " + postBidProgress : ""}`,
        }
      : { description: postBidProgress ? bidDescription + " " + postBidProgress : bidDescription }),
    chips: [
      translate("trace.label"),
      translate("trace.corpBidChip", { amount: corpBid }),
      translate("trace.runnerBidChip", { amount: runnerBid }),
      ...(traceValue !== undefined && runnerStrength !== undefined
        ? [
            translate("trace.resultChip", {
              traceValue,
              runnerStrength,
            }),
          ]
        : []),
      outcome,
      ...(tagsAdded > 0
        ? [translate("effect.tagsAddedChip", { amount: tagsAdded })]
        : []),
      ...(runEnded ? [translate("trace.runEndedChip")] : []),
      ...(runEnded && runLockCreditCost !== undefined
        ? [translate("trace.runLockChip", { amount: runLockCreditCost })]
        : []),
    ],
  };
}

export function semanticSocialEngineeringChoicePresentation(
  payload: Record<string, unknown>,
  subject: string,
  server: string,
  translate: ChronicleTranslate,
  grouped: boolean,
  targetMissed: boolean,
): Pick<
  ChronicleItem,
  "title" | "description" | "chips" | "category" | "visibility"
> {
  const card = "Social Engineering";
  const base = {
    chips: [card],
    category: "card" as const,
    visibility: "public" as const,
  };
  if (payloadBooleanValue(payload, "autoPassChosenIce") === true) {
    const position = payloadNumberValue(payload, "chosenIcePosition");
    if (position !== undefined && Number.isInteger(position) && position >= 0) {
      const key = targetMissed
        ? grouped ? "socialEngineering.groupedIceChosen" : "socialEngineering.iceChosen"
        : grouped ? "socialEngineering.groupedTargetChosen" : "socialEngineering.targetChosen";
      return {
        ...base,
        category: "run",
        title: translate(key, { subject, server, number: position + 1 }),
        ...(!targetMissed ? { description: translate("socialEngineering.rezOpportunity") } : {}),
      };
    }
    return { ...base, title: translate("socialEngineering.resultMissing") };
  }
  const correct = payloadBooleanValue(
    payload,
    "secretSpendGuessRunGuessCorrect",
  );
  if (correct !== undefined) {
    const hidden = payloadNumberValue(payload, "secretHiddenAmountRevealed");
    const guess = payloadNumberValue(payload, "secretGuessAmount");
    if (hidden === undefined || guess === undefined) {
      return { ...base, title: translate("socialEngineering.resultMissing") };
    }
    const outcome = translate(
      correct ? "socialEngineering.correct" : "socialEngineering.incorrect",
    );
    return {
      ...base,
      title: translate("socialEngineering.result", { hidden, guess, outcome }),
      description: correct
        ? translate("socialEngineering.creditsLost", { amount: hidden })
        : translate(
            payloadBooleanValue(payload, "secretSpendGuessRunNoIceTarget") ===
              true
              ? "socialEngineering.noIceTarget"
              : "socialEngineering.chooseTarget",
          ),
      chips: [card, outcome],
    };
  }
  return {
    ...base,
    visibility: "redacted",
    title: translate("socialEngineering.hiddenChoice", { subject }),
    description: translate("socialEngineering.hiddenUntilGuess"),
  };
}
