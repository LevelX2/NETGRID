import { isRemoteServerId } from "@netgrid/shared";
import type { CorpAgendaWindow } from "./corp-agenda-recorder";
import type { CorpStrategyBatch } from "./corp-strategy-recorder";
import { matchesExecutedHead } from "./corp-ice-competition";

type Frame = CorpStrategyBatch["windows"][number];

export function iceCommands(w: Frame) {
  const d = w.domain,
    o = w.observation;
  if (!d || !o) throw Error("corp_explanation:ice_frame");
  const actions = new Set(d.legalIce.map((a) => a.actionId));
  if (
    actions.size !== d.legalIce.length ||
    d.resources.steps.some(
      (s) => s.placement === "ice" && !actions.has(s.actionId),
    )
  )
    throw Error("corp_explanation:ice_actions");
  return d.legalIce.map((ice) => {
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
  });
}

// The head is a recommendation. For a randomized installation the Engine
// chooses the actual command, which may have a different destination.
export function explainIceInstallation(
  w: Frame,
  applied: CorpAgendaWindow,
  commands = iceCommands(w),
) {
  const winner = w.comparison?.winner;
  const receipt = w.iceInstall;
  const command = commands.find((a) => a.action === applied.actionId);
  const draw = applied.selection === "engine_randomized_ice_install_selection";
  if (!command && !receipt && !draw) return null;
  if (
    !winner ||
    !command ||
    !receipt ||
    applied.actionType !== "install_card" ||
    applied.actionIndex !== w.index ||
    applied.stateVersion !== w.before.stateVersion ||
    !matchesExecutedHead(winner, applied) ||
    receipt.version !== applied.stateVersion ||
    receipt.action !== command.action ||
    receipt.source !== command.source
  )
    throw Error("corp_explanation:ice_receipt");
  const recommendation = draw
    ? commands.find((a) => a.action === winner.actionId)
    : applied.selection === "direct"
      ? command
      : null;
  if (recommendation === undefined) throw Error("corp_explanation:ice_draw");
  const { installed, draw: selected } = receipt;
  if (
    draw
      ? !selected ||
        selected.version !== applied.stateVersion ||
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

  return {
    recommendation,
    command,
    installed,
    draw: selected,
  };
}
