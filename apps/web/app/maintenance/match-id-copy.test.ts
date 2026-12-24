import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";
import { copyTextToClipboard } from "../../lib/clipboard";
import deMaintenanceMessages from "../../messages/maintenance/de.json";

const maintenancePageSource = readFileSync(
  new URL("./status-view.tsx", import.meta.url),
  "utf8",
);

describe("maintenance match-ID copy control", () => {
  it("copies the complete detail match ID through the shared clipboard helper", async () => {
    // Static wiring check only; actual button interaction needs a browser.
    expect(maintenancePageSource).toMatch(/copyTextToClipboard\s*\(\s*detail\.matchId\s*\)/);
    const matchId = "synthetic-match-0123456789-abcdefghijk";
    const writeText = vi.fn(async (_text: string) => {});
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    try {
      await expect(copyTextToClipboard(matchId)).resolves.toBe(true);
      expect(writeText).toHaveBeenCalledWith(matchId);
      writeText.mockRejectedValueOnce(new Error("synthetic clipboard denied"));
      await expect(copyTextToClipboard(matchId)).resolves.toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(deMaintenanceMessages.storage.m076).toMatch(/Match-ID.*kopieren/i);
    expect(deMaintenanceMessages.storage.m077).toMatch(/ID.*kopieren/i);
  });
});
