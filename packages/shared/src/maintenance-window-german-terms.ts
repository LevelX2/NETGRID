/** Printed classifications for the German Wartungsfenster edition. */
export const maintenanceWindowGermanCardTerms: {
  readonly type: Readonly<Partial<Record<string, string>>>;
  readonly subtype: Readonly<Partial<Record<string, string>>>;
} = {
  type: { asset: "Datenknoten", event: "Vorbereitung" },
  subtype: {
    icebreaker: "ICE-Brecher",
    wall: "Mauer",
    code_gate: "Code-Tor",
    sentry: "Wächter",
  },
};
