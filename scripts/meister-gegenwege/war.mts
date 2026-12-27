import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { instrument } from "./instrument.mts";
import type { Run } from "./worlds.mts";
import { hash } from "../corp-paired-decks.mts";
import { read, save, settings } from "../meister-c3/development.mts";
import {
  decisionControl,
  recordCommand,
} from "../lib/corp-decision-control.mts";
import {
  assertAiInputIsSideSafe,
  maestroPlanCompetition,
  type CorpStrategyBatch,
} from "../../packages/ai/src/simulation";
import {
  applyAction,
  playerRuleQueries,
  replayEvents,
  hashState,
} from "../../packages/engine/src/index";
import { chooseAiAction } from "../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  createSimulationInputBuilder,
  selectAiDecisionSideForState,
} from "../../packages/ai/src/runtime/ai-decision-input";
import type { AiSimulationAppliedActionCapture as Capture } from "../../packages/ai/src/simulation/ai-simulation-config";

// Run synchronously inside the last capture so the Runner still has
// the same memory. Use the original pre-score state, only the first move is chosen by the experiment.
function waitOneTurn(d: Capture) {
  let state = d.stateBefore;
  const build = createSimulationInputBuilder(settings(start).deckSnapshots);
  const scope = d.input.decisionId.slice(0, -":228:corp".length);
  assert.equal(d.input.decisionId, scope + ":228:corp");
  assert.equal(
    hashState(state),
    source.events[source.initial.eventLog.length + 227]!.stateHashAfter,
  );
  const tail = [];
  for (let n = 228; n <= 236 && !state.winner; n++) {
    const { side } = selectAiDecisionSideForState(state);
    assert(side);
    const input =
      n === 228
        ? d.input
        : build(state, side, {
            difficulty: "hard",
            actionNumber: n,
            decisionId: scope + ":" + n + ":" + side,
            profileId: side + "-ai-v0.9-hard",
          });
    assert(assertAiInputIsSideSafe(input));
    if (n === 228) {
      assert.equal(
        hash(input),
        audit.windows.find((w) => w.index === 228)!.executed.input,
      );
      assert.deepEqual(input.legalActions.map((a) => a.type).sort(), [
        "end_turn",
        "score_agenda",
      ]);
    }
    const decision =
      side === "runner"
        ? chooseAiAction(input, playerRuleQueries(state, side))
        : undefined;
    if (!decision && n !== 228) {
      assert.equal(state.run?.approachedIceId, "c311");
      assert.equal(state.corp.credits, 11);
      assert.deepEqual(
        input.legalActions.map((a) => a.type),
        ["decline_rez"],
      );
    }
    if (decision)
      assert(
        !decision.fallbackUsed &&
          !decision.timeoutUsed &&
          (!decision.selectionKind || decision.selectionKind === "direct"),
      );
    const move = input.legalActions.find((a) =>
      decision
        ? a.actionId === decision.actionId
        : n === 228
          ? a.type === "end_turn"
          : true,
    );
    assert(move);
    const applied = applyAction(
      state,
      {
        matchId: state.matchId,
        side,
        actionId: move.actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "ai-sim-" + n,
        ...(decision?.selectedChoices
          ? { selectedChoices: decision.selectedChoices }
          : {}),
      },
      { publicEventsMode: "latest" },
    );
    assert(applied.ok);
    state = applied.state;
    const event = applied.event;
    tail.push({ n, side, action: move.actionId, input: hash(input), event });
    if (move.type === "steal_agenda") assert(state.winner === "runner");
  }
  assert.equal(state.winner, "runner");
  const last = tail.at(-1)!.event.publicPayload;
  assert(
    last.actionType === "steal_agenda" &&
      last.cardDefinitionId === 408 &&
      last.totalAgendaPoints === 7 &&
      last.serverId === "r2",
  );
  const replay = replayEvents(source.initial, state.eventLog);
  assert(replay.ok && replay.actualFinalStateHash === hashState(state));
  return { tail, final: hashState(state), winner: state.winner };
}
let wait: ReturnType<typeof waitOneTurn> | undefined;

function checkPayout(d: Capture, before: number, after: number) {
  const p = d.stateAfter.eventLog.at(-1)!.publicPayload;
  assert(
    d.legalAction.source === "c2iu" &&
      p.cardDefinitionId === 408 &&
      p.totalAgendaPoints === 3,
  );
  assert.equal(p.scoreCreditSwingThreshold, 12);
  assert.equal(p.scoreCreditSwingThresholdMet, before >= 12);
  assert.equal(p.scoreCreditSwingCreditsBefore, before);
  assert.equal(d.stateBefore.corp.credits, before);
  assert.equal(d.stateAfter.corp.credits, after);
  assert.equal(p.corpCreditsAfter, after);
}

const dir = "docs/Berichte/Projekt-Meister/Gegenwege/";
const source: Run = read(dir + "ort-3-138-1/switch.json");
const {
  game: { start, choice, audit },
} = source;
assert(
  choice &&
    start.id === "meister-pilot-9-3-v1-3" &&
    source.game.result.final === "fnv1a:c3ec6f6b",
);
const out = dir + "corporate-war-3-138/";
mkdirSync(out, { recursive: true });
const name = process.argv[2];
assert(name && /^(probe|r1|credit)-[0-9]+$/.test(name));
const mode = name.split("-")[0];
const target =
  mode === "r1" ? "cc.c2iu.r1.c2iu" : mode === "credit" ? "cb" : undefined;
