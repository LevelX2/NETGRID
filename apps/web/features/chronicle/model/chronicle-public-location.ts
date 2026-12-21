import { isRemoteServerId } from "@netgrid/shared";
import type { ChronicleTranslate } from "./types";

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
