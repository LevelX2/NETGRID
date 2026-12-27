import assert from "node:assert/strict";
import { hashState, playerRuleQueries } from "../../packages/engine/src/index";
import { withDecisionLocalCorpPunishRouteQuotes } from "../../packages/ai/src/corp/punish/punish-route-quote-input";
import {
  assertAiInputIsSideSafe,
  maestroPlanCompetition,
  type CorpStrategyBatch,
} from "../../packages/ai/src/simulation";
import { instrument, type Compete, type Setup } from "./instrument.mts";
import type { AiSimulationAppliedActionCapture as Capture } from "../../packages/ai/src/simulation/ai-simulation-config";
import { hash } from "../corp-paired-decks.mts";
import { observeComparedOffers } from "../corp-g2-observation.mts";
import { settings, type Start } from "../meister-c3/development.mts";
import {
  recordCommand,
  decisionControl,
} from "../lib/corp-decision-control.mts";

type Command = ReturnType<typeof recordCommand>;
const retained = "meister_keep_preselection";

function nominate(
  args: Parameters<Compete>,
  native: ReturnType<Compete>,
  tiedAlternative?: number,
) {
  const [{ input }, entries, facts, reference, , , { central, transfer }] =
    args;
  const { receipt } = native;
  if (central || transfer) return;
  if (tiedAlternative === undefined) {
    if (receipt.reason !== "change") return;
    assert(receipt.leaders.length === 1 && receipt.leaders[0] !== reference);
  } else {
    assert(
      receipt.reason === "tie" &&
        receipt.leaders.some((i) => i === reference) &&
        receipt.leaders.some((i) => i === tiedAlternative) &&
        tiedAlternative !== reference &&
        receipt.rows?.length === entries.length,
      "origin:not_a_tied_pair",
    );
  }
  const selected =
    tiedAlternative === undefined ? receipt.leaders[0]! : reference;
  const other = tiedAlternative ?? reference;
  const bindings = entries.map((e) => e.binding);
  if (bindings[selected]!.action === bindings[other]!.action) return;
  for (const i of [selected, other]) {
    const legal = input.legalActions.filter(
      (a) => a.actionId === bindings[i]!.action,
    );
    assert(
      legal.length === 1 &&
        legal[0]!.side === "corp" &&
        legal[0]!.expiresAtStateVersion === input.playerView.stateVersion &&
        receipt.rows?.some((row) => row.index === i),
      "origin:unbound",
    );
  }
  return {
    index: input.actionNumber,
    version: input.playerView.stateVersion,
    view: hash(input.playerView),
    legal: hash(input.legalActions),
    facts: hash(facts),
    bindings,
    receipt: { ...receipt },
    selected,
    reference,
    ...(tiedAlternative !== undefined ? { tiedAlternative } : {}),
  };
}

export type Choice = NonNullable<ReturnType<typeof nominate>>;
export type Selection =
  | {
      kind: "discover";
      at?: number;
      lock: (choice: Choice) => void;
      observeBatch?: (batch: CorpStrategyBatch) => void;
    }
  | { kind: "retain"; expected: Choice }
  | ({
      kind: "tie";
      at: number;
      inspect: (
        args: Parameters<Compete>,
        native: ReturnType<Compete>,
      ) => number;
    } & (
      | { mode: "control"; lock: (choice: Choice) => void }
      | { mode: "switch"; expected: Choice }
    ));

