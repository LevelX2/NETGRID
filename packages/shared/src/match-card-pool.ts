import {
  BASE_CARD_SET_ID,
  SELECTABLE_CARD_SETS,
  cardSetDisplayName,
  type CardSetLocale,
} from "./card-sets";

/** Required base pool followed by the selected canonical expansion IDs. */
export type ApiMatchCardPool = "originalset" | `originalset_${string}`;

export function matchCardPoolSetIds(pool: ApiMatchCardPool): readonly string[] {
  if (!isApiMatchCardPool(pool))
    throw new Error(`match_card_pool_invalid:${pool}`);
  return [BASE_CARD_SET_ID, ...pool.split("_").slice(1)];
}

export function matchCardPoolDisplayName(
  pool: ApiMatchCardPool,
  locale: CardSetLocale,
): string {
  return matchCardPoolSetIds(pool)
    .map((id) => cardSetDisplayName(id, locale))
    .join(" + ");
}

export function isApiMatchCardPool(value: unknown): value is ApiMatchCardPool {
  if (typeof value !== "string") return false;
  const [base, ...addons] = value.split("_");
  if (base !== "originalset") return false;
  const available = new Set(
    SELECTABLE_CARD_SETS.filter((set) => set.cardPoolRole === "addon").map(
      (set) => set.setId,
    ),
  );
  if (addons.some((id) => !available.has(id))) return false;
  return [...new Set(addons)].sort().join("_") === addons.join("_");
}

export function matchCardPoolIncludes(
  pool: ApiMatchCardPool,
  addon: string,
): boolean {
  return matchCardPoolSetIds(pool).includes(addon);
}

export function matchCardPoolFromAddons(
  addons: Readonly<Record<string, boolean>>,
): ApiMatchCardPool {
  const selected = Object.keys(addons)
    .filter((id) => addons[id] && id !== BASE_CARD_SET_ID)
    .sort();
  const pool = ["originalset", ...selected].join("_");
  if (!isApiMatchCardPool(pool))
    throw new Error(`match_card_pool_invalid:${pool}`);
  return pool;
}
