import { expect, it } from "vitest";
import {
  explainCorpDecisions,
  maestroPlanCompetition,
  simulateAiGame,
  type AiSimulationConfig,
  type CorpStrategyBatch,
} from "../simulation";
import { developmentStart, iceOpening } from "./corp-competition.test-support";

function maestro(start: AiSimulationConfig, details = true) {
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    ...start,
    corpOrderTrial: maestroPlanCompetition,
    ...(details ? { corpDecisionDetails: true } : {}),
    corpStrategyCapture: (b) => batches.push(b),
  });
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  expect(batches).toHaveLength(1);
  return { game, batch: batches[0]! };
}

it(
  "binds a full and a partial Maestro switch to actual slots and verified steps",
  { timeout: 60000 },
  () => {
    const start = iceOpening(1, true);
    const control = maestro(start, false);
    const { game, batch } = maestro(start);
    expect(game.actionSequence).toEqual(control.game.actionSequence);
    expect(batch.planExecutions).toEqual(control.batch.planExecutions);
    const windows = explainCorpDecisions(batch);
    const full = windows.find((w) => w.index === 3)!;
    const partial = windows.find((w) => w.index === 4)!;
    expect(full.decision).toMatchObject({
      reference: 0,
      selected: 2,
      leaders: [2],
      byValue: null,
      competition: {
        scope: "complete",
        reason: "change",
        execution: { status: "confirmed", confirmedSteps: 3 },
      },
    });
    expect(full.decision!.options.map((o) => o.value)).toEqual([
      -261.8, -261.8, -237,
    ]);
    expect(full.observation.scoring).toBeUndefined();
    expect(full.decision!.competition!.rows?.[2]?.endings).toHaveLength(6);
    expect(partial.decision).toMatchObject({
      reference: 1,
      selected: 3,
      leaders: [3],
      byValue: null,
      competition: {
        scope: "partial",
        hidden: [0],
        reason: "change",
        execution: { status: "confirmed", confirmedSteps: 2 },
      },
    });
    const d = partial.decision!;
    expect(d.competition!.rows?.map((p) => p.index)).toEqual([1, 2, 3]);
    const path = full.decision!.competition!.execution!;
    expect(path.followUps[0]).toMatchObject({ server: "r1" });
    expect(full.observation.previews[path.preview]!.followUps).toEqual(
      path.followUps,
    );
    expect(d.competition!.execution!.followUps).toHaveLength(1);
    expect(d.options[0]).toMatchObject({
      command: "draw_card",
      category: "not_chosen",
      value: null,
      behind: null,
    });
    expect(d.options[1]!.value).toBeCloseTo(4.8);
    expect(d.options[3]).toMatchObject({
      value: 18.8,
      category: null,
      selected: true,
      contributions: null,
      deterministic: null,
    });
    expect(partial.execution).toMatchObject({
      command: "install_card",
      action: d.options[3]!.binding.action,
      resolution: {
        candidateId: d.options[3]!.binding.candidate,
        planId: d.options[3]!.binding.plan,
      },
    });
    expect(
      windows.find((w) => w.index === 5)?.decision?.competition?.reason,
    ).toBe("reference");
    expect(windows.find((w) => w.index === 6)?.decision).toMatchObject({
      block: "completion",
      evaluated: false,
    });
  },
);

it(
  "keeps the actual incumbent on a priced tie and on an open reference",
  { timeout: 60000 },
  () => {
    const { batch } = maestro({ ...developmentStart(), maxActions: 24 });
    const windows = explainCorpDecisions(batch);
    const pick = (i: number) => windows.find((w) => w.index === i)!.decision!;
    expect(pick(5).competition).toMatchObject({
      basis: "agenda",
      reason: "change",
    });
    expect(pick(21)).toMatchObject({
      reference: 0,
      selected: 0,
      leaders: [0, 1],
      byValue: null,
      competition: { scope: "complete", reason: "tie", execution: null },
    });
    expect(pick(21).options.map((o) => o.value)).toEqual([-6, -6]);
    expect(pick(22)).toMatchObject({
      reference: 1,
      selected: 1,
      leaders: [],
      evaluated: false,
      competition: {
        scope: "open",
        reason: "open_reference",
        hidden: [1],
        rows: null,
        execution: null,
      },
    });
    expect(pick(22).options.map((o) => o.value)).toEqual([null, null]);
    const open = batch.windows.find((w) => w.index === 22)!.domain!.search
      .strategicChoice!.competition!;
    Object.assign(open, { reason: "single_known" });
    expect(() => explainCorpDecisions(batch)).toThrow(
      "corp_explanation:competition_prices",
    );
    Object.assign(open, { reason: "open_reference" });
    const tie = batch.windows.find((w) => w.index === 21)!.domain!.search
      .strategicChoice!.competition!;
    Object.assign(tie, { leaders: [0] });
    expect(() => explainCorpDecisions(batch)).toThrow(
      "corp_explanation:competition_selection",
    );
  },
);

