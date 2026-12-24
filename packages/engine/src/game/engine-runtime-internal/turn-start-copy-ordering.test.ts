import { describe, expect, it } from "vitest";
import type { CardDefinitionId, CardInstanceId } from "@netgrid/shared";
import {
  automaticStartSourceId,
  type StartOrderingCandidate,
} from "./turn-start-copy-ordering";

function candidate(
  sourceId: string,
  patch: Partial<StartOrderingCandidate> = {},
): StartOrderingCandidate {
  return {
    sourceId: sourceId as CardInstanceId,
    sourceDefinitionId: 3671532016 as CardDefinitionId,
    lifecycleOnly: true,
    orderIndependentBetweenCopies: true,
    ...patch,
  };
}

describe("Shared Corp and Runner start ordering", () => {
  it("selects the stable first source for safe copies", () => {
    const safeCopies = [candidate("safe_2"), candidate("safe_1")];
    const before = structuredClone(safeCopies);
    expect(automaticStartSourceId(safeCopies)).toBe("safe_1");
    expect(safeCopies).toEqual(before);
    expect(automaticStartSourceId([...safeCopies].reverse())).toBe("safe_1");
    const unsafe = [{ ...safeCopies[0]!, orderIndependentBetweenCopies: false }, safeCopies[1]!];
    expect(automaticStartSourceId(unsafe)).toBeUndefined();
    expect(automaticStartSourceId(safeCopies)).toBe("safe_1");
  });

  it("keeps mixed definitions as a player choice", () => {
    expect(
      automaticStartSourceId([
        candidate("safe_1"),
        candidate("other_1", {
          sourceDefinitionId: 1906373255 as CardDefinitionId,
        }),
      ]),
    ).toBeUndefined();
  });

  it("keeps unmarked copies as a player choice", () => {
    expect(
      automaticStartSourceId([
        candidate("safe_1"),
        candidate("safe_2", { orderIndependentBetweenCopies: false }),
      ]),
    ).toBeUndefined();
  });

  it("keeps sources with an additional start path as a player choice", () => {
    expect(
      automaticStartSourceId([
        candidate("safe_1"),
        candidate("safe_2", { lifecycleOnly: false }),
      ]),
    ).toBeUndefined();
  });
});
