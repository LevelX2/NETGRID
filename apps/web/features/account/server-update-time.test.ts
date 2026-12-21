import { describe, expect, it } from "vitest";
import { githubUpdateTime, toOffsetUpdateDate } from "./server-update-time";

describe("GitHub update schedule", () => {
  it.each([0, 15, 30, 60])("accepts only the relative option %s", (minutes) => {
    expect(githubUpdateTime(String(minutes), "")).toEqual({ minutes });
  });

  it.each(["default", "90", " 15", "01", "date"])(
    "rejects incomplete or unsupported option %s",
    (value) => {
      expect(githubUpdateTime(value, "")).toBeNull();
    },
  );

  it("binds a wall time to the browser's exact time-zone offset", () => {
    const input = "2030-07-14T22:00";
    const date = new Date(input);
    const offsetHours = Math.abs(date.getTimezoneOffset()) / 60;
    const suffix = toOffsetUpdateDate(input)!;
    expect(suffix).toMatch(/^2030-07-14T22:00:00[+-]\d{2}:\d{2}$/);
    expect(suffix.at(-6)).toBe(date.getTimezoneOffset() > 0 ? "-" : "+");
    expect(Number(suffix.slice(-5, -3))).toBe(Math.floor(offsetHours));
    expect(Date.parse(suffix)).toBe(date.valueOf());
    expect(githubUpdateTime("date", input, date.valueOf() - 1)).toEqual({
      at: suffix,
    });
    expect(githubUpdateTime("date", input, date.valueOf())).toBeNull();
  });

  it.each(["2030-02-31T12:00", "2030-07-14T24:00", "2030-07-14T22:00Z"])(
    "rejects a normalized, overflowing, or time-zone mixed value %s",
    (value) => expect(toOffsetUpdateDate(value)).toBeNull(),
  );
});
