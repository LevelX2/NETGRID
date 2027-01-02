export const PORTRAIT_GROUPS = ["runner", "corp", "neutral"] as const;
export type PortraitGroup = (typeof PORTRAIT_GROUPS)[number];
export const DEFAULT_PORTRAIT_ID = "netgrid";
export type PortraitId =
  | typeof DEFAULT_PORTRAIT_ID
  | `${PortraitGroup}-${number}`;

export function portraitIds(group: PortraitGroup): PortraitId[] {
  return Array.from({ length: 24 }, (_, i) => `${group}-${i + 1}` as const);
}

const portraits = new Set<string>(PORTRAIT_GROUPS.flatMap(portraitIds));
export function isPortraitId(value: unknown): value is PortraitId {
  return (
    value === DEFAULT_PORTRAIT_ID ||
    (typeof value === "string" && portraits.has(value))
  );
}

type Check = (value: unknown) => boolean;
const choice =
  (...choices: unknown[]): Check =>
  (value) =>
    choices.includes(value);
const bool = choice(true, false);
const optional =
  (check: Check): Check =>
  (value) =>
    value === undefined || check(value);
const level: Check = (v) => typeof v === "number" && v >= 0 && v <= 1;
const step =
  (min: number, max: number, by: number): Check =>
  (v) =>
    typeof v === "number" && v >= min && v <= max && v % by === 0;
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const shape =
  (fields: Record<string, Check>): Check =>
  (v) =>
    record(v) &&
    Object.keys(v).length === Object.keys(fields).length &&
    Object.entries(fields).every(
      ([key, check]) => Object.hasOwn(v, key) && check(v[key]),
    );
const json = (check: Check) => (raw: string) => {
  try {
    return check(JSON.parse(raw));
  } catch {
    return false;
  }
};
export const INSTALL_HIGHLIGHT_MIN_SECONDS = 1;
export const INSTALL_HIGHLIGHT_MAX_SECONDS = 30;

// The smallest size at which a card remains readable. Cards shrink to it on
// their own when space runs out, so it is also the lowest selectable maximum.
export const BOARD_SCALE_PERCENT_MIN = 65;
export const HAND_SCALE_PERCENT_MIN = 60;
export const TOOLTIP_SCALE_PERCENT_MIN = 50;
export const CARD_SCALE_PERCENT_MAX = 170;
export const CARD_SCALE_PERCENT_STEP = 5;

const scaleFrom = (min: number) =>
  step(min, CARD_SCALE_PERCENT_MAX, CARD_SCALE_PERCENT_STEP);
// Profiles saved before the sizes were combined hold a range per zone. The
// next ordinary profile write replaces them.
const retiredZones = {
  handPercent: scaleFrom(40),
  archivePercent: scaleFrom(25),
  zonePercent: scaleFrom(25),
  boardPercent: scaleFrom(25),
  rigPercent: scaleFrom(25),
  specialZonePercent: scaleFrom(25),
};
const language = choice("en", "de", "fr");
const validators = {
  portrait: isPortraitId,
  theme: choice("black", "white"),
  cards: choice("placeholder", "compact", "text-card"),
  pacing: choice("paced", "manual", "fast"),
  actionCardPreview: choice("true", "false"),
  chronicle: choice("simple", "medium", "full"),
  images: json((value) => {
    const fields = {
      cardLanguage: language,
      cardImageSourcePreference: choice("personal", "netgrid"),
      showSetBadges: bool,
    };
    if (shape(fields)(value)) return true;
    return (
      record(value) &&
      shape({ ...fields, setBadgeMode: choice("set", "rarity", "hidden") })(value) &&
      value.showSetBadges === (value.setBadgeMode !== "hidden")
    );
  }),
  tooltips: json(
    shape({
      hoverOpenDelayMs: choice(300, 500, 750, 1000, 1250, 1500),
      mode: choice("simple", "enhanced", "image"),
      language,
    }),
  ),
  cues: json(
    shape({
      enabled: bool,
      automaticEffectsEnabled: bool,
      displayMode: choice("floating", "window"),
      autoDismissMs: step(1000, 10000, 250),
    }),
  ),
  audio: json(
    shape({
      enabled: bool,
      volume: level,
      mix: shape({
        actions: level,
        warnings: level,
        music: level,
        menuMusic: level,
      }),
    }),
  ),
  gameplay: json((stored) => {
    // Profiles saved before the board had a single layout still name these
    // choices. The next ordinary profile write drops them.
    const {
      resourceStripMode, fortColumns, handInfo, boardView,
      installHighlightEnabled, installHighlightSeconds, ...value
    } = record(stored) ? stored : {};
    if (
      !optional(choice("auto", "on", "off"))(resourceStripMode) ||
      !optional(bool)(fortColumns) ||
      !optional(bool)(handInfo) ||
      !optional(bool)(installHighlightEnabled) ||
      !optional(step(INSTALL_HIGHLIGHT_MIN_SECONDS, INSTALL_HIGHLIGHT_MAX_SECONDS, 1))(installHighlightSeconds) ||
      // Missing in profiles saved before the wide board view.
      !optional(choice("tall", "wide"))(boardView)
    )
      return false;
    const validate = shape({
      autoEndTurnEnabled: bool,
      autoCorpMandatoryDrawEnabled: bool,
      autoDiscardEnabled: bool,
      windowHoldMode: choice("off", "normal", "reinforced"),
      topbarStickyEnabled: bool,
      cyberspaceBackgroundEnabled: bool,
      handPlacement: choice("desktop", "board"),
      iceOverlap: (v) => v === "auto" || step(0, 60, 1)(v),
      actionPanelMode: choice("docked", "floating"),
      exposedCardHighlightEnabled: bool,
      playableHandHighlightEnabled: bool,
    });
    // The next ordinary profile write replaces the immediately preceding
    // personal preference format with the three-level setting.
    if (
      !Object.hasOwn(value, "windowHoldMode") &&
      typeof value.priorityWindowHoldEnabled === "boolean"
    ) {
      const { priorityWindowHoldEnabled, ...fields } = value;
      return validate({
        ...fields,
        windowHoldMode: priorityWindowHoldEnabled ? "normal" : "off",
      });
    }
    return validate(value);
  }),
  sizes: json(
    (v) =>
      shape({
        tooltipPercent: scaleFrom(TOOLTIP_SCALE_PERCENT_MIN),
        handPercent: scaleFrom(HAND_SCALE_PERCENT_MIN),
        boardPercent: scaleFrom(BOARD_SCALE_PERCENT_MIN),
      })(v) ||
      (record(v) &&
        shape({
          ...retiredZones,
          tooltipPercent: scaleFrom(TOOLTIP_SCALE_PERCENT_MIN),
          minimums: (m) =>
            record(m) &&
            Object.entries(m).every(
              ([key, low]) =>
                Object.hasOwn(retiredZones, key) &&
                retiredZones[key as keyof typeof retiredZones](low) &&
                Number(low) <= Number(v[key]),
            ),
        })(v)),
  ),
};
export type ProfileOption = keyof typeof validators;
export type ProfileOptions = Partial<Record<ProfileOption, string>> & {
  portrait?: PortraitId;
};
export function isProfileOptions(v: unknown): v is ProfileOptions {
  return (
    record(v) &&
    Object.entries(v).every(
      ([key, raw]) =>
        Object.hasOwn(validators, key) &&
        typeof raw === "string" &&
        raw.length <= 2048 &&
        validators[key as ProfileOption](raw),
    )
  );
}
