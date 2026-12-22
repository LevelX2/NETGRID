import { describe, expect, it } from "vitest";
import {
  isCardDefinitionId,
  isRunId,
  isTraceId,
  isEventWindowId,
  isRunnerPaymentWindowId,
  isMatchEventId,
  isMatchOfferId,
  isCanonicalCapabilityId,
  parseRunIdToken,
  parseTraceIdToken,
} from "./index";

describe("numeric game identifiers", () => {
  it.each([
    isCardDefinitionId,
    isRunId,
    isTraceId,
    isEventWindowId,
    isRunnerPaymentWindowId,
    isMatchEventId,
    isMatchOfferId,
    isCanonicalCapabilityId,
  ])("%s accepts only positive safe integers", (check) => {
    expect(check(1)).toBe(true);
    expect(check(Number.MAX_SAFE_INTEGER)).toBe(true);
    for (const invalid of [
      0,
      -1,
      1.5,
      NaN,
      Infinity,
      Number.MAX_SAFE_INTEGER + 1,
      "1",
      true,
      null,
      undefined,
    ]) {
      expect(check(invalid)).toBe(false);
    }
  });

  it.each([parseRunIdToken, parseTraceIdToken])(
    "%s accepts only the canonical decimal spelling",
    (parse) => {
      for (const id of [1, 32, Number.MAX_SAFE_INTEGER])
        expect(parse(String(id))).toBe(id);
      for (const token of [
        undefined,
        "",
        "0",
        "-1",
        "1.5",
        "01",
        "+1",
        "1.0",
        "1e0",
        "0x1",
        " 1",
        "١",
        "１",
        "1\n",
        "1 ",
        String(Number.MAX_SAFE_INTEGER + 1),
      ]) {
        expect(parse(token)).toBeUndefined();
      }
    },
  );
});
