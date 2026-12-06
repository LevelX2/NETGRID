import {
  isCardDefinitionId,
  type CorpIceRezPaymentSource,
} from "@netgrid/shared";

// Every reader of this shared shape uses the same closed boundary. A new
// Shared field must be considered here, including when it is optional.
const fields = {
  sourceCardInstanceId: true,
  sourceDefinitionId: true,
  available: true,
  availability: true,
  onEmpty: true,
  automaticAmount: true,
} satisfies Record<keyof CorpIceRezPaymentSource, true>;
const natural = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

/** Shape only: current zone, CardSpec policy and ledger remain owner bindings. */
export function validateCorpIceRezPaymentSourceFacts(
  value: unknown,
): CorpIceRezPaymentSource | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const source = value as Record<string, unknown>;
  if (
    Object.keys(source).some((key) => !Object.hasOwn(fields, key)) ||
    typeof source.sourceCardInstanceId !== "string" ||
    source.sourceCardInstanceId.length === 0 ||
    !isCardDefinitionId(source.sourceDefinitionId) ||
    !natural(source.available) ||
    source.available === 0 ||
    (source.availability !== "corp_scored" &&
      source.availability !== "corp_rezzed_root") ||
    (source.onEmpty !== "retain" && source.onEmpty !== "trash_source") ||
    (source.automaticAmount !== undefined &&
      (!natural(source.automaticAmount) ||
        source.automaticAmount > source.available))
  )
    return undefined;
  return {
    sourceCardInstanceId: source.sourceCardInstanceId,
    sourceDefinitionId: source.sourceDefinitionId,
    available: source.available,
    availability: source.availability,
    onEmpty: source.onEmpty,
    ...(source.automaticAmount !== undefined
      ? { automaticAmount: source.automaticAmount }
      : {}),
  };
}