export function play(
  start: Start,
  trial: Selection,
  world?: { setup: Setup; observe: (capture: Capture) => void },
) {
  const commands: Command[] = [],
    batches: CorpStrategyBatch[] = [];
  let choice: Choice | undefined;
  const at = trial.kind === "retain" ? trial.expected.index : trial.at;
  const control =
    trial.kind === "discover" ||
    (trial.kind === "tie" && trial.mode === "control");
  const { simulateAiGame } = instrument(
    (native) =>
      (...args) => {
        const result = native(...args);
        const index = args[0].input.actionNumber;
        if (choice || (at !== undefined && at !== index)) return result;
        const alternative =
          trial.kind === "tie" ? trial.inspect(args, result) : undefined;
        choice = nominate(args, result, alternative);
        if (!choice) return result;
        assert.equal(choice.index, commands.length, "origin:decision_clock");
        if ("lock" in trial) {
          // Synchronous persistence before the selected action is even applied.
          trial.lock(choice);
          return result;
        }
        assert.equal(
          hash(choice),
          hash(trial.expected),
          "origin:changed_comparison",
        );
        if (trial.kind === "tie") {
          // The planner's switch signal is private to this experiment.
          // Preserve the full native tie in choice, including the third offer.
          assert(alternative !== undefined);
          result.receipt.reason = "change";
          result.receipt.leaders = [alternative];
          return result;
        }
        // Like C3, withhold this change once. Keep H's native scores and
        // leaders intact, never supply a command or alter another window.
        result.receipt.reason = retained;
        return result;
      },
    world?.setup,
  );
  const began = performance.now();
  const game = simulateAiGame({
    ...settings(start),
    corpOrderTrial: maestroPlanCompetition,
    corpStrategyCapture(batch) {
      batches.push(batch);
    },
    diagnosticAppliedActionCapture(d) {
      assert(
        assertAiInputIsSideSafe(d.input) &&
          !d.decision.fallbackUsed &&
          !d.decision.timeoutUsed,
        "origin:unsafe_or_unresolved",
      );
      assert.equal(d.actionIndex, commands.length);
      const command = recordCommand(d);
      assert(d.input.legalActions.some((a) => a.actionId === command.action));
      if (choice?.index === d.actionIndex) {
        assert.equal(command.side, "corp");
        assert.equal(command.selection, "direct");
        // The live planner enriches its own view with decision-local Engine
        // quotes. Rebuild that exact stage from the pre-action state.
        const quoted = withDecisionLocalCorpPunishRouteQuotes(
          d.input,
          playerRuleQueries(d.stateBefore, d.side).quoteCorpPunishRoute,
        );
        assert(assertAiInputIsSideSafe(quoted));
        assert.equal(
          hash(quoted.playerView),
          choice.view,
          "origin:planner_view",
        );
        assert.equal(hash(d.input.legalActions), choice.legal);
        assert.equal(hashState(d.stateBefore), commands.at(-1)?.stateHashAfter);
      }
      world?.observe(d);
      commands.push(command);
    },
  });
  assert.equal(game.replayOk, true);
  assert.deepEqual(game.errors, []);
  assert.equal(commands.length, game.actions);
  assert.equal(commands.at(-1)?.stateHashAfter, game.finalStateHash);
  assert.equal(batches.length, 1);
  const batch = batches[0]!;
  const audit = decisionControl(batch, commands);
  if (trial.kind === "discover") trial.observeBatch?.(batch);
  const result = {
    kind: game.terminationKind,
    winner: game.winner,
    points: game.finalAgendaPoints,
    actions: game.actions,
    final: game.finalStateHash,
    replay: game.replayOk,
    seconds: (performance.now() - began) / 1000,
  };
  if (!choice) {
    assert(
      trial.kind === "discover" && at === undefined,
      "origin:missing_decision",
    );
    return { start, result, choice: null } as const;
  }
  const { index, reference, selected } = choice;
  const expected = control ? selected : (choice.tiedAlternative ?? reference);
  const window = batch.windows.find((w) => w.index === index);
  const r = window?.domain?.search.strategicChoice;
  assert(
    window?.kind === "plan" &&
      r &&
      !r.block &&
      !r.centralDefense &&
      !r.hqTransfer &&
      !batch.positionReviews?.some((x) => x.index === index && x.matched),
    "origin:bound_choice",
  );
  assert.equal(r.reference, reference);
  assert.equal(r.selected, expected);
  assert.equal(r.version, choice.version);
  assert.equal(
    r.competition?.reason,
    trial.kind === "discover"
      ? "change"
      : trial.kind === "retain"
        ? retained
        : control
          ? "tie"
          : "change",
  );
  const executed = audit.windows.find((w) => w.index === index)!;
  const binding = choice.bindings[expected]!;
  assert.equal(executed.resolution.kind, "plan");
  assert.equal(executed.resolution.continuation, false);
  assert.equal(executed.resolution.planId, binding.plan);
  assert.equal(executed.resolution.candidateId, binding.candidate);
  assert.equal(executed.root, binding.root);
  assert.equal(executed.executed.action, binding.action);
  const offers = observeComparedOffers(
    r,
    window.planOffers?.bindings ?? null,
    false,
  );
  assert(offers.distinctOfferedFirstCommands >= 2);
  return {
    start,
    result,
    choice,
    audit,
    executed,
    last: commands.at(-1)!,
    comparison: { bindings: r.bindings, options: r.options, offers },
  } as const;
}
export type Played = Extract<ReturnType<typeof play>, { choice: Choice }>;
export function verifyPair(a: Played, b: Played) {
  assert.equal(hash(a.start), hash(b.start), "origin:different_start");
  assert.equal(hash(a.choice), hash(b.choice), "origin:different_choice");
  assert.equal(
    hash(a.comparison),
    hash(b.comparison),
    "origin:different_offers",
  );
  const { index, bindings, selected, reference } = a.choice;
  const other = a.choice.tiedAlternative ?? reference;
  if (a.choice.tiedAlternative !== undefined) {
    const { receipt } = a.choice;
    assert(
      selected === reference &&
        receipt.reason === "tie" &&
        receipt.leaders.some((i) => i === selected) &&
        receipt.leaders.some((i) => i === other) &&
        other !== selected,
      "origin:tie_mismatch",
    );
  }
  assert.equal(
    a.executed.executed.input,
    b.executed.executed.input,
    "origin:different_input",
  );
  for (const [g, slot] of [
    [a, selected],
    [b, other],
  ] as const) {
    assert.equal(g.executed.index, index, "origin:displaced");
    assert.equal(g.executed.executed.index, index, "origin:displaced");
    assert.equal(
      g.executed.executed.version,
      g.choice.version,
      "origin:version",
    );
    assert.equal(g.executed.resolution.kind, "plan");
    assert.equal(g.executed.resolution.continuation, false);
    const line = bindings[slot]!;
    const windows = g.audit.windows.filter((w) => w.index === index);
    assert.equal(windows.length, 1, "origin:window_count");
    assert.equal(hash(windows[0]), hash(g.executed), "origin:window");
    assert.equal(
      hash(g.executed.executed),
      g.audit.steps[index],
      "origin:command",
    );
    assert.equal(g.executed.executed.selection, "direct");
    assert.equal(g.executed.executed.side, "corp");
    assert.equal(g.executed.resolution.stateVersion, g.choice.version);
    assert.equal(
      g.executed.resolution.candidateId,
      line.candidate,
      "origin:candidate",
    );
    assert.equal(g.executed.resolution.planId, line.plan, "origin:plan");
    assert.equal(g.executed.resolution.actionId, line.action, "origin:action");
    assert.equal(g.executed.root, line.root, "origin:root");
    assert.equal(g.executed.need, line.need, "origin:need");
    assert.partialDeepStrictEqual(g.comparison.bindings[slot], line);
    assert.equal(g.last.index, g.result.actions - 1, "origin:last_index");
    assert.equal(hash(g.last), g.audit.steps.at(-1), "origin:last_command");
    assert.equal(g.last.stateHashAfter, g.result.final, "origin:final_hash");
    assert.equal(g.result.replay, true);
    assert.equal(g.audit.steps.length, g.result.actions);
  }
  assert.equal(
    a.audit.steps.findIndex((s, i) => s !== b.audit.steps[i]),
    index,
    "origin:split",
  );
  function earlier(g: Played) {
    return g.audit.windows
      .filter((w) => w.index < index)
      .map(({ next, ...w }) => w);
  }
  assert.equal(hash(earlier(a)), hash(earlier(b)), "origin:different_history");

  assert.equal(a.executed.executed.action, bindings[selected]!.action);
  assert.equal(b.executed.executed.action, bindings[other]!.action);
  assert.notEqual(a.executed.executed.action, b.executed.executed.action);
}
