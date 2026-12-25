import type { AiSimulationSummary } from "./ai-simulation-summary";
import {
  classifyAgendaOpportunity,
  type CorpStudyBatch,
  type AgendaStage,
} from "./corp-agenda-recorder";
import {
  validateCorpPositionFeatures,
  type CorpPositionFeatures,
} from "./corp-position-features";

export type CorpStudyStart = {
  matchId: string;
  seed: string;
  simulationRngSeed: string;
  corpDeckHash: string;
  runnerDeckHash: string;
  rulesRevision: string;
  formatRevision: string;
  formatId: string;
  referenceCommit: string;
  measurementCommit: string;
  corpDifficulty: string;
  runnerDifficulty: string;
  corpProfileId: string;
  runnerProfileId: string;
  agendaPointsToWin: number;
  maxActions: number;
};

export type CorpStudyRecord = {
  start: CorpStudyStart;
  batch: CorpStudyBatch;
  result: Pick<
    AiSimulationSummary,
    "winner" | "finalStateHash" | "terminationKind" | "actions" | "seed"
  > & { mainWindows: number };
};

function requireStudy(ok: unknown, code: string): asserts ok {
  if (!ok) throw Error("corp_study:" + code);
}

// The large simulation summary (including Runner diagnostics) is never persisted
// here. Check the actual sequence first, then retain only its outcome and binding.
export function confirmCorpStudyGame(
  start: CorpStudyStart,
  batch: CorpStudyBatch,
  summary: AiSimulationSummary,
): CorpStudyRecord {
  requireStudy(
    summary.replayOk !== false &&
      !summary.errors.length &&
      !summary.replayErrors.length &&
      !summary.runtimeFailures?.length &&
      summary.actions === summary.actionSequence.length &&
      summary.actionSequence.at(-1)?.stateHashAfter === summary.finalStateHash,
    "invalid_replay",
  );
  const mainWindows = summary.actionSequence.flatMap((action, index) =>
    action.side === "corp" &&
    action.timingPoint === "corp_action.main" &&
    action.actionType !== "resolve_choice"
      ? [index]
      : [],
  );
  requireStudy(
    mainWindows.length === batch.agendaWindows.length,
    "incomplete_windows",
  );
  for (const [index, window] of batch.agendaWindows.entries()) {
    const action = summary.actionSequence[window.actionIndex];
    requireStudy(
      mainWindows[index] === window.actionIndex &&
        action?.side === "corp" &&
        action.timingPoint === "corp_action.main" &&
        action.stateVersionBefore === window.stateVersion &&
        action.actionType === window.actionType &&
        action.stateHashAfter === window.stateHashAfter,
      "unconfirmed_window",
    );
  }
  const { winner, finalStateHash, terminationKind, actions, seed } = summary;
  const record = {
    start: { ...start },
    batch,
    result: {
      winner,
      finalStateHash,
      terminationKind,
      actions,
      seed,
      mainWindows: mainWindows.length,
    },
  };
  validateRecord(record);
  return record;
}

