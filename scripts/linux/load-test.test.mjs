import test from "node:test";
import assert from "node:assert/strict";
import {
  LIMITS,
  applyUpdate,
  memoryTrend,
  percentile,
  pickOffer,
  pickSelection,
  recommendation,
  serverErrorName,
  stageProblems,
} from "./load-test.mjs";

const passed = {
  human: { count: 50, p95: 80 },
  ai: { count: 200, p95: 900 },
  errors: {},
  minFreeMiB: 6000,
};
const always = (value) => (limit) => Math.min(value, limit - 1);

test("bewertet Antwortzeiten, Fehler, RAM und fehlende Messwerte", () => {
  assert.equal(percentile([], 0.95), null);
  assert.equal(percentile([4, 1, 3, 2], 0.5), 2);
  assert.equal(
    percentile(
      Array.from({ length: 100 }, (_, index) => index + 1),
      0.95,
    ),
    95,
  );
  assert.deepEqual(stageProblems(passed), []);
  for (const change of [
    { human: { count: 50, p95: LIMITS.humanP95Ms + 1 } },
    { ai: { count: 200, p95: LIMITS.aiP95Ms + 1 } },
    { ai: { count: LIMITS.minSamples - 1, p95: 1 } },
    { errors: { reply_timeout: 1 } },
    { minFreeMiB: LIMITS.minFreeMiB - 1 },
    { aborted: "memory_low" },
  ])
    assert.equal(stageProblems({ ...passed, ...change }).length, 1);
});

test("schlägt zwei Drittel der letzten Stufe vor der ersten Überschreitung vor", () => {
  const stage = (matches, ...problems) => ({ matches, problems });
  assert.deepEqual(recommendation([stage(5), stage(10), stage(15, "x")]), {
    highestPassed: 10,
    suggestedLimit: 6,
    limitReached: true,
  });
  assert.deepEqual(recommendation([stage(1)]), {
    highestPassed: 1,
    suggestedLimit: 1,
    limitReached: false,
  });
  assert.equal(recommendation([stage(1, "x")]).suggestedLimit, 0);
});

test("unterscheidet stetigen Anstieg von Aufwärmen und Schwankung", () => {
  const limits = { minMiB: 20, share: 0.1 };
  const series = (value) =>
    Array.from({ length: 24 }, (_, index) => ({
      minutes: index * 7.5,
      heapMiB: value(index),
    }));
  const leak = memoryTrend(
    series((index) => 200 + index * 10),
    "heapMiB",
    limits,
  );
  assert.equal(leak.suspicious, true);
  assert.equal(Math.round(leak.growthMiB), 80);
  assert.equal(Math.round(leak.growthMiBPerHour), 80);
  const settled = series((index) => (index < 8 ? 100 + index * 20 : 250));
  assert.equal(memoryTrend(settled, "heapMiB", limits).suspicious, false);
  const noisy = series((index) => 250 + (index % 2) * 40);
  assert.equal(memoryTrend(noisy, "heapMiB", limits).suspicious, false);
  assert.equal(memoryTrend(settled.slice(0, 8), "heapMiB", limits), undefined);
});

test("wendet kompakte Updates an und verlangt nach einer Lücke die volle Sicht", () => {
  const first = applyUpdate(undefined, {
    type: "state_update",
    payload: {
      matchId: "m",
      side: "corp",
      matchVersion: 3,
      pendingUndo: {},
      playerView: { stateVersion: 7, run: {}, publicEvents: [1] },
    },
  });
  const delta = {
    type: "state_update_view_delta_v1",
    payload: {
      matchId: "m",
      side: "corp",
      matchVersion: 4,
      stateVersion: 8,
      sideFields: { remove: ["pendingUndo"] },
      viewFields: { set: [["legalActions", [1]]], remove: ["run"] },
    },
  };
  assert.deepEqual(applyUpdate(first, delta), {
    matchId: "m",
    side: "corp",
    matchVersion: 4,
    playerView: { stateVersion: 8, legalActions: [1] },
  });
  assert.equal(applyUpdate(undefined, delta), undefined);
  assert.equal(applyUpdate({ ...first, matchVersion: 2 }, delta), undefined);
});

test("wählt nur angebotene Aktionen und zulässig viele Optionen", () => {
  const offers = [{ type: "end_turn" }, { type: "install_card" }];
  assert.equal(pickOffer(offers, always(0)), offers[0]);
  assert.equal(pickOffer(offers, always(99)), offers[1]);
  const choice = {
    choiceId: 5,
    minSelections: 1,
    maxSelections: 2,
    options: [{ id: 1, selectable: false }, { id: 2 }, { id: 3 }],
  };
  assert.deepEqual(pickSelection(choice, always(0)), {
    choiceId: 5,
    selectedOptionIds: [2],
  });
  assert.deepEqual(
    pickSelection(choice, always(99)).selectedOptionIds.sort(),
    [2, 3],
  );
  const payment = {
    ...choice,
    maxSelections: 1,
    corpIceRezPayment: {},
    options: [
      { id: 4, metadata: { corpIceRezPaymentSource: { available: 3 } } },
    ],
  };
  assert.deepEqual(pickSelection(payment, always(99)), {
    choiceId: 5,
    selectedOptionIds: [4],
    selectedOptionAmounts: [3],
  });
});

test("hält Partie-IDs aus dem Bericht heraus", () => {
  assert.equal(
    serverErrorName({
      code: "ai_decision_failed",
      diagnosticCode: "ai_attempt_match_c1c0965c2f70684e_1",
    }),
    "server:ai_decision_failed:ai_attempt_*",
  );
  assert.equal(serverErrorName({ code: "not_joined" }), "server:not_joined");
});
