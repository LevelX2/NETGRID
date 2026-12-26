import { isRemoteServerId } from "@netgrid/shared";
import type { CorpAgendaWindow } from "./corp-agenda-recorder";
import type { CorpStrategyBatch } from "./corp-strategy-recorder";
import { matchesExecutedHead } from "./corp-ice-competition";

type Frame = CorpStrategyBatch["windows"][number];

// The head is a recommendation. For a randomized installation the Engine
// chooses the actual command, which may have a different destination.
export function explainIceInstallation(w: Frame, applied: CorpAgendaWindow) {
  const d = w.domain;
  const winner = w.comparison?.winner;
  const o = w.observation;
  if (!d || !winner || !o) throw Error("corp_explanation:ice_frame");
  const receipt = applied.iceInstall;
  const actual = d.legalIce.find((a) => a.actionId === applied.actionId);
  const draw = applied.selection === "engine_randomized_ice_install_selection";
  if (!actual && !receipt && !draw) return null;
  if (
    !actual ||
    !receipt ||
    applied.actionType !== "install_card" ||
    applied.actionIndex !== w.index ||
    applied.stateVersion !== o.version ||
    !matchesExecutedHead(winner, applied) ||
    receipt.source !== actual.ice
  )
    throw Error("corp_explanation:ice_receipt");

  const bound = (ice: (typeof d.legalIce)[number] | undefined) => {
    if (!ice) throw Error("corp_explanation:ice_target");
    const action = ice.actionId;
    const step = d.resources.steps.find((s) => s.actionId === action);
    const legal = o.legal.find((a) => a.action === action);
    if (
      !step ||
      !legal ||
      legal.type !== "install_card" ||
      legal.source !== ice.ice ||
      legal.site !== ice.fort ||
      step.type !== legal.type ||
      step.version !== o.version ||
      step.source !== ice.ice ||
      step.placement !== "ice" ||
      step.fort !== ice.fort
    )
      throw Error("corp_explanation:ice_target");
    return {
      action,
      site: ice.fort,
      source: ice.ice,
      card: legal.card,
      cost: step.cost,
    };
  };
  const command = bound(actual);
  const recommendation = draw
    ? bound(d.legalIce.find((a) => a.actionId === winner.actionId))
    : applied.selection === "direct"
      ? command
      : null;
  const { installed, draw: selected } = receipt;
  if (
    draw
      ? !selected ||
        selected.version !== o.version ||
        selected.step !== winner.step ||
        selected.action !== command.action ||
        selected.target !== command.site ||
        recommendation?.source !== command.source
      : selected !== null
  )
    throw Error("corp_explanation:ice_draw");
  if (
    installed !== null &&
    (command.site === "new_remote"
      ? !isRemoteServerId(installed) || installed !== receipt.created
      : installed !== command.site || receipt.created !== undefined)
  )
    throw Error("corp_explanation:ice_location");

  return { recommendation, command, installed, draw: selected };
}
