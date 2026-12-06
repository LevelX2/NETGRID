import type { SetSpec } from "../contracts";

export const setSpec = {
  schemaVersion: "set-spec-v1",
  setId: "chrysalid-matrix",
  name: "Chrysalid Matrix",
  displayNames: {
    de: "Chrysalid Matrix",
    en: "Chrysalid Matrix",
    fr: "Chrysalid Matrix",
  },
  cardPoolRole: "addon",
  code: "CM",
  sortOrder: 50,
  publication: {
    status: "active",
  },
} satisfies SetSpec;
