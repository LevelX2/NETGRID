import {
  assessment,
  proposal,
  state,
} from "../../plans/corp-core-module-support";
import type {
  PlanMaterialization,
  PlanModule,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import {
  corpEconomyPriorityClass,
  economyAssessmentValue,
} from "./economy-evaluation";
import { validatedEconomyNeeds } from "./funding-validation";
import { economyCandidates, economyMaterialization } from "./economy-routes";
import type { CorpEconomyNeedSignal, EconomyState } from "./economy-types";

export function economyModule(): PlanModule {
  type Entry = {
    signal: CorpEconomyNeedSignal;
    candidates?: PlanMaterialization["candidates"];
  };
  const decisions = new WeakMap<PlanSchedulerContext, Map<string, Entry>>();
  const entries = (context: PlanSchedulerContext) => {
    const cached = decisions.get(context);
    if (cached) return cached;
    const current = new Map<string, Entry>(
      validatedEconomyNeeds(context).economyNeeds.map((signal) => [
        signal.needId,
        { signal },
      ]),
    );
    decisions.set(context, current);
    return current;
  };
  const currentEntry = (
    context: PlanSchedulerContext,
    signal: CorpEconomyNeedSignal,
  ) => {
    const entry = entries(context).get(signal.needId);
    return entry?.signal.kind === signal.kind ? entry : undefined;
  };
  const boundCandidates = (context: PlanSchedulerContext, entry: Entry) =>
    (entry.candidates ??= economyCandidates(context, entry.signal));
  return {
    moduleId: "corp.economy",
    side: "corp",
    discover: (context) => {
      decisions.delete(context);
      return [...entries(context).values()]
        .filter(({ signal }) => economySignalCanPropose(signal))
        .map((entry) => {
          const { signal } = entry;
          return proposal({
            moduleId: "corp.economy",
            dedupeKey: signal.needId,
            ...(signal.kind === "resolve_normal_advance_reward" &&
            signal.normalAdvanceChoice.parentInstanceId
              ? {
                  parentInstanceId: signal.normalAdvanceChoice.parentInstanceId,
                  ...(signal.normalAdvanceChoice.parentNeedId
                    ? { parentNeedId: signal.normalAdvanceChoice.parentNeedId }
                    : {}),
                }
              : {}),
            moduleState: { kind: "economy", signal } satisfies EconomyState,
            priorityClass: corpEconomyPriorityClass(signal),
            target:
              signal.kind === "restore_income" ||
              signal.kind === "develop_campaign" ||
              signal.kind === "convert_immediate_operation" ||
              signal.kind === "convert_visible_card_payout" ||
              signal.kind === "prepare_immediate_operation"
                ? { kind: "card", id: signal.sourceInstanceId }
                : { kind: "capability", id: signal.needId },
            routeExists: boundCandidates(context, entry).length > 0,
            supportable:
              signal.kind === "develop_campaign" &&
              signal.restrictedCreditNeed !== undefined,
            evidenceCode: signal.evidenceCode,
            ...(signal.kind === "parent_funding" && signal.parentPlanInstanceId
              ? {
                  parentInstanceId: signal.parentPlanInstanceId,
                  parentNeedId: signal.parentNeedId ?? signal.needId,
                  persistencePolicy: "flexible_support" as const,
                }
              : {}),
          });
        });
    },
    assess: (instance, context, portfolio) => {
      const current = state<EconomyState>(instance);
      const entry = currentEntry(context, current.signal);
      const currentSignal = entry?.signal;
      return assessment(
        instance,
        corpEconomyPriorityClass(currentSignal ?? current.signal),
        entry !== undefined && boundCandidates(context, entry).length > 0,
        economyAssessmentValue(
          currentSignal ?? current.signal,
          context.input.playerView.own.corpCreditGainDebt ?? 0,
        ),
        portfolio.executorInstanceId,
        currentSignal?.kind === "develop_campaign" &&
          currentSignal.restrictedCreditNeed
          ? [
              {
                needId: currentSignal.restrictedCreditNeed.needId,
                capability: "fund_corp_install_or_rez",
                minimum: currentSignal.restrictedCreditNeed.gap,
                available: 0,
                deadline: "current_turn",
              },
            ]
          : [],
      );
    },
    materialize: (instance, _assessment, context) => {
      const previous = state<EconomyState>(instance).signal;
      const entry = currentEntry(context, previous);
      return economyMaterialization(
        instance,
        entry?.signal ?? previous,
        entry ? boundCandidates(context, entry) : [],
      );
    },
  };
}

function economySignalCanPropose(signal: CorpEconomyNeedSignal): boolean {
  switch (signal.kind) {
    case "restore_income":
      return signal.status === "restore_income";
    case "reserve":
    case "parent_funding":
      return signal.gap > 0;
    default:
      return true;
  }
}
