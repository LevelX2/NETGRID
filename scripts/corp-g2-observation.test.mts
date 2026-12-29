import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  CARD_DEFINITIONS_BY_ID,
} from "../packages/engine/src/index";
import {
  apply,
  moveCorpCardToHq,
  createMechanicFixtureGameAfterSetup,
} from "../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  compactAppliedEvidence,
  historicalSelection,
  observeComparedOffers,
  observeFirstTurn,
  observeFollowThrough,
  observeChosenAdditionalIce,
  projectedAttack,
  unchangedComparison,
} from "./corp-g2-observation.mts";

type Option = Parameters<typeof projectedAttack>[0];
const outlook = (delta: number, beforeDanger: boolean, afterDanger: boolean) =>
  ({
    outlook: {
      before: { attack: { maximum: 3, terminal: beforeDanger } },
      after: {
        points: 2,
        attack: { maximum: 3 + delta, terminal: afterDanger },
      },
      stop: "turn_complete",
    },
  }) as unknown as Option;

test("A fixed nominal attack maximum can lose terminal danger; missing projection is unknown", () => {
  assert.deepEqual(projectedAttack(outlook(0, true, false)), {
    maximumBefore: 3,
    maximumAfter: 3,
    maximumDelta: 0,
    terminalBefore: true,
    terminalAfter: false,
  });
  assert.equal(projectedAttack({}), null);
  const x = {
    alternatives: [outlook(0, true, false), {}],
  } as unknown as Parameters<typeof unchangedComparison>[0];
  const scores = Object.freeze([1, 2]);
  assert.deepEqual(unchangedComparison(x, scores, 12).unchangedValues, scores);
  assert.equal(
    unchangedComparison(x, scores, 12).blockedByIncompleteProjection,
    true,
  );
  assert.equal(
    unchangedComparison(x, scores, 0).blockedByIncompleteProjection,
    false,
  );
});

test("Native score ends before turn boundary; passive collection preserves action, state and replay", () => {
  let s = createMechanicFixtureGameAfterSetup({
    seed: "g2-native-immediate-7",
  });
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  s.corp.credits = 60;
  s.corp.clicks = 20;
  const card = Object.values(s.cardInstances).find(
    (c) =>
      c.owner === "corp" &&
      c.zone.side === "corp" &&
      CARD_DEFINITIONS_BY_ID[c.definitionId]?.type === "agenda" &&
      (CARD_DEFINITIONS_BY_ID[c.definitionId]?.agendaPoints ?? 0) > 0,
  );
  assert(card);
  const id = moveCorpCardToHq(s, card.definitionId);
  s = apply(
    s,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === "new_remote",
  );
  for (
    let i = 0;
    i < 10 &&
    !getLegalActions(s, "corp").some(
      (a) => a.type === "score_agenda" && a.source === id,
    );
    i++
  )
    s = apply(s, "corp", (a) => a.type === "advance_card" && a.source === id);
  const points = CARD_DEFINITIONS_BY_ID[card.definitionId]!.agendaPoints!;
  s.corpBonusAgendaPoints = s.agendaPointsToWin - points;
  const a = getLegalActions(s, "corp").find(
    (a) => a.type === "score_agenda" && a.source === id,
  );
  assert(a);
  const command = {
    matchId: s.matchId,
    side: "corp" as const,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: "g2-score-fixture",
  };
  const expected = applyAction(s, command),
    observed = applyAction(s, command);
  assert(expected.ok && observed.ok);
  const before = hashState(s),
    after = hashState(observed.state);
  const evidence = compactAppliedEvidence({
    side: "corp",
    actionIndex: 0,
    stateBefore: s,
    stateAfter: observed.state,
    legalAction: a,
    application: { kind: "direct", command },
  });
  assert.equal(hashState(s), before);
  assert.equal(hashState(observed.state), after);
  assert.equal(hashState(expected.state), after);
  const replay = replayEvents(
    s,
    observed.state.eventLog.slice(s.eventLog.length),
  );
  assert(replay.ok && replay.actualFinalStateHash === after);
  const trace = observeFirstTurn([evidence], 0, false);
  assert.equal(trace.status, "observed");
  if (trace.status !== "observed") assert.fail();
  assert.equal(trace.entryBinding, "bound");
  assert.equal(trace.winner, "corp");
  assert.equal(trace.pointsDelta, points);
  assert.equal(trace.terminalOnEntry, true);
  assert.deepEqual(trace.scoreActionIndices, [0]);
  const free = observeFirstTurn([evidence], 0, true);
  assert(free.status === "observed");
  assert.equal(free.entryBinding, "free");
  assert.deepEqual(
    free.scores.map((entry) => entry.binding),
    ["free"],
  );
});

