import { readStylesheet } from "../test-utils/read-stylesheet";
import { describe, expect, it } from "vitest";

const globalsCss = readStylesheet(new URL("./globals.css", import.meta.url));

describe("runner rig action marker layout", () => {
  it("keeps card slots aligned to their cards when another rig group is taller", () => {
    const rule = cssRule(globalsCss, ".rigGroupCards");

    expect(rule).toContain("display: flex;");
    expect(rule).toContain("align-items: flex-start;");
  });
});

function cssRule(css: string, selector: string): string {
  // Match the unconditional rule; imported responsive rules may precede it.
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const start = css.search(new RegExp(`^${escaped} \\{`, "m"));
  if (start < 0) throw new Error(`CSS-Regel ${selector} fehlt.`);
  const end = css.indexOf("}", start);
  if (end < 0) throw new Error(`CSS-Regel ${selector} ist unvollständig.`);
  return css.slice(start, end + 1);
}
