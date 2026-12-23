import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  isBoundChoiceSource,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import { decisionEventHistory } from "../../decision-event-history";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";

/** A single supported public Corp-virus pool has no competing counter value to rank. */
export function selectedRunnerPoolPreservation(
  input: AiDecisionInput,
  action: LegalAction,
): string[] | undefined {
  const view = input.playerView;
  const choice = view.pendingChoice;
  const v = view.stateVersion;
  if (
    input.side !== "runner" ||
    view.side !== "runner" ||
    view.activeSide !== "runner" ||
    view.timingPoint !== "corp_action.main" ||
    choice?.kind !== "select_cards" ||
    choice.visibility !== "public" ||
    choice.choiceId !== `runner_virus_purge_replacement_${v}` ||
    choice.minSelections !== 0 ||
    !Number.isSafeInteger(choice.maxSelections) ||
    choice.maxSelections <= 0 ||
    exactCurrentChoiceAction(input, choice) !== action
  )
    return;
  const sources = (view.own.rig ?? [])
    .filter(
      (c) =>
        c.known &&
        c.type === "resource" &&
        c.owner === "runner" &&
        c.controller === "runner" &&
        c.definitionId !== undefined &&
        planningCardByDefinitionId(c.definitionId)?.engine
          .hiddenReplacementLongtail?.kind ===
          "purge_replacement_with_runner_virus_counter_cleanup",
    )
    .sort((a, b) =>
      a.instanceId < b.instanceId ? -1 : a.instanceId > b.instanceId ? 1 : 0,
    );
  if (
    !sources.length ||
    !isBoundChoiceSource(
      choice.source,
      "runner_virus_counter_purge_replacement",
      {
        sourceCardIds: sources.map((c) => c.instanceId),
        stateVersion: v,
        poolOnly: true,
      },
    )
  )
    return;
  if (
    !decisionEventHistory(input).some(
      (e) =>
        e.stateVersionBefore === v - 1 &&
        e.stateVersionAfter === v &&
        e.turnSerial === view.turnSerial &&
        e.publicPayload.actor === "corp" &&
        e.publicPayload.actionType === "purge_runner_virus_counters" &&
        e.publicPayload.sourceDefinitionId === sources[0]!.definitionId,
    )
  )
    return;
  const pools =
    view.opponent.identity?.counterDisplays?.filter(
      (d) =>
        (d.counterType === "tax" || d.counterType === "vienna") &&
        d.id === `runner_virus_corp_${d.counterType}` &&
        d.displayKind === "virus",
    ) ?? [];
  const pool = pools[0];
  if (
    pools.length !== 1 ||
    !pool ||
    !Number.isSafeInteger(pool.amount) ||
    pool.amount !== choice.options.length ||
    choice.maxSelections > pool.amount
  )
    return;
  const ids = Array.from(
    { length: pool.amount },
    (_, i) => `corp_pool:${pool.counterType}:${i + 1}`,
  );
  if (
    !ids.every((id) =>
      choice.options.some(
        (o) => o.id === id && o.value === id && o.selectable !== false,
      ),
    )
  )
    return;
  return ids.slice(0, choice.maxSelections);
}
