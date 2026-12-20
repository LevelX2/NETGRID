import { describe, expect, it } from "vitest";
import { evaluateDeterministicCorpStrategy } from "./corp-strategy-evaluation";
import {
  positionContinuation,
  positionOutlooks,
  projectReviews,
} from "./corp-position-search";
import { explainSearchCoverage } from "../simulation/corp-search-coverage";
import { corpSearchOrderFixture } from "./corp-search-order-experiment.test-support";

type Case = Parameters<typeof corpSearchOrderFixture>[0];
type Experiment = NonNullable<Parameters<typeof positionOutlooks>[14]>;
const modes = ["breadth_first", "first_end", "agenda_first_end"] as const;
const orders = ["forward", "reverse"] as const;
const cases: Case[] = [
  "late_better",
  "agenda_after_ice",
  "wrong_binding",
  "open_window",
  "depth_limit",
  "funded_payout",
  "budget_24",
  "budget_over_24",
];

function pathId(
  option: number,
  path: readonly string[],
  targets: readonly { source: string; server: string | null }[],
) {
  return `${option}:${path[0]}${path
    .slice(1)
    .map(
      (type, i) =>
        `/${type}@${targets[i]!.source}~${targets[i]!.server ?? "-"}`,
    )
    .join("")}`;
}

function run(kind: Case, experiment?: Experiment) {
  const f = corpSearchOrderFixture(kind);
  let inspections = 0;
  let domainRejections = 0;
  let contexts = 0;
  const check: Parameters<typeof positionOutlooks>[8] = f.planCheck
    ? (...args) => {
        contexts++;
        const inspect = f.planCheck!(...args);
        return (...step) => {
          inspections++;
          const reason = inspect(...step);
          if (reason !== null) domainRejections++;
          return reason;
        };
      }
    : undefined;
  const outlooks = positionOutlooks(
    f.forecast,
    f.sources,
    f.context,
    f.entries,
    true,
    f.config.followUpOffers,
    f.config.incomeActions,
    false,
    check,
    false,
    f.observation,
    undefined,
    undefined,
    f.config.reviewProject,
    experiment,
  );
  const { previews } = f.observation;
  const coverage = explainSearchCoverage(f.observation, outlooks)!;
  expect(f.projected.length).toBe(coverage.visits);
  expect(f.checked.length).toBe(inspections);
  const ends = previews.filter(
    (p) =>
      typeof p.visit === "number" &&
      (p.stop === "game_over" ||
        (p.stop === "turn_complete" && !!p.position?.after.attack)),
  );
  const ended = ends.map((p) => pathId(p.option, p.path, p.followUps)).sort();
  const values = evaluateDeterministicCorpStrategy({
    schema: "corp-strategy-options-v2",
    portfolio: true,
    context: f.context,
    alternatives: f.entries.map((entry, i) => ({
      ...entry.option,
      outlook: outlooks[i]!,
    })),
  });
  // Fixture's stable incumbent is original offer #0. All three modes use
  // the same rule as compareCorpStrategies before live plan-preserving ties.
  const maximum = Math.max(...values);
  const selected = values[0] === maximum ? 0 : values.indexOf(maximum);
  const best = outlooks[selected]!;
  const selectedPath = best.steps.length
    ? pathId(
        selected,
        best.steps.map((s) => s.type),
        positionContinuation(best),
      )
    : null;
  const refused = outlooks.flatMap((o) => o.review?.refused ?? []);
  return {
    coverage,
    ended,
    values,
    selected,
    selectedPath,
    inspections,
    contexts,
    domainRejections,
    admissionChecks: outlooks.reduce(
      (sum, o) => sum + (o.review?.checked ?? 0),
      0,
    ),
    refused: refused.map((r) => r.reason),
    visits: previews
      .filter((p) => typeof p.visit === "number")
      .map((p) => ({
        root: p.option,
        depth: p.path.length,
        stop: p.stop,
        unresolved: p.position?.agendaWindow?.unresolved ?? null,
        id: pathId(p.option, p.path, p.followUps),
      })),
    omitted: previews
      .filter((p) => p.visit === "pending")
      .map((p) => pathId(p.option, p.path, p.followUps)),
    projects: projectReviews(outlooks),
    fundedPayout:
      previews.some(
        (p) =>
          p.path.length > 1 &&
          p.followUps.some((t) => !!t.source) &&
          typeof p.visit === "number" &&
          p.position?.after.attack &&
          p.stop === "turn_complete",
      ) &&
      outlooks.some((o) =>
        o.unlocked.some(
          (path) =>
            path.some((step) => step.financed) &&
            path.some((step) => step.activation === "payout"),
        ),
      ),
  };
}

