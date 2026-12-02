import {
  isRemoteServerId,
  type PublicGameEvent,
  type ServerId,
} from "@netgrid/shared";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";

/** Authored current companion: an actual public replacement invalidates the
 * old root's remembered identity. It makes no claim to replay the old match. */
export function withNewUnknownRemoteRoot(
  input: AiDecisionInputWithDeckCapabilities,
  serverId: ServerId,
): void {
  if (!isRemoteServerId(serverId))
    throw new Error("new_root_companion_requires_remote_server");
  const server = input.playerView.servers.find(
    (entry) => entry.id === serverId,
  );
  if (!server || server.root.length !== 1 || server.root[0]!.known)
    throw new Error("new_root_companion_requires_one_unknown_slot");
  const nextId =
    Math.max(
      0,
      ...input.eventTail.map((event) => event.eventId),
      ...input.playerView.publicEvents.map((event) => event.eventId),
    ) + 1;
  const event: PublicGameEvent = {
    eventId: nextId,
    type: "install_card",
    stateVersionBefore: input.playerView.stateVersion - 1,
    stateVersionAfter: input.playerView.stateVersion,
    turnSerial: Math.max(0, input.playerView.turnSerial! - 1),
    stateHashAfter: "fnv1a:00000000",
    visibilityClass: "private_to_side",
    publicPayload: {
      actor: "corp",
      actionType: "install_card",
      serverId,
      installPlacement: "root",
      replacedRootIndices: "0",
      rootReplacementSingleMainSlot: true,
    },
  };
  input.eventTail = [...input.eventTail, event];
  input.playerView.publicEvents = [...input.playerView.publicEvents, event];
  input.planningStateIdentity = buildPlanningStateIdentity(input);
}
