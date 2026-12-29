import type { CorpServer, GameState } from "@netgrid/shared";
import { runIsAtServerAfterPassingLastIce } from "../run/windows/after-passing-last-ice-window";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

export function fortReplacementRezWindow(
  state: GameState,
  server: CorpServer,
  previewDeclaration = false,
): boolean {
  const run = state.run;
  if (!run || server.kind !== "remote") return false;
  const movement = state.timingPoint === "run.movement_rez_window";
  if (movement && runIsAtServerAfterPassingLastIce(run, server)) return true;
  return (
    (movement ||
      (previewDeclaration && state.timingPoint === "run.approach_ice")) &&
    run.unprotectedDeclarationServerId === server.id &&
    run.attackedServerId === server.id &&
    run.position.kind === "server" &&
    run.position.serverId === server.id &&
    !run.lastPassedIceId &&
    !run.approachedIceId &&
    server.ice.length === 0
  );
}

export function requiresFortReplacementRezWindow(
  definitionId: number,
): boolean {
  const lifecycle =
    cardImplementationForDefinitionId(definitionId)?.lifecycle?.on_rez;
  return (
    lifecycle?.some((effect) => {
      if (effect.kind !== "replace_source_fort_cards_from_hq") return false;
      if (effect.rezTiming !== "after_last_ice_or_unprotected_run_declaration")
        throw new Error("Die Fort-Ersatzkarte hat kein gültiges Rez-Timing.");
      return true;
    }) ?? false
  );
}