describe("offline Corp search-order experiment", () => {
  it("isolates cached searches by mode and visit order for one forecast", () => {
    const f = corpSearchOrderFixture("budget_over_24");
    const search = (experiment?: Experiment) =>
      positionOutlooks(
        f.forecast,
        f.sources,
        f.context,
        f.entries,
        true,
        f.config.followUpOffers,
        f.config.incomeActions,
        false,
        f.planCheck,
        false,
        undefined,
        undefined,
        undefined,
        f.config.reviewProject,
        experiment,
      );
    const defaultRun = search();
    const first = search({ mode: "first_end", visitOrder: "forward" });
    const reverse = search({ mode: "first_end", visitOrder: "reverse" });
    expect(defaultRun).not.toBe(first);
    expect(first).not.toBe(reverse);
    expect(search()).toBe(defaultRun);
    expect(search({ mode: "first_end", visitOrder: "reverse" })).toBe(reverse);
    expect(() =>
      positionOutlooks(
        f.forecast,
        f.sources,
        f.context,
        f.entries,
        true,
        true,
        false,
        false,
        undefined,
        false,
        undefined,
        undefined,
        undefined,
        true,
        { mode: "agenda_first_end", visitOrder: "forward" },
      ),
    ).toThrow("corp_position:missing_experiment_review");
  });
  it("only projects the confirmed agenda at its actual fort, and never a refused binding", () => {
    for (const visitOrder of orders) {
      const result = run("agenda_after_ice", {
        mode: "agenda_first_end",
        visitOrder,
      });
      const breadth = run("agenda_after_ice", {
        mode: "breadth_first",
        visitOrder,
      });
      for (const candidate of result.projects) {
        const previous = breadth.visits.filter(
          (v) => v.root === candidate.option,
        );
        expect(previous[1]?.id).toContain("/gain_credit@");
        expect(previous[2]?.id).toContain("/install_card@");
        const id = `${candidate.option}:install_card/install_card@${candidate.agenda}~${candidate.fort}`;
        const sameRoot = result.visits.filter(
          (v) => v.root === candidate.option,
        );
        expect(sameRoot[1]?.id).toBe(id);
        expect(
          sameRoot
            .slice(1)
            .every(
              (v) =>
                !v.id.includes("install_card@") ||
                v.id.includes(
                  `install_card@${candidate.agenda}~${candidate.fort}`,
                ),
            ),
        ).toBe(true);
        expect(candidate.reason).toBeNull();
      }
      expect(result.projects).toHaveLength(2);
      expect(result.projects[0]).toMatchObject({
        requested: "new_remote",
        fort: "r1",
        agenda: "agenda-a",
      });
      expect(result.projects[1]).toMatchObject({
        requested: "r2",
        fort: "r2",
        agenda: "agenda-b",
      });
      const refused = run("wrong_binding", {
        mode: "agenda_first_end",
        visitOrder,
      });
      expect(refused.refused).toContain("synthetic_wrong_binding");
      expect(refused.visits.some((v) => v.root === 0 && v.depth > 1)).toBe(
        false,
      );
      expect(refused.ended.some((id) => id.startsWith("0:"))).toBe(false);
    }
  });

  it("keeps a ready score ahead of the checked agenda installation", () => {
    for (const visitOrder of orders) {
      const { visits } = run("score_before_install", {
        mode: "agenda_first_end",
        visitOrder,
      });
      const afterIce = visits.filter((v) => v.root === 0 && v.depth === 2);
      expect(afterIce[0]?.id).toContain("/score_agenda@ready~r2");
      expect(afterIce[1]?.id).toContain("/install_card@agenda-a~r1");
    }
  });

  it("enforces depth and projection budgets and preserves a funded payout", () => {
    for (const mode of modes) {
      const settings = { mode, visitOrder: "forward" } as const;
      const at = run("budget_24", settings);
      const over = run("budget_over_24", settings);
      expect(at.coverage.visits).toBe(24);
      expect(at.omitted).toHaveLength(0);
      expect(over.coverage.visits).toBe(24);
      expect(over.omitted.length).toBeGreaterThan(0);
      expect(over.coverage.covered).toBeLessThan(over.coverage.byOption.length);
      expect(
        run("depth_limit", settings).visits.some(
          (v) => v.stop === "depth_limit",
        ),
      ).toBe(true);
      expect(run("open_window", settings).ended).toHaveLength(0);
      expect(run("funded_payout", settings).fundedPayout).toBe(true);
    }
  });

  it("can trade a later sibling for a reached score under the same cap", () => {
    const visitOrder = "forward";
    const breadth = run("late_better", { mode: "breadth_first", visitOrder });
    const first = run("late_better", { mode: "first_end", visitOrder });
    const funded = (id: string) =>
      id.startsWith("0:") && id.includes("play_operation@late-money");
    const scored = (id: string) =>
      id.startsWith("0:") && id.includes("score_agenda@agenda-a");
    expect(breadth.coverage.visits).toBe(24);
    expect(first.coverage.visits).toBe(24);
    expect(breadth.ended.some(funded)).toBe(true);
    expect(first.ended.some(funded)).toBe(false);
    expect(breadth.ended.some(scored)).toBe(false);
    expect(first.ended.some(scored)).toBe(true);
    expect(breadth.omitted.some(scored)).toBe(true);
    expect(first.omitted.some(funded)).toBe(true);
  });

  for (const kind of cases) {
    it(`${kind}: measures deterministic search on one stable offer order`, () => {
      const implicit = run(kind);
      expect(
        run(kind, { mode: "breadth_first", visitOrder: "forward" }),
      ).toEqual(implicit);
      for (const visitOrder of orders) {
        const base = run(kind, { mode: "breadth_first", visitOrder });
        for (const mode of modes) {
          const settings = { mode, visitOrder };
          const result = run(kind, settings);
          expect(run(kind, settings)).toEqual(result);
          expect(result.coverage.limit).toBe(24);
          expect(result.visits).toHaveLength(result.coverage.visits);
          expect(result.visits.length).toBeLessThanOrEqual(24);
          expect(result.visits.every((v) => v.depth <= 4)).toBe(true);
          expect(result.inspections).toBeLessThanOrEqual(
            result.admissionChecks,
          );
          expect(result.domainRejections).toBeLessThanOrEqual(
            result.refused.length,
          );
          const rootVisits = result.visits
            .filter((v) => v.depth === 1)
            .map((v) => v.root);
          const expected = result.coverage.byOption.map((v) => v.option);
          expect(rootVisits).toEqual(
            visitOrder === "forward" ? expected : expected.reverse(),
          );
          if (kind === "budget_over_24") {
            const round =
              visitOrder === "forward"
                ? result.coverage.byOption.map((v) => v.option)
                : result.coverage.byOption.map((v) => v.option).reverse();
            // All nine starts remain active through the first two passes.
            expect(result.visits.map((v) => v.root)).toEqual(
              [...round, ...round, ...round].slice(0, 24),
            );
          }
          if (process.env.NETGRID_CORP_SEARCH_ORDER_REPORT === "1") {
            console.log(
              "CORP_SEARCH_ORDER " +
                JSON.stringify({
                  kind,
                  mode,
                  visitOrder,
                  projections: result.coverage.visits,
                  byRoot: result.coverage.byOption,
                  ends: result.ended,
                  gained: result.ended.filter((id) => !base.ended.includes(id)),
                  lost: base.ended.filter((id) => !result.ended.includes(id)),
                  winner: result.selected,
                  winningPath: result.selectedPath,
                  changedChoice: result.selected !== base.selected,
                  values: result.values,
                  checks: result.inspections,
                  contexts: result.contexts,
                  rejectedDomain: result.domainRejections,
                  admissionChecks: result.admissionChecks,
                  refused: result.refused,
                  excluded: result.coverage.byOption.reduce(
                    (sum, r) => sum + r.excluded,
                    0,
                  ),
                  unvisited: result.omitted,
                  openReasons: [
                    ...new Set(
                      result.visits.flatMap((v) =>
                        v.unresolved ? [v.unresolved] : [],
                      ),
                    ),
                  ],
                  fundedPayout: result.fundedPayout,
                }),
            );
          }
        }
      }
    });
  }
});
