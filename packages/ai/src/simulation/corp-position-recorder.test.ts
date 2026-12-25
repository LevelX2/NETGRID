import { beforeAll, describe, expect, it } from "vitest";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type AiDecisionInput,
} from "@netgrid/shared";
import { RUNTIME_CARDS } from "../ai-hints";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import {
  simulateAiGame,
  type AiSimulationSummary,
  type CorpPositionBatch,
} from "../simulation";
import type { AiSimulationDecisionCheckpointCapture } from "./ai-simulation-config";
import {
  projectCorpPosition,
  validateCorpPositionFeatures,
} from "./corp-position-features";
import {
  assertCorpStudyReplay,
  checkCorpStudyDecks,
  createCorpPositionRecorder,
} from "./corp-position-recorder";
import { assertAiInputIsSideSafe } from "./side-safe-input";

describe("private Corp position study", () => {
  const matchId = "corp-position-projection-test";
  const config = { matchId, seed: "corp-measure-smoke", maxActions: 10 };
  let reference: AiSimulationSummary;
  let first: AiSimulationDecisionCheckpointCapture;
  let mulligan: AiDecisionInput;
  let runner: AiDecisionInput;
  let measured: CorpPositionBatch;
  let observed: AiSimulationSummary;
  const calls: CorpPositionBatch[] = [];

  beforeAll(() => {
    reference = simulateAiGame({
      replayPolicy: "always",
      ...config,
      testOnlyDecisionCheckpointCapture: {
        actionIndices: Array.from(
          { length: config.maxActions },
          (_, index) => index,
        ),
        capture(sample) {
          if (sample.side === "runner") runner = sample.input;
          if (sample.input.playerView.timingPoint === "setup.mulligan.corp")
            mulligan = sample.input;
          if (
            !first &&
            sample.side === "corp" &&
            sample.input.playerView.timingPoint === "corp_action.main"
          )
            first = sample;
        },
      },
    });
    observed = simulateAiGame({
      replayPolicy: "always",
      ...config,
      corpPositionCapture(batch) {
        calls.push(batch);
        measured = batch;
      },
    });
  }, 60000);

  it("keeps a failed study closed and reports only the location and failure type", () => {
    const failure = {
      code: "missing_plan_module_coverage",
      side: "runner",
      stateVersion: reference.actions,
      timingPoint: "run.encounter_ice",
    } as const;
    expect.assertions(2);
    try {
      assertCorpStudyReplay(
        {
          ...reference,
          terminationKind: "runtime_failure",
          runtimeFailures: [
            {
              ...failure,
              classified: true,
              removalCondition: "private detail",
              unresolvedActionIds: ["private"],
            },
          ],
        },
        reference.finalStateHash,
      );
    } catch (e) {
      expect((e as Error).message).toBe("corp_position:invalid_run");
      expect((e as Error).cause).toEqual({
        replay: true,
        actions: reference.actions,
        termination: "runtime_failure",
        failures: [failure],
      });
    }
  });

  it("samples one pre-choice Corp view despite setup, draw, follow-ups and rez in a run", () => {
    expect(reference.replayOk).toBe(true);
    expect(reference.errors).toEqual([]);
    expect(
      reference.actionSequence.some(
        (a) => a.side === "corp" && a.timingPoint?.startsWith("run."),
      ),
    ).toBe(true);
    expect(observed.actionSequence).toEqual(reference.actionSequence);
    expect(observed.finalStateHash).toBe(reference.finalStateHash);
    expect(observed).not.toHaveProperty("positions");
    expect(calls).toHaveLength(1);
    expect(measured).toMatchObject({
      matchId,
      termination: "action_limit",
      corpWin: null,
      turnsWithoutMain: 0,
      finalStateHash: reference.finalStateHash,
    });
    expect(measured.positions).toEqual([
      {
        actionIndex: first.actionIndex,
        stateVersion: first.input.playerView.stateVersion,
        features: projectCorpPosition(first.input),
      },
    ]);
    const features = measured.positions[0]!.features;
    expect(features.remoteEventShare).toBeNull();
    expect(features.hqCards).toBe(first.state.corp.hq.length);
    expect(features.clicks).toBe(first.state.corp.clicks);
    expect(
      Object.values(features).every(
        (value) => value === null || typeof value === "number",
      ),
    ).toBe(true);
    expect(() => projectCorpPosition(runner)).toThrow("wrong_window");
  });

  it("is invariant to a different unseen Runner hand and stack order", () => {
    const changed = structuredClone(first.state);
    const { grip, stack } = changed.runner;
    const hand = grip[0]!;
    const index = stack.findIndex(
      (id) =>
        changed.cardInstances[id]!.definitionId !==
        changed.cardInstances[hand]!.definitionId,
    );
    expect(index).toBeGreaterThanOrEqual(0);
    const hidden = stack[index]!;
    grip[0] = hidden;
    stack[index] = hand;
    changed.cardInstances[hand]!.zone = { side: "runner", zone: "stack" };
    changed.cardInstances[hidden]!.zone = { side: "runner", zone: "grip" };
    stack.reverse();
    const input = buildAiDecisionInput(changed, "corp", {
      ownDeckSnapshot: first.deckSnapshot,
      actionNumber: first.actionIndex,
    });
    expect(assertAiInputIsSideSafe(input)).toBe(true);
    expect(projectCorpPosition(input)).toEqual(
      projectCorpPosition(first.input),
    );
    input.playerView.opponent.credits++;
    expect(projectCorpPosition(input).runnerCredits).toBe(
      first.input.playerView.opponent.credits + 1,
    );
  });

  it("keeps historical evidence separate from visible board facts and rejects extra fields", () => {
    const before = projectCorpPosition(first.input);
    const seen = structuredClone(first.input);
    const last = seen.playerView.publicEvents.at(-1)!;
    const event = {
      ...last,
      type: "start_run",
      publicPayload: {
        actor: "runner" as const,
        actionType: "start_run",
        serverId: "hq" as const,
      },
    };
    seen.playerView.publicEvents[seen.playerView.publicEvents.length - 1] =
      event;
    seen.eventTail = [event];
    const after = projectCorpPosition(seen);
    expect(after.runnerRunStarts).toBe(before.runnerRunStarts + 1);
    expect(after.hqPressure).toBeGreaterThan(before.hqPressure);
    expect(after.remoteEventShare).toBe(0);
    expect(after.corpCredits).toBe(before.corpCredits);
    event.publicPayload.actionType = "play_event";
    expect(projectCorpPosition(seen).runnerEventPlays).toBe(
      before.runnerEventPlays + 1,
    );
    event.publicPayload.actionType = "install_card";
    expect(projectCorpPosition(seen).runnerInstalls).toBe(
      before.runnerInstalls + 1,
    );
    expect(projectCorpPosition(first.input)).toEqual(before);
    const unsafe = { ...after, seed: "not-a-feature" };
    expect(() => validateCorpPositionFeatures(unsafe)).toThrow(
      "unexpected_feature",
    );
    const invalid = structuredClone(first.input);
    invalid.playerView.opponent.credits = NaN;
    expect(() => projectCorpPosition(invalid)).toThrow(
      "invalid_feature:runnerCredits",
    );
    const missing = structuredClone(first.input);
    delete missing.playerView.turnSerial;
    expect(() => projectCorpPosition(missing)).toThrow("incomplete_view");
  });

  it("counts a Corp turn without a regular window but skips mandatory choices", () => {
    const collector = createCorpPositionRecorder(matchId);
    const pending = structuredClone(first.input);
    expect(mulligan.playerView.pendingChoice).toBeDefined();
    pending.playerView.pendingChoice = mulligan.playerView.pendingChoice!;
    collector.beforeChoice(pending);
    const batch = collector.finish(reference, reference.finalStateHash);
    expect(batch.turnsWithoutMain).toBe(1);
    expect(batch.positions).toEqual([]);
  });

  it("only labels a confirmed choice in a replay-checked finished game", () => {
    function record() {
      const collector = createCorpPositionRecorder(matchId);
      collector.beforeChoice(first.input);
      collector.beforeChoice(first.input);
      return collector;
    }
    const hash = reference.finalStateHash;
    for (const [winner, label] of [
      ["corp", 1],
      ["runner", 0],
      ["draw", null],
    ] as const) {
      // Controlled result permutations, no additional games.
      const recorder = record();
      const batch = recorder.finish(
        { ...reference, terminationKind: "game_result", winner },
        hash,
      );
      expect(batch.positions).toHaveLength(1);
      expect(batch.corpWin).toBe(label);
      expect(() => recorder.finish(reference, hash)).toThrow("closed");
    }
    expect(() => record().finish(reference, "wrong")).toThrow("invalid_run");
    expect(() =>
      record().finish({ ...reference, replayOk: false }, hash),
    ).toThrow("invalid_run");
    expect(() =>
      record().finish({ ...reference, winner: "corp" }, hash),
    ).toThrow("winner_mismatch");
    const bad = structuredClone(reference);
    bad.actionSequence[first.actionIndex]!.stateVersionBefore++;
    expect(() => record().finish(bad, hash)).toThrow("unconfirmed_action");
    expect(() =>
      createCorpPositionRecorder("other").beforeChoice(first.input),
    ).toThrow("input_binding");
  });

  it.each(["corp", "runner"] as const)(
    "rejects an undrawn Maintenance Window card in the %s deck",
    (side) => {
      const decks = structuredClone(ORIGINALSET_DEFAULT_DECKS);
      checkCorpStudyDecks(decks.corp, decks.runner);
      const card = Object.values(RUNTIME_CARDS).find(
        (c) => c.side === side && c.setId === "maintenance-window",
      )!;
      expect(card).toBeDefined();
      decks[side].cards[0]!.id = card.engineCardId!;
      expect(() => checkCorpStudyDecks(decks.corp, decks.runner)).toThrow(
        "ineligible_deck:" + side,
      );
    },
  );
});
