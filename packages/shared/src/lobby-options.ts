export const LOBBY_TAG_GROUPS = {
  experience: ["beginner", "advanced", "experienced"],
  style: ["relaxed", "ambitious", "competitive"],
  pace: ["leisurely", "normal", "fast"],
  goal: ["practice", "deckTest", "rules", "tournament"],
} as const;

export const MAX_LOBBY_TAGS = 3;
export type LobbyTag =
  (typeof LOBBY_TAG_GROUPS)[keyof typeof LOBBY_TAG_GROUPS][number];
export type LobbyOptions = {
  access: "public" | "pin" | "private";
  tags: LobbyTag[];
};

export function isLobbyPin(value: unknown): value is string {
  return typeof value === "string" && /^[0-9]{4}$/.test(value);
}

export function isLobbyOptions(value: unknown): value is LobbyOptions {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const { access, tags } = value as Partial<LobbyOptions>;
  if (
    Object.keys(value).some((key) => key !== "access" && key !== "tags") ||
    (access !== "public" && access !== "pin" && access !== "private") ||
    !Array.isArray(tags) ||
    tags.length > MAX_LOBBY_TAGS
  )
    return false;
  const groups = new Set<number>();
  for (const tag of tags) {
    const group = Object.values(LOBBY_TAG_GROUPS).findIndex(
      (values: readonly string[]) => values.includes(tag),
    );
    if (group === -1 || groups.has(group)) return false;
    groups.add(group);
  }
  return true;
}
