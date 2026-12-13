import type { GameState, LegalAction } from "@netgrid/shared";
import { activatedAbilityBindingsForDefinition } from "../../ability-engine/card-capability-binding";
import { prepaidRunEffect } from "../../ability-engine/prepaid-run-profile";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cloneGameStateForAction } from "../apply-action-state";
import { executeMaintenanceAction } from "../access/maintenance-access-protection";
import { runnerInstalledCardIds } from "../state/card-server-lookup";
import { incomeAbilities } from "./visible-maintenance-income-repair-quote";

type Preparation = NonNullable<LegalAction["runnerIncomeRunPreparation"]>;

/** Only deterministic normal repairs, then unconditional single-click
 * income and a prepaid run on the same source. Stop at the run offer.
 * No projected action identities or hidden server contents leave the engine. */
export function bindRunnerIncomeRunPreparation(
  state: GameState,
  actions: LegalAction[],
  offers: (s: GameState) => LegalAction[],
  activate: (s: GameState, a: LegalAction) => GameState,
) {
  if (
    state.timingPoint !== "runner_action.main" ||
    state.activeSide !== "runner" ||
    state.pendingChoice ||
    state.run ||
    state.runner.clicks < 2 ||
    state.runner.clicks > 5 ||
    !actions.some((a) => a.type === "start_run")
  )
    return;
  const clear = (s: GameState) =>
    !s.pendingChoice &&
    !s.run &&
    !s.runnerCostPenaltySupportWindow &&
    !s.winner &&
    s.timingPoint === "runner_action.main" &&
    s.randomCounter === state.randomCounter;
  const repair = (s: GameState, a: LegalAction) => {
    const next = cloneGameStateForAction(s);
    if (!executeMaintenanceAction(next, a))
      throw Error("income_run_repair_unbound");
    return next;
  };
  for (const id of runnerInstalledCardIds(state)) {
    const source = state.cardInstances[id]!;
    if (!source.rezzed) continue;
    const gains = incomeAbilities(state, id);
    if (
      !gains.length ||
      !activatedAbilityBindingsForDefinition(
        CARD_DEFINITIONS_BY_ID[source.definitionId]!,
      ).some((b) => prepaidRunEffect(b.ability))
    )
      continue;
    for (const { binding } of gains) {
      const isGain = (a: LegalAction) =>
        a.type === "activated_card_ability" &&
        a.source === id &&
        a.abilityRef?.sourceAbilityId === binding.sourceAbilityId;
      const heads = actions.filter((a) => {
        if (!source.maintenance) return isGain(a);
        if (a.type !== "repair_card") return false;
        if (a.source === id) return true;
        // A second repair is only considered for an installed program.
        return (
          state.runner.rig.programs.includes(a.source) &&
          !!state.cardInstances[a.source]?.maintenance
        );
      });
      for (const head of heads) {
        const repairing = head.type === "repair_card";
        if (!repairing && head.choiceRequirements?.length) continue;
        const first = repairing ? repair(state, head) : activate(state, head);
        if (!clear(first) || first.runner.clicks < 1) continue;
        const starts = first.cardInstances[id]!.maintenance
          ? offers(first)
              .filter((a) => a.type === "repair_card" && a.source === id)
              .map((a) => repair(first, a))
          : [first];
        for (const start of starts) {
          if (
            !clear(start) ||
            start.runner.clicks < 1 ||
            start.cardInstances[id]!.maintenance
          )
            continue;
          let frame = start;
          while (frame.runner.clicks > 1) {
            const action = offers(frame).find(isGain);
            if (!action) break;
            const next = activate(frame, action);
            if (!clear(next) || next.runner.clicks !== frame.runner.clicks - 1)
              break;
            frame = next;
          }
          if (frame.runner.clicks !== 1) continue;
          for (const a of offers(frame)) {
            const q = a.runnerPrepaidRunQuote;
            if (
              !q ||
              q.sourceCardInstanceId !== id ||
              q.stage !== "activation" ||
              q.activationCost.clicks !== 1 ||
              q.creditedGain <= 0 ||
              q.runStartAvailableWithoutSupport < q.runStartCreditCost
            )
              continue;
            const quote: Preparation = (head.runnerIncomeRunPreparation ??= {
              actionId: head.actionId,
              stateVersion: state.stateVersion,
              sourceCardInstanceId: head.source,
              clicksBefore: state.runner.clicks,
              creditsBefore: state.runner.credits,
              routes: [],
            });
            const before = repairing ? start : state;
            quote.routes.push({
              incomeSourceId: id,
              targetServerId: q.targetServerId,
              repairClicks: state.runner.clicks - before.runner.clicks,
              repairCredits: state.runner.credits - before.runner.credits,
              incomeClicks: before.runner.clicks - 1,
              incomeCredits: frame.runner.credits - before.runner.credits,
              activationCredits: q.activationCost.credits,
              creditedGain: q.creditedGain,
              entryCost: q.runStartCreditCost + q.runStartCreditLoss,
              remainingCredits: q.guaranteedNormalCreditsAfterStart,
            });
          }
        }
      }
    }
  }
}
