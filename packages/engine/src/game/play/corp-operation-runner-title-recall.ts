import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import type { CardCorpUtilityImplementation } from "../../ability-engine/definition-types";
import { cardHasNormalizedSubtype } from "../../ability-engine/card-implementation-modifiers";
import { runnerInstalledCardIds } from "../../mechanics/runner-installed-cards";
import { corpOperationCreditAvailability } from "../payment/corp-operation-surcharge";
import { fixedPlayCostCredits } from "../payment/play-cost";
import { definitionFor } from "../state/card-server-lookup";
import { buildLegalAction } from "../turn/action-builders";

export type TitleRecallRule = Extract<
  CardCorpUtilityImplementation,
  { kind: "return_installed_runner_title_copies" }
>;

function titleRecallCapabilityKey(definition: CardDefinition) {
  const utility = engineCardByDefinitionId(definition.id)?.engine.corpUtility;
  if (utility?.kind !== "return_installed_runner_title_copies")
    throw Error("operation_runner_title_recall_capability_missing");
  return utility.capabilityKey;
}

function lifetimeRunAttempts(state: GameState) {
  return state.runnerTurnFlags?.runAttemptsThisGame ?? 0;
}

function titleCopyGroups(state: GameState, rule: TitleRecallRule) {
  if (
    state.runner.tags < rule.minimumRunnerTags ||
    lifetimeRunAttempts(state) < rule.minimumLifetimeRuns
  )
    return [];
  const groups = new Map<
    string,
    { definition: CardDefinition; ids: CardInstanceId[] }
  >();
  for (const id of runnerInstalledCardIds(state).sort()) {
    const card = state.cardInstances[id];
    if (
      !card ||
      card.zone.side !== "runner" ||
      card.zone.zone !== "rig" ||
      card.controller !== "runner" ||
      card.owner !== "runner" ||
      !card.faceup
    )
      continue;
    const def = definitionFor(state, id);
    const excluded =
      def.type === "program"
        ? rule.excludedProgramSubtypes
        : def.type === "hardware"
          ? rule.excludedHardwareSubtypes
          : undefined;
    if (
      !excluded ||
      excluded.some((subtype) => cardHasNormalizedSubtype(def, subtype))
    )
      continue;
    const key = `${def.type}:${def.title.normalize("NFC").toLowerCase()}`;
    const group = groups.get(key);
    if (group) group.ids.push(id);
    else groups.set(key, { definition: def, ids: [id] });
  }
  return [...groups.values()].map(({ definition, ids }) => ({
    definition,
    ids,
    abilityCredits: ids.length > 1 ? ids.length * rule.creditPerCopy : 0,
  }));
}

export function canPlayRunnerTitleRecall(
  state: GameState,
  source: CardDefinition,
  rule: TitleRecallRule,
) {
  return titleCopyGroups(state, rule).some(
    ({ abilityCredits }) =>
      fixedPlayCostCredits(source) + abilityCredits <=
      corpOperationCreditAvailability(state),
  );
}

export function runnerTitleRecallActions(
  state: GameState,
  source: CardInstanceId,
  definition: CardDefinition,
  rule: TitleRecallRule,
) {
  const operationCost = fixedPlayCostCredits(definition);
  const capabilityKey = titleRecallCapabilityKey(definition);
  const capability = canonicalCapabilityId(definition.id, capabilityKey);
  return titleCopyGroups(state, rule).flatMap(
    ({ definition: target, ids, abilityCredits }) => {
      const total = operationCost + abilityCredits;
      if (corpOperationCreditAvailability(state) < total) return [];
      const action = buildLegalAction(
        state,
        "corp",
        "play_operation",
        `${definition.title}: ${target.title}`,
        source,
        [{ clicks: 1, credits: total }],
        {
          cardId: source,
          targetDefinitionId: target.id,
          runnerTitleRecall: true,
          runnerTitleRecallTargetDefinitionId: target.id,
          runnerTitleRecallCopyCount: ids.length,
          runnerTitleRecallCredits: abilityCredits,
          runnerTitleRecallRuns: lifetimeRunAttempts(state),
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          cardImplementationAbilityKey: capabilityKey,
          cardImplementationAbilityId: capability,
        },
        {
          abilityRef: {
            sourceCardInstanceId: source,
            sourceAbilityId: capability,
          },
        },
      );
      action.actionId += `:title-recall:${target.id}`;
      return [action];
    },
  );
}

function boundRecallGroup(
  state: GameState,
  source: CardDefinition,
  action: LegalAction,
  rule: TitleRecallRule,
  surcharge: number,
) {
  const p = action.payload;
  const capability = canonicalCapabilityId(
    source.id,
    titleRecallCapabilityKey(source),
  );
  const group = titleCopyGroups(state, rule).find(
    ({ definition }) =>
      definition.id === p?.runnerTitleRecallTargetDefinitionId,
  );
  if (
    !p ||
    !group ||
    action.type !== "play_operation" ||
    action.side !== "corp" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.source !== p.cardId ||
    state.cardInstances[action.source]?.definitionId !== source.id ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.abilityRef.sourceAbilityId !== capability ||
    p.runnerTitleRecall !== true ||
    p.targetDefinitionId !== group.definition.id ||
    p.runnerTitleRecallRuns !== lifetimeRunAttempts(state) ||
    p.runnerTitleRecallCopyCount !== group.ids.length ||
    p.runnerTitleRecallCredits !== group.abilityCredits ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== 1 ||
    action.costs[0]?.credits !==
      fixedPlayCostCredits(source) + group.abilityCredits + surcharge
  )
    throw Error("operation_runner_title_recall_offer_unbound");
  return group;
}

/** Re-evaluate the exact targeted group and jointly payable price before any mutation. */
export function assertRunnerTitleRecallOffer(
  state: GameState,
  source: CardDefinition,
  action: LegalAction,
  rule: TitleRecallRule,
  surcharge: number,
) {
  boundRecallGroup(state, source, action, rule, surcharge);
}

export function resolveRunnerTitleRecall(
  state: GameState,
  source: CardDefinition,
  action: LegalAction,
  rule: TitleRecallRule,
  returnCards: (ids: readonly CardInstanceId[], action: LegalAction) => number,
) {
  const rawSurcharge = action.payload?.corpOperationSurchargeAmount;
  const group = boundRecallGroup(
    state,
    source,
    action,
    rule,
    typeof rawSurcharge === "number" ? rawSurcharge : 0,
  );
  if (!state.corp.archives.includes(action.source))
    throw Error("operation_runner_title_recall_source_not_played");
  const returned = group.ids.length > 1 ? returnCards(group.ids, action) : 0;
  action.payload = {
    ...action.payload,
    runnerTitleRecallSourceDefinitionId: source.id,
    runnerTitleRecallReturned: returned,
    runnerTitleRecallPaidCredits: action.costs[0]!.credits!,
  };
}
