import { isRunId, type PublicGameEvent } from "@netgrid/shared";
import { SOCIAL_ENGINEERING_ID } from "./card-ids";
import { payloadBooleanValue, payloadNumberValue } from "./payload";

// Only the start described by the action belongs in its title. Other public
// starts (even on the same fort) keep their own effect identity.
export function cardRunOpening(event: PublicGameEvent) {
  const p = event.publicPayload;
  const action = p.actionType ?? event.type;
  const direct = action === "start_run" &&
    (p.requiredInstallRun === "start" || p.runnerEndRunPairStarted === true);
  const played = action === "play_event" && p.runnerEventRun === true;
  if (!direct && !played) {
    if (action !== "resolve_choice" || p.sourceDefinitionId !== SOCIAL_ENGINEERING_ID ||
        payloadBooleanValue(p, "autoPassChosenIce") !== true) return;
    const position = payloadNumberValue(p, "chosenIcePosition");
    if (position === undefined || !Number.isInteger(position) || position < 0) return;
  }
  if (p.runnerCostPenaltySupportWindowOpened === true) return;
  // A run's ID is the state version of the action that created it.
  // Never attach an earlier run by target or by order in the effect list.
  const current = (p.resolvedEffects ?? []).filter(e =>
    e.visibility === "public" && e.runId === event.stateVersionAfter,
  );
  const start = direct ? undefined : current.find(e => e.kind === "start_run");
  if (start && (!start.serverId || start.serverId !== p.serverId))
    throw Error("chronicle_card_run_start_unbound");
  const roll = current.find(e => e.reason === "cyber_psychosis_run_die");
  if (roll && (!isRunId(roll.runId) || (!direct && !start) ||
      !roll.serverId || !roll.attackedServerId ||
      roll.attackedServerId !== p.serverId || roll.kind !== "counter_change"))
    throw Error("chronicle_card_run_die_unbound");
  const redirectedFrom = roll && roll.serverId !== roll.attackedServerId
    ? roll.serverId : undefined;
  return { start, roll, redirectedFrom, ended: start?.endedRun === true ||
    (direct && p.result === "ended") };
}
