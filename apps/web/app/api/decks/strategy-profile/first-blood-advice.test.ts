import { afterEach, describe, expect, it, vi } from "vitest";
import { standardDeckCatalogData as catalog } from "@netgrid/runtime-data/standard-decks";
import { deriveFirstBloodPaths } from "@netgrid/ai/first-blood";
import { standardDeckPlans } from "../../../../features/decks/standard-deck-plans.generated";
import { editorReading } from "./first-blood-data";
import { bindEditorFacts } from "./first-blood-editor";
import {
  matchAdvice,
  routeSupport,
  warningDetails,
} from "./first-blood-advice";
import { POST } from "./advice/route";
import type { AdviceRequest } from "../../../../features/match-start/first-blood-selection";

const verified = "40c863633e4ce74a9a78fd4f5aa15d3835b5cf97";
const fixer = "standard_runner_trq14_a5_2",
  express = "standard_corp_express_shutdown";
function input(id = fixer): AdviceRequest {
  const { side, version } = catalog.decks.find((d) => d.standardDeckId === id)!;
  if (side !== "runner" && side !== "corp") throw Error(id);
  return {
    side,
    variant: side === "runner" ? "runner" : "oldboy",
    difficulty: "hard",
    format: "unlimited",
    pool: "originalset_proteus",
    traceRules: "modern_open",
    agendaPointsToWin: 7,
    list: { source: "snapshot", id, version },
  };
}
function copy(id = fixer) {
  const d = catalog.decks.find((x) => x.standardDeckId === id)!;
  if (d.side !== "runner" && d.side !== "corp") throw Error(id);
  return {
    ...d,
    side: d.side as "runner" | "corp",
    cards: structuredClone(d.cards).reverse(),
    name: "copy",
    deckId: "private",
    deckVersion: d.version,
    createdAt: catalog.curatedAt,
    updatedAt: catalog.curatedAt,
  };
}
const hit = [
  { reason: "missedHit", secondary: false, method: "runner_direct_publicity" },
];
afterEach(() => vi.unstubAllEnvs());
describe("private match advice", () => {
  it("binds two real misses to one situational warning for a standard and its normalized copy", () => {
    for (const difficulty of ["normal", "hard"]) {
      const original = matchAdvice({ ...input(), difficulty }, verified);
      expect(original).toMatchObject({ status: "ready", warnings: hit });
      expect(
        matchAdvice(
          { ...input(), difficulty, list: { source: "local", deck: copy() } },
          verified,
        ),
      ).toEqual(original);
    }
  });
  it("limits the current Runner hint to a leading Faked Hit plan, including saved copies", () => {
    for (const id of [
      "standard_runner_trq13_a4_1",
      "standard_runner_trq13_a4_2",
      "standard_runner_trq14_a5_1",
      fixer,
      "standard_runner_trq14_a5_3",
      "standard_runner_trq14_a5_4",
    ]) {
      for (const difficulty of ["normal", "hard"] as const) {
        const current = matchAdvice({ ...input(id), difficulty }, "");
        expect(current, id).toMatchObject({
          status: "ready",
          warnings: [],
          support: [
            {
              method: "runner_direct_publicity",
              goal: "bad_publicity",
              level: "unverified",
              scope: "immediateHit",
            },
          ],
        });
        expect(
          matchAdvice(
            {
              ...input(id),
              difficulty,
              list: { source: "local", deck: copy(id) },
            },
            "",
          ),
        ).toEqual(current);
      }
    }
    for (const id of [
      "standard_runner_trq17_a2_1",
      "standard_runner_trq17_a2_2",
    ]) {
      expect(matchAdvice(input(id), "")).toMatchObject({
        support: [
          { method: "runner_connection_publicity", level: "unverified" },
        ],
      });
    }
    expect(
      matchAdvice(
        {
          ...input("standard_runner_connection_pressure_publicity_network"),
          pool: "originalset_chrysalid-matrix_classic_maintenance-window_proteus_repeat-intrusion-patterns",
        },
        "",
      ),
    ).toMatchObject({
      support: [
        { method: "runner_agenda_access", level: "unverified" },
        { method: "runner_run_publicity", level: "unverified" },
      ],
    });
    expect(matchAdvice({ ...input(), difficulty: "easy" }, "")).toMatchObject({
      support: [{ level: "unverified" }],
    });
    expect(
      matchAdvice({ ...input(), difficulty: "easy" }, ""),
    ).not.toHaveProperty("support.0.scope");
    expect(matchAdvice(input(), "another-build")).toMatchObject({
      support: [{ level: "unverified" }],
      warnings: [],
    });
    expect(matchAdvice(input(), verified)).toMatchObject({
      support: [{ level: "unverified" }],
      warnings: hit,
    });
  });
  it("keeps each assessed method independent and never upgrades a blocked route", () => {
    for (const status of [
      "supported",
      "partial",
      "unsupported",
      "unverified",
    ] as const) {
      expect(
        routeSupport(standardDeckPlans[express]!, "corp", [
          { path: "corp.tag_and_bag", status },
        ]),
      ).toEqual([
        {
          goal: "agenda_points",
          method: "corp_agenda_scoring",
          level: "unverified",
        },
        { goal: "flatline", method: "corp_tag_and_bag", level: status },
      ]);
    }
    expect(
      routeSupport(standardDeckPlans[fixer]!, "runner-ai-v0.9-hard", [
        { path: "runner.direct_publicity", status: "unsupported" },
      ]),
    ).toEqual([
      {
        goal: "bad_publicity",
        method: "runner_direct_publicity",
        level: "unsupported",
      },
    ]);
  });
  it("does not generalize to other rules, software, lists or controllers", () => {
    const changed = copy();
    changed.cards.find((c) => c.cardId === 166)!.quantity--;
    changed.cards.push({ cardId: 320, quantity: 1 });
    for (const change of [
      { difficulty: "easy" },
      { format: "revised_constructed" },
      { pool: "originalset" },
      { traceRules: "classic_blind" },
      { agendaPointsToWin: 8 },
      { variant: "maestro" },
      { list: { source: "snapshot", id: fixer, version: "stale" } },
      { list: { source: "local", deck: changed } },
      { list: { source: "random_standard" } },
      { list: { source: "local", deck: { ...changed, cards: [null] } } },
    ]) {
      expect(
        matchAdvice({ ...input(), ...change }, verified),
      ).not.toHaveProperty("warnings.0");
    }
    for (const revision of ["", undefined, "another-build"])
      expect(
        matchAdvice({ ...input(), softwareRevision: verified }, revision),
      ).toMatchObject({ warnings: [] });
    for (const variant of ["oldboy", "maestro"])
      expect(
        matchAdvice({ ...input(express), variant }, verified),
      ).toMatchObject({ status: "ready", warnings: [] });
  });
  it("never exposes private observations or accepts a client supplied assessment", async () => {
    const submit = () =>
      POST(
        new Request("http://localhost", {
          method: "POST",
          body: JSON.stringify({
            ...input(),
            softwareRevision: verified,
            support: [{ level: "supported" }],
            warnings: hit,
          }),
        }),
      );
    vi.stubEnv("NETGRID_FIRST_BLOOD_SOFTWARE", "");
    expect(await (await submit()).json()).toMatchObject({
      warnings: [],
      support: [{ level: "unverified", scope: "immediateHit" }],
    });
    vi.stubEnv("NETGRID_FIRST_BLOOD_SOFTWARE", verified);
    const response = await submit();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const result = await response.json();
    expect(result.warnings).toEqual(hit);
    expect(JSON.stringify(result)).not.toMatch(
      /factsKey|revision|observations|fixer-|sourceDeckId|private|execution|binding/i,
    );
  });
  it("agrees across active guides, private editor copies and matching selection rules", () => {
    for (const deck of catalog.decks.filter((d) => d.status === "active")) {
      const id = deck.standardDeckId;
      const { version, ...guide } = standardDeckPlans[id]!;
      expect(version).toBe(deck.version);
      const editor = editorReading(copy(id), undefined);
      if (!("facts" in editor)) throw Error(id);
      expect(editor.facts.plan, id).toEqual(guide);
      const selection = matchAdvice(
        {
          ...input(id),
          format: deck.formatProfileId,
          pool: "originalset_chrysalid-matrix_classic_maintenance-window_proteus_repeat-intrusion-patterns",
        },
        verified,
      );
      expect(selection, id).toMatchObject({
        status: "ready",
        plan: guide,
        warnings: [],
      });
    }
  });
  it("projects synthetic Corp misses separately from alternatives and mere contributions", () => {
    const facts = bindEditorFacts(copy(express));
    if (facts.status !== "ready") throw Error(express);
    const { strategy } = deriveFirstBloodPaths(facts.calculate());
    const path = strategy.paths.find((p) => p.id === "corp.tag_and_bag")!;
    const fixture = [
      {
        path: path.id,
        stages: [
          {
            capability: "finish",
            executions: [{ status: "unsupported", conditions: "test" }],
          },
        ],
      },
    ] as const;
    expect(warningDetails(strategy.paths, fixture)).toEqual([
      { reason: "finish", method: "corp_tag_and_bag", secondary: false },
    ]);
    expect(
      warningDetails([{ ...path, position: "secondary" }], fixture)[0]
        ?.secondary,
    ).toBe(true);
    expect(
      warningDetails([{ ...path, position: "contribution" }], fixture),
    ).toEqual([]);
  });
});
