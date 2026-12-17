import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";
import {
  finiteBreakerDemand,
  hasHardwareSale,
} from "../hand-development/hardware-demand";

// The Run owner binds the search before seeing any private results. Reassess
// only the actual installation options exposed in the subsequent selection.
export function runnerHardwareSearchSelection(
  input: AiDecisionInput,
  action: LegalAction,
): string[] {
  const { pendingChoice: choice, run, own, stateVersion } = input.playerView;
  const source = choice?.sourceCardDefinitionId
    ? planningCardByDefinitionId(choice.sourceCardDefinitionId)
    : undefined;
  const grants = source?.engine.abilities
    ?.flatMap((a) => a.effects)
    .filter(
      (e) =>
        e.kind === "make_run" &&
        e.successfulRunHardwareInstallMaxCost !== undefined,
    );
  const grant = grants?.[0];
  const invalid = () =>
    unresolvedChoiceFailure(
      input,
      action,
      "The successful run must bind the current search, private hardware options and printed price limit.",
    );
  if (
    !choice ||
    !run?.successful ||
    run.phase !== "access" ||
    !choice.sourceCardInstanceId ||
    choice.choiceId !== `${choice.source}:${run.runId}:${stateVersion}` ||
    choice.stateVersion !== stateVersion ||
    choice.side !== "runner" ||
    choice.kind !==
      (choice.source === "successful_run.search_stack_hardware"
        ? "select_option"
        : "select_cards") ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !choice.options.some((o) => o.id === "decline" && o.value === "decline") ||
    !action.choiceRequirements?.some((r) => r.choiceId === choice.choiceId) ||
    grants?.length !== 1 ||
    grant?.kind !== "make_run" ||
    grant.successfulRunHardwareInstallMaxCost === undefined
  )
    throw invalid();
  const limit = grant.successfulRunHardwareInstallMaxCost;
  if (choice.source === "successful_run.search_stack_hardware") {
    if (
      choice.visibility !== "public" ||
      choice.options.length !== 2 ||
      !choice.options.some((o) => o.id === "search" && o.value === "search")
    )
      throw invalid();
    return [own.stackOrRdCount > 0 ? "search" : "decline"];
  }
  if (
    choice.source !== "successful_run.install_stack_hardware" ||
    choice.visibility !== "hidden_info_barrier"
  )
    throw invalid();
  const rig = own.rig ?? [];
  const sell = hasHardwareSale(input);
  const options = choice.options
    .filter((o) => o.id !== "decline" && o.selectable !== false)
    .map((o) => {
      const id = o.metadata?.targetDefinitionId;
      const def = id ? planningCardByDefinitionId(id) : undefined;
      const price = def?.engine.characteristics.numeric.installCost;
      if (
        !id ||
        def?.cardType !== "hardware" ||
        def.side !== "runner" ||
        !o.card?.known ||
        o.card.instanceId !== o.id ||
        o.card.definitionId !== id ||
        o.id !== o.value ||
        o.metadata?.targetCardInstanceId !== o.id ||
        o.metadata.targetServerId !== run.attackedServerId ||
        price == null ||
        price > limit
      )
        throw invalid();
      const duplicate = rig.some((c) => c.definitionId === id);
      const pool = finiteBreakerDemand(input, id, 0);
      const onInstall = def.engine.lifecycle?.on_install;
      const replenishes = !!onInstall?.length;
      const replacesDeck =
        def.engine.characteristics.subtypes.includes("deck") &&
        rig.some((c) => c.type === "hardware" && c.subtypes?.includes("deck"));
      // Avoid sacrificing a working deck. Prefer an actionable breaker pool,
      // a repeatable installation payoff or a new capability over a spare copy.
      const value = replacesDeck
        ? -1
        : (pool ? 50 : 0) +
          (replenishes ? 20 : 0) +
          (duplicate ? 0 : 10) +
          (sell ? 5 : 0) +
          price;
      return { id: o.id, value };
    });
  options.sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
  const selected = options[0];
  return [selected && selected.value > 0 ? selected.id : "decline"];
}
