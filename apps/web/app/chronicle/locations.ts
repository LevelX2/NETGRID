import {
  type Side,
  isRemoteServerId,
  type PublicResolvedGameEffect,
} from "@netgrid/shared";
import { stringValue, numberValue } from "./payload";

export function installLocation(
  serverLabel: string | undefined,
  zoneLabel: string | undefined,
  label: string | undefined,
): string {
  if (serverLabel)
    return zoneLabel === "ICE" ? ` vor ${serverLabel}` : ` in ${serverLabel}`;
  if (zoneLabel === "Rig") return " im Rig";
  if (zoneLabel === "Resource") return " als Resource";
  const area = installAreaFromLabel(label);
  if (area === "Remote") return " in einem Remote";
  if (area === "ICE") return " als ICE";
  return "";
}

export function installDestinationForTitle(
  actor: Side | undefined,
  serverLabel: string | undefined,
  zoneLabel: string | undefined,
  label: string | undefined,
): string {
  if (zoneLabel === "Resource") return " als Resource";
  if (actor === "runner" || zoneLabel === "Rig") return " im Rig";
  return installLocation(serverLabel, zoneLabel, label);
}

export function installAreaFromPayload(
  serverLabel: string | undefined,
  zoneLabel: string | undefined,
  label: string | undefined,
): string {
  if (zoneLabel) return zoneLabel;
  if (serverLabel) return /Remote/.test(serverLabel) ? "Remote" : serverLabel;
  return installAreaFromLabel(label);
}

function installAreaFromLabel(label: string | undefined): string {
  if (!label) return "Installation";
  if (/ice|vor/i.test(label)) return "ICE";
  if (/remote|außenserver|aussenserver|fort/i.test(label)) return "Remote";
  return "Installation";
}

export function advanceTitlePart(
  cardTitle: string | undefined,
  cardType: string | null | undefined,
  serverLabel: string | undefined,
  redacted: boolean,
): string {
  if (redacted || !cardTitle)
    return `eine Installation${serverLabel ? ` in ${serverLabel}` : ""} ausgebaut`;
  if (cardType === "agenda") return `das Projekt ${cardTitle} weiterentwickelt`;
  if (cardType === "asset") return `die Anlage ${cardTitle} ausgebaut`;
  if (cardType === "upgrade") return `das Upgrade ${cardTitle} ausgebaut`;
  return `${cardTitle} weiterentwickelt`;
}

export function displayServerLabel(
  label: string | undefined,
): string | undefined {
  if (!label) return undefined;
  if (label === "hq" || label === "HQ") return "HQ";
  if (/^(rd|r&d|f&e)$/i.test(label)) return "F&E";
  if (/^archiv(?:es?)?$/i.test(label)) return "Archiv";
  if (label === "new_remote") return "neuem Remote";
  if (isRemoteServerId(label)) return `Remote ${label.slice(1)}`;
  return label;
}

export function forcedRandomActionChronicleText(
  effect: PublicResolvedGameEffect,
): { title: string; chip: string } | undefined {
  const restriction = effect.restrictedActionFamily;
  if (restriction === "draw_card")
    return { title: "eine Karte ziehen", chip: "Karte ziehen" };
  if (restriction === "gain_credit")
    return { title: "1 Credit nehmen", chip: "1 Credit" };
  if (restriction === "start_run" || restriction === "start_run_remote") {
    const server = displayServerLabel(effect.serverLabel ?? effect.serverId);
    return {
      title: `einen Run auf ${server ?? "eine Tochter-Datenfestung"} starten`,
      chip: server ? `Run auf ${server}` : "Run auf Tochter-Datenfestung",
    };
  }
  if (restriction === "play_or_install_card")
    return {
      title:
        "eine zufällige Karte aus der Hand offenlegen und spielen oder installieren",
      chip: "Zufällige Handkarte",
    };
  return undefined;
}

export function exposedInstalledCardLocation(
  payload: Record<string, unknown>,
): { sentenceSuffix: string; chip: string } | undefined {
  const serverLabel = displayServerLabel(
    stringValue(payload.exposedServerLabel) ??
      stringValue(payload.exposedServerId),
  );
  if (!serverLabel) return undefined;
  const area = stringValue(payload.exposedArea);
  const exposedIndex = numberValue(payload.exposedIndex);
  const position =
    exposedIndex !== undefined &&
    Number.isInteger(exposedIndex) &&
    exposedIndex >= 0
      ? exposedIndex + 1
      : undefined;
  if (area === "ice") {
    const positionLabel = position ? `ICE ${position}` : "ICE";
    return {
      sentenceSuffix: ` als ${positionLabel} vor ${serverLabel}`,
      chip: `${serverLabel} · ${positionLabel}`,
    };
  }
  if (area === "root") {
    const positionLabel = position ? `Root ${position}` : "Root";
    return {
      sentenceSuffix: ` in ${serverLabel} · ${positionLabel}`,
      chip: `${serverLabel} · ${positionLabel}`,
    };
  }
  return {
    sentenceSuffix: ` in ${serverLabel}`,
    chip: serverLabel,
  };
}

export function accessServerLocationSuffix(
  serverLabel: string | undefined,
  accessOrigin?: string,
): string {
  if (!serverLabel) return "";
  if (accessOrigin === "central_root") return ` im ${serverLabel}-Root`;
  if (accessOrigin === "hq") return " in HQ";
  if (accessOrigin === "rd") return " in F&E";
  if (accessOrigin === "archives") return " im Archiv";
  if (serverLabel === "Archiv") return " im Archiv";
  return ` in ${serverLabel}`;
}

export function accessServerSourceSuffix(
  serverLabel: string | undefined,
  accessOrigin?: string,
): string {
  if (!serverLabel) return "";
  if (accessOrigin === "central_root") return ` aus dem ${serverLabel}-Root`;
  if (accessOrigin === "hq") return " aus HQ";
  if (accessOrigin === "rd") return " aus F&E";
  if (accessOrigin === "archives") return " aus dem Archiv";
  if (serverLabel === "Archiv") return " aus dem Archiv";
  return ` aus ${serverLabel}`;
}

export function accessChronicleLocationLabel(
  serverLabel: string | undefined,
  accessOrigin?: string,
): string | null {
  if (!serverLabel) return null;
  return accessOrigin === "central_root" ? `${serverLabel}-Root` : serverLabel;
}

export function accessServerStatusLabel(serverLabel: string): string {
  return `${serverLabel}-Zugriff`;
}

export function runTargetFromLabel(label: string | undefined): string {
  const match = label?.match(/Run auf (.+)$/i);
  return match?.[1]?.trim() || "einen Server";
}
