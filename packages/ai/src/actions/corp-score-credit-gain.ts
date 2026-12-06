import type {
  AiDecisionInput,
  CorpScoreCreditGainQuote,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

export function validCorpScoreCreditGainQuote(
  q: CorpScoreCreditGainQuote,
  stateVersion: number,
): boolean {
  return (
    !!q &&
    typeof q.sourceCardInstanceId === "string" &&
    q.sourceCardInstanceId.length > 0 &&
    Number.isSafeInteger(q.sourceDefinitionId) &&
    q.sourceDefinitionId > 0 &&
    q.stateVersion === stateVersion &&
    q.assumption ===
      "score_source_without_other_score_or_credit_gain_changes" &&
    (q.complete === true
      ? Number.isSafeInteger(q.amount) && q.amount >= 0
      : q.complete === false &&
        [
          "compound_score_effect",
          "credit_gain_replacement",
          "engine_continuation",
        ].includes(q.reason))
  );
}

/** Fixed-route income is an Engine certificate, never an AI point formula. */
export function currentCorpScoreCreditGain(
  input: AiDecisionInput,
  agenda: Readonly<{ agendaDefinitionId?: number; agendaInstanceId?: string }>,
):
  | { status: "not_applicable" }
  | { status: "known"; amount: number }
  | { status: "unknown"; reason: string } {
  const card =
    agenda.agendaDefinitionId === undefined
      ? undefined
      : planningCardByDefinitionId(agenda.agendaDefinitionId);
  const effect = card?.engine.scoredAgenda;
  const expected =
    effect?.kind === "gain_credits_on_score" ||
    effect?.kind === "gain_credits_per_scored_agenda_point_on_score" ||
    (!effect &&
      card?.engine.lifecycle?.on_score?.some((e) => e.kind === "gain_credits"));
  if (!expected) return { status: "not_applicable" };
  const source = [
    ...input.playerView.own.gripOrHq,
    ...input.playerView.servers.flatMap((s) => s.root),
  ].find((c) => c.instanceId === agenda.agendaInstanceId);
  const matches =
    input.playerView.corpScoreCreditGainQuotes?.filter(
      (q) => q.sourceCardInstanceId === agenda.agendaInstanceId,
    ) ?? [];
  const q = matches[0];
  if (
    input.side !== "corp" ||
    !source?.known ||
    source.type !== "agenda" ||
    source.definitionId !== agenda.agendaDefinitionId ||
    matches.length !== 1 ||
    !q ||
    !validCorpScoreCreditGainQuote(q, input.playerView.stateVersion) ||
    q.sourceDefinitionId !== source.definitionId
  )
    throw Object.assign(
      new Error("corp_score_credit_gain_quote_missing_or_invalid"),
      {
        code: "corp_score_credit_gain_quote_missing_or_invalid",
        owner: "corp.score_agenda",
        stateVersion: input.playerView.stateVersion,
        sourceCardInstanceId: agenda.agendaInstanceId,
      },
    );
  return q.complete
    ? { status: "known", amount: q.amount }
    : { status: "unknown", reason: q.reason };
}
