export const PORTRAIT_GROUPS = ["runner", "corp", "neutral"] as const;
export type PortraitGroup = (typeof PORTRAIT_GROUPS)[number];
export type PortraitId = `${PortraitGroup}-${number}`;

export function portraitIds(group: PortraitGroup): PortraitId[] {
  return Array.from({ length: 24 }, (_, i) => `${group}-${i + 1}` as const);
}

const portraits = new Set<string>(PORTRAIT_GROUPS.flatMap(portraitIds));
export function isPortraitId(value: unknown): value is PortraitId {
  return typeof value === "string" && portraits.has(value);
}

type Check = (value: unknown) => boolean;
const choice =
  (...choices: unknown[]): Check =>
  (value) =>
    choices.includes(value);
const bool = choice(true, false);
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
const percent = step(50, 170, 5);
const zones = {
  handPercent: percent,
  archivePercent: percent,
  zonePercent: percent,
  boardPercent: percent,
  rigPercent: percent,
  specialZonePercent: percent,
};
const language = choice("en", "de", "fr");
const validators = {
  portrait: isPortraitId,
  theme: choice("black", "white"),
  cards: choice("placeholder", "compact", "text-card"),
  pacing: choice("paced", "manual", "fast"),
  chronicle: choice("simple", "medium", "full"),
  images: json(
    shape({
      cardLanguage: language,
      cardImageSourcePreference: choice("personal", "netgrid"),
      showSetBadges: bool,
    }),
  ),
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
  gameplay: json(
    shape({
      autoEndTurnEnabled: bool,
      autoCorpMandatoryDrawEnabled: bool,
      autoDiscardEnabled: bool,
      priorityWindowHoldEnabled: bool,
      topbarStickyEnabled: bool,
      cyberspaceBackgroundEnabled: bool,
      resourceStripMode: choice("auto", "on", "off"),
      handPlacement: choice("desktop", "board"),
      fortColumns: bool,
      iceOverlap: (v) => v === "auto" || step(0, 60, 1)(v),
      handInfo: bool,
      actionPanelMode: choice("docked", "floating"),
      exposedCardHighlightEnabled: bool,
      playableHandHighlightEnabled: bool,
    }),
  ),
  sizes: json(
    (v) =>
      record(v) &&
      shape({
        ...zones,
        tooltipPercent: percent,
        minimums: (m) =>
          record(m) &&
          Object.entries(m).every(
            ([key, low]) =>
              Object.hasOwn(zones, key) &&
              percent(low) &&
              Number(low) <= Number(v[key]),
          ),
      })(v),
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
