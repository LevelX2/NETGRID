import { expect, it } from "vitest";
import { explainSearchCoverage } from "./corp-search-coverage";

const frame = () => ({
  searchLimit: 2,
  previews: [
    {
      option: 0,
      visit: 1,
      path: ["install_card"],
      followUps: [],
      stop: "information_boundary",
      value: null,
      preferred: false,
    },
    {
      option: 1,
      visit: 2,
      path: ["draw_card"],
      followUps: [],
      stop: "information_boundary",
      value: null,
      preferred: false,
    },
    {
      option: 2,
      visit: "pending" as const,
      path: ["gain_credit"],
      followUps: [],
      stop: "budget",
      value: null,
      preferred: false,
    },
  ],
});
const roots = [
  { nodes: 1, limited: false },
  { nodes: 1, limited: false },
  { nodes: 0, limited: true },
];

it("counts an unknown projection but never charges an unvisited entry", () => {
  const result = explainSearchCoverage(frame(), roots)!;
  expect(result).toMatchObject({
    limit: 2,
    visits: 2,
    byDepth: [2],
    covered: 0,
    byOption: [
      { visits: 1, unknown: 1, pending: 0 },
      { visits: 1, unknown: 1, pending: 0 },
      { visits: 0, unknown: 0, pending: 1 },
    ],
  });
  expect(explainSearchCoverage({ previews: [] }, [undefined])).toBeNull();
});

it("rejects a stale counter or a queue left over before exhaustion", () => {
  const stale = frame();
  stale.searchLimit++;
  expect(() => explainSearchCoverage(stale, roots)).toThrow(
    "corp_explanation:search_totals",
  );
  expect(() =>
    explainSearchCoverage(frame(), [
      ...roots.slice(0, 2),
      { nodes: 0, limited: false },
    ]),
  ).toThrow("corp_explanation:search_totals");
  const wrong = frame();
  wrong.previews[2]!.stop = "no_continuation_rank";
  expect(() => explainSearchCoverage(wrong, roots)).toThrow(
    "corp_explanation:search_unvisited",
  );
});
