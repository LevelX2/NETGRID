import { describe, expect, it } from "vitest";

import {
  API_USER_ERROR_CODES,
  isApiUserErrorCode,
} from "./presentation-contracts";

describe("locale-neutral presentation contracts", () => {
  it("publishes a closed and unique user-error code catalog", () => {
    expect(new Set(API_USER_ERROR_CODES).size).toBe(
      API_USER_ERROR_CODES.length,
    );
    expect(isApiUserErrorCode("stale_state")).toBe(true);
    expect(isApiUserErrorCode("interne deutsche Diagnose")).toBe(false);
  });

  it.each(API_USER_ERROR_CODES)(
    "recognizes the locale-neutral wire code %s",
    (code) => {
      // Both the existing Engine ERR_* and app lower_snake_case forms
      // are public. The order of the catalog is not part of that contract.
      expect(code.trim()).toBe(code);
      expect(code).toMatch(/^(?:ERR_[A-Z]+(?:_[A-Z]+)*|[a-z]+(?:_[a-z]+)*)$/);
      expect(isApiUserErrorCode(code)).toBe(true);
    },
  );

  it.each([
    "stale_state ",
    "STALE_STATE",
    "ERR_STALE_STATES",
    "Bitte neu laden",
  ])("does not accept an alias or localized description: %s", (value) =>
    expect(isApiUserErrorCode(value)).toBe(false),
  );
});
