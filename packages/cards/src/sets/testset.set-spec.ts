import type { SetSpec } from "../contracts";

export const setSpec = {
  schemaVersion: "set-spec-v1",
  setId: "testset",
  name: "NETGRID Testset",
  displayNames: { de: "Testkarten", en: "Test cards", fr: "Cartes de test" },
  cardPoolRole: "internal",
  code: "testset",
  sortOrder: 0,
  publication: { status: "active" },
} satisfies SetSpec;
