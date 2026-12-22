import { validPostPassCounterPreparation } from "../actions/post-pass-counter-preparation";
import { type AiPlayerView, type PlayerView } from "@netgrid/shared";
import { validCorpInstalledDrawQuote } from "../actions/corp-installed-draw-quote";
import { validCorpScoreCreditGainQuote } from "../actions/corp-score-credit-gain";
import { isNonNegativeSafeInteger } from "./values";
import { sanitizeVisibleCardWithOptions } from "./visible-card";

export function validateTurnForecasts(view: AiPlayerView) {
  if (
    view.runnerNextTurnBasicClicks !== undefined &&
    !isNonNegativeSafeInteger(view.runnerNextTurnBasicClicks)
  )
    throw new Error("Invalid Engine Runner next-turn base click forecast.");
  if (
    view.runnerNextTurnCreditClicks !== undefined &&
    (!Number.isSafeInteger(view.runnerNextTurnCreditClicks) ||
      view.runnerNextTurnCreditClicks < 0)
  )
    throw new Error("Invalid Engine Runner next-turn credit-click forecast.");
  const mandatoryDraw = view.corpMandatoryBaseDrawQuote;
  const mandatoryGrossDraw = view.corpMandatoryGrossDrawCount;
  const installedDraws = view.corpInstalledDrawQuotes;
  const scoreGains = view.corpScoreCreditGainQuotes;
  const postPassPreparations = view.runnerPostPassCounterPreparations;
  if (
    postPassPreparations !== undefined &&
    (view.side !== "runner" ||
      !Array.isArray(postPassPreparations) ||
      new Set(postPassPreparations.map((q) => q?.sourceCardInstanceId)).size !==
        postPassPreparations.length ||
      postPassPreparations.some(
        (q) =>
          !validPostPassCounterPreparation(q, view.stateVersion) ||
          !view.own.gripOrHq.some(
            (c) =>
              c.known &&
              c.owner === "runner" &&
              c.controller === "runner" &&
              c.instanceId === q.sourceCardInstanceId &&
              c.definitionId === q.sourceDefinitionId,
          ) ||
          q.targets.some(
            (target) =>
              !view.servers.some(
                (server) =>
                  server.id === target.serverId &&
                  server.ice.some(
                    (ice) =>
                      ice.instanceId === target.targetIceId &&
                      ice.known &&
                      ice.rezzed &&
                      ice.definitionId === target.after.definitionId,
                  ),
              ),
          ),
      ))
  )
    throw new Error("Invalid Engine post-pass counter preparation quote.");
  if (scoreGains !== undefined) {
    const sources = [
      ...view.own.gripOrHq,
      ...view.servers.flatMap((s) => s.root),
    ];
    if (
      view.side !== "corp" ||
      !Array.isArray(scoreGains) ||
      new Set(scoreGains.map((q) => q?.sourceCardInstanceId)).size !==
        scoreGains.length ||
      scoreGains.some(
        (q) =>
          !validCorpScoreCreditGainQuote(q, view.stateVersion) ||
          !sources.some(
            (c) =>
              c.known &&
              c.type === "agenda" &&
              c.owner === "corp" &&
              c.controller === "corp" &&
              c.instanceId === q.sourceCardInstanceId &&
              c.definitionId === q.sourceDefinitionId,
          ),
      )
    )
      throw new Error("Invalid Engine Corp score credit gain quote.");
  }
  if (
    installedDraws !== undefined &&
    (view.side !== "corp" ||
      !Array.isArray(installedDraws) ||
      installedDraws.some(
        (q) => !q || !validCorpInstalledDrawQuote(q, view.stateVersion),
      ))
  )
    throw new Error("Invalid Engine Corp installed draw horizon quote.");
  if (
    mandatoryDraw !== undefined &&
    (view.side !== "corp" ||
      !isNonNegativeSafeInteger(mandatoryDraw.virusDrawCount) ||
      !isNonNegativeSafeInteger(mandatoryDraw.baseCount) ||
      mandatoryDraw.baseCount <= mandatoryDraw.virusDrawCount)
  ) {
    throw new Error("Invalid Engine Corp mandatory base draw quote.");
  }
  if (
    mandatoryGrossDraw !== undefined &&
    (view.side !== "corp" ||
      !mandatoryDraw ||
      !isNonNegativeSafeInteger(mandatoryGrossDraw) ||
      mandatoryGrossDraw < mandatoryDraw.baseCount)
  ) {
    throw new Error("Invalid Engine Corp mandatory gross draw count.");
  }
  return {
    mandatoryDraw,
    mandatoryGrossDraw,
    installedDraws,
    scoreGains,
    postPassPreparations,
  };
}

