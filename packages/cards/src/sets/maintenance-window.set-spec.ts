import type { SetSpec } from "../contracts";

export const setSpec = {
  schemaVersion: "set-spec-v1",
  setId: "maintenance-window",
  name: "Wartungsfenster / Maintenance Window",
  displayNames: {
    de: "Wartungsfenster",
    en: "Maintenance Window",
    fr: "Fenêtre de maintenance",
  },
  cardPoolRole: "addon",
  code: "MW",
  sortOrder: 40,
  publication: { status: "active" },
} satisfies SetSpec;
