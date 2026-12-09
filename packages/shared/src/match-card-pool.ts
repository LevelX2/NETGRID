import {
  BASE_CARD_SET_ID,
  SELECTABLE_CARD_SETS,
  cardSetDisplayName,
  type CardSetLocale,
} from "./card-sets";
import type { GENERATED_CARD_SET_METADATA } from "./generated/card-set-metadata";

type PublicSet = Exclude<
  (typeof GENERATED_CARD_SET_METADATA)[number],
  { readonly cardPoolRole: "internal" }
>;
type CardPoolToken =
  | "originalset"
  | Exclude<PublicSet["setId"], "originalset-v1">;

/** At least one selected set; originalset (when selected) precedes sorted set IDs. */
export type ApiMatchCardPool = CardPoolToken | `${CardPoolToken}_${string}`;

export function matchCardPoolSetIds(pool: ApiMatchCardPool): readonly string[] {
  if (!isApiMatchCardPool(pool))
    throw new Error(`match_card_pool_invalid:${pool}`);
  return pool
    .split("_")
    .map((id) => (id === "originalset" ? BASE_CARD_SET_ID : id));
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
  const tokens = value.split("_");
  const setTokens = tokens[0] === "originalset" ? tokens.slice(1) : tokens;
  const available = new Set(
    SELECTABLE_CARD_SETS.filter((set) => set.setId !== BASE_CARD_SET_ID).map(
      (set) => set.setId,
    ),
  );
  if (setTokens.some((id) => !available.has(id))) return false;
  return [...new Set(setTokens)].sort().join("_") === setTokens.join("_");
}

export function matchCardPoolIncludes(
  pool: ApiMatchCardPool,
  setId: string,
): boolean {
  return matchCardPoolSetIds(pool).includes(setId);
}

export function matchCardPoolFromSelection(
  selection: Readonly<Record<string, boolean>>,
): ApiMatchCardPool {
  const selectedIds = Object.keys(selection).filter((id) => selection[id]);
  const available = new Set(SELECTABLE_CARD_SETS.map((set) => set.setId));
  if (selectedIds.some((id) => !available.has(id)))
    throw new Error(`match_card_pool_invalid:${selectedIds.join("_")}`);
  const selected = selectedIds.filter((id) => id !== BASE_CARD_SET_ID).sort();
  const pool = [
    ...(selection[BASE_CARD_SET_ID] ? ["originalset"] : []),
    ...selected,
  ].join("_");
  if (!isApiMatchCardPool(pool))
    throw new Error(`match_card_pool_invalid:${pool}`);
  return pool;
}
