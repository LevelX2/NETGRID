import { gzipSync, gunzipSync } from "node:zlib";
import type { PerformanceGame } from "./deck-performance";

const maxOutputLength = 16 * 1024 * 1024;

export function packTurnText(text: string) {
  const bytes = Buffer.from(text);
  if (bytes.length > maxOutputLength)
    throw Error("performance_turns_too_large");
  return { storage: "lab-gzip-1", payload: gzipSync(bytes).toString("base64") };
}

export function unpackTurnText(text: string): string {
  const data = JSON.parse(text);
  if (Array.isArray(data)) return text;
  if (data?.storage !== "lab-gzip-1" || typeof data.payload !== "string")
    throw Error("performance_turns_unavailable");
  const packed = Buffer.from(data.payload, "base64");
  if (packed.toString("base64") !== data.payload)
    throw Error("performance_turns_invalid");
  return gunzipSync(packed, { maxOutputLength }).toString("utf8");
}

export function readPerformanceTurns(text: string): PerformanceGame["turns"] {
  const turns = JSON.parse(unpackTurnText(text));
  if (!Array.isArray(turns)) throw Error("performance_turns_invalid");
  return turns;
}
