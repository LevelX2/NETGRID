import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  CorpRootRezPreparationQuote,
  LegalAction,
} from "@netgrid/shared";
import { currentRootRezPreparationFacts } from "../../actions/root-rez-preparation-facts";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

const source = "corp.rez_ice_subtype";

function facts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== source) return undefined;
  const action = exactCurrentChoiceAction(input, choice);
  const server = input.playerView.servers.find((s) =>
    visibleInstalledRoot(s).some((c) => c.instanceId === choice.sourceCardInstanceId),
  );
  const card = visibleInstalledRoot(server).find(
    (c) => c.instanceId === choice.sourceCardInstanceId,
  );
  const binding =
    card?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(card.definitionId)?.engine.rezTargetBinding;
  if (
    !action ||
    !server ||
    !card?.known ||
    !card.rezzed ||
    card.selectedSubtype !== undefined ||
    choice.visibility !== "public" ||
    card.definitionId !== choice.sourceCardDefinitionId ||
    binding?.kind !== "choose_ice_subtype_on_rez" ||
    !binding.choices?.length ||
    choice.kind !== "select_option" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.stateVersion !== input.playerView.stateVersion ||
    choice.options.length !== binding.choices.length ||
    new Set(choice.options.map((o) => o.id)).size !== binding.choices.length ||
    choice.options.some(
      (o) =>
        o.selectable === false ||
        o.value !== o.id ||
        !(binding.choices as readonly string[]).includes(o.id),
    )
  )
    throw Error("corp_rez_subtype_current_engine_binding_invalid");
  return { choice, action, server, card };
}

/** One Defense policy for preparation and the actual mandatory choice. Prices
 * remain conditional; no later ICE rez is claimed as already performed. */
export function corpPreferredRezDiscountSubtype(
  input: AiDecisionInput,
  server: AiDecisionInput["playerView"]["servers"][number],
  quote: Extract<
    CorpRootRezPreparationQuote,
    { kind: "local_ice_rez_discount" }
  >,
) {
  const credits =
    input.playerView.own.credits -
    quote.sourceRezCredits -
    (quote.sourceInstallCost?.credits ?? 0);
  const run = input.playerView.run;
  const approached =
    run?.attackedServerId === server.id &&
    run.phase === "approach_ice" &&
    run.position?.kind === "ice"
      ? server.ice[run.position.iceIndex]?.instanceId
      : undefined;
  const count = (subtype: string, cards: typeof server.ice) =>
    cards.filter((c) => {
      if (!c.known || !c.subtypes)
        throw Error("corp_rez_subtype_own_ice_facts_missing");
      return c.type === "ice" && c.subtypes.includes(subtype);
    }).length;
  const scores = quote.subtypeOptions.map((option) => {
    const funded = option.receivers.filter((r) => r.afterCredits <= credits);
    return {
      option,
      approach: funded.some((r) => r.cardInstanceId === approached) ? 1 : 0,
      saving: funded.reduce((n, r) => n + r.beforeCredits - r.afterCredits, 0),
      local: count(option.subtype, server.ice),
      hq: count(
        option.subtype,
        input.playerView.own.gripOrHq.filter((c) => c.type === "ice"),
      ),
    };
  });
  return scores.sort(
    (a, b) =>
      b.approach - a.approach ||
      b.saving - a.saving ||
      b.local - a.local ||
      b.hq - a.hq ||
      a.option.subtype.localeCompare(b.option.subtype),
  )[0]!.option;
}

/** Mandatory calibration belongs to the same Defense owner as its preparation. */
export function corpRezSubtypeChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal | undefined {
  const f = facts(input);
  if (!f) return undefined;
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("corp_rez_subtype_current_semantic_action_missing");
  const current = currentRootRezPreparationFacts(input, f.action);
  if (
    current?.quote.kind !== "local_ice_rez_discount" ||
    current.quote.stage !== "select_rez_subtype"
  )
    throw unresolvedChoiceFailure(
      input,
      f.action,
      "Require the current conditional prices for every actual rez-subtype option.",
    );
  const selection = corpPreferredRezDiscountSubtype(
    input,
    f.server,
    current.quote,
  );
  return {
    kind: "generic",
    defenseId: `rez-subtype:${f.choice.choiceId}`,
    serverId: f.server.id,
    phase: "resolve_rez_subtype",
    sourceDefinitionIds: [f.card.definitionId!],
    actionIds: [f.action.actionId],
    urgent: true,
    value: 1000,
    evidenceCode: "corp_rez_subtype_current_funded_discount_receivers",
    choiceResolution: {
      kind: "rez_subtype",
      choiceId: f.choice.choiceId,
      choiceSource: source,
      sourceStateVersion: input.playerView.stateVersion,
      sourceCardId: f.card.instanceId,
      selectedOptionId: selection.subtype,
    },
  };
}

/** Payload-only: the selected Defense plan has already bound the actual option. */
export function selectedDefenseRezSubtype(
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
      s.phase === "resolve_rez_subtype" &&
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
    r?.kind !== "rez_subtype" ||
    r.choiceId !== f.choice.choiceId ||
    r.choiceSource !== f.choice.source ||
    r.sourceStateVersion !== input.playerView.stateVersion ||
    r.sourceCardId !== f.card.instanceId ||
    !f.choice.options.some((o) => o.id === r.selectedOptionId) ||
    !action.choiceRequirements?.some(
      (q) =>
        q.choiceId === r.choiceId && q.optionIds.includes(r.selectedOptionId),
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the rez subtype only from its selected Defense plan, step, route and current Engine option.",
    );
  return [r.selectedOptionId];
}