function validateRecord({ start, batch, result }: CorpStudyRecord) {
  for (const key of [
    "seed",
    "simulationRngSeed",
    "corpDeckHash",
    "runnerDeckHash",
    "rulesRevision",
    "formatRevision",
    "formatId",
    "corpProfileId",
    "runnerProfileId",
    "corpDifficulty",
    "runnerDifficulty",
    "agendaPointsToWin",
    "maxActions",
  ] as const) {
    requireStudy(
      start[key] && start[key] === batch.source[key],
      "source_" + key,
    );
  }
  requireStudy(
    start.matchId &&
      /^[a-f0-9]{40}$/.test(start.measurementCommit) &&
      /^[a-f0-9]{40}$/.test(start.referenceCommit),
    "version_binding",
  );
  requireStudy(
    batch.schema === "corp-position-v1" &&
      batch.agendaSchema === "corp-agenda-v1" &&
      batch.matchId === start.matchId &&
      result.seed === start.seed &&
      result.finalStateHash === batch.finalStateHash &&
      batch.termination === result.terminationKind &&
      Number.isSafeInteger(result.actions) &&
      result.actions > 0 &&
      result.actions <= start.maxActions &&
      Number.isSafeInteger(batch.turnsWithoutMain) &&
      batch.turnsWithoutMain >= 0,
    "result_binding",
  );
  requireStudy(
    ((result.terminationKind === "game_result" &&
      ["corp", "runner", "draw"].includes(result.winner)) ||
      (result.terminationKind === "action_limit" &&
        result.winner === "action_limit_reached")) &&
      batch.corpWin ===
        (result.winner === "corp" ? 1 : result.winner === "runner" ? 0 : null),
    "invalid_label",
  );
  requireStudy(
    batch.agendaWindows.length === result.mainWindows,
    "incomplete_windows",
  );
  const turns = new Set<number>();
  let prior = -1,
    version = -1,
    lastTurn = -1;
  for (const w of batch.agendaWindows) {
    requireStudy(
      Number.isSafeInteger(w.actionIndex) &&
        w.actionIndex > prior &&
        w.actionIndex < result.actions &&
        Number.isSafeInteger(w.stateVersion) &&
        w.stateVersion > version &&
        w.actionId &&
        w.stateHashAfter &&
        Number.isSafeInteger(w.turnSerial) &&
        w.turnSerial >= 0 &&
        w.turnSerial >= lastTurn,
      "window_order",
    );
    lastTurn = w.turnSerial;
    prior = w.actionIndex;
    version = w.stateVersion;
    if (!turns.has(w.turnSerial)) {
      const sample = batch.positions[turns.size];
      requireStudy(
        sample &&
          sample.actionIndex === prior &&
          sample.stateVersion === version &&
          sample.features.turnSerial === w.turnSerial,
        "first_window",
      );
      validateCorpPositionFeatures(sample.features);
      turns.add(w.turnSerial);
    }
    const selected = w.resolution;
    requireStudy(
      selected.kind === "plan" || selected.kind === "engine_window",
      "unknown_lane",
    );
    if (selected.kind === "plan") {
      requireStudy(
        selected.stateVersion === version &&
          (w.selection !== "direct" || selected.actionId === w.actionId) &&
          selected.planId &&
          selected.routeKey &&
          selected.stepId &&
          selected.candidateId,
        "plan_binding",
      );
    }
    if (w.opportunities.length) {
      requireStudy(
        w.features &&
          w.features.turnSerial === w.turnSerial &&
          selected.kind === "plan" &&
          !selected.continuation,
        "missing_opportunity_context",
      );
      validateCorpPositionFeatures(w.features);
      const position = batch.positions.find((p) => p.actionIndex === prior);
      if (position)
        requireStudy(
          Object.keys(position.features).every(
            (key) =>
              position.features[key as keyof typeof position.features] ===
              w.features![key as keyof typeof position.features],
          ),
          "inconsistent_features",
        );
      const targets = new Set<string>();
      for (const row of w.opportunities) {
        const key = JSON.stringify([row.agenda, row.fort]);
        requireStudy(
          row.agenda && row.fort && !targets.has(key),
          "duplicate_target",
        );
        targets.add(key);
        const expected = classifyAgendaOpportunity(
          row,
          selected,
          w.retained,
          w.selection !== "direct",
        );
        requireStudy(
          row.stage === expected.stage &&
            row.reason === expected.reason &&
            row.applied ===
              (w.actionId === row.install?.actionId
                ? "install"
                : w.actionId === row.protection?.actionId
                  ? "protection"
                  : "other"),
          "invalid_stage",
        );
      }
    } else requireStudy(!w.features, "orphan_features");
  }
  requireStudy(turns.size === batch.positions.length, "orphan_position");
}

const stages: AgendaStage[] = ["A", "B", "C", "D", "E"];
function counts() {
  return { A: 0, B: 0, C: 0, D: 0, E: 0 };
}
const groups = {
  resources: [
    "turnSerial",
    "clicks",
    "corpCredits",
    "installRezOnlyCredits",
    "runnerCredits",
    "corpPoints",
    "runnerPoints",
  ],
  board: [
    "hqCards",
    "hqAgendas",
    "hqIce",
    "hqOperations",
    "rdCards",
    "remoteForts",
    "installedAgendas",
    "ice",
    "rezzedIce",
    "runnerHandSize",
    "runnerTags",
    "visibleRigCards",
    "visibleBreakers",
  ],
  history: [
    "runnerRunStarts",
    "runnerEventPlays",
    "runnerInstalls",
    "centralPressureEvents",
    "remotePressureEvents",
    "installedCardsKnownToRunner",
  ],
  estimates: ["hqPressure", "rdPressure", "remotePressure", "remoteEventShare"],
} as const satisfies Record<string, readonly (keyof CorpPositionFeatures)[]>;

