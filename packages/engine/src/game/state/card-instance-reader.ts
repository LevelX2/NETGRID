import type { CardInstance, CardInstanceId } from "@netgrid/shared";

/** Direct record reader; unlike card-server-lookup this does not test ownership. */
export function mustInstanceFromRecord(
  source: Record<CardInstanceId, CardInstance>,
  id: CardInstanceId,
): CardInstance {
  const instance = source[id];
  if (!instance) throw new Error(`CardInstance fehlt: ${id}`);
  return instance;
}
