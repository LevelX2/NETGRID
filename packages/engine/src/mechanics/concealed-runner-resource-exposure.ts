import type { GameState, LegalAction } from "@netgrid/shared";
import {
  isConcealedRunnerResource,
  resolveHiddenRunnerResourceSlot,
} from "../game/view/card-view";
import { hiddenRunnerResourceSlotId } from "../game/view/hidden-card-slot";
import { hiddenRunnerResourceRevealPayload } from "../game/damage/damage-runtime-context";

export function concealedRunnerResourceExposureSlots(state: GameState) {
  return state.runner.rig.resources.flatMap((id, position) =>
    isConcealedRunnerResource(state, id)
      ? [{ slot: hiddenRunnerResourceSlotId(state, id), position }]
      : [],
  );
}

export function concealedRunnerResourceExposureTarget(
  state: GameState,
  action: LegalAction,
) {
  const slot = action.payload?.hiddenResourceSlotId;
  if (
    action.side !== "corp" ||
    typeof slot !== "string" ||
    action.payload?.hiddenRunnerResource !== true ||
    action.payload?.cardImplementationEffectKind !==
      "expose_concealed_runner_resource"
  )
    throw Error("concealed_runner_resource_target_invalid");
  const id = resolveHiddenRunnerResourceSlot(state, slot);
  if (!id) throw Error("concealed_runner_resource_target_expired");
  return id;
}

export function discloseConcealedRunnerResource(
  state: GameState,
  action: LegalAction,
) {
  const target = concealedRunnerResourceExposureTarget(state, action);
  // Exposure is a public receipt, not activation or a permanent change to the resource's face.
  return {
    ...hiddenRunnerResourceRevealPayload(state, target),
    concealedRunnerResourceExposed: true,
  };
}
