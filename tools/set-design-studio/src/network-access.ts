import { isIP } from "node:net";
import { timingSafeEqual } from "node:crypto";
import { ensure } from "./validation.ts";

export type StudioLanAccess = {
  address: string;
  prefixLength: number;
  accessKey: string;
};

function ipv4Number(address: string): number | undefined {
  if (isIP(address) !== 4) return undefined;
  return (
    address
      .split(".")
      .reduce((value, part) => value * 256 + Number(part), 0) >>> 0
  );
}
function normalizePeer(address: string): string {
  return address.startsWith("::ffff:") ? address.slice(7) : address;
}
function loopback(address: string): boolean {
  const peer = normalizePeer(address);
  return peer === "127.0.0.1" || peer === "::1";
}
export function isPrivateLanAddress(address: string): boolean {
  const value = ipv4Number(address);
  return (
    value !== undefined &&
    (value >>> 24 === 10 || value >>> 20 === 0xac1 || value >>> 16 === 0xc0a8)
  );
}

/** An explicit local LAN, with exact Host/Origin and owner pairing. No proxy headers. */
export function createStudioNetworkAccess(port: number, lan?: StudioLanAccess) {
  ensure(
    Number.isInteger(port) && port >= 1024 && port <= 65535,
    "INVALID_PORT",
    "Gültiger Studioport erforderlich.",
    422,
  );
  if (lan) {
    ensure(
      isPrivateLanAddress(lan.address),
      "INVALID_LAN_ADDRESS",
      "LAN-Zugriff benötigt eine ausdrücklich gewählte private IPv4-Adresse.",
      422,
    );
    ensure(
      Number.isInteger(lan.prefixLength) &&
        lan.prefixLength >= 8 &&
        lan.prefixLength <= 30,
      "INVALID_LAN_PREFIX",
      "LAN-Zugriff benötigt die tatsächliche IPv4-Präfixlänge zwischen 8 und 30.",
      422,
    );
    ensure(
      /^[0-9a-f]{64}$/.test(lan.accessKey),
      "INVALID_LAN_ACCESS_KEY",
      "LAN-Zugriff benötigt einen lokalen Zugriffsschlüssel mit 256 Bit.",
      422,
    );
  }
  const lanHost = lan ? `${lan.address}:${port}` : null;
  const hosts = new Set([
    `localhost:${port}`,
    `127.0.0.1:${port}`,
    `[::1]:${port}`,
    ...(lanHost ? [lanHost] : []),
  ]);
  const mask = lan ? (0xffffffff << (32 - lan.prefixLength)) >>> 0 : 0;
  const network = lan ? ipv4Number(lan.address)! & mask : 0;
  return {
    listenHost: lan ? "0.0.0.0" : "127.0.0.1",
    lanUrl: lan ? `http://${lan.address}:${port}` : null,
    lanEnabled: !!lan,
    allowedPeer(address: string): boolean {
      if (loopback(address)) return true;
      const peer = ipv4Number(normalizePeer(address));
      return (
        !!lan &&
        peer !== undefined &&
        isPrivateLanAddress(normalizePeer(address)) &&
        (peer & mask) === network
      );
    },
    allowedHost(host: string): boolean {
      return hosts.has(host.toLowerCase());
    },
    requiresPairing(address: string, host: string): boolean {
      return !loopback(address) || host.toLowerCase() === lanHost;
    },
    acceptsAccessKey(value: unknown): boolean {
      return (
        !!lan &&
        typeof value === "string" &&
        /^[0-9a-f]{64}$/.test(value) &&
        timingSafeEqual(
          Buffer.from(value, "hex"),
          Buffer.from(lan.accessKey, "hex"),
        )
      );
    },
  };
}
export type StudioNetworkAccess = ReturnType<typeof createStudioNetworkAccess>;
