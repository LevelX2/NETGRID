import { parsePreferenceObject } from "../settings/preference-storage";

export const panels = ["preview", "chronicle", "chat"] as const;
export type Panel = (typeof panels)[number];
export type Geometry = {
  left: number;
  top: number;
  width: number;
  height: number;
};
export type Weights = Record<Panel, number>;
export type RailLayout = {
  width: number | null;
  weights: Weights;
  collapsed: Record<Panel, boolean>;
  preferred: Panel[];
  windows: Partial<Record<Panel, Geometry>>;
};

export const defaultLayout: RailLayout = {
  width: null,
  weights: { preview: 6, chronicle: 4, chat: 3 },
  collapsed: { preview: false, chronicle: false, chat: true },
  preferred: [],
  windows: {},
};

export function parseLayout(raw: string): RailLayout {
  const value = parsePreferenceObject(raw) as RailLayout;
  const { width, weights, collapsed, preferred, windows } = value;
  const invalid = () => {
    throw new TypeError("match_rail_layout_invalid");
  };
  if (
    (width !== null && (!Number.isFinite(width) || width < 240)) ||
    !Array.isArray(preferred) ||
    !preferred.every((p) => panels.includes(p)) ||
    !windows ||
    typeof windows !== "object" ||
    Array.isArray(windows) ||
    !weights ||
    !collapsed
  )
    invalid();
  for (const id of panels) {
    const rect = windows[id];
    if (
      typeof collapsed[id] !== "boolean" ||
      !Number.isFinite(weights[id]) ||
      weights[id] <= 0 ||
      weights[id] > 13 ||
      (rect !== undefined &&
        (!rect ||
          ![rect.top, rect.left, rect.height, rect.width].every(
            Number.isFinite,
          ) ||
          rect.width <= 0 ||
          rect.height <= 0))
    )
      invalid();
  }
  if (Math.abs(panels.reduce((sum, id) => sum + weights[id], 0) - 13) > 0.001)
    invalid();
  return value;
}

export function visiblePanels(chat: boolean) {
  return panels.filter((id) => id !== "chat" || chat);
}

export function widthsForViewport(viewport: number) {
  return { min: 240, max: Math.max(240, Math.floor(viewport * 0.43)) };
}

export const minimumHeight: Weights = {
  preview: 112,
  chronicle: 120,
  chat: 146,
};

export function resizePair(
  weights: Weights,
  first: Panel,
  second: Panel,
  heights: [number, number],
  delta: number,
) {
  const a = heights[0] - minimumHeight[first];
  const b = heights[1] - minimumHeight[second];
  const total = a + b;
  if (total <= 0) return weights;
  const combined = weights[first] + weights[second];
  // Keep a small positive share so any two panels can still be resized in isolation.
  const floor = Math.min(0.01, combined / 100);
  const share = Math.max(
    floor,
    Math.min(combined - floor, (combined * (a + delta)) / total),
  );
  return { ...weights, [first]: share, [second]: combined - share };
}

export function windowFeatures(
  id: Panel,
  saved: Geometry | undefined,
  screen: {
    availWidth: number;
    availHeight: number;
    availLeft?: number;
    availTop?: number;
    isExtended?: boolean;
  },
) {
  const w = Math.min(
    screen.availWidth,
    Math.max(260, saved?.width ?? (id === "chat" ? 380 : 540)),
  );
  const h = Math.min(
    screen.availHeight,
    Math.max(190, saved?.height ?? (id === "chat" ? 460 : 780)),
  );
  const features = [
    "popup=yes",
    "resizable=yes",
    "scrollbars=yes",
    "width=" + w,
    "height=" + h,
  ];
  if (saved) {
    const { availLeft: x = 0, availTop: y = 0 } = screen;
    const onScreen =
      saved.left >= x &&
      saved.left + 100 <= x + screen.availWidth &&
      saved.top >= y &&
      saved.top + 60 <= y + screen.availHeight;
    // Without a monitor inventory, let the browser constrain coordinates on multi-display setups.
    if (onScreen || screen.isExtended !== false)
      features.push("left=" + saved.left, "top=" + saved.top);
  }
  return features.join(",");
}
