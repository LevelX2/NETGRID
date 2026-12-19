import { randomBytes, randomInt } from "node:crypto";

export function drawLobbySideSwap() {
  return randomInt(2) === 1;
}

export class MatchSeedError extends Error {
  readonly code = "bad_request";
  readonly diagnosticCode = "match_seed_forbidden";
  constructor() {
    super("match_seed_forbidden");
  }
}

// Check raw JSON before request parsers discard unknown fields and nulls.
export function containsSeed(input: unknown): boolean {
  const pending = [input];
  while (pending.length) {
    const value = pending.pop();
    if (!value || typeof value !== "object") continue;
    if (Object.hasOwn(value, "seed")) return true;
    for (const child of Object.values(value))
      if (child && typeof child === "object") pending.push(child);
  }
  return false;
}

export function isHumanMatch(input: { playMode?: unknown; mode?: unknown }) {
  return (
    input.playMode !== "human_vs_ai" &&
    input.mode !== "human_runner_vs_corp_ai" &&
    input.mode !== "human_corp_vs_runner_ai" &&
    input.mode !== "ai_vs_ai"
  );
}

export function newMatchSeed(input: {
  playMode?: unknown;
  mode?: unknown;
  seed?: string;
}) {
  if (isHumanMatch(input)) {
    if (containsSeed(input)) throw new MatchSeedError();
    return randomBytes(32).toString("hex");
  }
  return input.seed?.trim() || "match-seed_" + randomBytes(8).toString("hex");
}
