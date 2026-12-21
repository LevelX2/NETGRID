import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import {
  currentCorpRootToHqQuote,
  corpRootToHqPreservationValue,
} from "./root-to-hq-preparation";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  isRunId,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

const source = "successful_run.corp_root_to_hq";
function facts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== source) return;
  const action = exactCurrentChoiceAction(input, choice);
  const run = input.playerView.run;
  const runId = run?.runId;
  const server = input.playerView.servers.find((s) =>
    visibleInstalledRoot(s).some((c) => c.instanceId === choice.sourceCardInstanceId),
  );
  const card = visibleInstalledRoot(server).find(
    (c) => c.instanceId === choice.sourceCardInstanceId,
  );
  const rule =
    card?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(
          card.definitionId,
        )?.engine.successfulRunFollowups?.find(
          (f) => f.kind === "corp_root_to_hq",
        );
  const q = action && currentCorpRootToHqQuote(input, action);
  const creditCost = rule?.costs.find((cost) => cost.kind === "credit")?.amount;
  if (
    !action ||
    !q ||
    q.context !== "resolve" ||
    q.choiceId !== choice.choiceId ||
    q.activationCredits !== creditCost ||
    !run ||
    !isRunId(runId) ||
    !server ||
    !card?.known ||
    creditCost === undefined ||
    card.definitionId !== choice.sourceCardDefinitionId ||
    !rule ||
    choice.kind !== "select_cards" ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.minSelections !== 0 ||
    choice.maxSelections !== 1 ||
    choice.stateVersion !== input.playerView.stateVersion ||
    !choice.options.length
  )
    throw Error("corp_root_to_hq_engine_binding_invalid");
  const targets = choice.options.map((o) => {
    const target = visibleInstalledRoot(server).find((c) => c.instanceId === o.value);
    const spec =
      target?.definitionId === undefined
        ? undefined
        : planningCardByDefinitionId(target.definitionId);
    if (
      !target?.known ||
      !spec ||
      target.instanceId === card.instanceId ||
      !["agenda", "asset", "node"].includes(target.type!) ||
      o.selectable === false ||
      o.metadata?.creditCost !== creditCost
    )
      throw Error("corp_root_to_hq_target_binding_invalid");
    return { option: o, target, spec };
  });
  if (
    q.complete &&
    (q.targets.length !== targets.length ||
      targets.some(
        (t) =>
          !q.targets.some(
            (v) =>
              v.cardInstanceId === t.target.instanceId &&
              v.definitionId === t.target.definitionId,
          ),
      ))
  )
    throw Error("corp_root_to_hq_quote_targets_invalid");
  return { choice, action, run, runId, server, card, targets, quote: q };
}

/** Assessed once by the Defense policy; later readers use this same current
 * decision and never assign an unconditional rescue bonus to a Choice. */
export function currentCorpRootToHqSelection(input: AiDecisionInput) {
  const f = facts(input);
  if (!f) return;
  const ranked = f.targets
    .map((t) => ({
      ...t,
      value: corpRootToHqPreservationValue(
        input,
        f.quote,
        t.target,
        f.quote.activationCredits,
      ),
    }))
    .filter((t) => t.value > 0)
    .sort(
      (a, b) =>
        b.value - a.value ||
        String(a.option.id).localeCompare(String(b.option.id)),
    );
  const selected = ranked[0];
  return {
    ...f,
    selectedOptionIds: selected ? [String(selected.option.id)] : [],
    paidCredits: selected ? f.quote.activationCredits : 0,
    selectedTarget: selected?.target,
  };
}

export function corpRootToHqSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal | undefined {
  const f = currentCorpRootToHqSelection(input);
  if (!f) return;
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("corp_root_to_hq_semantics_missing");
  const selectedOptionIds = f.selectedOptionIds;
  return {
    kind: "generic",
    defenseId: `root-to-hq:${f.choice.choiceId}`,
    serverId: f.server.id,
    phase: "resolve_root_to_hq",
    sourceDefinitionIds: [f.card.definitionId!],
    actionIds: [f.action.actionId],
    urgent: true,
    value: 1000,
    evidenceCode: selectedOptionIds.length
      ? "corp_root_to_hq_rescue"
      : "corp_root_to_hq_decline_preserve_board_and_budget",
    choiceResolution: {
      kind: "root_to_hq",
      choiceId: f.choice.choiceId,
      choiceSource: source,
      sourceStateVersion: input.playerView.stateVersion,
      sourceCardId: f.card.instanceId,
      runId: f.runId,
      selectedOptionIds,
      paidCredits: f.paidCredits,
    },
  };
}

export function selectedDefenseRootToHq(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.defend_servers" &&
      i.executionState === "executor",
  );
  const state = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const signal = state?.signals?.find(
    (s) =>
      s.phase === "resolve_root_to_hq" &&
      s.actionIds?.length === 1 &&
      s.actionIds[0] === action.actionId,
  );
  const r = signal?.choiceResolution;
  if (
    !f ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    state?.kind !== "defense" ||
    f.action.actionId !== action.actionId ||
    signal?.serverId !== f.server.id ||
    r?.kind !== "root_to_hq" ||
    r.runId !== f.runId ||
    r.choiceId !== f.choice.choiceId ||
    r.choiceSource !== source ||
    r.sourceStateVersion !== input.playerView.stateVersion ||
    r.sourceCardId !== f.card.instanceId ||
    r.paidCredits !==
      (r.selectedOptionIds.length ? f.quote.activationCredits : 0) ||
    r.selectedOptionIds.length > 1 ||
    r.selectedOptionIds.some((id) => !f.targets.some((t) => t.option.id === id))
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind root-to-HQ to the selected Defense executor, route and current Engine targets.",
    );
  return r.selectedOptionIds;
}
