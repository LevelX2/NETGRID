// Kartengrößen in Prozent. Jede Zone wächst vom Minimum bis zur Obergrenze.
export const DEFAULT_SCALE_SETTINGS = {
  minimums: {
    handPercent: 40,
    archivePercent: 25,
    zonePercent: 25,
    boardPercent: 40,
    rigPercent: 25,
    specialZonePercent: 25,
  },
  handPercent: 170,
  archivePercent: 50,
  zonePercent: 70,
  boardPercent: 80,
  rigPercent: 70,
  specialZonePercent: 100,
  tooltipPercent: 170,
};

// "floating" für ein verschiebbares Fenster, "docked" zum Andocken.
export const DEFAULT_ACTION_PANEL_MODE = "floating";
