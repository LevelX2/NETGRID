import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";
import { createTranslator } from "use-intl/core";

import deMessages from "../../messages/de.json";
import enMessages from "../../messages/en.json";
import frMessages from "../../messages/fr.json";

const transportSource = readFileSync(
  resolve(
    process.cwd(),
    "features/match-session/match-transport-connection.ts",
  ),
  "utf8",
);
const hookSource = readFileSync(resolve(process.cwd(), "features/match-session/useMatchTransport.ts"), "utf8");
const pageSource = readFileSync(resolve(process.cwd(), "app/page.tsx"), "utf8");

const transportNoticeKeys = [
  "webSocketStartFailed",
  "reconnectCompleted",
  "reconnectServerFailed",
  "reconnecting",
  "serverOffline",
] as const;

describe("localized match transport notices", () => {
  it("resolves every transport status through the current Notices translator", () => {
    // Static wiring evidence, not a browser hook lifecycle execution.
    expect(pageSource).toMatch(/translateNotice:\s*\(\s*key\s*\)\s*=>\s*noticeT\(\s*key\s*\)/);
    expect(hookSource).toMatch(/if\s*\(\s*sessionState\.isCurrent\(source\)\s*\)\s*setNotice\(key,\s*translateNoticeRef\.current\(key\)\)/);
    expect(hookSource).toMatch(/translateNoticeRef\.current\s*=\s*translateNotice/);
    for (const key of transportNoticeKeys) {
      if (key === "reconnecting") expect(hookSource).toContain(`"${key}"`);
      else expect(transportSource).toContain(`"${key}"`);
    }
    expect(transportSource).not.toContain("Wiederverbindung abgeschlossen.");
    expect(transportSource).not.toContain("WebSocket-Verbindung konnte");
  });

  it("provides distinct German, English, and French transport statuses", () => {
    const translators = [
      ["de", deMessages], ["en", enMessages], ["fr", frMessages],
    ] as const;
    for (const key of transportNoticeKeys) {
      const resolved = translators.map(([locale, messages]) => createTranslator({
        locale, messages, namespace: "Notices", onError: (error) => { throw error; },
      })(key));
      expect(resolved.every((text) => text.trim().length > 0 && text !== key)).toBe(true);
      expect(resolved[1]).not.toBe(resolved[0]);
      expect(resolved[1]).not.toBe(resolved[2]);
    }
    const en = createTranslator({ locale: "en", messages: enMessages, namespace: "Notices" });
    expect(en("reconnectCompleted")).toMatch(/reconnect.*complet/i);
  });
});
