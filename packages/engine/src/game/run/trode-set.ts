import type {
  CardDefinition,
  GameState,
  SubroutineDefinition,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";

export function installedRunnerApHardwareSource(state: GameState) {
  return state.runner.rig.hardware.find(
    (cardId) =>
      cardImplementationForDefinitionId(definitionFor(state, cardId).id)
        ?.runnerUtilityLongtail?.kind === "access_point_subroutine_modifier",
  );
}

export function runnerHasTrodeSet(state: GameState): boolean {
  return installedRunnerApHardwareSource(state) !== undefined;
}

export function isAccessPointIce(ice: CardDefinition): boolean {
  return ice.subtypes.some((subtype) => subtype.toLowerCase() === "ap");
}

export function runIgnoresNetCoreDamage(
  state: GameState,
  damageType: string,
): boolean {
  return (
    state.run?.ignoreApSubroutinesAndNetCoreDamage === true &&
    (damageType === "net" || damageType === "core")
  );
}

export function trodeSetIgnoresSubroutine(
  state: GameState,
  iceDefinition: CardDefinition,
  subroutine: SubroutineDefinition,
): boolean {
  const active = state.run?.ignoreApSubroutinesAndNetCoreDamage === true;
  // Without a protection source, an ordinary encounter never needs an AP check.
  if (!active && !runnerHasTrodeSet(state)) return false;
  if (!isAccessPointIce(iceDefinition)) return false;
  if (active) return true;
  if (subroutine.type === "initiate_trace") return false;
  return !(
    (subroutine.type === "do_damage" || subroutine.type === "random_damage") &&
    (subroutine.damageType ?? "net") === "net"
  );
}

export function subroutineIsUnavailable(
  run: NonNullable<GameState["run"]>,
  index: number,
): boolean {
  return (
    run.brokenSubroutineIndexes.includes(index) ||
    run.resolvedSubroutineIndexes.includes(index) ||
    (run.ignoredSubroutineIndexes ?? []).includes(index)
  );
}
