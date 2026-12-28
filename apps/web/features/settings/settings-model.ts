import {
  CARD_SCALE_PERCENT_MIN,
  CARD_SCALE_PERCENT_MAX,
  CARD_SCALE_PERCENT_STEP,
  HAND_SCALE_PERCENT_MIN,
  TOOLTIP_SCALE_PERCENT_MIN,
  type ApiAiPacingMode,
} from "@netgrid/shared";
import { isAppLocale, type AppLocale } from "../../i18n/locale";
import { DEFAULT_ACTION_PANEL_MODE } from "../../lib/player-defaults";

export const CARD_TOOLTIP_HOVER_DELAY_OPTIONS = [
  300, 500, 750, 1000, 1250, 1500,
] as const;
export const CARD_TOOLTIP_HOVER_OPEN_DELAY_MS = 1000;
export const CARD_TOOLTIP_HOVER_CLOSE_DELAY_MS = 120;
export const CARD_TOOLTIP_OUTSIDE_CARD_CLICK_CLOSE_DELAY_MS = 450;
export const CARD_TOOLTIP_PIN_EVENT = "netgrid:card-tooltip-pin";
export {
  CARD_SCALE_PERCENT_MIN,
  CARD_SCALE_PERCENT_MAX,
  CARD_SCALE_PERCENT_STEP,
  HAND_SCALE_PERCENT_MIN,
  TOOLTIP_SCALE_PERCENT_MIN,
};
export const CARD_SCALE_DEFAULT_PERCENT = 100;
export const CUE_AUTO_DISMISS_MIN_MS = 1000;
export const CUE_AUTO_DISMISS_MAX_MS = 10000;
export const CUE_AUTO_DISMISS_STEP_MS = 250;

export type AiPacingMode = ApiAiPacingMode;
export type CardDisplayMode = "placeholder" | "text-card" | "compact";
export type ChronicleDetailMode = "simple" | "medium" | "full";
export type ColorScheme = "black" | "white";
export type ResourceStripMode = "auto" | "on" | "off";
export type HandPlacement = "board" | "desktop";
export type ActionPanelMode = "docked" | "floating";
export type CueDisplayMode = "window" | "floating";
export type CueAutoDismissMs = number;
export type CardTooltipHoverDelayMs =
  (typeof CARD_TOOLTIP_HOVER_DELAY_OPTIONS)[number];
export type CardTooltipMode = "simple" | "enhanced" | "image";
export type CardLanguage = AppLocale;
export type CardImageSourcePreference = "netgrid" | "personal";
export type CardSetBadgeMode = "set" | "rarity" | "hidden";

export type CardTooltipSettings = {
  hoverOpenDelayMs: CardTooltipHoverDelayMs;
  mode: CardTooltipMode;
  language: CardLanguage;
};

export const scalableZones = [
  "handPercent",
  "archivePercent",
  "zonePercent",
  "boardPercent",
  "rigPercent",
  "specialZonePercent",
] as const;
export type ScalableZone = (typeof scalableZones)[number];
export type ScaleMinimums = Partial<Record<ScalableZone, number>>;

export type CardScaleSettings = {
  minimums?: ScaleMinimums;
  setMinimum?: (zone: ScalableZone, percent: number) => void;
  tooltipPercent: number;
  handPercent: number;
  archivePercent: number;
  zonePercent: number;
  boardPercent: number;
  rigPercent: number;
  specialZonePercent: number;
};

export function normalizeCueAutoDismissMs(value: unknown): CueAutoDismissMs {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric === 0) return 2500;
  const clamped = Math.max(
    CUE_AUTO_DISMISS_MIN_MS,
    Math.min(CUE_AUTO_DISMISS_MAX_MS, numeric),
  );
  return (
    Math.round(clamped / CUE_AUTO_DISMISS_STEP_MS) * CUE_AUTO_DISMISS_STEP_MS
  );
}

export function normalizeCueDisplayMode(value: unknown): CueDisplayMode {
  return value === "floating" || value === "window" ? value : "floating";
}

export function normalizeCardTooltipHoverDelayMs(
  value: unknown,
): CardTooltipHoverDelayMs {
  return CARD_TOOLTIP_HOVER_DELAY_OPTIONS.includes(
    value as CardTooltipHoverDelayMs,
  )
    ? (value as CardTooltipHoverDelayMs)
    : CARD_TOOLTIP_HOVER_OPEN_DELAY_MS;
}

export function normalizeCardTooltipMode(value: unknown): CardTooltipMode {
  return value === "simple" || value === "enhanced" || value === "image"
    ? value
    : "image";
}

export function normalizeCardLanguage(value: unknown): CardLanguage {
  return isAppLocale(value) ? value : "en";
}

export function normalizeCardImageSourcePreference(
  value: unknown,
): CardImageSourcePreference {
  return value === "personal" ? "personal" : "netgrid";
}

export function normalizeCardSetBadgeMode(value: unknown): CardSetBadgeMode | undefined {
  return value === "set" || value === "rarity" || value === "hidden"
    ? value
    : undefined;
}

export function resolveCardSetBadgeMode(
  showSetBadges: boolean,
  explicitMode: unknown,
  sealed: boolean,
): CardSetBadgeMode {
  if (!showSetBadges) return "hidden";
  return normalizeCardSetBadgeMode(explicitMode) ?? (sealed ? "rarity" : "set");
}

export function normalizeCardDisplayMode(value: unknown): CardDisplayMode {
  return value === "text-card" || value === "compact" || value === "placeholder"
    ? value
    : "placeholder";
}

export function normalizeChronicleDetailMode(
  value: unknown,
): ChronicleDetailMode {
  return value === "simple" || value === "medium" || value === "full"
    ? value
    : "simple";
}

export function normalizeAiPacingMode(value: unknown): AiPacingMode {
  return value === "manual" || value === "paced" || value === "fast"
    ? value
    : "paced";
}

export function normalizeResourceStripMode(value: unknown): ResourceStripMode {
  return value === "on" || value === "off" || value === "auto" ? value : "auto";
}

export function normalizeHandPlacement(value: unknown): HandPlacement {
  return value === "board" ? "board" : "desktop";
}

export function normalizeActionPanelMode(value: unknown): ActionPanelMode {
  return value === "floating" || value === "docked"
    ? value
    : DEFAULT_ACTION_PANEL_MODE;
}

export function normalizeCardScalePercent(
  value: unknown,
  min = CARD_SCALE_PERCENT_MIN,
  max = CARD_SCALE_PERCENT_MAX,
): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return CARD_SCALE_DEFAULT_PERCENT;
  const clamped = Math.max(min, Math.min(max, numeric));
  const snapped =
    Math.round(clamped / CARD_SCALE_PERCENT_STEP) * CARD_SCALE_PERCENT_STEP;
  return Math.max(min, Math.min(max, snapped));
}

export function parseActionCueSettings(stored: string) {
  const parsed = JSON.parse(stored) as Record<string, unknown>;
  return {
    enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : true,
    automaticEffectsEnabled:
      typeof parsed.automaticEffectsEnabled === "boolean"
        ? parsed.automaticEffectsEnabled
        : true,
    displayMode: normalizeCueDisplayMode(parsed.displayMode),
    autoDismissMs: normalizeCueAutoDismissMs(parsed.autoDismissMs),
  };
}
export function serializeActionCueSettings(
  settings: ReturnType<typeof parseActionCueSettings>,
): string {
  return JSON.stringify(settings);
}
