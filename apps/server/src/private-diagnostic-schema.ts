const technicalKeys = new Set([
  "occurredAt", "area", "language", "environment", "online", "side", "stateVersion", "matchVersion", "reason",
]);
const areas = new Set([
  "home", "match", "lobby", "decks", "cards", "settings", "catalog", "profile", "statistics",
  "deckbuilder", "about", "other", "game", "play", "games", "recent", "options", "account",
]);
const reasons = new Set([
  "ai_decision_failed", "ai_exception", "action_exception", "engine_rejected",
  "ai_engine_action_rejected", "ai_decision_action_not_legal",
]);

export function isDiagnosticUtc(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const time = new Date(value);
  return Number.isFinite(time.getTime()) && time.toISOString() === value;
}

export function isDiagnosticTechnical(value: unknown): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some((key) => !technicalKeys.has(key))
    || !isDiagnosticUtc(record.occurredAt)
    || typeof record.area !== "string" || !areas.has(record.area)) return false;
  const optional = (key: string, test: (item: unknown) => boolean) =>
    !Object.hasOwn(record, key) || test(record[key]);
  const version = (version: unknown) =>
    typeof version === "number" && Number.isSafeInteger(version) && version >= 0;
  return optional("language", (v) => typeof v === "string" && /^(?:de|en|fr)(?:-[A-Z]{2})?$/.test(v))
    && optional("environment", (v) => v === "desktop" || v === "mobile" || v === "unknown")
    && optional("online", (v) => typeof v === "boolean")
    && optional("side", (v) => v === "corp" || v === "runner")
    && optional("stateVersion", version)
    && optional("matchVersion", version)
    && optional("reason", (v) => typeof v === "string" && reasons.has(v));
}
