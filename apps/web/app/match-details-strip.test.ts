import { readStylesheet } from "../test-utils/read-stylesheet";
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const pageSource = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const globalStyles = readStylesheet(new URL("./globals.css", import.meta.url));

describe("active match details strip", () => {
  it("renders the complete match ID instead of a shortened diagnostic value", () => {
    // Static binding check, not an actual browser rendering test.
    expect(pageSource).toMatch(
      /<dt(?:\s[^>]*)?>\s*\{\s*gameT\("match"\)\s*\}\s*<\/dt>\s*<dd(?:\s[^>]*)?>\s*\{\s*payload\.matchId\s*\}\s*<\/dd>/,
    );
  });

  it("wraps status fields as groups and lets long values break within a field", () => {
    const fields = globalStyles.match(/\.matchDetailsFields\s*\{([^}]*)\}/s)?.[1];
    const group = globalStyles.match(/\.matchDetailsFields > div\s*\{([^}]*)\}/s)?.[1];
    const value = globalStyles.match(/\.matchDetailsFields dd\s*\{([^}]*)\}/s)?.[1];
    expect(fields).toMatch(/flex-wrap:\s*wrap\s*;/);
    expect(group).toMatch(/max-width:\s*100%\s*;/);
    expect(group).toMatch(/flex-wrap:\s*wrap\s*;/);
    expect(value).toMatch(/overflow-wrap:\s*anywhere\s*;/);
  });
});
