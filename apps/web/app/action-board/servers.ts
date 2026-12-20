import { type Side, isRemoteServerId } from "@netgrid/shared";
import { actionPresentationText } from "../../i18n/action-presentation";
import { normalizeVisibleTerms } from "./terminology";
import type { AppLocale } from "../../i18n/locale";
import {
  type LegalAction,
  type VisibleChoiceOption,
  optionServer,
} from "../../lib/presented-player-view";

export function serverBoardRows<T extends { id: string }>(
  servers: T[],
  viewerSide: Side,
): Array<{ kind: "remotes" | "centrals"; servers: T[] }> {
  const centralOrder = new Map([
    ["hq", 0],
    ["rd", 1],
    ["archives", 2],
  ]);
  const central = servers
    .filter((server) => centralOrder.has(server.id))
    .sort(
      (left, right) => centralOrder.get(left.id)! - centralOrder.get(right.id)!,
    );
  const remotes = servers
    .filter((server) => isRemoteServerId(server.id))
    .sort(
      (left, right) => Number(left.id.slice(1)) - Number(right.id.slice(1)),
    );
  const other = servers.filter(
    (server) => !centralOrder.has(server.id) && !isRemoteServerId(server.id),
  );
  const centralRow = { kind: "centrals" as const, servers: central };
  const remoteRow = {
    kind: "remotes" as const,
    servers: [...remotes, ...other],
  };
  return viewerSide === "corp"
    ? [remoteRow, centralRow]
    : [centralRow, remoteRow];
}

export function serverDisplayLabel(serverIdOrLabel: string): string {
  if (serverIdOrLabel === "hq" || serverIdOrLabel === "HQ") return "HQ";
  if (/^(rd|r&d|f&e)$/i.test(serverIdOrLabel))
    return actionPresentationText("de", "serverRd");
  if (/^archiv(?:es?)?$/i.test(serverIdOrLabel))
    return actionPresentationText("de", "serverArchives");
  if (serverIdOrLabel === "new_remote") return "neuem Remote";
  const remote = /^r(\d+)$/.exec(serverIdOrLabel);
  if (remote?.[1]) return `Remote ${remote[1]}`;
  return normalizeVisibleTerms(serverIdOrLabel);
}

export function localizedServerDisplayLabel(
  serverIdOrLabel: string,
  locale: AppLocale,
): string {
  if (locale === "de") return serverDisplayLabel(serverIdOrLabel);
  if (locale === "fr" && /^(hq|QG)$/i.test(serverIdOrLabel)) return "QG";
  if (serverIdOrLabel === "hq" || serverIdOrLabel === "HQ") return "HQ";
  const central = /^(rd|r&d|f&e|archiv(?:es?)?)(-root)?$/i.exec(
    serverIdOrLabel,
  );
  if (central) {
    const key = /^archiv/i.test(central[1]!) ? "serverArchives" : "serverRd";
    const label = actionPresentationText(locale, key);
    return central[2] ? `${label}-Root` : label;
  }
  if (serverIdOrLabel === "new_remote")
    return actionPresentationText(locale, "serverNewRemote");
  const remote = /^(?:r|Remote )(\d+)$/.exec(serverIdOrLabel);
  if (remote?.[1])
    return actionPresentationText(locale, "serverRemote", {
      number: remote[1],
    });
  return serverIdOrLabel;
}

export function serverTargetIdForAction(action: LegalAction): string | null {
  const payload = action.payload;
  const targetServerId = payload?.targetServerId;
  if (typeof targetServerId === "string") return targetServerId;
  const selectedServerId = payload?.selectedServerId;
  if (typeof selectedServerId === "string") return selectedServerId;
  const serverId = payload?.serverId;
  return typeof serverId === "string" ? serverId : null;
}

export function serverTargetIdForChoiceOption(
  option: VisibleChoiceOption,
  serverIds: readonly string[],
): string | null {
  const isKnownServer = (value: string): boolean =>
    value === "new_remote" || serverIds.includes(value);
  if (typeof option.value === "string" && isKnownServer(option.value))
    return option.value;
  const serverId = optionServer(option);
  return serverId && isKnownServer(serverId) ? serverId : null;
}
