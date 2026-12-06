import type {
  CorpRunStartOptionQuote,
  VisibleCard,
  VisibleChoiceOption,
  VisibleChoiceRequest,
} from "@netgrid/shared";
import { sanitizeCorpBoardRunProjection } from "./corp-board-run-projection";

type QuoteFields =
  | keyof Extract<CorpRunStartOptionQuote, { complete: true }>
  | keyof Extract<CorpRunStartOptionQuote, { complete: false }>;
const quoteFields: Record<QuoteFields, true> = {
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
  const fail = (): never => {
    throw Error("corp_run_start_option_quote_unbound");
  };
  if (!q) {
    if (
      side === "corp" &&
      m?.optionKind === "boost_other_fort_ice_at_run_start"
    )
      return fail();
    return;
  }
  const integer = (n: unknown) =>
    typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  if (
    typeof q.sourceCardInstanceId !== "string" ||
    !q.sourceCardInstanceId ||
    !integer(q.sourceDefinitionId) ||
    q.sourceDefinitionId <= 0 ||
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
    choice.source !==
      `corp.start_of_run_redirect:${q.runId}:${q.targetServerId}` ||
    q.sourceCardInstanceId !== m?.sourceCardInstanceId ||
    q.sourceDefinitionId !== m?.sourceDefinitionId ||
    q.targetServerId !== m?.targetServerId ||
    q.strengthBonus !== m?.strengthBonus ||
    !integer(q.strengthBonus) ||
    q.strengthBonus <= 0 ||
    !Array.isArray(q.targetCardIds) ||
    q.targetCardIds.join(",") !== m?.targetCardIds ||
    q.targetCardIds.length !== m?.targetIceCount
  )
    return fail();
  const frame = {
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
    targetCardIds: q.targetCardIds.slice(),
    strengthBonus: q.strengthBonus,
  };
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
    return { ...frame, complete: false, reason: q.reason };
  }
  if (q.complete !== true) return fail();
  return {
    ...frame,
    complete: true,
    before: sanitizeCorpBoardRunProjection(q.before, card),
    after: sanitizeCorpBoardRunProjection(q.after, card),
  };
}