it(
  "rejects a stale, incomplete or contradictory Maestro receipt without filling missing prices",
  { timeout: 60000 },
  () => {
    const { batch } = maestro(iceOpening(1, true));
    const corrupt = (
      index: number,
      change: (
        w: CorpStrategyBatch["windows"][number],
        b: CorpStrategyBatch,
      ) => void,
      reason: string,
    ) => {
      const copy = structuredClone(batch);
      change(copy.windows.find((w) => w.index === index)!, copy);
      expect(() => explainCorpDecisions(copy)).toThrow(
        "corp_explanation:" + reason,
      );
    };
    corrupt(
      3,
      (w) =>
        Object.assign(
          w.domain!.search.strategicChoice!.paths!.extra[4]!.followUps[0]!,
          { server: "r9" },
        ),
      "competition_paths",
    );
    corrupt(
      4,
      (w) =>
        Object.assign(w.domain!.search.strategicChoice!.bindings[3]!, {
          site: "r9",
        }),
      "competition_binding",
    );
    corrupt(
      4,
      (w) =>
        Object.assign(w.observation!.plannedFollowUps![0]!, {
          source: "different",
        }),
      "plan_execution",
    );
    corrupt(
      4,
      (w) =>
        Object.assign(
          w.observation!.legal.find(
            (a) =>
              a.action ===
              w.domain!.search.strategicChoice!.bindings[3]!.action,
          )!,
          { source: "other_copy" },
        ),
      "plan_execution",
    );
    corrupt(
      3,
      (_, b) =>
        Object.assign(b.planExecutions![0]!, {
          status: "prefix",
          confirmedSteps: 1,
        }),
      "plan_execution",
    );
    corrupt(
      4,
      (w) => Object.assign(w.domain!.search.strategicChoice!, { version: 0 }),
      "comparison_binding",
    );
    corrupt(
      4,
      (w) =>
        Object.assign(w.domain!.search.strategicChoice!, {
          competition: undefined,
        }),
      "missing_competition",
    );
    corrupt(
      4,
      (w) =>
        Object.assign(
          w.domain!.search.strategicChoice!.competition!.rows![0]!,
          { index: 0 },
        ),
      "competition_prices",
    );
    corrupt(
      4,
      (w) =>
        Object.assign(w.domain!.search.strategicChoice!.competition!, {
          hidden: [],
        }),
      "competition_prices",
    );
    corrupt(
      4,
      (w) =>
        Object.assign(w.domain!.search.strategicChoice!.competition!, {
          leaders: [1],
        }),
      "competition_selection",
    );
    corrupt(
      3,
      (w) =>
        Object.assign(w.domain!.search.strategicChoice!, { values: [0, 0, 0] }),
      "competition_prices",
    );
    corrupt(
      3,
      (w) =>
        Object.assign(w.domain!.search.strategicChoice!.paths!, {
          selected: [0, 1, 2],
        }),
      "competition_paths",
    );
    corrupt(
      3,
      (_, b) => Object.assign(b.planExecutions![0]!, { confirmedSteps: 2 }),
      "plan_execution",
    );
    corrupt(
      4,
      (_, b) =>
        Object.assign(b.study.agendaWindows[1]!.resolution, {
          stepId: "wrong",
        }),
      "execution_binding",
    );
  },
);

it(
  "distinguishes a truncated Maestro forecast from a fresh choice on the next click",
  { timeout: 60000 },
  () => {
    const start = iceOpening(4, true);
    const { batch } = maestro(start);
    const stop = maestro({ ...start, maxActions: 4 });
    const first = (b: CorpStrategyBatch) =>
      explainCorpDecisions(b).find((w) => w.index === 3)!.decision!.competition!
        .execution!;
    expect(first(batch)).toMatchObject({
      status: "replanned",
      expectedSteps: 3,
      confirmedSteps: 1,
    });
    expect(first(stop.batch)).toMatchObject({
      status: "prefix",
      expectedSteps: 3,
      confirmedSteps: 1,
    });
    Object.assign(batch.planExecutions![0]!, { status: "prefix" });
    expect(() => first(batch)).toThrow("corp_explanation:plan_execution");
    Object.assign(stop.batch.planExecutions![0]!, { status: "replanned" });
    expect(() => first(stop.batch)).toThrow("corp_explanation:plan_execution");
  },
);

