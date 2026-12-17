import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { RunnerRunWindowActionAssessment } from "../../plans/runner-tactical-plan-contracts";
import {
  isVisibleHardEndRunSubroutine,
  visibleDirectDamageAmount,
} from "../../run-analysis/visible-subroutine-semantics";

/** Existing convert-run-window owner; never synthesizes a payment or a pass. */
export function assessResourceSacrificePass(
  input: AiDecisionInput,
  action: LegalAction,
): RunnerRunWindowActionAssessment | undefined {
  const p = action.payload;
  if (p?.cardImplementationEffectKind !== "pass_current_encountered_ice")
    return;
  const codes = ["runner_resource_sacrifice_pass_current_encounter"];
  const reject = (reason: string): RunnerRunWindowActionAssessment => ({
    admissible: false,
    evidenceCodes: [...codes, reason],
  });
  const rig = input.playerView.own.rig;
  const run = input.playerView.run;
  const ice = run?.encounteredIce;
  const source = rig?.find(
    (c) => c.instanceId === action.source && c.known && !c.maintenance,
  );
  const target = rig?.find(
    (c) =>
      c.instanceId === p.sacrificeCardId && c.known && c.type === "resource",
  );
  const rule =
    source?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(source.definitionId)?.engine.abilities?.find(
          (x) =>
            "capabilityKey" in x &&
            x.capabilityKey === p.cardImplementationAbilityKey,
        );
  if (
    input.side !== "runner" ||
    action.side !== "runner" ||
    action.type !== "activated_card_ability" ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    run?.phase !== "encounter_ice" ||
    !ice?.known ||
    !ice.rezzed ||
    ice.instanceId !== p.targetIceId ||
    ice.definitionId !== p.targetIceDefinitionId ||
    !source ||
    source.definitionId !== p.sourceDefinitionId ||
    !target ||
    !target.faceup ||
    typeof target.installCost !== "number" ||
    !Number.isSafeInteger(target.installCost) ||
    target.installCost < 0 ||
    typeof source.memoryCost !== "number" ||
    !Number.isSafeInteger(source.memoryCost) ||
    source.memoryCost < 0 ||
    p.targetDefinitionId !== target.definitionId ||
    p.targetCardId !== target.instanceId ||
    action.costs.length !== 1 ||
    action.costs[0]?.trashInstalledCardId !== target.instanceId ||
    rule?.kind !== "activated" ||
    rule.costs.length !== 2 ||
    !rule.costs.some((c) => c.kind === "remove_source" && c.amount === 1) ||
    !rule.costs.some(
      (c) =>
        c.kind === "trash_installed_card" &&
        c.scope === "runner_rig_resource" &&
        c.amount === 1,
    ) ||
    !rule.effects.some((e) => e.kind === "pass_current_encountered_ice")
  )
    return reject("unbound_cost_or_current_ice");
  const continuation = input.legalActions.find(
    (a) => a.type === "continue_run" && a.payload?.encounterContinue === true,
  );
  const remaining = continuation?.encounterRemainingSubroutineIds;
  const danger =
    continuation?.payload?.encounterWillEndRun === true ||
    ice.effectiveRunQuote?.subroutines.some(
      (subroutine) =>
        (!remaining || remaining.includes(subroutine.id)) &&
        (isVisibleHardEndRunSubroutine(subroutine) ||
          visibleDirectDamageAmount(subroutine) > 0),
    );
  if (!danger) return reject("no_visible_cost_to_continue");
  return {
    admissible: true,
    binding: "current_window",
    value: 640 - target.installCost * 28 - source.memoryCost * 5,
    evidenceCodes: codes,
  };
}