function featureMetrics(batch: CorpStudyBatch) {
  const rows = [
    ...batch.positions.map((p) => p.features),
    ...batch.agendaWindows.flatMap((w) => (w.features ? [w.features] : [])),
  ];
  const encoder = new TextEncoder();
  return Object.fromEntries(
    Object.entries(groups).map(([name, keys]) => {
      let bytes = 0,
        unknown = 0;
      for (const row of rows) {
        const entries = keys.map((key) => [key, row[key]] as const);
        unknown += entries.filter(([, value]) => value === null).length;
        bytes += encoder.encode(
          JSON.stringify(Object.fromEntries(entries)),
        ).byteLength;
      }
      return [name, { bytes, unknown, values: rows.length * keys.length }];
    }),
  );
}
function include(totals: ReturnType<typeof counts>, stage: AgendaStage) {
  for (const s of stages) if (s <= stage) totals[s]++;
}

export function summarizeCorpStudy(batch: CorpStudyBatch) {
  const byFort = counts(),
    byAgenda = counts();
  const best = new Map<string, AgendaStage>();
  const excluded = new Map<string, number>();
  let continued = 0,
    randomized = 0,
    unnamed = 0,
    repeated = 0;
  let unknownShares = batch.positions.filter(
    (p) => p.features.remoteEventShare === null,
  ).length;
  let featureRows = batch.positions.length;
  for (const w of batch.agendaWindows) {
    if (w.resolution.kind === "plan" && w.resolution.continuation) continued++;
    if (w.selection !== "direct") randomized++;
    unnamed += w.unnamed;
    repeated += w.repeated;
    if (w.features) {
      featureRows++;
      if (w.features.remoteEventShare === null) unknownShares++;
    }
    for (const row of w.opportunities) {
      include(byFort, row.stage);
      if (!best.has(row.agenda) || best.get(row.agenda)! < row.stage)
        best.set(row.agenda, row.stage);
      if (row.stage !== "E")
        excluded.set(row.reason, (excluded.get(row.reason) ?? 0) + 1);
    }
  }
  for (const stage of best.values()) include(byAgenda, stage);
  return {
    matchId: batch.matchId,
    corpWin: batch.corpWin,
    positions: batch.positions.length,
    turnsWithoutMain: batch.turnsWithoutMain,
    mainWindows: batch.agendaWindows.length,
    continued,
    randomized,
    unnamed,
    repeated,
    byFort,
    byAgenda,
    excluded: Object.fromEntries(excluded),
    featureRows,
    unknownShares,
    groups: featureMetrics(batch),
    bytes: new TextEncoder().encode(JSON.stringify(batch)).byteLength,
  };
}

// The caller passes exactly the frozen scope (e.g. first eight, or all forty).
// Reject the entire merge before releasing any rows on incomplete or mixed runs.
export function mergeCorpStudySeries(
  starts: readonly CorpStudyStart[],
  records: readonly CorpStudyRecord[],
) {
  requireStudy(
    starts.length > 0 && starts.length === records.length,
    "incomplete_series",
  );
  for (const key of ["matchId", "seed", "simulationRngSeed"] as const) {
    requireStudy(
      new Set(starts.map((s) => s[key])).size === starts.length,
      "duplicate_" + key,
    );
  }
  const byId = new Map(records.map((record) => [record.batch.matchId, record]));
  requireStudy(byId.size === records.length, "duplicate_record");
  const first = starts[0]!;
  const ordered = starts.map((start) => {
    const record = byId.get(start.matchId);
    requireStudy(
      record &&
        Object.keys(start).length === Object.keys(record.start).length &&
        Object.values(start).every(Boolean) &&
        Object.keys(start).every(
          (key) =>
            start[key as keyof CorpStudyStart] ===
            record.start[key as keyof CorpStudyStart],
        ),
      "manifest_mismatch",
    );
    for (const key of [
      "referenceCommit",
      "measurementCommit",
      "rulesRevision",
      "formatRevision",
      "formatId",
      "corpDifficulty",
      "runnerDifficulty",
      "corpProfileId",
      "runnerProfileId",
      "agendaPointsToWin",
      "maxActions",
    ] as const)
      requireStudy(start[key] === first[key], "mixed_" + key);
    validateRecord(record);
    return record;
  });
  const games = ordered.map(({ batch }) => summarizeCorpStudy(batch));
  return {
    games,
    completed: games.filter((g) => g.corpWin !== null).length,
    corpWins: games.filter((g) => g.corpWin === 1).length,
    gamesWithComparison: games.filter((g) => g.byFort.E > 0).length,
    labeledPositions: games.reduce(
      (n, g) => n + (g.corpWin === null ? 0 : g.positions),
      0,
    ),
  };
}
