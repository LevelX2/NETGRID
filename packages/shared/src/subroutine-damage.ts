import type { SubroutineType } from "./card-definitions";

type DamageSemanticSubroutine = {
  type: SubroutineType;
  modes?: readonly { subroutine: DamageSemanticSubroutine }[];
};

/** Works with current effective subroutines and recursively with their public
 * mode quotes. A Trace is exempt even when its success effect deals damage. */
export function nontraceSubroutineDealsDamage(subroutine: DamageSemanticSubroutine): boolean {
  switch (subroutine.type) {
    case "initiate_trace":
      return false;
    case "do_damage":
    case "random_damage":
    case "set_run_unbroken_subroutine_damage":
    case "set_next_encounter_unless_fully_break_damage":
      return true;
    case "choose_mode":
      return subroutine.modes?.some(({ subroutine: mode }) => nontraceSubroutineDealsDamage(mode)) ?? false;
    default:
      return false;
  }
}
