import type { VisibleRunnerTraceSupportQuote } from "@netgrid/shared";

/** Shared transport validator for live and post-payment trace facts. */
export function sanitizeRunnerTraceSupportQuote(
  value: VisibleRunnerTraceSupportQuote,
): VisibleRunnerTraceSupportQuote {
  const fail = (): never => {
    throw Error("invalid_runner_trace_support_quote");
  };
  const integer = (n: unknown): n is number =>
    typeof n === "number" && Number.isSafeInteger(n);
  const nonnegative = (n: unknown): n is number => integer(n) && n >= 0;
  const keys = (o: object, allowed: string[]) =>
    Object.keys(o).every((k) => allowed.includes(k));
  const source = (o: {
    sourceCardInstanceId: string;
    sourceDefinitionId: number;
  }) =>
    typeof o.sourceCardInstanceId === "string" &&
    o.sourceCardInstanceId.length > 0 &&
    nonnegative(o.sourceDefinitionId) &&
    o.sourceDefinitionId > 0;
  const reward = (o: { rewardCreditsOnAvoidTrace?: number }) =>
    o.rewardCreditsOnAvoidTrace === undefined ||
    nonnegative(o.rewardCreditsOnAvoidTrace);
  const q = value;
  if (
    !q ||
    !keys(q, [
      "traceCreditPool",
      "traceCreditSources",
      "baseLinkOptions",
      "postBidLinkOptions",
      "traceSuccessCancelOptions",
    ]) ||
    !nonnegative(q.traceCreditPool) ||
    ![
      q.traceCreditSources,
      q.baseLinkOptions,
      q.postBidLinkOptions,
      q.traceSuccessCancelOptions,
    ].every(Array.isArray)
  )
    return fail();
  const traceCreditSources = q.traceCreditSources.map((o) => {
    if (
      !o ||
      !source(o) ||
      !nonnegative(o.amount) ||
      typeof o.isStealth !== "boolean" ||
      !keys(o, [
        "sourceCardInstanceId",
        "sourceDefinitionId",
        "amount",
        "isStealth",
      ])
    )
      return fail();
    return { ...o };
  });
  if (
    traceCreditSources.reduce((n, o) => n + o.amount, 0) !== q.traceCreditPool
  )
    return fail();
  const baseLinkOptions = q.baseLinkOptions.map((o) => {
    if (
      !o ||
      !integer(o.baseLink) ||
      !nonnegative(o.activationCost) ||
      typeof o.safeForAccess !== "boolean" ||
      !reward(o) ||
      (o.sourceDefinitionId !== undefined &&
        (!nonnegative(o.sourceDefinitionId) || o.sourceDefinitionId <= 0)) ||
      (o.sourceTitle !== undefined && typeof o.sourceTitle !== "string") ||
      (o.sideEffect !== undefined &&
        o.sideEffect !== "ends_run_after_encounter") ||
      !keys(o, [
        "baseLink",
        "activationCost",
        "safeForAccess",
        "rewardCreditsOnAvoidTrace",
        "sourceDefinitionId",
        "sourceTitle",
        "sideEffect",
      ])
    )
      return fail();
    return { ...o };
  });
  const traceSuccessCancelOptions = q.traceSuccessCancelOptions.map((o) => {
    if (
      !o ||
      !source(o) ||
      typeof o.sourceTitle !== "string" ||
      !nonnegative(o.activationCost) ||
      typeof o.tapSource !== "boolean" ||
      typeof o.trashSource !== "boolean" ||
      !keys(o, [
        "sourceCardInstanceId",
        "sourceDefinitionId",
        "sourceTitle",
        "activationCost",
        "tapSource",
        "trashSource",
      ])
    )
      return fail();
    return { ...o };
  });
  const postBidLinkOptions = q.postBidLinkOptions.map((o) => {
    if (
      !o ||
      !source(o) ||
      typeof o.sourceTitle !== "string" ||
      !nonnegative(o.activationCost) ||
      !integer(o.linkDelta) ||
      typeof o.tapSource !== "boolean" ||
      typeof o.trashSource !== "boolean" ||
      typeof o.safeForAccess !== "boolean" ||
      !reward(o) ||
      !o.useLimit ||
      !["once_per_trace", "repeatable_while_legal"].includes(o.useLimit.kind) ||
      !keys(o.useLimit, ["kind"]) ||
      !keys(o, [
        "sourceCardInstanceId",
        "sourceDefinitionId",
        "sourceTitle",
        "activationCost",
        "linkDelta",
        "tapSource",
        "trashSource",
        "safeForAccess",
        "rewardCreditsOnAvoidTrace",
        "useLimit",
      ])
    )
      return fail();
    return { ...o, useLimit: { ...o.useLimit } };
  });
  return {
    traceCreditPool: q.traceCreditPool,
    traceCreditSources,
    baseLinkOptions,
    postBidLinkOptions,
    traceSuccessCancelOptions,
  };
}
