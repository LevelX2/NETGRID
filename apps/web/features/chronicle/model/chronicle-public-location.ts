import { isRemoteServerId, type CardDefinitionId, type PublicGameEvent } from "@netgrid/shared";
import type { ChronicleTranslate } from "./types";

/** Public installed-card positions use zero-based indexes in the event. */
export function exposedInstalledPosition(
  server: string | undefined, area: string | undefined, index: number | undefined,
  t: ChronicleTranslate,
): string {
  if (!server || (area !== "ice" && area !== "root") ||
      index === undefined || !Number.isSafeInteger(index) || index < 0)
    throw Error("chronicle_exposed_position_missing");
  return t("details.installedPosition", {
    server: chronicleServerLabel(server, t), area, position: index + 1,
  });
}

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

export function runStartStrengthSources(
  payload: PublicGameEvent["publicPayload"],
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
) {
  const sources = payload.runStartStrength?.sources;
  if (!sources?.length) throw Error("chronicle_run_start_strength_sources_missing");
  return sources.map(({ sourceDefinitionId, icePosition }) => {
    const card = name(sourceDefinitionId);
    if (!card || !Number.isSafeInteger(icePosition) || icePosition < 0)
      throw Error("chronicle_run_start_strength_source_unbound");
    return t("details.namedIceSlot", { card, position: icePosition + 1 });
  });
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
