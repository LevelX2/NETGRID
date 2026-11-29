import { expect, it } from "vitest";
import {
  nextChronicleWidth,
  normalizeChronicleWidth,
  type ChronicleWidth,
} from "./chronicle-width";

it.each(["off", "wide", "medium", "narrow"] as const)(
  "restores the saved chronicle width %s",
  (width) => {
    expect(normalizeChronicleWidth(width)).toBe(width);
  },
);

it.each([null, undefined, "", "invalid", false, 300])(
  "uses the initial wide layout for an unset or invalid preference %s",
  (value) => {
    expect(normalizeChronicleWidth(value)).toBe("wide");
  },
);

it("cycles through all chronicle widths and returns to off", () => {
  let width: ChronicleWidth = "off";
  const visited: ChronicleWidth[] = [];
  for (let index = 0; index < 4; index++) {
    width = nextChronicleWidth(width);
    visited.push(width);
  }
  expect(visited).toEqual(["wide", "medium", "narrow", "off"]);
});
