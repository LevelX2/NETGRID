import type {
  GameState,
  LegalAction,
  CardInstanceId,
  CorpInstalledCardCostQuote,
} from "@netgrid/shared";
import type { ActivatedCardAbilityImplementation } from "./definition-types";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import { payActivatedCardImplementationCosts } from "./card-implementation-runtime-activated-costs";
import { boundInstalledCardSacrifice } from "../mechanics/installed-card-sacrifice";
import {
  advancementSourceContext,
  quoteAdvancementDistribution,
} from "../mechanics/advancement-distribution";
import {
  effectiveAgendaDifficulty,
  serverDifficultyIncreaseFromRunCounters,
  maxHandSize,
} from "./effective-values";

/** Uses the actual cost/lifecycle owner; target legality is derived after all removals. */
export function quoteInstalledCardActivationCost(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  sourceId: CardInstanceId,
  ability: ActivatedCardAbilityImplementation,
  action: LegalAction,
): CorpInstalledCardCostQuote | undefined {
  const sacrificedCardId = boundInstalledCardSacrifice(
    state,
    sourceId,
    ability,
    action,
  );
  if (!sacrificedCardId) return undefined;
  const context = advancementSourceContext(state, sourceId);
  if (!context.sourceServerId)
    throw Error("installed_card_sacrifice_source_fort_missing");
  const after = structuredClone(state);
  const projectedAction = structuredClone(action);
  payActivatedCardImplementationCosts(
    deps,
    after,
    projectedAction,
    "corp",
    sourceId,
    ability,
  );
  const installed = (s: GameState) =>
    s.corp.servers.flatMap((f) => [...f.root, ...f.ice]);

  const effect = ability.effects.find(
    (e) => e.kind === "distribute_advancement_counters",
  );
  if (!effect) throw Error("installed_card_sacrifice_effect_not_supported");
  const branches: { state: GameState; optionId?: string }[] = [];
  if (after.pendingChoice) {
    if (
      after.pendingChoice.continuation?.family !==
        "corp_fort_capacity_cleanup" ||
      !deps.resolveInstalledCostCleanup
    )
      throw Error("installed_card_sacrifice_cleanup_owner_missing");
    for (const option of after.pendingChoice.options) {
      const completed = structuredClone(after);
      deps.resolveInstalledCostCleanup(
        completed,
        structuredClone(projectedAction),
        option.id,
      );
      if (completed.pendingChoice)
        throw Error("installed_card_sacrifice_cleanup_not_complete");
      if (
        quoteAdvancementDistribution(completed, effect, context).placements
          .length
      )
        branches.push({ state: completed, optionId: option.id });
    }
  } else if (
    quoteAdvancementDistribution(after, effect, context).placements.length
  ) {
    branches.push({ state: after });
  }
  const targets = new Map<CardInstanceId, number | undefined>();
  for (const branch of branches)
    for (const id of quoteAdvancementDistribution(branch.state, effect, context)
      .targetIds) {
      const requirement =
        deps.definitionFor(branch.state, id).type === "agenda"
          ? effectiveAgendaDifficulty(
              {
                definitionFor: deps.definitionFor,
                serverDifficultyIncreaseFromRunCounters,
              },
              branch.state,
              id,
            )
          : undefined;
      if (!targets.has(id)) targets.set(id, requirement);
      else if (targets.get(id) !== requirement) targets.set(id, undefined);
    }
  const limits = branches.map((b) => maxHandSize(b.state, "corp"));
  return {
    schemaVersion: "corp-installed-card-cost-v1",
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardId: sourceId,
    sacrificedCardId,
    sourceServerId: context.sourceServerId,
    assumption: "after_full_activation_costs_before_effect",
    targets: [...targets]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([cardId, advancementRequirement]) => ({
        cardId,
        ...(advancementRequirement !== undefined
          ? { advancementRequirement }
          : {}),
      })),
    removedInstalledCardIds: installed(state)
      .filter(
        (id) =>
          !branches.length ||
          branches.every((b) => !installed(b.state).includes(id)),
      )
      .sort(),
    handLimitBefore: maxHandSize(state, "corp"),
    handLimitAfter:
      limits.length && limits.every((n) => n === limits[0]) ? limits[0]! : null,
    ...(after.pendingChoice
      ? { cleanupOptionIds: branches.map((b) => b.optionId!) }
      : {}),
  };
}
