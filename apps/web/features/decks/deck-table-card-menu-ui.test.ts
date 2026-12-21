import { readStylesheet } from "../../test-utils/read-stylesheet";

import { describe, expect, it } from "vitest";

const globalStyles = readStylesheet(
  new URL("../../app/globals.css", import.meta.url),
);
describe("deck table card menu contract", () => {
  it("lets the context menu extend beyond its narrow pile", () => {
    expect(globalStyles).toMatch(
      /\.deckTablePileCards\s*{[^}]*overflow:\s*visible;/s,
    );
  });
});
