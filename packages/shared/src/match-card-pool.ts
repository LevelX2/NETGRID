export const MATCH_CARD_POOL_OPTIONS = [
  "originalset",
  "originalset_classic",
  "originalset_proteus",
  "originalset_classic_proteus",
  "originalset_maintenance_window",
  "originalset_classic_maintenance_window",
  "originalset_proteus_maintenance_window",
  "originalset_classic_proteus_maintenance_window",
] as const;

export type ApiMatchCardPool = (typeof MATCH_CARD_POOL_OPTIONS)[number];
export type MatchCardPoolAddon = "classic" | "proteus" | "maintenance-window";

export function isApiMatchCardPool(value: unknown): value is ApiMatchCardPool {
  return (
    typeof value === "string" &&
    (MATCH_CARD_POOL_OPTIONS as readonly string[]).includes(value)
  );
}

export function matchCardPoolIncludes(
  pool: ApiMatchCardPool,
  addon: MatchCardPoolAddon,
): boolean {
  return addon === "maintenance-window"
    ? pool.endsWith("_maintenance_window")
    : pool.split("_").includes(addon);
}

export function matchCardPoolFromAddons(
  addons: Record<MatchCardPoolAddon, boolean>,
): ApiMatchCardPool {
  return MATCH_CARD_POOL_OPTIONS[
    Number(addons.classic) +
      2 * Number(addons.proteus) +
      4 * Number(addons["maintenance-window"])
  ]!;
}
