import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

export function requiresLastIceRezWindow(definitionId: number): boolean {
  const lifecycle =
    cardImplementationForDefinitionId(definitionId)?.lifecycle?.on_rez;
  return (
    lifecycle?.some((effect) => {
      if (effect.kind !== "replace_source_fort_cards_from_hq") return false;
      if (effect.rezTiming !== "after_runner_passed_last_ice_on_source_fort")
        throw new Error("Die Fort-Ersatzkarte hat kein gültiges Rez-Timing.");
      return true;
    }) ?? false
  );
}