it.each([
  {
    suffix: 1,
    choice: "fort",
    target: "new_remote",
    execution: "confirmed",
    next: "install_card",
  },
  {
    suffix: 3,
    choice: "central",
    target: "hq",
    execution: "confirmed",
    next: "install_card",
  },
  {
    suffix: 4,
    choice: "central",
    target: "hq",
    execution: "replanned",
    next: "play_operation",
  },
])(
  "explains the two-click ICE destination $choice with $execution execution (start $suffix)",
  { timeout: 60000 },
  ({ suffix, choice, target, execution, next }) => {
    const start = iceOpening(suffix, "two_incomes");
    const baseline = maestro(start, false);
    const { game, batch } = maestro(start);
    expect(game.actionSequence).toEqual(baseline.game.actionSequence);
    expect(batch.iceDestinations).toEqual(baseline.batch.iceDestinations);
    expect(batch.study.agendaWindows).toEqual(
      baseline.batch.study.agendaWindows,
    );
    const windows = explainCorpDecisions(batch);
    const first = windows.find((w) => w.index === 4)!;
    const second = windows.find((w) => w.index === 5)!;
    expect(first).toMatchObject({
      clicks: 2,
      observation: { procedure: "ice_destination" },
      decision: null,
      iceDestination: {
        result: { status: "decided", target: "hq", choice },
        target,
        appliedTarget: target,
        execution,
        next: {
          index: 5,
          command: { type: next, action: second.execution.action },
        },
      },
      execution: { command: "install_card", resolution: { kind: "plan" } },
    });
    expect(first.observation.scoring).toBeUndefined();
    expect(first.observation.admission).toBeDefined();
    expect(second.observation.procedure).toBe("plan_competition");
    if (execution === "confirmed") {
      const expected = first.observation.plannedFollowUps![0]!;
      expect(first.iceDestination!.next!.command).toMatchObject({
        site: expected.server,
        source: expected.source,
      });
      expect(expected.server).toBe(choice === "fort" ? "r1" : "rd");
    } else {
      const expected = first.observation.iceFollowUpAction;
      expect(
        second.observation.legal.find((a) => a.action === expected)?.type,
      ).toBe("gain_credit");
      const other = second.observation.legal.find(
        (a) => a.action !== expected && a.action !== second.execution.action,
      )!;
      expect(other).toBeDefined();
      for (const id of ["wrong", other.action]) {
        Object.assign(batch.windows[1]!.observation!, {
          iceFollowUpAction: id,
        });
        expect(() => explainCorpDecisions(batch)).toThrow(
          "corp_explanation:ice_execution",
        );
      }
    }
  },
);

it(
  "keeps a truncated ICE pair separate from a randomized placement",
  { timeout: 60000 },
  () => {
    const { batch } = maestro({
      ...iceOpening(1, "two_incomes"),
      maxActions: 5,
    });
    const first = explainCorpDecisions(batch).find((w) => w.index === 4)!;
    expect(first.iceDestination).toMatchObject({
      execution: "first_only",
      target: "new_remote",
      next: null,
    });
    const random = maestro(iceOpening(2));
    expect(random.batch.iceDestinations).toEqual([]);
    const placement = explainCorpDecisions(random.batch).find(
      (w) => w.index === 4,
    )!;
    expect(placement.kind).toBe("randomized");
    expect(placement.iceDestination).toBeUndefined();
    expect(placement.decision?.block).toBe("priority");
  },
);

it(
  "rejects a stale or competing ICE receipt and a wrong target or continuation",
  { timeout: 60000 },
  () => {
    const { batch } = maestro(iceOpening(1, "two_incomes"));
    const broken = (change: (b: CorpStrategyBatch) => void, reason: string) => {
      const copy = structuredClone(batch);
      change(copy);
      expect(() => explainCorpDecisions(copy)).toThrow(
        "corp_explanation:" + reason,
      );
    };
    broken((b) => Object.assign(b, { iceDestinations: [] }), "ice_procedure");
    broken(
      (b) =>
        Object.assign(b, {
          planExecutions: [
            ...b.planExecutions!,
            {
              index: 4,
              expectedSteps: 1,
              confirmedSteps: 1,
              status: "confirmed",
            },
          ],
        }),
      "ice_procedure",
    );
    broken(
      (b) => Object.assign(b.iceDestinations![0]!, { execution: "replanned" }),
      "ice_execution",
    );
    broken(
      (b) =>
        Object.assign(b.windows[1]!.observation!, {
          iceFollowUpAction: "wrong",
        }),
      "ice_execution",
    );
    broken(
      (b) => Object.assign(b.iceDestinations![0]!, { version: 0 }),
      "ice_procedure",
    );
    broken(
      (b) =>
        Object.assign(b.windows[1]!.domain!.search, {
          strategicChoice: b.windows[0]!.domain!.search.strategicChoice,
        }),
      "ice_procedure",
    );
    broken(
      (b) =>
        Object.assign(b.windows[1]!.observation!, {
          procedure: "plan_competition",
        }),
      "ice_procedure",
    );
    broken(
      (b) =>
        Object.assign(b.windows[1]!.domain!.band.decision!.scoreInstall!, {
          fort: "hq",
        }),
      "ice_pair",
    );
    broken(
      (b) =>
        Object.assign(b.study.agendaWindows[1]!.resolution, {
          planId: "stale",
        }),
      "ice_procedure",
    );
    broken(
      (b) => Object.assign(b.iceDestinations![0]!, { execution: "first_only" }),
      "ice_execution",
    );
    broken(
      (b) =>
        Object.assign(b.windows[1]!.observation!.plannedFollowUps![0]!, {
          server: "r8",
        }),
      "ice_execution",
    );
    broken(
      (b) =>
        Object.assign(b.windows[0]!.domain!.search, {
          strategicChoice: undefined,
        }),
      "missing_search",
    );
  },
);
