import { describe, expect, it } from "vitest";
import {
  MATCH_CARD_POOL_OPTIONS,
  isApiMatchCardPool,
  matchCardPoolFromAddons,
  matchCardPoolIncludes,
} from "./match-card-pool";

describe("normal additional set selection", () => {
  it.each(MATCH_CARD_POOL_OPTIONS)(
    "round-trips every independent addon in %s",
    (pool) => {
      expect(isApiMatchCardPool(pool)).toBe(true);
      expect(
        matchCardPoolFromAddons({
          classic: matchCardPoolIncludes(pool, "classic"),
          proteus: matchCardPoolIncludes(pool, "proteus"),
          "maintenance-window": matchCardPoolIncludes(
            pool,
            "maintenance-window",
          ),
        }),
      ).toBe(pool);
    },
  );

  it.each([
    undefined,
    null,
    "all",
    "originalset_unknown",
    "originalset_maintenance_window_extra",
  ])("rejects an undefined or unsupported pool %j", (pool) => {
    expect(isApiMatchCardPool(pool)).toBe(false);
  });
});
