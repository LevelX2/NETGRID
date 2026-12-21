import { simulateAiGame } from "../../packages/ai/src/product-simulation.ts";
import { parentPort, workerData } from "node:worker_threads";
const token = (v) =>
  typeof v === "string" && /^[a-zA-Z0-9_.-]{1,120}$/.test(v) ? v : undefined;
try {
  const measurements = [];
  const s = simulateAiGame({
    ...workerData,
    deckPerformance: (g) => measurements.push(g),
  });
  const {
    terminationKind,
    winner,
    finalAgendaPoints,
    finalStateHash,
    replayOk,
    gameEndReason,
    actions,
  } = s;
  const failures = s.runtimeFailures?.map((f) => ({
    code: token(f.code),
    side: f.side,
    owner: token(f.owner),
    at: f.stateVersion,
    timing: token(f.timingPoint),
  }));
  parentPort.postMessage({
    terminationKind,
    winner,
    finalAgendaPoints,
    finalStateHash,
    replayOk,
    gameEndReason,
    actions,
    failures,
    errors: s.errors.length,
    replayErrors: s.replayErrors.length,
    measurements,
  });
} catch (e) {
  parentPort.postMessage({
    exception: token(e?.message) || "simulation_exception",
    kind: token(e?.name),
  });
}
