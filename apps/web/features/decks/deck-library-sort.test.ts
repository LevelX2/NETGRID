import { describe, expect, it } from "vitest";
import { cardMetricLine } from "../cards/card-text-lines";
import {
  deckLibraryBaseCost,
  deckLibraryComparator,
} from "./deck-library-sort";

type Entry = {
  id: string;
  type: string;
  group: string;
  title: string;
  localized: string;
  numeric: Record<string, number | null | undefined>;
};
const ice = (
  id: string,
  group: string,
  cost: number | null | undefined,
  localized = id,
): Entry => ({
  id,
  type: "ice",
  group,
  title: id,
  localized,
  numeric: { rezCost: cost, strength: 99 },
});
const cards = [
  ice("wall-10", "Wall", 10),
  ice("sentry-0", "Sentry", 0),
  ice("gate-7", "Code Gate", 7),
  ice("wall-2", "Wall", 2),
  ice("unknown-b", "Wall", undefined, "B"),
  ice("unknown-a", "Sentry", null, "A"),
];
const group = (card: Entry) => card.group,
  display = (card: Entry) => card.localized;
const ids = (items: Entry[]) => items.map((card) => card.id);

describe("deck library printed base-cost sorting", () => {
  it("sorts 0, 2, 7, 10 numerically across ICE subtypes in both directions and keeps missing costs last", () => {
    expect(
      ids(
        [...cards].sort(
          deckLibraryComparator("cost-asc", group, display, "en"),
        ),
      ),
    ).toEqual([
      "sentry-0",
      "wall-2",
      "gate-7",
      "wall-10",
      "unknown-a",
      "unknown-b",
    ]);
    expect(
      ids(
        [...cards].sort(
          deckLibraryComparator("cost-desc", group, display, "en"),
        ),
      ),
    ).toEqual([
      "wall-10",
      "gate-7",
      "wall-2",
      "sentry-0",
      "unknown-a",
      "unknown-b",
    ]);
    expect(deckLibraryBaseCost(cards[1]!)).toBe(0);
    expect(cardMetricLine(cards[1]!)).toContain("Rez 0");
  });
  it("uses displayed localized names for equal costs and retains input order at identical display names", () => {
    const tied = [
      ice("raw-A", "Wall", 2, "Zulu"),
      ice("raw-Z", "Gate", 2, "Alpha"),
      ice("raw-B", "Sentry", 2, "Alpha"),
    ];
    for (const mode of ["cost-asc", "cost-desc"] as const)
      expect(
        ids([...tied].sort(deckLibraryComparator(mode, group, display, "en"))),
      ).toEqual(["raw-Z", "raw-B", "raw-A"]);
  });
  it("keeps the existing group/title order as the default comparator", () => {
    const expected = [...cards].sort(
      (a, b) =>
        a.group.localeCompare(b.group) ||
        a.localized.localeCompare(b.localized),
    );
    expect(
      ids(
        [...cards].sort(
          deckLibraryComparator("group-title", group, display, "en"),
        ),
      ),
    ).toEqual(ids(expected));
  });
  it.each([
    ["ice", { rezCost: 2, strength: 7 }, 2, "Rez 2"],
    ["asset", { rezCost: 4, trashCost: 9 }, 4, "Rez 4"],
    ["upgrade", { rezCost: 0, trashCost: 3 }, 0, "Rez 0"],
    ["hardware", { installCost: 3 }, 3, "Install 3"],
    ["hardware-chip", { installCost: 0 }, 0, "Install 0"],
    ["program", { installCost: 6, memoryCost: 1, strength: 2 }, 6, "Install 6"],
    ["resource", { installCost: 1 }, 1, "Install 1"],
    ["operation", { cost: 5 }, 5, "Kosten 5"],
    ["event", { cost: 0 }, 0, "Kosten 0"],
    ["agenda", { advancementRequirement: 4, agendaPoints: 2 }, 4, "Benötigt"],
  ] as const)(
    "uses the same printed field as card metrics for %s",
    (type, numeric, cost, metric) => {
      expect(deckLibraryBaseCost({ type, numeric })).toBe(cost);
      expect(cardMetricLine({ numeric })).toContain(metric);
    },
  );
  it("does not convert variable X, absent, invalid or unrelated numeric fields to zero or other costs", () => {
    expect(
      deckLibraryBaseCost({ type: "event", numeric: { cost: null } }),
    ).toBeNull();
    expect(
      deckLibraryBaseCost({ type: "ice", numeric: { strength: 0 } }),
    ).toBeNull();
    expect(
      deckLibraryBaseCost({ type: "operation", numeric: { cost: undefined } }),
    ).toBeNull();
    expect(
      deckLibraryBaseCost({ type: "identity", numeric: { cost: 0 } }),
    ).toBeNull();
    expect(
      deckLibraryBaseCost({ type: "ice", numeric: { rezCost: Number.NaN } }),
    ).toBeNull();
  });
});
