const AI_DECISION_DEBUG_FORBIDDEN_KEY_PATTERN =
  /(?:privatePayload|cardInstances|fullGameState|FullState|sessionToken|reconnectToken|joinToken|tokenHash|privateDeckSnapshots|privateSealedSolo|decklist|deckList|deckContents|runnerDeck|corpDeck|opponentHand|opponentHq|hqContents|rdContents|rndContents|stackContents|handContents|deckCards|sessions?)/i;

const AI_DECISION_DEBUG_FORBIDDEN_VALUE_PATTERN =
  /(?:privatePayload|cardInstances|fullGameState|FullState|sessionToken|reconnectToken|joinToken|tokenHash|decklist|hidden-card|hidden-deck-card)/i;

export function sanitizeAiDecisionDebugJson(
  value: unknown,
  depth = 0,
  limits: { maxDepth: number; arrayEntries: number; objectEntries: number } = {
    maxDepth: 10,
    arrayEntries: 16,
    objectEntries: 32,
  },
): unknown {
  // Turn-planning phases contain bound support records and action nodes below
  // the existing plan-first envelope. The object/array size limits still bound
  // the payload, while this depth preserves the declared typed contract.
  if (depth > limits.maxDepth) return undefined;
  if (typeof value === "string") return sanitizeAiDecisionDebugString(value);
  if (typeof value === "number")
    return Number.isFinite(value) ? value : undefined;
  if (typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) {
    return value
      .slice(0, limits.arrayEntries)
      .map((entry) => sanitizeAiDecisionDebugJson(entry, depth + 1, limits))
      .filter((entry) => entry !== undefined);
  }
  if (!value || typeof value !== "object") return undefined;
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(
    value as Record<string, unknown>,
  ).slice(0, limits.objectEntries)) {
    if (AI_DECISION_DEBUG_FORBIDDEN_KEY_PATTERN.test(key)) {
      result[key] = "[redacted-debug-field]";
      continue;
    }
    const sanitized = sanitizeAiDecisionDebugJson(entry, depth + 1, limits);
    if (sanitized !== undefined) result[key] = sanitized;
  }
  return result;
}

export function recordHasExactStringFields(
  value: unknown,
  fields: readonly string[],
): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, fields) &&
    fields.every((field) => typeof candidate[field] === "string")
  );
}

export function hasOnlyAiPlanFirstFields(
  value: Record<string, unknown>,
  allowedFields: readonly string[],
): boolean {
  const allowed = new Set(allowedFields);
  return Object.keys(value).every((field) => allowed.has(field));
}

export function sanitizeAiDecisionDebugStringArray(
  value: unknown,
  limit = 16,
): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .slice(0, limit)
    .map((entry) => sanitizeAiDecisionDebugString(entry))
    .filter((entry): entry is string => entry !== undefined);
}

export function sanitizeAiDecisionDebugString(
  value: unknown,
): string | undefined {
  if (typeof value !== "string") return undefined;
  return AI_DECISION_DEBUG_FORBIDDEN_VALUE_PATTERN.test(value)
    ? "[redacted-debug-value]"
    : value;
}
