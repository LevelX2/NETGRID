import { describe, expect, it } from "vitest";
import { remainingServerNoticeSeconds } from "./ServerOverview";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

describe("server overview", () => {
  it("counts down from the server clock and never passes zero", () => {
    expect(remainingServerNoticeSeconds(6000, 1000)).toBe(5);
    expect(remainingServerNoticeSeconds(6000, 5999)).toBe(1);
    expect(remainingServerNoticeSeconds(6000, 6000)).toBe(0);
    expect(remainingServerNoticeSeconds(6000, 6001)).toBe(0);
  });

  it("has the same event, control and player status messages in all locales", () => {
    for (const locale of [en, fr]) {
      expect(Object.keys(locale.ServerOverview).sort()).toEqual(
        Object.keys(de.ServerOverview).sort(),
      );
      expect(Object.keys(locale.ServerOverview.events).sort()).toEqual(
        Object.keys(de.ServerOverview.events).sort(),
      );
      expect(Object.keys(locale.ServerOverview.status).sort()).toEqual(
        Object.keys(de.ServerOverview.status).sort(),
      );
    }
  });
});
