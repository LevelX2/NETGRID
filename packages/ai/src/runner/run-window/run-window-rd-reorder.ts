import { isBoundChoiceSource } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

/** Facts for the selected run owner's current private permutation, never a deck lookup. */
export function runnerRdReorderOptions(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const choice = input.playerView.pendingChoice,
    run = input.playerView.run;
  const source = input.playerView.own.heapOrArchives.find(
    (c) =>
      c.instanceId === choice?.sourceCardInstanceId &&
      c.definitionId === choice?.sourceCardDefinitionId &&
      c.known,
  );
  const effects =
    source?.definitionId === undefined
      ? []
      : (planningCardByDefinitionId(source.definitionId)
          ?.engine.abilities?.flatMap((a) =>
            a.kind === "on_play" ? a.effects : [],
          )
          .filter(
            (e) =>
              e.kind === "make_run" &&
              e.successfulRunRdTopReorderCount !== undefined,
          ) ?? []);
  const effect = effects.length === 1 ? effects[0] : undefined;
  const options = choice?.options ?? [];
  if (
    !choice ||
    !run ||
    input.side !== "runner" ||
    choice.side !== "runner" ||
    !source ||
    source.owner !== "runner" ||
    effect?.kind !== "make_run" ||
    effect.target.kind !== "central_server" ||
    effect.target.server !== "rd" ||
    !Number.isSafeInteger(effect.successfulRunRdTopReorderCount) ||
    !run.successful ||
    run.phase !== "access" ||
    run.attackedServerId !== "rd" ||
    !isBoundChoiceSource(choice.source, "pre_access.top_rd_reorder_prefix", {
      runId: run.runId,
      stateVersion: input.playerView.stateVersion,
    }) ||
    choice.stateVersion !== input.playerView.stateVersion ||
    choice.kind !== "select_cards" ||
    choice.selectionOrdering !== "ordered" ||
    choice.visibility !== "hidden_info_barrier" ||
    options.length < 1 ||
    options.length > effect.successfulRunRdTopReorderCount! ||
    choice.minSelections !== options.length ||
    choice.maxSelections !== options.length ||
    new Set(options.map((o) => o.id)).size !== options.length ||
    exactCurrentChoiceAction(input, choice) !== action ||
    options.some(
      (o) =>
        o.selectable === false ||
        !o.card?.known ||
        o.card.owner !== "corp" ||
        o.card.instanceId !== o.value ||
        o.id !== o.value ||
        !o.card.type ||
        (o.card.type === "agenda" &&
          (!Number.isSafeInteger(o.card.agendaPoints) ||
            o.card.agendaPoints! < 0)),
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the private R&D prefix to the current successful run, canonical source and complete ordered Engine choice.",
    );
  return options;
}
