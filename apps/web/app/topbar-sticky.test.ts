import { readStylesheet } from "../test-utils/read-stylesheet";
import { describe, expect, it } from "vitest";

const globalsCss = readStylesheet(new URL("./globals.css", import.meta.url));

describe("global sticky header", () => {
  it("pins the topbar independently of an active match", () => {
    const headerRule = globalsCss.match(/\.app > \.topbar,\s*\.app > \.activeMatchChrome\s*\{([^}]*)\}/s)?.[1];
    expect(headerRule).toMatch(/position:\s*sticky/);
    expect(headerRule).toMatch(/top:\s*var\(--match-viewport-top,\s*0px\)/);
    expect(globalsCss).not.toMatch(/\.app\.activeMatch\s*>\s*\.topbar/);
  });

  it("keeps the entry navigation below the measured topbar", () => {
    const tabsRule = [...globalsCss.matchAll(/^\.entryTabs\s*\{([^}]*)\}/gm)].map(match => match[1]!).find(rule => /position:\s*sticky/.test(rule));
    expect(tabsRule).toMatch(/position:\s*sticky/);
    expect(tabsRule).toMatch(/top:\s*var\(--entry-tabs-sticky-top,\s*0px\)/);
    const entryRule = globalsCss.match(/\.setup\.v07Entry\s*>\s*\.entryTabs\s*\{([^}]*)\}/s)?.[1];
    expect(entryRule).toMatch(/position:\s*sticky/);
    expect(entryRule).toMatch(/z-index:\s*20/);
    expect(entryRule).toMatch(/background:\s*var\(--entry-tabs-bg\)/);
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