test("Generated, collapsed and distinct executable commands remain separate; target intents require binding", () => {
  type R = Parameters<typeof observeComparedOffers>[0];
  const receipt = {
    options: [{}],
    bindings: [{ candidate: "one", action: "same" }],
    rejected: [
      { candidate: "two", reason: "same_command" },
      { candidate: "three", reason: "equivalent_facts" },
    ],
  } as unknown as R;
  const b = {
    actionId: "same",
    project: "p",
    need: null,
    parent: null,
    fort: "rd",
    agenda: null,
  };
  const rows = [
    b,
    { ...b, fort: "hq", project: "q" },
    { ...b, fort: "archives", project: null },
  ];
  const inactive = observeComparedOffers(receipt, rows, false);
  assert.equal(inactive.generatedStrategicCandidates, 3);
  assert.equal(inactive.distinctOfferedFirstCommands, 1);
  assert.equal(inactive.boundCommandsWithDifferentTargets, 1);
  assert.equal(inactive.additionalDefenseOffers, 0);
  assert.equal(inactive.collapsedSameCommand, 1);
  assert.equal(inactive.collapsedEquivalentFacts, 1);
  const active = observeComparedOffers(
    {
      ...receipt,
      bindings: [{ ...receipt.bindings[0]!, additionalDefense: true }],
    },
    null,
    true,
  );
  assert.equal(active.defenseVariantsConfigured, true);
  assert.equal(active.additionalDefenseOffers, 1);
  assert.equal(active.boundCommandsWithDifferentTargets, null);
});

test("Follow-through never infers execution from a similar plan name or missing quote", () => {
  type Row = NonNullable<Parameters<typeof observeFollowThrough>[1]>[number];
  const r = (
    reason: Row["reason"],
    matched = false,
    advantage: number | null = null,
  ) => ({ origin: 1, index: 2, offset: 0, reason, matched, advantage }) as Row;
  assert.deepEqual(
    observeFollowThrough(1, [
      r("continued", true),
      r("better_line", false, 4),
      r("not_legal"),
      r("not_offered"),
      r("incomplete"),
      r("different_step"),
    ]).steps.map((x) => x.status),
    [
      "executed",
      "justified_change",
      "prerequisite_lost",
      "offer_missing",
      "unknown",
      "unknown",
    ],
  );
  assert.equal(observeFollowThrough(1, []).status, "unknown");
});

test("Unproved install quote, later rez and protection are not zeroes or success; command must bind", () => {
  const w = { index: 0 } as Parameters<typeof observeChosenAdditionalIce>[0];
  const receipt = {
    selected: 0,
    bindings: [{ action: "i", additionalDefense: true }],
    options: [
      {
        investment: "install_card",
        immediate: { credits: 1 },
        installation: null,
      },
    ],
  } as unknown as Parameters<typeof observeChosenAdditionalIce>[1];
  const first = {
    direct: true,
    actionId: "i",
    installedIce: { instance: "ice", fort: "hq" },
  } as Parameters<typeof observeChosenAdditionalIce>[2][number];
  assert.deepEqual(observeChosenAdditionalIce(w, receipt, [first]), {
    installCredits: 1,
    quotedRezCredits: null,
    fundedAfterReserves: null,
    firstRezIndex: null,
    exactEncounterCount: 0,
    runSucceededAfterEncounter: null,
    exactEncounterEndedCount: 0,
    protectionCausality: "not_established",
  });
  assert.throws(
    () =>
      observeChosenAdditionalIce(w, receipt, [{ ...first, actionId: "stale" }]),
    /not_bound/,
  );
});

test("Historical exclusions retain per-window and per-alternative denominators", () => {
  type W = Parameters<typeof historicalSelection>[0][number];
  const w = (index: number, kind: string, choice: unknown) =>
    ({ index, kind, domain: { search: { strategicChoice: choice } } }) as W;
  const r = {
    block: null,
    values: [0, 0, 0, 0],
    selected: 0,
    bindings: [
      { action: "a" },
      { action: "a" },
      { action: "b" },
      { action: "c" },
    ],
    options: [
      outlook(0, false, false),
      outlook(0, true, false),
      {},
      { ...outlook(0, true, false), provider: "defense" },
    ],
  };
  assert.deepEqual(
    historicalSelection(
      [
        w(0, "plan", null),
        w(1, "committed", r),
        w(2, "plan", r),
        w(3, "plan", { ...r, block: "x" }),
      ],
      new Map([1, 2, 3].map((i) => [i, { corpPoints: 1, runnerPoints: 6 }])),
      [
        { direct: true, actionId: "a" },
        { direct: true, actionId: "a" },
        { direct: true, actionId: "a" },
      ],
      new Set(),
    ),
    {
      eligible: 1,
      eligibleDecisions: 1,
      sixPointProtection: 1,
      reachableScore: 1,
      excluded: {
        no_free_comparison: 1,
        binding: 1,
        same_command: 1,
        incomplete_alternative: 1,
        x: 1,
      },
    },
  );
});
