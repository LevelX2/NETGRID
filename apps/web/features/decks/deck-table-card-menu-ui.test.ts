import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const globalStyles = readFileSync(
  new URL("../../app/globals.css", import.meta.url),
  "utf8",
);
describe("deck table card menu contract", () => {
  it("lets the context menu extend beyond its narrow pile", () => {
    expect(globalStyles).toMatch(
      /\.deckTablePileCards\s*{[^}]*overflow:\s*visible;/s,
    );
  });
});
