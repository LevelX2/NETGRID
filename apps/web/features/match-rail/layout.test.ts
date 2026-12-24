import { describe, expect, it } from "vitest";
import {
  defaultLayout,
  parseLayout,
  resizePair,
  visiblePanels,
  windowFeatures,
  widthsForViewport,
} from "./layout";

describe("local window layout", () => {
  it("uses only available panels and keeps a custom split when chat is added", () => {
    expect(visiblePanels(false)).toEqual(["preview", "chronicle"]);
    expect(visiblePanels(true)).toEqual(["preview", "chronicle", "chat"]);
    const weights = resizePair(
      defaultLayout.weights,
      "preview",
      "chronicle",
      [412, 320],
      -50,
    );
    expect(weights).toEqual({ preview: 5, chronicle: 5, chat: 3 });
    const layout = {
      ...defaultLayout,
      width: 420,
      weights,
      preferred: ["preview"],
      windows: { preview: { left: -1440, top: 0, width: 720, height: 940 } },
    };
    expect(parseLayout(JSON.stringify(layout))).toMatchObject(layout);
    expect(
      windowFeatures("preview", layout.windows.preview, {
        availWidth: 1600,
        availHeight: 1000,
        isExtended: true,
      }),
    ).toContain("left=-1440");
    const single = windowFeatures("preview", layout.windows.preview, {
      availWidth: 640,
      availHeight: 800,
      isExtended: false,
    });
    expect(single).not.toContain("left=");
    const features = new URLSearchParams(single.replaceAll(",", "&"));
    expect(features.get("width")).toBe("640");
    expect(features.get("height")).toBe("800");
    expect(widthsForViewport(1200).max).toBeLessThan(600);
  });
  it("bounds extreme drag values and leaves all pairs adjustable", () => {
    const first = resizePair(
      defaultLayout.weights,
      "preview",
      "chat",
      [340, 290],
      -2000,
    );
    const second = resizePair(first, "chronicle", "chat", [320, 290], -2000);
    const third = resizePair(second, "preview", "chronicle", [112, 300], 110);
    expect(third.preview).toBeGreaterThan(second.preview);
    expect(third.chronicle).toBeGreaterThan(0);
    expect(
      parseLayout(JSON.stringify({ ...defaultLayout, weights: third })).weights,
    ).toEqual(third);
  });
  it.each([
    { width: 12 },
    { weights: { preview: 6, chronicle: -1, chat: 8 } },
    { preferred: ["other"] },
    { windows: { preview: { width: 50 } } },
    { collapsed: {} },
  ])("rejects malformed layouts %j", (value) => {
    expect(() =>
      parseLayout(JSON.stringify({ ...defaultLayout, ...value })),
    ).toThrow("match_rail_layout_invalid");
  });
});
