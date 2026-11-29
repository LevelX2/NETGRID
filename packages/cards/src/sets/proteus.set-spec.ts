import type { SetSpec } from "../contracts";

export const setSpec = {
  schemaVersion: "set-spec-v1",
  setId: "proteus",
  name: "Proteus",
  displayNames: { de: "Proteus", en: "Proteus", fr: "Proteus" },
  cardPoolRole: "addon",
  code: "proteus",
  sortOrder: 20,
  publication: { status: "active" },
} satisfies SetSpec;
