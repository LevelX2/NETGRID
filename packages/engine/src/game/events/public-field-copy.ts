import type { LegalAction } from "@netgrid/shared";

export type PublicPayload = NonNullable<LegalAction["payload"]>;

/** Payload fields that may become public, grouped by the value they must hold.
 * `flag` fields are published only when they are `true`. */
export type PublicFieldList = Partial<
  Record<"number" | "string" | "boolean" | "flag", readonly string[]>
>;

/** Publishes exactly the listed fields; any other payload field and any value
 * of an unexpected type stays private. */
export function copyPublicFields(
  payload: PublicPayload,
  context: Record<string, unknown>,
  fields: PublicFieldList,
): void {
  for (const type of ["number", "string", "boolean"] as const)
    for (const field of fields[type] ?? [])
      if (typeof payload[field] === type) context[field] = payload[field];
  for (const field of fields.flag ?? [])
    if (payload[field] === true) context[field] = true;
}
