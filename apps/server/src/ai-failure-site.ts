import { createHash } from "node:crypto";

const SITE = /^[a-f0-9]{8}$/;
const RELEVANT_FRAMES = 3;

/**
 * Identifies where an AI step failed so that different causes stay apart.
 * Only code positions and stable codes are hashed. Error messages, card data
 * and paths of the installation never enter the value.
 */
export function aiFailureSite(
  error: unknown,
  context: readonly string[] = [],
): string {
  const details =
    error && typeof error === "object"
      ? (error as Record<string, unknown>)
      : {};
  // The decision worker drops the stack and sends the finished value instead.
  if (isAiFailureSite(details.failureSite)) return details.failureSite;
  const parts = [
    typeof details.name === "string" ? details.name : typeof error,
    typeof details.code === "string" ? details.code : "",
    ...context,
    ...stackPositions(details.stack),
  ];
  return createHash("sha256")
    .update(parts.join("\n"))
    .digest("hex")
    .slice(0, 8);
}

export function isAiFailureSite(value: unknown): value is string {
  return typeof value === "string" && SITE.test(value);
}

function stackPositions(stack: unknown): string[] {
  if (typeof stack !== "string") return [];
  return stack
    .split("\n")
    .filter((line) => /^\s+at /.test(line))
    .map((line) =>
      line
        .trim()
        .replace(/[^\s()]+/g, (token) =>
          token.slice(
            Math.max(token.lastIndexOf("/"), token.lastIndexOf("\\")) + 1,
          ),
        ),
    )
    .slice(0, RELEVANT_FRAMES);
}
