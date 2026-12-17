import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { isLobbyOptions, isLobbyPin, type LobbyOptions } from "@netgrid/shared";

export type LobbyPinVerifier = {
  nonce: string;
  digest: string;
  failures?: { count: number; until: number };
};

export class InvalidLobbyOptions extends Error {
  constructor() {
    super("invalid_lobby_options");
  }
}

function digest(secret: string, nonce: string, pin: string) {
  return createHmac("sha256", secret)
    .update("lobby-pin:" + nonce + ":" + pin)
    .digest();
}

export function createLobbyAccess(
  input: { lobbyOptions?: LobbyOptions; lobbyPin?: string; isPublic?: boolean },
  humanMatch: boolean,
  secret: string,
  inherited?: LobbyPinVerifier,
) {
  const options = input.lobbyOptions;
  if (options === undefined) {
    if (input.lobbyPin !== undefined || inherited)
      throw new InvalidLobbyOptions();
    return { isPublic: input.isPublic !== false };
  }
  if (!humanMatch || !isLobbyOptions(options)) throw new InvalidLobbyOptions();
  const isPublic = options.access !== "private";
  if (input.isPublic !== undefined && input.isPublic !== isPublic)
    throw new InvalidLobbyOptions();
  const lobbyOptions = { access: options.access, tags: [...options.tags] };
  if (options.access !== "pin") {
    if (input.lobbyPin !== undefined || inherited)
      throw new InvalidLobbyOptions();
    return { isPublic, lobbyOptions };
  }
  if (inherited && input.lobbyPin === undefined) {
    const { nonce, digest } = inherited;
    return { isPublic, lobbyOptions, lobbyPinVerifier: { nonce, digest } };
  }
  if (!isLobbyPin(input.lobbyPin)) throw new InvalidLobbyOptions();
  const nonce = randomBytes(16).toString("hex");
  return {
    isPublic,
    lobbyOptions,
    lobbyPinVerifier: {
      nonce,
      digest: digest(secret, nonce, input.lobbyPin).toString("hex"),
    },
  };
}

// The caller holds the match lock and persists a failed attempt before replying.
export function checkLobbyPin(
  verifier: LobbyPinVerifier,
  pin: string | undefined,
  secret: string,
  now: number,
) {
  const failures =
    verifier.failures && verifier.failures.until > now
      ? verifier.failures
      : { count: 0, until: now + 60_000 };
  if (failures.count >= 5) return "rate_limited";
  if (
    isLobbyPin(pin) &&
    timingSafeEqual(
      Buffer.from(verifier.digest, "hex"),
      digest(secret, verifier.nonce, pin),
    )
  )
    return "allowed";
  verifier.failures = { ...failures, count: failures.count + 1 };
  return "invalid_lobby_pin";
}
