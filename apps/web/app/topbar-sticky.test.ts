import { readStylesheet } from "../test-utils/read-stylesheet";
import { describe, expect, it } from "vitest";

const globalsCss = readStylesheet(new URL("./globals.css", import.meta.url));

describe("global sticky header", () => {
  it("pins the topbar independently of an active match", () => {
    expect(globalsCss).toMatch(
      /\.app > \.topbar,\s*\.app > \.activeMatchChrome\s*\{[^}]*position:\s*sticky[^}]*top:\s*var\(--match-viewport-top,\s*0px\)/s,
    );
    expect(globalsCss).not.toMatch(/\.app\.activeMatch\s*>\s*\.topbar/);
  });

  it("keeps the entry navigation below the measured topbar", () => {
    expect(globalsCss).toMatch(
      /\.entryTabs\s*\{[^}]*position:\s*sticky[^}]*top:\s*var\(--entry-tabs-sticky-top,\s*0px\)/s,
    );
    expect(globalsCss).toMatch(
      /\.setup\.v07Entry\s*>\s*\.entryTabs\s*\{[^}]*position:\s*sticky[^}]*z-index:\s*20[^}]*background:\s*var\(--entry-tabs-bg\)/s,
    );
  });

  it("places the entry navigation close to the topbar", () => {
    expect(globalsCss).toMatch(
      /\.setup\.v07Entry\s*\{[^}]*padding:\s*4px\s+14px\s+40px/s,
    );
  });

  it("unpins the header through the existing header setting", () => {
    expect(globalsCss).toMatch(
      /\.app\.topbarStickyDisabled > \.topbar\s*\{[^}]*position:\s*relative/s,
    );
    expect(globalsCss).toMatch(
      /\.app\.topbarStickyDisabled\s+\.entryTabs\s*\{[^}]*position:\s*relative/s,
    );
  });

  it("lets the resource strip stick independently when the header scrolls", () => {
    expect(globalsCss).toMatch(
      /\.app\.topbarStickyDisabled > \.activeMatchChrome\s*\{[^}]*top:\s*calc\(var\(--match-viewport-top,\s*0px\)\s*-\s*var\(--match-topbar-height\)\)/s,
    );
  });
});
