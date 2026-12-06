import type { SetSpec } from "../contracts";

export const setSpec = {
  schemaVersion: "set-spec-v1",
  setId: "repeat-intrusion-patterns",
  name: "Repeat Intrusion Patterns",
  displayNames: {
    de: "Repeat Intrusion Patterns",
    en: "Repeat Intrusion Patterns",
    fr: "Repeat Intrusion Patterns",
  },
  cardPoolRole: "addon",
  code: "RIP",
  sortOrder: 60,
  publication: {
    status: "active",
  },
} satisfies SetSpec;
