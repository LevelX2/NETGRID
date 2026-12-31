import type { AccessQueueEntry, ServerId } from "@netgrid/shared";

export type AccessQueueZone = AccessQueueEntry["zone"];

export function accessQueueZone(
  serverId: Exclude<ServerId, "new_remote">,
): AccessQueueZone {
  if (serverId === "rd") return "rd";
  if (serverId === "hq") return "hq";
  if (serverId === "archives") return "archives";
  return "remote_root";
}
