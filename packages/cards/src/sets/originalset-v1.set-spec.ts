import type { SetSpec } from "../contracts";

export const setSpec = {
  schemaVersion: "set-spec-v1",
  setId: "originalset-v1",
  name: "Originalset V1",
  displayNames: { de: "Originalset", en: "Original Set", fr: "Set original" },
  cardPoolRole: "base",
  code: "originalset-v1",
  sortOrder: 10,
  publication: { status: "active" },
} satisfies SetSpec;