const until = target ? settings(start).maxActions : 229;
const reference = target
  ? read(out + name.replace(/^[^-]+/, "probe") + ".json")
  : undefined;
const commands: ReturnType<typeof recordCommand>[] = [];
let events: Run["events"] | undefined;
let scored = false;

const slot = mode === "r1" ? 2 : 0;
let intervened = false;
let switched = false;
const { simulateAiGame } = instrument(
  (native) =>
    (...args) => {
      const result = native(...args);
      const [{ input }, entries, facts] = args;
      if (input.actionNumber === choice.index) {
        assert(
          !switched &&
            choice.index === 138 &&
            choice.tiedAlternative !== undefined &&
            choice.receipt.reason === "tie",
        );
        assert.equal(hash(choice.receipt), hash(result.receipt));
        assert.equal(
          hash(entries.map((e) => e.binding)),
          hash(choice.bindings),
        );
        assert.equal(hash(facts), choice.facts);
        result.receipt.reason = "change";
        result.receipt.leaders = [choice.tiedAlternative];
        switched = true;
      }
      return result;
    },
  source.setup,
  target
    ? {
        index: 213,
        evaluate(facts) {
          assert(!intervened && switched);
          assert.deepEqual(
            facts.alternatives.map((o) => [
              o.provider,
              o.investment,
              o.score?.points,
            ]),
            [
              ["economy", "remaining_capacity", undefined],
              ["defense", "install_card", 2],
              ["score", "install_card", 3],
            ],
          );
          intervened = true;
          return facts.alternatives.map((_, i) => Number(i === slot));
        },
      }
    : undefined,
);
const batches: CorpStrategyBatch[] = [];

const result = simulateAiGame({
  ...settings(start),
  corpOrderTrial: maestroPlanCompetition,
  corpDecisionDetails: true,
  maxActions: until,
  corpStrategyCapture(batch) {
    batches.push(batch);
  },
  diagnosticAppliedActionCapture(d) {
    assert(
      assertAiInputIsSideSafe(d.input) &&
        !d.decision.fallbackUsed &&
        !d.decision.timeoutUsed,
    );
    const c = recordCommand(d);
    if (!target || c.index < 213)
      assert.equal(
        hash(c),
        audit.steps[d.actionIndex],
        "command:" + d.actionIndex,
      );
    if (c.index === 213) {
      assert.equal(
        hashState(d.stateBefore),
        source.events[source.initial.eventLog.length + 212]!.stateHashAfter,
      );
      assert.equal(
        c.input,
        audit.windows.find((w) => w.index === 213)!.executed.input,
      );
      assert.equal(c.action, target ?? "cc.c2th.r2.c2th.1");
      assert.equal(c.selection, "direct");
      assert(
        d.stateBefore.corp.credits === 15 && d.stateBefore.corp.clicks === 2,
      );
    }
    if (c.action === "cc.c2iu.r1.c2iu") {
      assert.equal(d.stateBefore.cardInstances.c38t!.zone.zone, "serverRoot");
      assert.equal(d.stateAfter.cardInstances.c38t!.zone.zone, "archives");
    }
    if (c.action === "cr.c2iu.c2iu") {
      assert(!scored);
      scored = true;
      if (mode === "r1") checkPayout(d, 12, 24);
      else if (mode === "credit") checkPayout(d, 13, 25);
      else {
        assert(c.index === 228 && d.stateBefore.corp.clicks === 0);
        checkPayout(d, 11, 0);
        wait = waitOneTurn(d);
      }
    }
    events = d.stateAfter.eventLog;
    commands.push(c);
  },
});
assert.deepEqual(result.errors, []);
assert(
  switched &&
    result.replayOk &&
    result.actions === commands.length &&
    batches.length === 1 &&
    events &&
    scored,
);
assert(
  target
    ? intervened && result.terminationKind === "game_result"
    : wait && result.actions === until,
);
const batch = batches[0]!;
const control = decisionControl(batch, commands);
const windows = batch.windows.filter((w) => w.index >= 212 && w.index <= 228);
const offered = windows.find((w) => w.index === 213)?.domain?.search
  .strategicChoice;
assert(
  offered &&
    !offered.block &&
    offered.reference === 1 &&
    offered.selected === (target ? slot : 1),
);
assert.deepEqual(
  offered.bindings.map((b) => b.action),
  ["cb", "cc.c2th.r2.c2th.1", "cc.c2iu.r1.c2iu"],
);
if (target) {
  assert.equal(hash(reference.start), hash(start));
  assert.equal(hash(reference.bindings), hash(offered.bindings));
  assert.deepEqual(reference.steps.slice(0, 213), control.steps.slice(0, 213));
  assert.deepEqual(offered.values, slot === 0 ? [1, 0, 0] : [0, 0, 1]);
  assert.equal(offered.competition, undefined);
} else {
  assert.equal(offered.competition?.reason, "different_projects");
  assert.equal(offered.competition.rows, null);
}
const summary = {
  mode,
  actions: result.actions,
  points: result.finalAgendaPoints,
  winner: result.winner,
  final: result.finalStateHash,
  replay: result.replayOk,
};
save(out + name + ".json", {
  start,
  steps: control.steps,
  bindings: offered.bindings,
  windows,
  summary,
  wait,
  events: events.slice(source.initial.eventLog.length + 213),
});
console.log(summary, wait?.final);
