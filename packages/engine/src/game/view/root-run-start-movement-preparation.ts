import type {
  CorpRootRezPreparationQuote,
  CorpRunStartIceMoveTarget,
  GameState,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { quoteCorpRootRezCost } from "../payment/corp-rez-cost";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendCorpRunWindowCreditsBeforeRunForQuote } from "../payment/corp-run-credit-payment";
import { runStartOtherFortIceMoveGeometry } from "../run/run-start-other-fort-ice-move";
import { relocateRezzedCorpIce } from "../run/rezzed-ice-relocation";
import { corpBoardRunProjection } from "./corp-board-run-projection";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";

type Projection = Extract<
  CorpRootRezPreparationQuote,
  { kind: "run_start_ice_move" }
>["projection"];
/** Same paid source and geometry owners as real setup/use. Stops before a
 * future run, hidden information or any unsupported response. */
export function quoteRootRunStartMovement(
  state: GameState,
  installed: GameState,
  sourceId: string,
  serverId: string,
  window: {
    kind:
      | "move_rezzed_ice_from_other_fort_to_outermost_at_run_start"
      | "swap_rezzed_ice_between_forts_at_run_start";
    costs: readonly { kind: "credit"; amount: number }[];
  },
  rez: ((state: GameState, sourceId: string) => void) | undefined,
): Projection {
  const unknown = (reason: string): Projection => ({ complete: false, reason });
  if (state.run || state.trace) return unknown("current_run_not_preparation");
  if (hasUnprovenInstalledRunnerVisibility(state))
    return unknown("unproven_runner_visibility");
  const prepared = cloneGameStateForAction(installed),
    source = prepared.cardInstances[sourceId];
  if (
    !source ||
    source.zone.zone !== "serverRoot" ||
    source.zone.serverId !== serverId
  )
    throw Error("root_movement_preparation_source_unbound");
  if (!source.rezzed) {
    const price = quoteCorpRootRezCost(prepared, sourceId);
    if (prepared.corp.credits < price.finalCredits)
      return unknown("source_rez_not_funded");
    if (!rez) throw Error("root_movement_preparation_rez_owner_missing");
    rez(prepared, sourceId);
  }
  if (
    prepared.pendingChoice ||
    prepared.winner ||
    prepared.randomCounter !== state.randomCounter
  )
    return unknown("source_observation_required");
  const activation = window.costs[0]!.amount;
  if (corpGeneralCreditAvailability(prepared) < activation)
    return unknown("activation_not_funded");
  const donors = runStartOtherFortIceMoveGeometry(prepared, serverId),
    local = runStartOtherFortIceMoveGeometry(prepared, serverId, "same");
  const exchanges =
    window.kind === "swap_rezzed_ice_between_forts_at_run_start"
      ? local
      : [undefined];
  if (donors.length * exchanges.length > 32)
    return unknown("movement_projection_bound_exceeded");
  const before = corpBoardRunProjection(state),
    routes: Extract<Projection, { complete: true }>["routes"] = [];
  for (const donor of donors)
    for (const exchanged of exchanges) {
      const after = cloneGameStateForAction(prepared);
      const target: CorpRunStartIceMoveTarget = {
        sourceCardInstanceId: sourceId,
        sourceDefinitionId: source.definitionId,
        iceInstanceId: donor.cardInstanceId,
        iceDefinitionId: donor.definitionId,
        sourceServerId: donor.serverId,
        sourceIcePosition: donor.icePosition,
        targetServerId: serverId,
        targetIcePosition:
          exchanged?.icePosition ??
          after.corp.servers.find((s) => s.id === serverId)!.ice.length,
        creditCost: activation,
        ...(exchanged
          ? {
              exchangedIceInstanceId: exchanged.cardInstanceId,
              exchangedIceDefinitionId: exchanged.definitionId,
              sourceRootPosition: after.corp.servers
                .find((s) => s.id === serverId)!
                .root.indexOf(sourceId),
            }
          : {}),
      };
      spendCorpRunWindowCreditsBeforeRunForQuote(after, activation);
      relocateRezzedCorpIce(after, target);
      routes.push({
        target,
        after: corpBoardRunProjection(after),
        corpCreditsAfter: after.corp.credits,
      });
    }
  return { complete: true, before, routes };
}
