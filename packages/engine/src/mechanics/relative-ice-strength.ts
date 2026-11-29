import type { CardInstanceId, GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { faceupRunnerControlledProgramIds } from "./runner-program-targets";

/** One current board rule shared by actual strength and all visible quotes. */
export function relativeIceStrengthBonusFor(
  state: GameState,
  iceId: CardInstanceId,
) {
  const instance = state.cardInstances[iceId];
  if (!instance) throw Error("relative_ice_source_missing");
  const profile = cardImplementationForDefinitionId(
    instance.definitionId,
  )?.relativeIce;
  const amount = profile?.strengthBonusPerCount;
  if (!profile || amount === undefined) return 0;
  if (!Number.isSafeInteger(amount) || amount <= 0)
    throw Error("relative_ice_strength_amount_invalid");
  if (profile.kind === "faceup_runner_controlled_programs_above_threshold") {
    if (!Number.isSafeInteger(profile.threshold) || profile.threshold! < 0)
      throw Error("relative_ice_program_threshold_invalid");
    return (
      Math.max(
        0,
        faceupRunnerControlledProgramIds(state).length - profile.threshold!,
      ) * amount
    );
  }
  if (profile.kind !== "rezzed_ice_outside_this_ice")
    throw Error("relative_ice_strength_family_unmodeled");
  if (instance.zone.side !== "corp" || instance.zone.zone !== "serverIce")
    return 0;
  const serverId = instance.zone.serverId;
  const server = state.corp.servers.find((s) => s.id === serverId);
  if (!server) throw Error("relative_ice_fort_missing");
  const index = server.ice.indexOf(iceId);
  if (index < 0) throw Error("relative_ice_position_missing");
  return (
    server.ice
      .slice(index + 1)
      .filter((id) => state.cardInstances[id]?.rezzed === true).length * amount
  );
}
