import { isBoundChoiceSource, readChoiceBindings } from "@netgrid/shared";
import type {
  ChoiceOption,
  VisibleChoiceRequest,
  PlayerView,
} from "@netgrid/shared";
import { sanitizeVisibleEffectiveSubroutine } from "./visible-effective-ice-run-quote";
import { buildActionCardSemanticProfilesByDefinitionId } from "./action-card-semantic-profiles";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  validCorpDrawCountFacts,
  copyCorpDrawCountFacts,
} from "./corp-installed-draw-quote";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

/** Current effective facts also cover repeated/copied subroutines, whose
 * encounter id is not their original printed position. No valuation here. */
export function currentPrintedDrawBinding(
  choice: VisibleChoiceRequest,
  servers: ReadonlyArray<PlayerView["servers"][number]>,
  run?: PlayerView["run"],
) {
  const binding = readChoiceBindings(
    choice.source,
    "printed_subroutine.optional_draw",
  );
  if (!binding) return;
  const source =
    run && run.encounteredIce?.instanceId === choice.sourceCardInstanceId
      ? run.encounteredIce
      : servers
          .flatMap((s) => s.ice)
          .find((c) => c.instanceId === choice.sourceCardInstanceId);
  const routine = sanitizeVisibleEffectiveSubroutine(
    source?.effectiveRunQuote?.subroutines.find(
      (s) => s.id === binding.subroutineId,
    ),
  );
  if (
    !source?.known ||
    (!source.rezzed &&
      source.effectiveRunQuote?.iceGeometry?.kind !== "temporary") ||
    source.definitionId !== choice.sourceCardDefinitionId ||
    !routine ||
    (routine.type !== "roll_die_credit_or_optional_draw" &&
      routine.type !== "corp_optional_draw") ||
    !routine.sourceDefinitionId
  )
    throw Error("printed_draw_current_subroutine_unbound");
  const profile =
    buildActionCardSemanticProfilesByDefinitionId()[source.definitionId!];
  const drawAmount =
    routine.type === "corp_optional_draw"
      ? routine.amount!
      : routine.dieReward!.drawAmount;
  const boundProfile =
    routine.type === "corp_optional_draw"
      ? profile?.printedOptionalDraws?.some((p) => p.amount === drawAmount)
      : profile?.printedDieRewards?.some(
          (p) =>
            p.drawAmount === drawAmount &&
            p.creditAmount === routine.dieReward!.creditAmount &&
            JSON.stringify(p.creditOnResults) ===
              JSON.stringify(routine.dieReward!.creditOnResults),
        );
  if (!routine.dynamicSourceKind && !boundProfile)
    throw Error("printed_draw_semantic_profile_unbound");
  // Dynamic copied routines are current Engine facts, not printed capabilities of
  // the recipient or copier. Their exact values remain bound to this live id.
  return {
    subroutineId: routine.id,
    sourceDefinitionId: routine.sourceDefinitionId,
    drawAmount,
    sourceCard: source,
  };
}

export function validateCorpDrawChoiceQuote(
  choice: Pick<
    VisibleChoiceRequest,
    | "choiceId"
    | "stateVersion"
    | "sourceCardInstanceId"
    | "sourceCardDefinitionId"
    | "side"
    | "source"
  >,
  option: Pick<ChoiceOption, "id" | "corpDrawChoiceQuote">,
  currentPrintedDraw?: ReturnType<typeof currentPrintedDrawBinding>,
) {
  const q = option.corpDrawChoiceQuote;
  if (q === undefined) return;
  const profile =
    q && planningCardByDefinitionId(q.sourceDefinitionId)?.engine.scoredAgenda;
  const die =
    currentPrintedDraw &&
    isBoundChoiceSource(choice.source, "printed_subroutine.optional_draw", {
      subroutineId: currentPrintedDraw.subroutineId,
    })
      ? currentPrintedDraw
      : undefined;
  const bound =
    q &&
    (die
      ? (q.baseDrawCount === 0 || q.baseDrawCount === die.drawAmount) &&
        option.id === `draw_${q.baseDrawCount}`
      : profile?.kind === "score_draw_or_install_hq_non_agenda"
        ? isBoundChoiceSource(choice.source, "scored_agenda.draw_or_install", {
            sourceCardId: q.sourceCardInstanceId,
          }) &&
          option.id === "draw" &&
          q.baseDrawCount === profile.drawCount
        : profile?.kind === "optional_draw_on_score" &&
          isBoundChoiceSource(choice.source, "scored_agenda.score_draw", {
            sourceCardId: q.sourceCardInstanceId,
            stateVersion: choice.stateVersion,
          }) &&
          option.id === `draw_${q.baseDrawCount}` &&
          q.baseDrawCount <= profile.maximum);
  if (
    !q ||
    choice.side !== "corp" ||
    q.schemaVersion !== 1 ||
    typeof q.choiceId !== "string" ||
    !q.choiceId ||
    q.choiceId !== choice.choiceId ||
    q.optionId !== option.id ||
    !Number.isSafeInteger(q.stateVersion) ||
    q.stateVersion < 0 ||
    typeof q.sourceCardInstanceId !== "string" ||
    !q.sourceCardInstanceId ||
    q.stateVersion !== choice.stateVersion ||
    q.sourceCardInstanceId !== choice.sourceCardInstanceId ||
    q.sourceDefinitionId !== choice.sourceCardDefinitionId ||
    !bound ||
    !validCorpDrawCountFacts(q)
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: choice.side,
      stateVersion: choice.stateVersion,
      timingPoint: "choice",
      legalActionTypes: ["resolve_choice"],
      owner: "rules_contract",
      removalCondition:
        "Supply the exact current optional-draw option, source, effective subroutine where applicable, replacement counts and complete following mandatory horizon.",
    });
  return {
    schemaVersion: 1 as const,
    choiceId: q.choiceId,
    optionId: q.optionId,
    stateVersion: q.stateVersion,
    sourceCardInstanceId: q.sourceCardInstanceId,
    sourceDefinitionId: q.sourceDefinitionId,
    ...copyCorpDrawCountFacts(q),
  };
}