export function projectTurnForecasts(
  view: AiPlayerView,
  {
    mandatoryDraw,
    mandatoryGrossDraw,
    installedDraws,
    scoreGains,
    postPassPreparations,
  }: ReturnType<typeof validateTurnForecasts>,
): Pick<
  PlayerView,
  | "runnerPostPassCounterPreparations"
  | "corpScoreCreditGainQuotes"
  | "corpInstalledDrawQuotes"
  | "corpMandatoryBaseDrawQuote"
  | "corpMandatoryGrossDrawCount"
  | "runnerNextTurnBasicClicks"
  | "runnerNextTurnCreditClicks"
  | "runnerNextRunBadPublicityCredits"
> {
  return {
    ...(postPassPreparations
      ? {
          runnerPostPassCounterPreparations: postPassPreparations.map((q) => ({
            sourceCardInstanceId: q.sourceCardInstanceId,
            sourceDefinitionId: q.sourceDefinitionId,
            capabilityKey: q.capabilityKey,
            capabilityId: q.capabilityId,
            stateVersion: q.stateVersion,
            condition: q.condition,
            price: q.price,
            amount: q.amount,
            counterType: q.counterType,
            targets: q.targets.map((t) => ({
              serverId: t.serverId,
              targetIceId: t.targetIceId,
              after: sanitizeVisibleCardWithOptions(t.after, {
                allowEncounteredIceRunQuote: true,
              }),
            })),
          })),
        }
      : {}),
    ...(scoreGains
      ? {
          corpScoreCreditGainQuotes: scoreGains.map((q) => ({
            sourceCardInstanceId: q.sourceCardInstanceId,
            sourceDefinitionId: q.sourceDefinitionId,
            stateVersion: q.stateVersion,
            assumption: q.assumption,
            ...(q.complete
              ? { complete: true as const, amount: q.amount }
              : { complete: false as const, reason: q.reason }),
          })),
        }
      : {}),
    ...(installedDraws
      ? {
          corpInstalledDrawQuotes: installedDraws.map((q) => ({
            sourceCardInstanceId: q.sourceCardInstanceId,
            sourceDefinitionId: q.sourceDefinitionId,
            capabilityKey: q.capabilityKey,
            stateVersion: q.stateVersion,
            assumption: q.assumption,
            baseDrawCount: q.baseDrawCount,
            grossDrawCount: q.grossDrawCount,
            rdCardsReturnedAfterDrawCount: q.rdCardsReturnedAfterDrawCount,
            netRdConsumption: q.netRdConsumption,
            nextMandatoryBaseDrawCount: q.nextMandatoryBaseDrawCount,
            nextMandatoryGrossDrawCount: q.nextMandatoryGrossDrawCount,
            requiredRdCount: q.requiredRdCount,
          })),
        }
      : {}),
    ...(mandatoryDraw
      ? {
          corpMandatoryBaseDrawQuote: {
            baseCount: mandatoryDraw.baseCount,
            virusDrawCount: mandatoryDraw.virusDrawCount,
          },
        }
      : {}),
    ...(mandatoryGrossDraw === undefined
      ? {}
      : { corpMandatoryGrossDrawCount: mandatoryGrossDraw }),
    ...(view.runnerNextTurnBasicClicks !== undefined
      ? { runnerNextTurnBasicClicks: view.runnerNextTurnBasicClicks }
      : {}),
    ...(view.runnerNextTurnCreditClicks !== undefined
      ? { runnerNextTurnCreditClicks: view.runnerNextTurnCreditClicks }
      : {}),
    ...(view.runnerNextRunBadPublicityCredits !== undefined
      ? {
          runnerNextRunBadPublicityCredits:
            view.runnerNextRunBadPublicityCredits,
        }
      : {}),
  };
}
