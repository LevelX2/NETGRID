import { isRemoteServerId, type PublicGameEvent } from "@netgrid/shared";
import type { ChronicleTranslate } from "./types";

/** A continuation can refer implicitly to its group. An explicit different
 * location or an unbound label must remain visible. Never compare UI text. */
export function runTargetInHeading(
  groupServerId: string | null | undefined,
  payload: { serverId?: unknown; serverLabel?: unknown },
): boolean {
  return groupServerId != null &&
    (payload.serverId === groupServerId ||
      (payload.serverId === undefined && payload.serverLabel === undefined));
}

/** A breach can access a different fort than the run attacked. A label
 * alone cannot prove that the two locations are the same. */
export function accessLocation(
  groupServerId: string | null | undefined,
  payload: PublicGameEvent["publicPayload"],
) {
  return {
    grouped: groupServerId != null && payload.serverId === groupServerId,
    root: payload.accessOrigin === "central_root" ||
      (payload.accessedArea === "root" && payload.currentAccessGroup === "installed_upgrades"),
  };
}

export function chronicleServerLabel(
  value: string | undefined,
  translate: ChronicleTranslate,
): string {
  if (!value) return translate("server.unknown");
  if (/^archiv(?:es?)?$/i.test(value)) return translate("server.archives");
  if (/^(r&d|rd|f&e)$/i.test(value)) return translate("server.rd");
  if (/^hq$/i.test(value)) return translate("server.hq");
  if (value === "new_remote") return translate("server.newRemote");
  if (isRemoteServerId(value))
    return `${translate("server.remote")} ${value.slice(1)}`;
  return value.replace(/^Remote[_ ]?/i, `${translate("server.remote")} `);
}
