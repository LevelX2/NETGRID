import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { validateFullCardImage } from "@netgrid/card-images/full-card-encoding";
import { expect } from "vitest";

// Each lookup must return the bound bytes. Decode identical images only once
// within this test, including when both source preferences use the same face.
export function boundCardImageCheck() {
  const decoded = new Set<string>();
  return async (file: string, expected: string) => {
    const bytes = readFileSync(file);
    const hash = createHash("sha256").update(bytes).digest("hex");
    expect(hash).toBe(expected);
    if (!decoded.has(hash)) {
      await validateFullCardImage(bytes);
      decoded.add(hash);
    }
  };
}
