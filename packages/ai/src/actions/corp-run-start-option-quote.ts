import {
  isBoundChoiceSource,
  type CorpRunStartOptionQuote,
  type VisibleCard,
  type VisibleChoiceOption,
  type VisibleChoiceRequest,
} from "@netgrid/shared";
import { sanitizeCorpBoardRunProjection } from "./corp-board-run-projection";
import {
  currentRunStartIceMoveTarget,
  runStartIceMoveKind,
  runStartIceSwapKind,
} from "./run-start-ice-move-facts";

type UnionKeys<T> = T extends unknown ? keyof T : never;
const quoteFields: Record<UnionKeys<CorpRunStartOptionQuote>, true> = {
  schemaVersion: true,
  scope: true,
  actionId: true,
  choiceId: true,
  optionId: true,
  stateVersion: true,
  runId: true,
  sourceCardInstanceId: true,
  sourceDefinitionId: true,
  targetServerId: true,
  targetCardIds: true,
  strengthBonus: true,
  movement: true,
  corpCreditsAfter: true,
  complete: true,
  reason: true,
  before: true,
  after: true,
};
export function sanitizeCorpRunStartOptionQuote(
  option: VisibleChoiceOption,
  choice: VisibleChoiceRequest,
  side: string,
  stateVersion: number,
  card: (c: VisibleCard) => VisibleCard,
): CorpRunStartOptionQuote | undefined {
  const q = option.corpRunStartOptionQuote,
    m = option.metadata;
  const moving =
    m?.optionKind === runStartIceMoveKind ||
    m?.optionKind === runStartIceSwapKind;
  const required =
    side === "corp" &&
    (moving || m?.optionKind === "boost_other_fort_ice_at_run_start");
  const fail = (): never => {
    throw Error("corp_run_start_option_quote_unbound");
  };
  if (!q) {
    if (required) return fail();
    return;
  }
  const integer = (n: unknown): n is number =>
    typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  if (
    !required ||
    side !== "corp" ||
    choice.side !== "corp" ||
    q.schemaVersion !== 1 ||
    q.scope !== "after_run_start_option_before_responses" ||
    q.choiceId !== choice.choiceId ||
    q.optionId !== option.id ||
    q.stateVersion !== stateVersion ||
    choice.stateVersion !== stateVersion ||
    !integer(q.runId) ||
    typeof q.actionId !== "string" ||
    !q.actionId ||
    typeof q.sourceCardInstanceId !== "string" ||
    !q.sourceCardInstanceId ||
    !integer(q.sourceDefinitionId) ||
    q.sourceDefinitionId <= 0 ||
    !isBoundChoiceSource(choice.source, "corp.start_of_run_redirect", {
      runId: q.runId,
      serverId: q.targetServerId,
    }) ||
    q.sourceCardInstanceId !== m?.sourceCardInstanceId ||
    q.targetServerId !== m?.targetServerId
  )
    return fail();
  const common = {
    schemaVersion: 1 as const,
    scope: q.scope,
    actionId: q.actionId,
    choiceId: q.choiceId,
    optionId: q.optionId,
    stateVersion: q.stateVersion,
    runId: q.runId,
    sourceCardInstanceId: q.sourceCardInstanceId,
    sourceDefinitionId: q.sourceDefinitionId,
    targetServerId: q.targetServerId,
  };
  type Frame = typeof common &
    Pick<
      CorpRunStartOptionQuote,
      "movement" | "corpCreditsAfter" | "targetCardIds" | "strengthBonus"
    >;
  let frame: Frame;
  if (moving) {
    if (
      !q.movement ||
      !integer(q.corpCreditsAfter) ||
      q.movement.sourceCardInstanceId !== q.sourceCardInstanceId ||
      q.movement.sourceDefinitionId !== q.sourceDefinitionId
    )
      return fail();
    const v = q.movement;
    if (
      v.iceInstanceId !== m?.targetCardInstanceId ||
      v.iceDefinitionId !== m?.targetDefinitionId ||
      v.sourceServerId !== m?.sourceServerId ||
      v.sourceIcePosition !== m?.sourceIcePosition ||
      v.targetServerId !== m?.targetServerId ||
      v.targetIcePosition !== m?.targetIcePosition ||
      v.creditCost !== m?.creditCost ||
      v.exchangedIceInstanceId !== m?.exchangedCardInstanceId ||
      v.exchangedIceDefinitionId !== m?.exchangedDefinitionId ||
      v.sourceRootPosition !== m?.sourceRootPosition
    )
      return fail();
    const keys = [
      "sourceCardInstanceId",
      "sourceDefinitionId",
      "iceInstanceId",
      "iceDefinitionId",
      "sourceServerId",
      "sourceIcePosition",
      "targetServerId",
      "targetIcePosition",
      "creditCost",
      ...(m.optionKind === runStartIceSwapKind
        ? [
            "exchangedIceInstanceId",
            "exchangedIceDefinitionId",
            "sourceRootPosition",
          ]
        : []),
    ];
    if (Object.keys(v).some((k) => !keys.includes(k))) return fail();
    frame = {
      ...common,
      movement: { ...v },
      corpCreditsAfter: q.corpCreditsAfter,
    };
  } else {
    if (
      q.sourceDefinitionId !== m?.sourceDefinitionId ||
      q.strengthBonus !== m?.strengthBonus ||
      !integer(q.strengthBonus) ||
      q.strengthBonus <= 0 ||
      !Array.isArray(q.targetCardIds) ||
      q.targetCardIds.join(",") !== m?.targetCardIds ||
      q.targetCardIds.length !== m?.targetIceCount
    )
      return fail();
    frame = {
      ...common,
      targetCardIds: [...q.targetCardIds],
      strengthBonus: q.strengthBonus,
    };
  }
  const keys = [
    ...Object.keys(frame),
    "complete",
    ...(q.complete === false ? ["reason"] : ["before", "after"]),
  ];
  if (
    Object.keys(q).some(
      (k) =>
        !Object.prototype.hasOwnProperty.call(quoteFields, k) ||
        !keys.includes(k),
    )
  )
    return fail();
  if (q.complete === false) {
    if (
      ![
        "unproven_runner_visibility",
        "unresolved_automatic_credit_gain",
      ].includes(q.reason)
    )
      return fail();
    return {
      ...frame,
      complete: false,
      reason: q.reason,
    } as CorpRunStartOptionQuote;
  }
  if (q.complete !== true) return fail();
  const before = sanitizeCorpBoardRunProjection(q.before, card),
    after = sanitizeCorpBoardRunProjection(q.after, card);
  if (moving) {
    const current = currentRunStartIceMoveTarget(
      before.servers,
      q.targetServerId,
      option,
    );
    if (
      !current ||
      Object.keys(current).length !== Object.keys(q.movement!).length ||
      Object.entries(current).some(
        ([k, v]) => q.movement![k as keyof typeof current] !== v,
      )
    )
      return fail();
  }
  return { ...frame, complete: true, before, after } as CorpRunStartOptionQuote;
}
